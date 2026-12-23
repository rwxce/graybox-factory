import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../games/seven-eyes/', import.meta.url))
const output = fileURLToPath(new URL('../site/public/', import.meta.url))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
execFileSync(npm, ['run', 'build'], {cwd, stdio:'inherit'})
const game = readFileSync(cwd + 'dist/SevenEyes.html', 'utf8')
for (const lang of ['en', 'es', 'ca']) {
  const dir = output + lang + '/seven-eyes/'
  mkdirSync(dir, {recursive:true})
  // The game keeps its language with its settings. Coming from a page in another language sets it; a language
  // chosen in the menu stays for as long as you come back to the same page.
  const follow = `<script>try{if(localStorage.getItem('seven-eyes.page')!=='${lang}'){localStorage.setItem('seven-eyes.page','${lang}');localStorage.setItem('seven-eyes.settings',JSON.stringify({...JSON.parse(localStorage.getItem('seven-eyes.settings')||'{}'),lang:'${lang}'}))}}catch{}</script>`
  const page = game.replace('<html lang="ca">', `<html lang="${lang}">`).replace('<head>', () => '<head>' + follow)
  if (!page.includes(follow)) throw new Error('build-seven-eyes: the game page has no <head> to put the language in')
  writeFileSync(dir + 'index.html', page)
}
mkdirSync(output + 'seven-eyes/', {recursive:true})
writeFileSync(output + 'seven-eyes/index.html', '<!doctype html><meta charset="utf-8"><title>SEVEN EYES</title><script src="../locale.js" data-page="seven-eyes/"></script>')
