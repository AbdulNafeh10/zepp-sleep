import test from 'node:test'
import assert from 'node:assert/strict'
import { snapshot } from '../probe/sensors.js'

test('distinguishes awake and empty history from missing readings', () => {
  const sensor = { getSleepingStatus: () => 0, getStage: () => [] }
  assert.deepEqual(snapshot(sensor, 10), { at: 10, status: 0, stages: [], errors: {} })
  const missing = snapshot(null, 11)
  assert.equal(missing.status, null)
  assert.equal(missing.stages, null)
  assert.ok(missing.errors.stages)
})

test('preserves raw stage units and copies firmware-owned values', () => {
  const stage = { model: 0, start: 1439, stop: 1 }
  const sample = snapshot({ getStage: () => [stage, { start: 1800000000 }] }, 12)
  stage.model = 3
  assert.deepEqual(sample.stages[0], { model: 0, start: 1439, stop: 1 })
  assert.deepEqual(sample.stages[1], { model: null, start: 1800000000, stop: null })
  assert.ok(sample.errors.status)
})
