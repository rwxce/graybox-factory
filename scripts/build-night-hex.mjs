import { execFileSync } from 'node:child_process'
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../games/night-hex/', import.meta.url))
const output = fileURLToPath(new URL('../site/public/', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
execFileSync(npm, ['run', 'build'], {cwd, stdio:'inherit'})
for (const lang of ['en', 'es', 'ca']) {
  const dir = output + lang + '/night-hex/'
  mkdirSync(dir, {recursive:true})
  copyFileSync(cwd + 'dist/NightHex.html', dir + 'index.html')
}
mkdirSync(output + 'night-hex/', {recursive:true})
writeFileSync(output + 'night-hex/index.html', '<!doctype html><meta charset="utf-8"><title>NIGHT HEX</title><script src="../locale.js" data-page="night-hex/"></script>')
// Night Hex replaced Spook Heist at the same place on the site: old links land on the new game.
mkdirSync(output + 'spook-heist/', {recursive:true})
writeFileSync(output + 'spook-heist/index.html', '<!doctype html><meta charset="utf-8"><title>NIGHT HEX</title><meta http-equiv="refresh" content="0; url=../night-hex/"><link rel="canonical" href="../night-hex/">')
