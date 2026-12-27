import { count, minute, slots, nightCounts } from './session.js'

export const header = 'session'
export function fileNames(size) {
  const names = [header, 'finish', 'checkpoint']
  for (let i = 0; i < size; i++) names.push('tick' + i, 'later' + i)
  return names
}
export const paths = fileNames(Math.max(...nightCounts))

export function load(fs, path) {
  if (!fs.statSync({ path })) return null
  const raw = fs.readFileSync({ path, options: { encoding: 'utf8' } })
  if (raw == null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function save(fs, path, value) {
  const data = JSON.stringify(value)
  fs.writeFileSync({ path, data, options: { encoding: 'utf8' } })
  return fs.readFileSync({ path, options: { encoding: 'utf8' } }) === data
}

export function occupied(fs, prefix = '') {
  return (prefix === 'n-' ? paths : fileNames(count)).some(path => fs.statSync({ path: prefix + path }) != null)
}

export function clear(fs, prefix = '') {
  // Keep the session marker until every observation has been removed.
  const names = prefix === 'n-' ? paths : fileNames(count)
  for (let i = names.length - 1; i >= 0; i--) {
    const path = prefix + names[i]
    if (fs.statSync({ path }) && fs.rmSync({ path }) !== 0) return false
  }
  return !occupied(fs, prefix)
}

export function recover(fs, run, displayOnly = false) {
  const prefix = run.prefix || ''
  const ticks = []
  const later = []
  let anchor = null
  let anchorSlot = -1
  function compact(sample) {
    if (!sample) return
    if (sample.stageRef != null) sample.stages = sample.stageRef === anchorSlot ? anchor : null
    else if (Array.isArray(sample.stages)) {
      // The summary only needs availability and equality. Release the raw array.
      sample.stages = sample.stages.length ? JSON.stringify(sample.stages) : ''
    }
  }
  for (let i = 0; i < slots(run); i++) {
    const due = run.first + i * minute
    const tick = load(fs, prefix + 'tick' + i)
    const follow = load(fs, prefix + 'later' + i)
    if (displayOnly && run.minutes) {
      if (tick && tick.scheduled === due && tick.before) {
        compact(tick.before)
        compact(tick.after)
        if (tick.before.stageRef == null && tick.before.stages != null) {
          anchor = tick.before.stages
          anchorSlot = i
        }
        const before = tick.before.stages
        const after = tick.after && tick.after.stages
        tick.before.stages = before == null ? null : { length: before ? 1 : 0, phase: 'before' }
        if (tick.after) tick.after.stages = after == null ? null : after === before ? tick.before.stages : { length: after ? 1 : 0, phase: 'after' }
      }
      if (follow) follow.reading = { at: follow.reading && follow.reading.at }
    }
    ticks.push(tick && tick.scheduled === due && tick.before ? tick : null)
    later.push(follow && follow.scheduled === due ? follow : null)
  }
  const end = load(fs, prefix + 'finish')
  const checkpoint = load(fs, prefix + 'checkpoint')
  const report = end && end.start === run.start ? end : checkpoint && checkpoint.start === run.start ? checkpoint : null
  return { run, ticks, later, report }
}
