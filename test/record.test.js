import test from 'node:test'
import assert from 'node:assert/strict'
import { session, minute, latest, epoch, summarize, observe } from '../probe/session.js'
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
    record(run, sensors, fs, (repeat, ms, action) => {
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
