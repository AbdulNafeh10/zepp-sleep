import test from 'node:test'
import assert from 'node:assert/strict'
import { authorize } from '../probe/access.js'

test('denial and unrecognized background permissions never authorize a service', () => {
  for (const state of [0, 1]) {
    const answers = []
    authorize(() => [state], () => 1, ok => answers.push(ok))
    assert.deepEqual(answers, [false])
  }
})

test('waits for the prompt and handles the answer only once', () => {
  const results = []
  let prompt
  authorize(() => [0], options => {
    prompt = options.callback
    return 0
  }, ok => results.push(ok))
  assert.deepEqual(results, [])
  prompt([0])
  prompt([2])
  assert.deepEqual(results, [false])
})

test('already-granted access launches without another prompt', () => {
  const results = []
  authorize(() => [2], assert.fail, ok => results.push(ok))
  assert.deepEqual(results, [true])
})
