import http from 'node:http'
import { randomBytes, createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { gcmsiv } from '@noble/ciphers/aes'
import { hexToBytes, bytesToHex } from '@noble/ciphers/utils'
import { paths, header } from '../probe/files.js'
import { maxBytes } from '../probe/send.js'
import { count, minute, slots, nightCounts } from '../probe/session.js'

function decode(raw) {
  const files = JSON.parse(raw)
  if (!files || typeof files !== 'object' || Object.keys(files).some(k => !paths.includes(k))) {
    throw Error('Invalid probe data')
  }
  const read = name => files[name] == null ? null : JSON.parse(files[name])
  const run = read(header)
  const overnight = run && run.minutes != null
  if (!run || !Number.isSafeInteger(run.start) || !Number.isSafeInteger(run.first) ||
      run.first <= run.start || run.end - run.start > 16 * 60 * minute ||
      (overnight ? !nightCounts.includes(run.minutes) || run.first !== run.end - run.minutes * minute + minute / 2
                 : run.first > run.start + minute || run.end !== run.start + count * minute) || typeof run.manual !== 'boolean') {
    throw Error('Invalid test header')
  }
  const ticks = []
  const later = []
  function restore(reading, index) {
    if (!reading || reading.stageRef == null) return
    const ref = reading.stageRef
    const source = Number.isInteger(ref) && ref >= 0 && ref < index && ticks[ref]?.before
    if (!source || !Array.isArray(source.stages)) {
      reading.stages = null
      reading.errors = { ...reading.errors, history: 'Missing source' }
    } else reading.stages = source.stages
  }
  for (let i = 0; i < slots(run); i++) {
    const tick = read('tick' + i)
    const follow = read('later' + i)
    const due = run.first + i * minute
    if ((tick && (tick.scheduled !== due || !tick.before)) ||
        (follow && (follow.scheduled !== due || !follow.reading))) throw Error('Wrong slot')
    restore(tick?.before, i)
    restore(tick?.after, i)
    ticks.push(tick)
    later.push(follow)
    restore(follow?.reading, i + 1)
  }
  let report
  try {
    report = read('finish')
  } catch {
    // An interrupted last write must not block export of earlier completed slots.
    report = null
  }
  if (!report) {
    try {
      report = read('checkpoint')
    } catch {
      report = null
    }
  }
  if (report && report.start !== run.start) throw Error('Wrong end report')
  return { format: 1, run, ticks, later, report }
}

async function persist(directory, session) {
  const json = JSON.stringify(session, null, 2) + '\n'
  const id = createHash('sha256').update(json).digest('hex')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const file = join(directory, id + '.json')
  const temp = file + '.partial'
  try {
    if (await readFile(file, 'utf8') !== json) throw Error('File mismatch')
    return
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  try {
    await writeFile(temp, json, { mode: 0o600, flush: true })
    if (await readFile(temp, 'utf8') !== json) throw Error('Incomplete write')
    await rename(temp, file)
  } finally {
    await unlink(temp).catch(() => {})
  }
}

export function receiver(profile, directory, onSaved) {
  const key = hexToBytes(profile.key)
  const open = new Set()
  let busy = false
  const server = http.createServer(async (req, res) => {
    function reply(status, data = {}) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    }
    if (req.url !== '/probe') return reply(404)
    if (req.method === 'GET') {
      const nonce = randomBytes(12).toString('hex')
      if (open.size >= 12) open.delete(open.values().next().value)
      open.add(nonce)
      return reply(200, { nonce })
    }
    if (req.method !== 'POST' || busy || !req.headers['content-type']?.startsWith('application/json')) return reply(400)
    busy = true
    try {
      let body = ''
      for await (const chunk of req) {
        if (body.length + chunk.length > 2 * maxBytes + 1024) return reply(413)
        body += chunk
      }
      const { nonce, data } = JSON.parse(body)
      if (!open.delete(nonce) || typeof data !== 'string') return reply(403)
      const sealed = hexToBytes(data)
      const raw = gcmsiv(key, hexToBytes(nonce)).decrypt(sealed)
      const session = decode(Buffer.from(raw).toString('utf8'))
      await persist(directory, session)
      const ack = randomBytes(12)
      const receipt = gcmsiv(key, ack).encrypt(sealed.slice(-16))
      reply(200, { nonce: bytesToHex(ack), receipt: bytesToHex(receipt) })
      onSaved()
    } catch {
      if (!res.headersSent) reply(400)
    } finally {
      busy = false
    }
  })
  server.setTimeout(20000, socket => socket.destroy())
  server.requestTimeout = 20000
  server.headersTimeout = 10000
  server.maxConnections = 6
  return server
}
