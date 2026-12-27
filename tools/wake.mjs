import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const project = new URL('../wake/', import.meta.url)
const action = process.argv[2]
if (action === 'demo') {
  await import('./watch-demo.mjs')
} else {
  if (action !== 'build' && action !== 'preview') throw Error('Choose build or preview.')
  const manifest = url => JSON.parse(readFileSync(url, 'utf8'))
  const app = manifest(new URL('app.json', project))
  const probe = manifest(new URL('../app.json', project))
  if (probe.app.appId === app.app.appId) throw Error('The planner needs a separate app ID.')
  const cli = new URL('../node_modules/@zeppos/zeus-cli/bin/main.js', project)
  const args = action === 'preview' ? ['preview', '--local', '--target', 'Amazfit Balance 2 XT'] : ['build']
  const result = spawnSync(process.execPath, [fileURLToPath(cli), ...args], {
    cwd: fileURLToPath(project), stdio: 'inherit'
  })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
}
