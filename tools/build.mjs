import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'

const web = process.argv.includes('--web')
const dest = web ? 'dist/site' : 'dist'

const text = (path) => readFile(path, 'utf8')
const font = (name, file, weight) =>
  `@font-face{font-family:${name};font-weight:${weight};src:url(data:font/woff2;base64,${file.toString('base64')}) format("woff2");font-display:swap}`
const fonts = [
  font(
    'Manrope',
    await readFile('node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'),
    '200 800',
  ),
  font(
    'Cormorant',
    await readFile(
      'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2',
    ),
    '500',
  ),
]
const notices = [await text('NOTICE'), await text('CREDITS.md'), await text('LICENSE')]
for (const path of [
  'tz-lookup/LICENSE',
  'three/LICENSE',
  'luxon/LICENSE.md',
  '@fontsource-variable/manrope/LICENSE',
  '@fontsource/cormorant-garamond/LICENSE',
]) {
  notices.push(path + '\n' + (await text('node_modules/' + path)))
}
notices.push((await text('node_modules/astronomy-engine/esm/astronomy.js')).split('*/')[0].slice(3))
const result = await build({
  entryPoints: ['src/app.js'],
  outdir: dest,
  publicPath: web ? '/sidereal/' : '',
  entryNames: 'assets/app-[hash]',
  assetNames: 'assets/[name]-[hash]',
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
  loader: { '.jpg': web ? 'file' : 'dataurl', '.glsl': 'text' },
})
const script = result.outputFiles.find((file) => file.path.endsWith('.js'))
const css = await text('src/app.css')
let html = (await text('src/index.html'))
  .replace('/*STYLE*/', () => fonts.join('') + css)
  .replace('<!--CREDITS-->', () => notices.join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;'))
await mkdir(dest, { recursive: true })
if (web) {
  // A base path keeps the assets accessible with or without the trailing slash.
  html = html.replace('<head>', '<head><base href="/sidereal/"><link rel="canonical" href="https://grobmeier.solutions/sidereal/">')
    .replace('<script>/*SCRIPT*/</script>', '<script src="assets/' + basename(script.path) + '"></script>')
  await mkdir(dest + '/assets', { recursive: true })
  for (const file of result.outputFiles) await writeFile(file.path, file.contents)
} else {
  html = html.replace('/*SCRIPT*/', () => script.text.replace(/<\/script/gi, '<\\/script'))
}
await writeFile(dest + '/index.html', html)
console.log(dest + '/index.html', (Buffer.byteLength(html) / 1e6).toFixed(2) + ' MB')
