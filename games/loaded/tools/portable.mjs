// Folds the build into one file, dist/Loaded.html, that opens straight from disk.   node tools/portable.mjs
import { existsSync, readFileSync as read, readdirSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'

const dist = resolve(import.meta.dirname, '../dist'), TYPES = { '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json' }
const inline = (file) => `data:${TYPES[extname(file)]};base64,${read(file).toString('base64')}`
const files = existsSync(join(dist, 'assets')) ? readdirSync(join(dist, 'assets')).filter((f) => TYPES[extname(f)]) : []
// Vite writes an asset as new URL("name.png", import.meta.url).href, as ""+new URL(...) or as a plain path: only the first two need the wrapper gone.
function fold(code) {
  for (const f of files) {
    const name = f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), data = inline(join(dist, 'assets', f))
    code = code.replace(new RegExp(`new URL\\((["'\`])(?:\\.?/)?(?:assets/)?${name}\\1,\\s*import\\.meta\\.url\\)(?:\\.href)?`, 'g'), () => JSON.stringify(data)).replace(new RegExp(`(?:\\.?/)?(?:assets/)?${name}`, 'g'), () => data)
  }
  return code
}
let html = read(join(dist, 'index.html'), 'utf8')
html = html.replace(/<link[^>]+rel="modulepreload"[^>]*>/g, '')
  .replace(/<script[^>]+src="(?:\.?\/)?([^"]+)"[^>]*><\/script>/g, (_, path) => '<script type="module">' + fold(read(join(dist, path), 'utf8')).replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link[^>]+href="(?:\.?\/)?([^"]+\.css)"[^>]*>/g, (_, path) => '<style>' + fold(read(join(dist, path), 'utf8')) + '</style>')
const icon = join(dist, 'favicon.png') // from public/. The small one: Chrome shows no icon whose address is over 2 MB, and icon.png is
if (existsSync(icon)) {
  html = html.replaceAll(/(href|src)="(?:\.?\/)?favicon\.png"/g, (_, attr) => `${attr}="${inline(icon)}"`)
  if (!/rel="(?:shortcut )?icon"/.test(html)) html = html.replace('</head>', () => `<link rel="icon" href="${inline(icon)}"></head>`)
} else console.warn('portable: public/favicon.png does not exist, so the page has no icon')
const left = [...html.matchAll(/(?:src|href)="(?:\.?\/)?assets\/[^"]*"|import\((["'`])\.\/[^"'`]+\1\)/g)].map((m) => m[0]), loose = files.filter((f) => html.includes(f))
if (left.length || loose.length) throw new Error('not inlined: ' + [...left, ...loose].join(', '))
writeFileSync(join(dist, 'Loaded.html'), html)
console.log(`dist/Loaded.html  ${(html.length / 1e6).toFixed(1)} MB, ${files.length} pictures inside`)
