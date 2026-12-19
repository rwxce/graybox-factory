import { execFileSync } from 'node:child_process'
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../games/spook-heist/', import.meta.url))
const output = fileURLToPath(new URL('../site/public/', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
execFileSync(npm, ['run', 'build'], {cwd, stdio:'inherit'})
for (const lang of ['en', 'es', 'ca']) {
  const dir = output + lang + '/spook-heist/'
  mkdirSync(dir, {recursive:true})
  copyFileSync(cwd + 'dist/SpookHeist.html', dir + 'index.html')
}
mkdirSync(output + 'spook-heist/', {recursive:true})
writeFileSync(output + 'spook-heist/index.html', '<!doctype html><meta charset="utf-8"><title>SPOOK HEIST</title><script src="../locale.js" data-page="spook-heist/"></script>')
