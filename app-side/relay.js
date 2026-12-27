import { gcmsiv } from '@noble/ciphers/aes'
import { bytesToHex, hexToBytes } from '@noble/ciphers/utils'
import { paths } from '../probe/files.js'
import { blockSize, maxBytes } from '../probe/send.js'

// The Zepp phone runtime may lack TextEncoder. Escape non-ASCII JSON code units.
function encode(value) {
  const text = JSON.stringify(value).replace(/[^\x00-\x7f]/g, c =>
    '\\u' + ('000' + c.charCodeAt(0).toString(16)).slice(-4))
  const data = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) data[i] = text.charCodeAt(i)
  return data
}

async function upload(receiver, fetchData, files) {
  const key = hexToBytes(receiver.key)
  const url = receiver.url + '/probe'
  const parse = reply => typeof reply.body === 'string' ? JSON.parse(reply.body) : reply.body
  const hello = parse(await fetchData({ url, method: 'GET' }))
  if (!hello || !hello.nonce) return { error: 'PC unavailable' }
  const nonce = hexToBytes(hello.nonce)
  const encrypted = gcmsiv(key, nonce).encrypt(encode(files))
  const reply = parse(await fetchData({
    url, method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nonce: hello.nonce, data: bytesToHex(encrypted) })
  }))
  if (!reply || !reply.receipt) return { error: 'PC did not confirm' }
  const ack = gcmsiv(key, hexToBytes(reply.nonce)).decrypt(hexToBytes(reply.receipt))
  const tag = encrypted.slice(-16)
  if (bytesToHex(ack) !== bytesToHex(tag)) throw Error('Wrong receipt')
  return { saved: true }
}

export function receiveBlocks(receiver, fetchData) {
  let files = null
  let next = 0
  let size = 0

  return async function receive({ method, params }) {
    if (!receiver) return { error: 'Install paired preview' }
    const { index, name, offset, part } = params
    if (index === 0 && method === 'probe.part') {
      files = {}
      next = 0
      size = 0
    }
    if (!files || index !== next) return { error: 'Retry transfer' }
    if (method === 'probe.part') {
      if (!paths.includes(name) || typeof part !== 'string' || !part.length ||
          part.length > blockSize || offset !== (files[name] || '').length) {
        files = null
        return { error: 'Invalid block' }
      }
      size += part.length
      if (size > maxBytes) {
        files = null
        return { error: 'Test too large' }
      }
      files[name] = (files[name] || '') + part
      next++
      return { next }
    }
    if (method !== 'probe.save') return { error: 'Unknown request' }
    const complete = files
    files = null
    try {
      return await upload(receiver, fetchData, complete)
    } catch {
      return { error: 'Check PC and Wi-Fi' }
    }
  }
}
