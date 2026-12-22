import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../games/seven-days-owed/', import.meta.url))
const output = fileURLToPath(new URL('../site/public/', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
execFileSync(npm, ['run', 'build'], {cwd, stdio:'inherit'})
const game = readFileSync(cwd + 'dist/SevenDaysOwed.html', 'utf8')
for (const lang of ['en', 'es', 'ca']) {
  const dir = output + lang + '/seven-days-owed/'
  mkdirSync(dir, {recursive:true})
  // The game reads its language from localStorage, where its own menu also writes. Coming from a page in another
  // language sets it; a language chosen in the menu stays for as long as you come back to the same page.
  const follow = `<script>try{if(localStorage.getItem('seven-days-owed.page')!=='${lang}'){localStorage.setItem('seven-days-owed.page','${lang}');localStorage.setItem('lang','${lang}')}}catch{}</script>`
  const page = game.replace('<html lang="en">', `<html lang="${lang}">`).replace('<head>', () => '<head>' + follow)
  if (!page.includes(follow)) throw new Error('build-seven-days-owed: the game page has no <head> to put the language in')
  writeFileSync(dir + 'index.html', page)
}
mkdirSync(output + 'seven-days-owed/', {recursive:true})
writeFileSync(output + 'seven-days-owed/index.html', '<!doctype html><meta charset="utf-8"><title>SEVEN DAYS OWED</title><script src="../locale.js" data-page="seven-days-owed/"></script>')
