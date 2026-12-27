import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { folder } from './pair.mjs'
import { summarize } from '../probe/session.js'

const dir = join(folder, 'inbox')
const names = await readdir(dir).catch(error => {
  if (error.code === 'ENOENT') return []
  throw error
})
const files = await Promise.all(names.filter(name => /^[0-9a-f]{64}\.json$/.test(name)).map(async name => {
  const path = join(dir, name)
  return { path, saved: (await stat(path)).mtimeMs }
}))
files.sort((a, b) => b.saved - a.saved)
if (!files.length) {
  console.log('No test received yet.')
} else {
  const { run, ticks, later, report } = JSON.parse(await readFile(files[0].path, 'utf8'))
  const counts = summarize(ticks)
  for (const mode of ['sleep', 'dnd', 'powerSaving']) {
    const flags = ticks.map(s => s?.modes?.[mode]).filter(v => typeof v === 'boolean')
    if (flags.length) console.log(mode + ' enabled:', flags.filter(Boolean).length, '/', flags.length)
  }
  const slots = list => list.map((value, index) => value ? index + 1 : '-').join(' ')
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  let delayedPairs = 0
  let delayedChanges = 0
  for (let i = 0; i < ticks.length; i++) {
    if (!ticks[i] || !later[i]) continue
    const first = ticks[i].before.stages
    const last = later[i].reading.stages
    if (!Array.isArray(first) || !Array.isArray(last)) continue
    delayedPairs++
    if (!equal(first, last)) delayedChanges++
  }
  console.log(run.manual ? 'Refresh' : 'Passive')
  console.log('Saved slots:', slots(ticks), 'Later:', slots(later))
  console.log('Screen off:', counts.off, 'Status:', counts.status, 'HR:', counts.hr, 'History:', counts.history)
  console.log('Max delay (ms):', counts.maxDelay)
  console.log('End evidence:', report ? report.reason || 'legacy report' : 'unverified')
  if (report) {
    console.log('Callbacks:', report.called.length, 'Write failures:', report.failures, 'Pending:', report.waiting.length)
    console.log('End retries:', report.retries ?? 'unknown', 'Screen blocks:', report.blocked ?? 'unknown',
      'End write failures:', report.endFailures ?? 'unknown', 'Skipped writes:', report.skippedWrites ?? 'unknown')
  }
  if (run.manual) {
    console.log('Refresh returned:', counts.returned)
    console.log('Changed histories, immediate:', counts.changed, '/', counts.paired, 'later:', delayedChanges, '/', delayedPairs)
  }
}
