// Folds the build into one file, dist/OpenChannel.html, that opens straight from disk: script, styles, fonts, icon.
import { readFileSync as read, writeFileSync } from 'node:fs'
const inline = (file, type) => 'data:' + type + ';base64,' + read('dist/' + file).toString('base64')
const html = read('dist/index.html', 'utf8')
  .replaceAll(/(href|src)="\.?\/?icon\.png"/g, (_, attr) => attr + '="' + inline('icon.png', 'image/png') + '"')
  .replace(/<script[^>]+src="\.?\/?([^"]+)"[^>]*><\/script>/, (_, path) => '<script type="module">' + read('dist/' + path, 'utf8').replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace(/<link[^>]+href="\.?\/?([^"]+\.css)"[^>]*>/, (_, path) => '<style>' + read('dist/' + path, 'utf8').replace(/url\(\.?\/?\.?\/?(?:assets\/)?([^)]+\.(woff2?))\)/g, (_, file, ext) => 'url(' + inline('assets/' + file, 'font/' + ext) + ')') + '</style>')
if (!html.includes('data:image/png') || !html.includes('data:font/woff2') || /src="\.?\/?assets\//.test(html)) throw new Error('Missing inline assets')
if (/tweakpane|control-panel/i.test(html)) throw new Error('The control panel leaked into the build')
writeFileSync('dist/OpenChannel.html', html)
console.log('dist/OpenChannel.html', Math.round(html.length / 1024), 'KB')
