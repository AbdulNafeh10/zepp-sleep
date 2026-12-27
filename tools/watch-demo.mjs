import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const source = name => readFileSync(new URL(name, root), 'utf8')
const artwork = fileURLToPath(new URL('wake/assets/xt/', root))
const images = {}
for (const file of readdirSync(artwork)) {
  if (!file.endsWith('.png') || /^(preview|mini|icon)/.test(file)) continue
  images[file.slice(0, -4)] = 'data:image/png;base64,' + readFileSync(join(artwork, file)).toString('base64')
}
const share = path => source(path).replace(/^import .*$/gm, '').replace(/^export /gm, '')
const script = [
  'const images = ' + JSON.stringify(images),
  share('wake/plan.js'),
  share('wake/face.js'),
  source('tools/preview/desktop.js')
].join('\n')
const html = source('tools/preview/watch.html')
  .replace('</head>', () => '<!--\n' + ['Inter', 'Manrope'].map(name =>
    source('wake/assets/xt/fonts/' + name + '-OFL.txt')).join('\n') + '\n-->\n</head>')
  .replace('/* style */', () => source('tools/preview/watch.css')
    .replace('/* typography */', () => ['Interface', 'Display'].map(font =>
      '@font-face{font-family:' + font + ';src:url(data:font/ttf;base64,' +
      readFileSync(join(artwork, 'fonts', font + '.ttf')).toString('base64') +
      ') format("truetype");font-weight:100 900}').join('\n')))
  .replace('/* demo */', () => script)
mkdirSync('private', { recursive: true })
writeFileSync('private/Zepp-Sleep.html', html)
console.log('Open private/Zepp-Sleep.html to try the shared watch layout.')
