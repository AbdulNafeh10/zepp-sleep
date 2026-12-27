import { fileNames } from './files.js'
import { slots } from './session.js'

export const blockSize = 2048
export const maxBytes = 512 * 1024

export async function sendTest(request, fs, run, progress) {
  try {
    let index = 0
    const prefix = run.prefix || ''
    for (const name of fileNames(slots(run))) {
      const path = prefix + name
      if (!fs.statSync({ path })) continue
      const data = fs.readFileSync({ path, options: { encoding: 'utf8' } })
      if (typeof data !== 'string' || !data.length) return 'Cannot read test'
      if (data.length > maxBytes) return 'Record too large'
      for (let offset = 0; offset < data.length; offset += blockSize) {
        const part = data.slice(offset, offset + blockSize)
        const ack = await request({
          method: 'probe.part',
          params: { index, name, offset, part }
        }, { timeout: 15000 })
        if (ack.error) return ack.error
        if (ack.next !== index + 1) return 'Retry transfer'
        index++
        progress('Phone received ' + index + ' blocks')
      }
    }
    progress('Waiting for PC')
    const reply = await request({ method: 'probe.save', params: { index } }, { timeout: 30000 })
    return reply.saved === true ? 'Saved on PC' : reply.error || 'No receipt from PC'
  } catch {
    return 'Check Zepp on phone'
  }
}
