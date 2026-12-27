import { read, snapshot } from './sensors.js'
import { minute, count, observe } from './session.js'
import { save, load } from './files.js'

export function record(run, sensors, fs, timer, finish) {
  const { now, screen } = sensors
  const prefix = run.prefix || ''
  const report = { start: run.start, started: now(), called: [], failures: 0, waiting: [] }
  const pending = []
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
    pending.push({ path, data })
    flush()
  }

  function close() {
    if (done) return
    done = true
    flush()
    report.ended = now()
    report.waiting = pending.map(item => item.path)
    if (read(() => screen.getStatus()) !== 1) read(() => save(fs, prefix + 'finish', report))
    finish()
  }

  function schedule() {
    if (next >= count || done) return
    const scheduled = run.first + next * minute
    timer(false, Math.max(0, scheduled - now()), tick)
  }

  function tick() {
    if (done) return
    const at = now()
    if (at >= run.end || at < run.start || next >= count) return close()
    if (at < run.first + next * minute) return schedule()

    // A late callback can observe the current minute only. Leave gaps on disk.
    const slot = Math.floor((at - run.first) / minute)
    const scheduled = run.first + slot * minute
    report.called.push(slot + 1)
    next = slot + 1
    const previous = read(() => load(fs, prefix + 'tick' + slot))
    if (!previous || previous.scheduled !== scheduled) {
      const sample = observe(sensors, scheduled, run.manual)
      store('tick' + slot, sample)
      if (sample.request === 'returned' && now() + 5000 < Math.min(scheduled + minute, run.end)) {
        timer(false, 5000, () => {
          if (done || now() >= Math.min(scheduled + minute, run.end)) return
          store('later' + slot, { scheduled, reading: snapshot(sensors.sleep, now()) })
        })
      }
    }
    schedule()
  }

  const remaining = run.end - now()
  if (remaining <= 0 || remaining > count * minute) return close()
  timer(false, remaining, close)
  read(() => screen.onChange(() => {
    if (!done) flush()
  }))
  schedule()
}
