import { count, minute } from './session.js'

export const header = 'session'
export const paths = [header, 'finish']
for (let i = 0; i < count; i++) paths.push('tick' + i, 'later' + i)

export function load(fs, path) {
  if (!fs.statSync({ path })) return null
  const raw = fs.readFileSync({ path, options: { encoding: 'utf8' } })
  if (raw == null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function save(fs, path, value) {
  const data = JSON.stringify(value)
  fs.writeFileSync({ path, data, options: { encoding: 'utf8' } })
  return fs.readFileSync({ path, options: { encoding: 'utf8' } }) === data
}

export function occupied(fs, prefix = '') {
  return paths.some(path => fs.statSync({ path: prefix + path }) != null)
}

export function clear(fs, prefix = '') {
  // Keep the session marker until every observation has been removed.
  for (let i = paths.length - 1; i >= 0; i--) {
    const path = prefix + paths[i]
    if (fs.statSync({ path }) && fs.rmSync({ path }) !== 0) return false
  }
  return !occupied(fs, prefix)
}

export function recover(fs, run) {
  const prefix = run.prefix || ''
  const ticks = []
  const later = []
  for (let i = 0; i < count; i++) {
    const due = run.first + i * minute
    const tick = load(fs, prefix + 'tick' + i)
    const follow = load(fs, prefix + 'later' + i)
    ticks.push(tick && tick.scheduled === due && tick.before ? tick : null)
    later.push(follow && follow.scheduled === due ? follow : null)
  }
  const end = load(fs, prefix + 'finish')
  const report = end && end.start === run.start ? end : null
  return { run, ticks, later, report }
}
