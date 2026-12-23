import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../games/loaded/', import.meta.url))
const output = fileURLToPath(new URL('../site/public/', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
execFileSync(npm, ['run', 'build'], {cwd, stdio:'inherit'})
const game = readFileSync(cwd + 'dist/Loaded.html', 'utf8')
for (const lang of ['en', 'es', 'ca']) {
  const dir = output + lang + '/loaded/'
  mkdirSync(dir, {recursive:true})
  // The game keeps its language with its settings. Coming from a page in another language sets it; a language
  // chosen in the menu stays for as long as you come back to the same page.
  const follow = `<script>try{if(localStorage.getItem('loaded.page')!=='${lang}'){localStorage.setItem('loaded.page','${lang}');localStorage.setItem('loaded.settings',JSON.stringify({...JSON.parse(localStorage.getItem('loaded.settings')||'{}'),lang:'${lang}'}))}}catch{}</script>`
  const page = game.replace('<html lang="en">', `<html lang="${lang}">`).replace('<head>', () => '<head>' + follow)
  if (!page.includes(follow)) throw new Error('build-loaded: the game page has no <head> to put the language in')
  writeFileSync(dir + 'index.html', page)
}
mkdirSync(output + 'loaded/', {recursive:true})
writeFileSync(output + 'loaded/index.html', '<!doctype html><meta charset="utf-8"><title>LOADED</title><script src="../locale.js" data-page="loaded/"></script>')
