import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { isIPv4 } from 'node:net'
import { pathToFileURL } from 'node:url'

export const folder = join(process.env.LOCALAPPDATA || process.env.XDG_DATA_HOME ||
  join(process.env.USERPROFILE || process.env.HOME, '.local', 'share'), 'zepp-sleep')

function privateHost(host) {
  return isIPv4(host) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
}

function pair(host) {
  if (!privateHost(host)) throw Error('Choose a private LAN IPv4 address')
  const url = 'http://' + host + ':47839'
  const key = randomBytes(32).toString('hex')
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  const target = { url, key }
  writeFileSync(join(folder, 'receiver.json'), JSON.stringify(target), { mode: 0o600 })
  return target
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  let config = null
  if (process.argv[2] === 'preview') {
    const lan = Object.values(networkInterfaces()).flat().filter(ip =>
      ip.family === 'IPv4' && !ip.internal && privateHost(ip.address))
    const selected = process.env.PROBE_HOST ? lan.find(ip => ip.address === process.env.PROBE_HOST) : lan.length === 1 && lan[0]
    if (!selected) throw Error('Set PROBE_HOST to the Wi-Fi IPv4 address before preview')
    config = pair(selected.address)
  }
  writeFileSync('app-side/local.js', 'export const receiver = ' + JSON.stringify(config) + '\n', { mode: 0o600 })
}
