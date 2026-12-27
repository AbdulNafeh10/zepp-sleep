import { read, snapshot } from './sensors.js'

export const minute = 60000
export const count = 5
export const nightCounts = [30, 60, 90, 120]
export const slots = run => run.minutes || count

// Select the next local deadline. The watch alarm stays independent.
export function night(now, localMinute, deadline, minutes, manual) {
  const ahead = (deadline - localMinute + 1440) % 1440
  const end = Math.floor(now / minute) * minute + ahead * minute
  if (!nightCounts.includes(minutes) || end - now < minutes * minute || end - now > 16 * 60 * minute) return null
  return { start: now, end, first: end - minutes * minute + minute / 2, minutes, manual, deadline }
}

export const service = 'app-service/probe'

export function session(start, manual) {
  // Split the spare minute between service startup and the last screen-off flush.
  return { start, manual, first: start + minute / 2, end: start + count * minute }
}

// A wall-clock minute alone cannot tell today's history from yesterday's.
export function epoch(value, now) {
  if (!Number.isInteger(value)) return null
  const ms = value < 1e11 ? value * 1000 : value
  return ms <= now && now - ms <= 2 * 86400000 ? ms : null
}

export function latest(sample) {
  if (!sample.stages || !sample.stages.length) return null
  let last = null
  for (const stage of sample.stages) {
    const start = epoch(stage.start, sample.at)
    const stop = epoch(stage.stop, sample.at)
    if (start === null || stop === null || stop <= start) return null
    if (last && start < last.stop && stop > last.start) return null
    if (!last || stop > last.stop) last = { model: stage.model, start, stop, ageMs: sample.at - stop }
  }
  return last
}

export function systemFlags(get) {
  const flags = read(get)
  const known = value => typeof value === 'boolean' ? value : null
  return {
    sleep: known(flags && flags.sleep),
    dnd: known(flags && flags.DND),
    powerSaving: known(flags && flags.powerSaving)
  }
}

export function observe(sensors, scheduled, manual) {
  const { now, sleep, time, screen, hr, battery } = sensors
  const errors = {}
  const at = now()
  const modes = systemFlags(sensors.systemMode)
  const before = snapshot(sleep, at)
  const wall = read(() => [
    time.getFullYear(), time.getMonth(), time.getDate(), time.getHours(), time.getMinutes(), time.getSeconds()
  ], errors, 'wall')
  const requestAt = manual ? now() : null
  let request = null
  if (manual) {
    // A normal return says nothing about when stage calculation completes.
    request = read(() => {
      sleep.updateInfo()
      return 'returned'
    }, errors, 'update') || 'failed'
  }
  const after = manual ? snapshot(sleep, now()) : null
  const bpm = read(() => hr.getLast(), errors, 'hr')
  if (bpm !== null && !(bpm > 0)) errors.hr = 'invalid'
  return {
    scheduled, at, delayMs: at - scheduled, wall, modes,
    target: (Math.floor(scheduled / minute) - 1) * minute,
    before, requestAt, request, after,
    latest: latest(after || before),
    constants: read(() => sleep.getStageConstantObj(), errors, 'constants'),
    screen: read(() => screen.getStatus(), errors, 'screen'),
    battery: read(() => battery.getCurrent(), errors, 'battery'),
    bpm: errors.hr ? null : bpm, hrAt: null, hrv: null, movement: null,
    errors
  }
}

export function summarize(samples) {
  const result = { saved: 0, off: 0, status: 0, history: 0, hr: 0, returned: 0, changed: 0, paired: 0, maxDelay: null }
  for (const s of samples) {
    if (!s) continue
    result.saved++
    if (s.screen === 2) result.off++
    if (s.before.status !== null) result.status++
    if (s.before.stages && s.before.stages.length) result.history++
    if (s.bpm !== null) result.hr++
    if (s.request === 'returned') result.returned++
    if (s.before.stages && s.after && s.after.stages) {
      result.paired++
      if (JSON.stringify(s.before.stages) !== JSON.stringify(s.after.stages)) result.changed++
    }
    result.maxDelay = Math.max(result.maxDelay || 0, s.delayMs)
  }
  return result
}
