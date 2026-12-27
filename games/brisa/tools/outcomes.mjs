import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {dismiss} from './voyage.mjs'
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  let t=performance.now()
  window.requestAnimationFrame=fn=>raf(()=>fn(t+=250))
 })
 const url=new URL(process.env.GAME_URL||'http://localhost:5173/')
 const state=()=>page.evaluate(()=>localStorage['vesper-watch-v1'])
 for(const [i,film] of ['seal','send'].entries()){
  url.searchParams.set('film',film)
  await page.goto(url.href)
  const before=await state()
  await dismiss(page)
  await dismiss(page)
  const title=i?/veu de tornada/i:/quatre llums/i
  await page.waitForSelector('#outro')
  assert.match(await page.innerText('#transit'),title)
  if(process.env.SHOTS){
   await page.waitForTimeout(2800)
   await page.screenshot({path:picture(film)})
  }
  assert.equal(await state(),before)
  assert(!await page.isVisible('#archive'))
  await page.evaluate(i=>localStorage['vesper-watch-v1']=JSON.stringify([5,0,0,[],[],false,false,0,false,false,[],i]),i)
  const saved=await state()
  url.searchParams.delete('film')
  await page.goto(url.href)
  await page.reload()
  await dismiss(page)
  await dismiss(page)
  await page.waitForSelector('#outro')
  assert.match(await page.innerText('#transit'),title)
  await page.tap('#archive')
  assert.match(await page.innerText('#panel'),i?/quarantena/:/Nadir/)
  assert.equal(await state(),saved)
  console.log(film,'preview, reload and journal passed')
 }
}finally{await browser.close()}
