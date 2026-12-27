import { read, snapshot } from './sensors.js'
import { minute, slots, observe, systemFlags } from './session.js'
import { save, load } from './files.js'

export function record(run, sensors, fs, timer, finish) {
  const { now, screen } = sensors
  const prefix = run.prefix || ''
  const report = { start: run.start, started: now(), called: [], failures: 0, waiting: [] }
  const count = slots(run)
  const pending = []
  let closing = false
  let retries = 0
  let lastStages = null
  let lastSource = null
  report.blocked = 0
  report.skippedWrites = 0
  report.endFailures = 0
  let done = false
  let next = 0

  function flush() {
    if (read(() => screen.getStatus()) === 1) return
    for (let i = pending.length - 1; i >= 0; i--) {
      const { path, data } = pending[i]
      if (read(() => save(fs, prefix + path, data))) pending.splice(i, 1)
      else report.failures++
    }
  }

  function store(path, data) {
    if (pending.length >= 6) {
      report.skippedWrites++
      return
    }
    pending.push({ path, data })
    flush()
  }

  function checkpoint(reason) {
    if (read(() => screen.getStatus()) === 1) return
    read(() => save(fs, prefix + 'checkpoint', { ...report, reason, checked: now(), waiting: pending.map(p => p.path) }))
  }

  function close() {
    if (done) return
    closing = true
    flush()
    report.ended = now()
    report.modes = systemFlags(sensors.systemMode)
    report.waiting = pending.map(item => item.path)
    report.reason = report.ended < run.end ? 'clock-change' : 'deadline'
    report.retries = retries
    const on = read(() => screen.getStatus()) === 1
    if (on) report.blocked++
    const ok = !on && read(() => save(fs, prefix + 'finish', report))
    if (!on && !ok) report.endFailures++
    if (!ok && retries < 6) {
      retries++
      timer(false, 5000, close)
      return
    }
    done = true
    finish()
  }

  function schedule() {
    if (next >= count || done || closing) return
    const scheduled = run.first + next * minute
    timer(false, Math.max(1, Math.min(15 * minute, scheduled - now())), tick)
  }

  function compact(sample) {
    if (!sample || !lastStages || !Array.isArray(sample.stages)) return
    if (JSON.stringify(sample.stages) === lastStages) {
      sample.stageRef = lastSource
      sample.stages = null
    }
  }

  function tick() {
    if (done || closing) return
    const at = now()
    if (at >= run.end || at < run.start || next >= count) return close()
    if (at < run.first + next * minute) return schedule()

    // A late callback can observe the current minute only. Leave gaps on disk.
    const slot = Math.floor((at - run.first) / minute)
    if (slot >= count) return close()
    const scheduled = run.first + slot * minute
    report.called.push(slot + 1)
    next = slot + 1
    const previous = read(() => load(fs, prefix + 'tick' + slot))
    if (!previous || previous.scheduled !== scheduled) {
      const sample = observe(sensors, scheduled, run.manual)
      if (run.minutes) {
        // Reference only a verified earlier history. Keep changed raw arrays intact.
        compact(sample.before)
        compact(sample.after)
      }
      store('tick' + slot, sample)
      if (run.minutes && !pending.length && Array.isArray(sample.before.stages)) {
        lastStages = JSON.stringify(sample.before.stages)
        lastSource = slot
      }
      if (slot === count - 1 || slot % 10 === 0) checkpoint('sampling')
      if (sample.request === 'returned' && now() + 5000 < Math.min(scheduled + minute, run.end)) {
        timer(false, 5000, () => {
          if (done || now() >= Math.min(scheduled + minute, run.end)) return
          const reading = snapshot(sensors.sleep, now())
          if (run.minutes) compact(reading)
          store('later' + slot, { scheduled, reading })
          if (slot === count - 1) checkpoint('last-read')
        })
      }
    }
    schedule()
  }

  const remaining = run.end - now()
  if (remaining <= 0 || remaining > 16 * 60 * minute) return close()
  function deadline() {
    if (done || closing) return
    const left = run.end - now()
    if (left <= 0 || left > 16 * 60 * minute) return close()
    timer(false, Math.min(left, 60 * minute), deadline)
  }
  deadline()
  read(() => screen.onChange(() => {
    if (!done && !closing) flush()
  }))
  schedule()
  return () => {
    if (!done) {
      done = true
      flush()
      checkpoint('destroyed')
    }
  }
}
