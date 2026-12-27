import test from 'node:test'
import assert from 'node:assert/strict'
import { session, night, minute, latest, epoch, summarize, observe } from '../probe/session.js'
import { header, save, load, recover, occupied, clear } from '../probe/files.js'
import { record } from '../probe/record.js'

const midnight = Date.UTC(2025, 0, 1)
const start = midnight - 90000

function watch(manual = true) {
  const files = new Map()
  const fs = {
    statSync: ({ path }) => files.has(path) ? {} : undefined,
    readFileSync: ({ path }) => files.get(path),
    writeFileSync: ({ path, data }) => files.set(path, data),
    rmSync: ({ path }) => files.delete(path) ? 0 : -1
  }
  const run = session(start, manual)
  assert.equal(save(fs, header, run), true)
  const events = []
  let now = start
  let finished = 0
  let refreshes = 0
  const sensors = {
    now: () => now,
    screen: { getStatus: () => 2 },
    sleep: {
      getSleepingStatus: () => 0,
      getStage: () => [{ model: refreshes, start: 1438, stop: 1 }],
      updateInfo: () => { refreshes++ }
    },
    battery: { getCurrent: () => 66 }
  }
  function boot() {
    return record(run, sensors, fs, (repeat, ms, action) => {
      assert.equal(repeat, false)
      events.push({ at: now + ms, action })
    }, () => { finished++ })
  }
  function until(end) {
    while (events.length) {
      events.sort((a, b) => a.at - b.at)
      if (events[0].at > end) break
      const e = events.shift()
      now = Math.max(e.at, now)
      e.action()
    }
    now = end
  }
  return {
    fs, run, files, sensors, boot, until,
    stall: at => { now = at },
    kill: () => { events.length = 0 },
    finished: () => finished,
    refreshes: () => refreshes,
    result: () => recover(fs, run)
  }
}

test('five minute service crosses midnight and preserves three distinct histories', () => {
  const w = watch()
  w.boot()
  w.until(w.run.end)
  const { ticks, later } = w.result()
  assert.equal(w.finished(), 1)
  assert.equal(w.refreshes(), 5)
  assert.equal(ticks[1].scheduled, midnight)
  assert.equal(ticks[1].target, midnight - minute)
  assert.equal(ticks[0].before.stages[0].model, 0)
  assert.equal(ticks[0].after.stages[0].model, 1)
  assert.equal(later[0].reading.at, ticks[0].at + 5000)
  assert.equal(later[0].reading.stages[0].model, 1)
  assert.deepEqual(summarize(ticks), {
    saved: 5, off: 5, status: 5, history: 5, hr: 0,
    returned: 5, changed: 5, paired: 5, maxDelay: 0
  })
})

test('all start seconds reserve time for startup and the last delayed read', () => {
  for (let sec = 0; sec < 60; sec++) {
    const start = midnight - minute + sec * 1000
    const run = session(start, true)
    assert.equal(run.first - start, 30000)
    assert.equal(run.end - (run.first + minute * 4 + 5000), 25000)
    const s = observe({ now: () => run.first }, run.first, false)
    assert.equal(s.target, Math.floor(run.first / minute) * minute - minute)
  }
})

test('a blocked last write and a missed callback have distinct end reports', () => {
  const w = watch()
  const write = w.fs.writeFileSync
  w.fs.writeFileSync = options => {
    if (options.path === 'tick4') throw Error('write denied')
    write(options)
  }
  w.boot()
  w.until(w.run.end)
  const { ticks, report } = w.result()
  assert.equal(summarize(ticks).saved, 4)
  assert.deepEqual(report.called, [1, 2, 3, 4, 5])
  assert.ok(report.failures > 0)
  assert.deepEqual(report.waiting, ['tick4'])
  const stalled = watch()
  stalled.boot()
  stalled.stall(stalled.run.first + minute)
  stalled.until(stalled.run.end)
  assert.deepEqual(stalled.result().report.called, [2, 3, 4, 5])
  assert.equal(stalled.result().report.failures, 0)
})

test('a second test can be recorded and cleared without changing the original', () => {
  const w = watch()
  delete w.run.prefix
  w.run.first = Math.floor(w.run.start / minute) * minute + minute
  save(w.fs, header, w.run)
  w.boot()
  w.until(w.run.end)
  const old = new Map(w.files)
  const first = { ...w.run }
  Object.assign(w.run, session(w.run.end, false), { prefix: 'b-' })
  save(w.fs, 'b-' + header, w.run)
  w.boot()
  w.until(w.run.end)
  assert.equal(summarize(w.result().ticks).saved, 5)
  assert.equal(summarize(recover(w.fs, first).ticks).saved, 5)
  assert.equal(clear(w.fs, 'b-'), true)
  assert.deepEqual(w.files, old)
})

test('passive sessions never request a refresh or fabricate a later read', () => {
  const w = watch(false)
  w.boot()
  w.until(w.run.end)
  assert.equal(w.refreshes(), 0)
  assert.equal(w.result().ticks[0].after, null)
  assert.equal(w.result().later.filter(Boolean).length, 0)
})

test('late delivery skips missed callbacks without inventing observations', () => {
  const w = watch()
  w.boot()
  w.stall(w.run.first + minute + 5300)
  w.until(w.run.end)
  const { ticks } = w.result()
  assert.equal(ticks[0], null)
  assert.equal(ticks[1].delayMs, 5300)
  assert.equal(summarize(ticks).saved, 4)
  assert.equal(w.refreshes(), 4)
})

test('interruption, duplicate callback on restart, expired service and deletion', () => {
  const w = watch()
  w.boot()
  w.until(w.run.first)
  w.kill()
  const original = w.files.get('tick0')
  w.boot()
  w.until(w.run.end)
  w.boot()
  assert.equal(w.finished(), 2)
  assert.equal(w.files.get('tick0'), original)
  assert.equal(w.refreshes(), 5)
  assert.equal(w.result().later[0], null)
  assert.equal(occupied(w.fs), true)
  w.files.set('tick3', '{"scheduled":')
  assert.equal(w.result().ticks[3], null)
  assert.equal(summarize(w.result().ticks).saved, 4)
  assert.equal(clear(w.fs), true)
  assert.equal(occupied(w.fs), false)
})

test('screen-on samples wait in memory and flush after screen off', () => {
  const w = watch()
  let change
  w.sensors.screen = { getStatus: () => 1, onChange: fn => { change = fn } }
  w.boot()
  w.until(w.run.first + 5500)
  assert.equal(w.files.size, 1)
  w.sensors.screen.getStatus = () => 2
  change(2)
  assert.equal(w.result().ticks[0].screen, 1)
  assert.ok(w.result().later[0])
})

test('a failed write retries later without altering the original scheduled time', () => {
  const w = watch()
  const write = w.fs.writeFileSync
  w.fs.writeFileSync = () => { throw Error('write blocked') }
  w.boot()
  w.until(w.run.first)
  assert.equal(load(w.fs, 'tick0'), null)
  w.fs.writeFileSync = write
  w.until(w.run.end)
  assert.equal(w.result().ticks[0].at, w.run.first)
})

test('a missing sensor or failed update leaves the remaining fields usable', () => {
  const w = watch()
  w.sensors.sleep.updateInfo = () => { throw Error('denied') }
  w.boot()
  w.until(w.run.end)
  const sample = w.result().ticks[0]
  assert.equal(sample.request, 'failed')
  assert.match(sample.errors.update, /denied/)
  assert.equal(sample.bpm, null)
  assert.equal(sample.hrAt, null)
  assert.equal(sample.battery, 66)
  assert.equal(sample.before.status, 0)
})

test('normalizes recent epochs only, rejecting missing, future and wrong units', () => {
  for (const value of [null, 0, 42, 1439, midnight + 100, midnight * 1000, midnight - 3 * 86400000]) {
    assert.equal(epoch(value, midnight), null)
  }
  assert.equal(epoch(midnight / 1000, midnight), midnight)
  assert.equal(epoch(midnight, midnight), midnight)
  const sample = { at: midnight, stages: [{ model: 2, start: midnight - 2 * minute, stop: midnight - minute }] }
  assert.equal(latest(sample).ageMs, minute)
  sample.stages.push({ ...sample.stages[0], model: 1 })
  assert.equal(latest(sample), null)
  assert.equal(latest({ at: midnight, stages: [{ model: 1, start: 1439, stop: 1 }] }), null)
})

test('reproduces the screen-on gap and retries the end report after screen off', () => {
  const w = watch()
  w.boot()
  w.until(w.run.end - 10000)
  w.sensors.screen.getStatus = () => 1
  w.until(w.run.end)
  assert.equal(w.finished(), 0)
  assert.equal(w.result().report.reason, 'last-read')
  assert.equal(w.result().report.ended, undefined)
  w.sensors.screen.getStatus = () => 2
  w.until(w.run.end + 5000)
  assert.equal(w.finished(), 1)
  assert.equal(w.result().report.blocked, 1)
  assert.equal(w.result().report.reason, 'deadline')
})

test('end report verification retries a torn write; persistent failure leaves a checkpoint', () => {
  for (const permanent of [true, false]) {
    const w = watch()
    const write = w.fs.writeFileSync
    let failures = 0
    w.fs.writeFileSync = item => {
      if (item.path === 'finish' && (permanent || failures === 0)) {
        failures++
        w.files.set(item.path, '{')
      } else write(item)
    }
    w.boot()
    w.until(w.run.end + 31000)
    assert.equal(w.finished(), 1)
    assert.equal(w.result().report.reason, permanent ? 'last-read' : 'deadline')
    if (!permanent) assert.equal(w.result().report.endFailures, 1)
    assert.equal(summarize(w.result().ticks).saved, 5)
  }
})

test('an interrupted service records a teardown marker without claiming success', () => {
  const w = watch()
  const destroy = w.boot()
  w.until(w.run.first + 5000)
  destroy()
  w.until(w.run.end)
  assert.equal(w.result().report.reason, 'destroyed')
  assert.equal(w.refreshes(), 1)
})

test('overnight spans midnight, waits to sample and writes the last delayed read', () => {
  for (const duration of [30, 60, 90, 120]) {
    const w = watch()
    const plan = night(start, 1438, 420, duration, true)
    assert.equal(plan.end, midnight + 420 * minute)
    Object.assign(w.run, plan, { prefix: 'n-' })
    save(w.fs, 'n-' + header, w.run)
    w.sensors.sleep.getStage = () => [{ model: 3, start: 12345, stop: 12348 }]
    w.boot()
    w.until(plan.first - 1)
    assert.equal(w.refreshes(), 0)
    w.until(plan.end)
    const result = w.result()
    assert.equal(result.report.reason, 'deadline')
    assert.equal(w.finished(), 1)
    assert.equal(w.refreshes(), duration)
    assert.equal(result.ticks.filter(Boolean).length, duration)
    assert.equal(result.later.filter(Boolean).length, duration)
    assert.equal(result.ticks[duration - 1].before.stageRef, 0)
    assert.equal(result.ticks[duration - 1].scheduled, plan.end - 30000)
    assert.equal(summarize(recover(w.fs, w.run, true).ticks).history, duration)
    assert.equal(clear(w.fs, 'n-'), true)
    assert.ok(w.files.has(header))
  }
})

test('rejects partial windows and unsupported durations', () => {
  assert.equal(night(start, 359, 420, 90, true), null)
  assert.equal(night(start, 440, 420, 90, false), null)
  assert.equal(night(start, 1438, 420, 1440, true), null)
})

test('the system Sleep Mode flag is distinct from classified sleep and screen state', () => {
  const w = watch()
  let enabled = false
  w.sensors.systemMode = () => ({ sleep: enabled, DND: true, powerSaving: false, systemLock: true })
  w.boot()
  w.until(w.run.first)
  enabled = true
  w.until(w.run.end)
  const { ticks, report } = w.result()
  assert.equal(ticks[0].modes.sleep, false)
  assert.equal(ticks[1].before.status, 0)
  assert.deepEqual(ticks[1].modes, { sleep: true, dnd: true, powerSaving: false })
  assert.equal(report.modes.sleep, true)
})

test('an unsupported settings read leaves mode unknown while samples persist', () => {
  const w = watch()
  w.sensors.systemMode = () => { throw Error('unsupported') }
  w.boot()
  w.until(w.run.end)
  assert.equal(w.result().ticks.filter(Boolean).length, 5)
  assert.deepEqual(w.result().report.modes, { sleep: null, dnd: null, powerSaving: null })
})
