import { chromium } from '@playwright/test'
import { quiet } from '../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const origin = process.env.SITE_URL ?? 'http://localhost:4173/'
const browser = await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
const page = await browser.newPage({locale:'en-US',hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
const copy = JSON.parse(readFileSync(new URL('../games/brisa/src/strings.json',import.meta.url)))
page.setDefaultTimeout(20000)
try {
  await page.goto(origin+'#games',{waitUntil:'domcontentloaded'})
  for (const lang of ['ca','es','en']) {
    await page.waitForSelector('#demo canvas')
    await page.click('[data-lang="'+lang+'"]')
    await page.waitForSelector('html[lang="'+lang+'"] #demo canvas')
    const links = await page.locator('#games a').evaluateAll(cards=>cards.map(c=>c.href))
    assert.equal(await page.evaluate(()=>localStorage.getItem('make-games-ai:lang')),lang)
    await page.goto(links[0]+'?mode=greybox',{waitUntil:'domcontentloaded'})
    const game = JSON.parse(readFileSync(new URL('../site/i18n/'+lang+'.json',import.meta.url))).game
    assert.equal(await page.locator('canvas.game-canvas').getAttribute('aria-label'),game.canvas)
    assert.equal(await page.locator('[data-lang]').count(),0)
    if(lang==='ca')await page.evaluate(()=>localStorage.setItem('brisa-pulse-v2',JSON.stringify([1,-10,-2,[0]])))
    await page.goto(links[1],{waitUntil:'domcontentloaded'})
    await page.waitForSelector('#act:visible')
    assert.equal(await page.locator('html').getAttribute('lang'),lang)
    assert.equal(await page.locator('[data-lang]').count(),0)
    assert.ok((await page.innerText('#task')).includes(copy[lang].tasks[1]))
    await page.tap('#act')
    assert.equal(await page.innerText('.bz-info h2'),copy[lang].water)
    await page.tap('.bz-close')
    await page.tap('#map')
    await page.tap('#journal')
    assert.ok((await page.innerText('#panel')).includes(copy[lang].notes[0]))
    console.log(lang, game.lap, await page.title(), 'saved mission and log verified')
    await page.goto(origin+'#games',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('html[lang="'+lang+'"] #demo canvas')
  }
} finally { await browser.close() }
