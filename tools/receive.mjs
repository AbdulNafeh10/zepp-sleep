import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { folder } from './pair.mjs'
import { receiver } from './receiver.mjs'

const config = await readFile(join(folder, 'receiver.json'), 'utf8').then(JSON.parse, () => null)
if (!config) throw Error('Run npm run preview first to pair this PC.')
const address = new URL(config.url)
const server = receiver(config, join(folder, 'inbox'), () => {
  console.log('Saved one test to the private inbox. The watch copy is still available.')
  server.close()
  import('./summary.mjs').catch(() => console.log('Run npm run summary to review counts.'))
})
const expiry = setTimeout(() => server.close(), 15 * 60000)
server.on('close', () => clearTimeout(expiry))
server.on('error', err => {
  clearTimeout(expiry)
  console.error(err.code === 'EADDRINUSE' ? 'Receiver already open.' : 'Check Wi-Fi and rerun preview if the PC address changed.')
  process.exitCode = 1
})
server.listen(Number(address.port), address.hostname, () => {
  console.log('Ready for one test for 15 minutes. Tap Send to PC on the watch.')
})
