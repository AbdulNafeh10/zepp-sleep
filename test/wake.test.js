import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { adjust, change, crown, formatTime, initial, openPlan, parsePlan, range, repeats, windows } from '../wake/plan.js'
import { scene } from '../wake/face.js'

test('a crown turn advances one page, filters bursts and allows immediate reversal', () => {
  const rotate = crown()
  assert.equal(rotate(-12, 0, false), 1)
  assert.equal(rotate(-24, 80, false), 0)
  assert.equal(rotate(12, 90, false), -1)
  assert.equal(rotate(12, 260, false), -1)
  assert.equal(rotate(-45, 300, true), 3)
  assert.equal(rotate(-45, 320, true), 0)
  assert.equal(rotate(0, 350, true), 0)
  const home = openPlan(initial)
  assert.equal(change(home, -1), home)
  const last = change(change(home, 3), 1)
  assert.equal(last.screen, 2)
  assert.equal(change(last, 1), last)
})

test('minutes and hours wrap independently, including windows crossing midnight', () => {
  const early = { ...initial, at: 15 }
  assert.equal(range(early), '23:45 - 00:15')
  assert.equal(formatTime(adjust(early, 'hour', -1).at), '23:15')
  assert.equal(formatTime(adjust(initial, 'minute', -1).at), '07:59')
  assert.equal(adjust(initial, 'window', -120).length, 5)
  assert.equal(adjust(initial, 'window', 120).length, 90)
  assert.equal(adjust(initial, 'days', -1).repeat, 2)
})

test('cancel discards the draft, save failure leaves it available for retry', () => {
  const home = openPlan(initial)
  const hour = change(home, 'edit')
  const minutes = scene(hour).find(item => item.size === 97 && item.text === '00')
  const changed = change(change(hour, minutes.tap), 1)
  assert.equal(changed.draft.at, 421)
  assert.deepEqual(change(changed, 'back'), home)
  const failed = change(changed, 'save', () => false)
  assert.ok(failed.error)
  assert.equal(failed.plan.at, 420)
  let saved
  const done = change(failed, 'save', plan => {
    saved = JSON.stringify(plan)
    return true
  })
  assert.equal(done.editing, null)
  assert.equal(done.plan.at, 421)
  assert.deepEqual(parsePlan(saved), done.plan)
  for (const raw of [null, '{', '{"at":0}', ...[{ at: 1440 }, { length: 0 }, { repeat: -1 }].map(p =>
    JSON.stringify({ ...initial, ...p }))]) assert.deepEqual(parsePlan(raw), initial)
})

test('app, side widget and shortcut share saved values and stay within their canvases', () => {
  const resources = new Set()
  for (const repeat of repeats.keys()) {
    for (const length of windows) {
      const root = openPlan({ at: 5, length, repeat })
      for (const surface of ['watch', 'side', 'card']) {
        const layers = scene(root, surface)
        assert.ok(layers.some(item => item.text === '00:05'))
        assert.ok(layers.some(item => item.text === 'No alarm set'))
        assert.ok(layers.some(item => item.text?.includes(repeats[repeat])))
      }
      for (const screen of [0, 1, 2]) {
        const page = { ...root, screen }
        for (const [state, surface] of [[page, 'watch'], [change(page, 'edit'), 'watch'], [root, 'side'], [root, 'card']]) {
          for (const item of scene(state, surface)) {
            assert.ok(item.x >= 0 && item.x + item.w <= 480)
            assert.ok(item.y >= 0 && item.y + item.h <= (surface === 'card' ? 240 : 480))
            if (item.type === 'button') {
              resources.add(item.name + 'up.png')
              resources.add(item.name + 'down.png')
            }
            if (item.type === 'image') resources.add(item.name + '.png')
          }
        }
      }
    }
  }
  for (const file of resources) assert.ok(existsSync('wake/assets/xt/' + file), file)
})

test('planner has its own app identity, with only local storage permission', () => {
  const manifest = path => JSON.parse(readFileSync(path, 'utf8'))
  const app = manifest('wake/app.json')
  assert.notEqual(app.app.appId, manifest('app.json').app.appId)
  assert.deepEqual(app.permissions, ['device:os.local_storage'])
  assert.deepEqual(Object.keys(app.targets.xt.module).sort(), ['app-widget', 'page', 'secondary-widget'])
})
