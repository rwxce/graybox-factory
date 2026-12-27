import assert from 'node:assert/strict'
import {sail,encounter,dismiss} from './voyage.mjs'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',hasTouch:true,isMobile:true,viewport:{width:390,height:780},reducedMotion:process.env.REDUCED?'reduce':'no-preference'})
 page.setDefaultTimeout(60000)
 page.on('pageerror',e=>console.error(e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-300))})
 await page.addInitScript(()=>{
  if(!localStorage.getItem('brisa-pulse-v2'))localStorage.setItem('brisa-pulse-v2','[4,2,-48,[],[0,1,2],true,true]')
 })
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.waitForSelector('#act')
 if(process.env.SHOTS)await page.screenshot({path:picture('helm')})
 await page.tap('#act')
 const worlds=page.locator('[data-world]')
 assert.equal(await worlds.count(),9)
 const responses=new Set()
 for(let i=0;i<9;i++){
  const world=worlds.nth(i)
  await world.tap()
  const home=(await world.getAttribute('data-world'))==='Lumen'
  if(home)assert.match(await world.innerText(),/casa/i)
  assert.equal(await page.isEnabled('#depart'),home)
  responses.add(await page.innerText('.pilotComment [role=status]'))
 }
 assert.equal(responses.size,9)
 await page.tap('#resume')
 await sail(page)
 for(const [width,height] of [[390,780],[940,600],[844,390]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(600)
  if(process.env.SHOTS)await page.screenshot({path:picture('final-'+width),quality:90})
 }
 await page.tap('#archive')
 await page.waitForSelector('#panel[open]')
 assert.equal(await page.locator('#resume').count(),0)
 await page.keyboard.press('Escape')
 await page.waitForSelector('#outro')
 await page.tap('#archive')
 await page.click('#replay')
 await encounter(page)
 await page.tap('#archive')
 await page.waitForSelector('#panel[open]')
 await page.tap('#transfer')
 await page.waitForSelector('body.vesper',{state:'attached'})
 await dismiss(page)
 await page.waitForSelector('#task')
 await page.tap('#map')
 await page.waitForSelector('#journal')
 const restored=new URL(page.url())
 restored.searchParams.set('chapter','1')
 await page.goto(restored.href)
 await page.waitForSelector('#transfer')
 await page.tap('#restart')
 await page.tap('#resume')
 await page.keyboard.press('Escape')
 assert(await page.isVisible('#panel[open] #transfer'))
 await page.tap('#transfer')
 await page.waitForSelector('body.vesper #task')
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage['brisa-pulse-v2'])[0]),5)
 console.log('Planet selection, journal, replay, boarding and Vesper controls passed')
}finally{await browser.close()}
