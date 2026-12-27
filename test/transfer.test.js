import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sendTest, blockSize } from '../probe/send.js'
import { receiveBlocks } from '../app-side/relay.js'
import { receiver } from '../tools/receiver.mjs'
import { header } from '../probe/files.js'
import { session, minute, night } from '../probe/session.js'

const run = session(Date.UTC(2025, 0, 1), true)
function watch() {
  const files = new Map([[header, JSON.stringify(run)]])
  for (const i of [0, 1, 3, 4]) {
    const scheduled = run.first + i * minute
    const before = { at: scheduled, status: null, stages: [], errors: { stages: 'synthetic \u00e9'.repeat(450) } }
    files.set('tick' + i, JSON.stringify({ scheduled, before }))
    files.set('later' + i, JSON.stringify({ scheduled, reading: { ...before, at: scheduled + 5000 } }))
  }
  return {
    files,
    statSync: ({ path }) => files.has(path),
    readFileSync: ({ path }) => files.get(path)
  }
}

async function local(t) {
  const dir = await mkdtemp(join(tmpdir(), 'probe-test-'))
  const config = { key: randomBytes(32).toString('hex'), url: '' }
  let saved = 0
  const server = receiver(config, dir, () => { saved++ })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.close()
    await rm(dir, { force: true, recursive: true })
  })
  config.url = 'http://127.0.0.1:' + server.address().port
  const post = async ({ url, ...options }) => {
    if (options.body) assert.doesNotMatch(options.body, /synthetic|scheduled/)
    const response = await fetch(url, options)
    const text = await response.text()
    return { body: options.method === 'POST' ? JSON.parse(text) : text }
  }
  return { dir, config, post, saved: () => saved }
}

test('synthetic BLE blocks and encrypted LAN upload round-trip a partial recording', async t => {
  const w = watch()
  const pc = await local(t)
  const relay = receiveBlocks(pc.config, pc.post)
  const result = await sendTest(relay, w, run, () => {})
  assert.equal(result, 'Saved on PC')
  assert.equal(pc.saved(), 1)
  const [path] = await readdir(pc.dir)
  const json = JSON.parse(await readFile(join(pc.dir, path), 'utf8'))
  assert.deepEqual(json.run, run)
  assert.equal(json.ticks[2], null)
  assert.equal(json.later[2], null)
  assert.deepEqual(json.ticks[4], JSON.parse(w.files.get('tick4')))
  assert.deepEqual(json.later[1], JSON.parse(w.files.get('later1')))
  assert.equal(await sendTest(relay, w, run, () => {}), 'Saved on PC')
  assert.equal((await readdir(pc.dir)).length, 1)
  assert.equal(w.files.size, 9)
})

test('altered data or a different PC key cannot produce a saved receipt', async t => {
  const { dir, config, post, saved } = await local(t)
  for (const fault of ['bad key', 'altered']) {
    const peer = { ...config }
    if (fault === 'bad key') peer.key = randomBytes(32).toString('hex')
    const relay = receiveBlocks(peer, opts => {
      if (fault === 'altered' && opts.body) {
        const packet = JSON.parse(opts.body)
        packet.data = (packet.data[0] === 'a' ? 'b' : 'a') + packet.data.slice(1)
        opts.body = JSON.stringify(packet)
      }
      return post(opts)
    })
    assert.equal(await sendTest(relay, watch(), run, () => {}), 'PC did not confirm')
  }
  assert.equal(saved(), 0)
  assert.deepEqual(await readdir(dir), [])
})

test('failed phone connection, reordered messages and missing receipt keep the watch copy', async t => {
  const w = watch()
  const old = new Map(w.files)
  const { dir, config, post } = await local(t)
  const relay = receiveBlocks(config, post)
  const block = { name: header, part: 'a', offset: 0, index: 0 }
  const part = params => relay({ method: 'probe.part', params })
  assert.equal((await part(block)).next, 1)
  assert.ok((await part({ ...block, index: 2 })).error)
  assert.ok((await part({ ...block, part: 'a'.repeat(blockSize + 1) })).error)
  assert.ok((await part({ ...block, name: '../other' })).error)
  const noReceipt = receiveBlocks(config, async opts => {
    const response = await post(opts)
    return opts.body ? { body: { saved: true } } : response
  })
  assert.equal(await sendTest(noReceipt, w, run, () => {}), 'PC did not confirm')
  assert.equal((await readdir(dir)).length, 1)
  assert.equal(await sendTest(() => Promise.reject(Error('offline')), w, run, () => {}), 'Check Zepp on phone')
  assert.deepEqual(w.files, old)
})

test('invalid JSON and mismatched slots cannot replace the original PC record', async t => {
  const w = watch()
  const { dir, config, post } = await local(t)
  const relay = receiveBlocks(config, post)
  for (const data of ['{}', '{"scheduled":']) {
    w.files.set('tick4', data)
    assert.equal(await sendTest(relay, w, run, () => {}), 'PC did not confirm')
    assert.deepEqual(await readdir(dir), [])
  }
})

test('encrypted overnight export restores unchanged histories and distinguishes a checkpoint from a final report', async t => {
  const pc = await local(t)
  const w = watch()
  w.files.clear()
  const plan = night(run.start, 1390, 420, 90, true)
  w.files.set('n-finish', '{')
  plan.prefix = 'n-'
  const push = (path, data) => w.files.set('n-' + path, JSON.stringify(data))
  push(header, plan)
  push('checkpoint', { start: plan.start, reason: 'last-read', called: [1], waiting: [] })
  const history = Array.from({ length: 70 }, (_, i) => ({ model: 1, start: 20000 + 60 * i, stop: 20059 + 60 * i }))
  for (let i = 0; i < plan.minutes; i++) {
    const scheduled = plan.first + i * minute
    const before = i === 0 ? { stages: history } : { stages: null, stageRef: 0 }
    push('tick' + i, { scheduled, before, after: before })
    push('later' + i, { scheduled, reading: { ...before, at: scheduled + 5000 } })
  }
  assert.equal(await sendTest(receiveBlocks(pc.config, pc.post), w, plan, () => {}), 'Saved on PC')
  const [file] = await readdir(pc.dir)
  const result = JSON.parse(await readFile(join(pc.dir, file), 'utf8'))
  assert.deepEqual(result.ticks[89].before.stages, history)
  assert.deepEqual(result.later[89].reading.stages, history)
  assert.equal(result.report.reason, 'last-read')
  assert.equal(result.report.ended, undefined)
})
