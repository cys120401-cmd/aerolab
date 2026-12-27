// Optional file:// distribution. Embed the same ES modules and local assets
// without changing the HTTP version or requiring any package downloads.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (file) => readFileSync(file, 'utf8')
const uri = (type, bytes) => 'data:' + type + ';base64,' + bytes.toString('base64')
const imports = {}
for (const file of readdirSync('src').filter((f) => f.endsWith('.js'))) {
  const source = read('src/' + file).replace(/from (['"])\.\//g, 'from $1aerolab/')
  imports['aerolab/' + file] = uri('text/javascript', Buffer.from(source))
}
const css = read('styles.css').replace(/assets\/[\w-]+\.woff2/g, (path) =>
  uri('font/woff2', readFileSync(path)),
)
const licenses = ['inter', 'plex'].map((name) => read('assets/' + name + '-license.txt')).join('\n')
const html = read('index.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>' + css + '</style>')
  .replaceAll('assets/mark.svg', uri('image/svg+xml', readFileSync('assets/mark.svg')))
  .replace(
    '<script type="module" src="src/app.js"></script>',
    () =>
      `<script type="importmap">${JSON.stringify({ imports })}</script>
<script type="module">import 'aerolab/app.js'</script>
<script type="text/plain" id="font-licenses">${licenses}</script>`,
  )
mkdirSync('dist', { recursive: true })
writeFileSync('dist/AEROLAB.html', html)
console.log('Wrote dist/AEROLAB.html')
