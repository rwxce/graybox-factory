import { execFileSync } from 'node:child_process'
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../games/brisa/', import.meta.url))
const output = fileURLToPath(new URL('../site/public/', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
execFileSync(npm, ['run', 'build'], {cwd, stdio:'inherit'})
for (const lang of ['en', 'es', 'ca']) {
  const dir = output + lang + '/brisa/'
  mkdirSync(dir, {recursive:true})
  copyFileSync(cwd + 'dist/Brisa.html', dir + 'index.html')
}
mkdirSync(output + 'brisa/', {recursive:true})
writeFileSync(output + 'brisa/index.html', '<!doctype html><meta charset="utf-8"><title>BRISA</title><script src="../locale.js" data-page="brisa/"></script>')
