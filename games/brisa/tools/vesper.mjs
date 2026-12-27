import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {dismiss} from './voyage.mjs'
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 page.on('pageerror',e=>console.log('Error',e.message.slice(0,200)))
 page.setDefaultTimeout(20000)
 await page.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  let t=performance.now()
  window.requestAnimationFrame=fn=>raf(()=>fn(t+=250))
  if(!localStorage.getItem('brisa-pulse-v2'))localStorage.setItem('brisa-pulse-v2','[5,2,-48,[0],[0,1,2],true,true]')
 })
 const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:picture('ves-'+n)})}
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.tap('#transfer')
 await page.waitForSelector('#transit')
 assert.equal(await page.innerText('#transit'),'BRISA → VESPER')
 if(process.env.SHOTS){await page.waitForTimeout(900);await shot('boarding')}
 await page.waitForSelector('body.vesper',{state:'attached'})
 await dismiss(page)
 await page.waitForSelector('#task')
 await shot('start')
 const state=()=>page.evaluate(()=>JSON.parse(localStorage['vesper-watch-v1']))
 async function move(x,z){
  await page.evaluate(([x,z])=>{
   const data=JSON.parse(localStorage['vesper-watch-v1']||'[0,0,10,[],[]]')
   data[1]=x;data[2]=z
   sessionStorage.test=JSON.stringify(data)
  },[x,z])
  await page.reload()
  await page.waitForSelector('#task')
 }
 await page.addInitScript(()=>{
  if(sessionStorage.test){
   localStorage.setItem('vesper-watch-v1',sessionStorage.test)
   delete sessionStorage.test
  }
 })
 await move(10,10)
 await page.waitForFunction(()=>+document.querySelector('#me').getAttribute('cx')===9)
 assert.equal(+await page.getAttribute('#me','cy'),9)
 for(const [stage,[x,z,id]] of [
  [2,14,0],[12,-2,4],[-2,-14,1],[-12,2,6]
 ].entries()){
  await move(x,z)
  await shot('clue'+stage)
  await page.tap('#act')
  await page.waitForSelector('.evidence')
  await page.tap('#resume')
  await dismiss(page)
  assert((await state())[3].includes(id))
  await move(x,z)
  await page.waitForSelector('#filed')
  assert.match(await page.innerText('#filed'),id<4?/Nota recollida/:/Cos inspeccionat/)
  assert(!await page.isVisible('#inspect'))
  if(await page.isVisible('#act'))assert.match(await page.innerText('#act'),/Interactua|Llegeix|Amaga/)
  if(stage!==1){assert.equal((await state())[0],stage+1);continue}
  await move(12,0)
  await page.tap('#act')
  await page.waitForSelector('.bz-console')
  await shot('console'+stage)
  for(const i of [1,2,0])await page.locator('.bz-work button').nth(i).tap()
  await dismiss(page)
  assert.equal((await state())[0],stage+1)
  console.log('Vesper sector',stage+1,'passed')
 }
 await move(0,0)
 await page.tap('#act')
 const checkpoint=await state()
 for(const i of [0,1]){
  if(i){
   await page.evaluate(data=>sessionStorage.test=JSON.stringify(data),checkpoint)
   const url=new URL(process.env.GAME_URL||'http://localhost:5173/')
   url.searchParams.set('chapter','1')
   await page.goto(url.href)
   await page.tap('#transfer')
   await page.waitForSelector('body.vesper',{state:'attached'})
   await page.tap('#act')
  }
  await page.tap('[data-decision="'+i+'"]')
  await page.waitForSelector("#dialogue")
  for(let n=0;n<10&&await page.isVisible("body.vesper #dialogue");n++)await page.keyboard.press("Enter")
  await page.waitForSelector('body.vesper #dialogue',{state:'hidden'})
  await page.waitForSelector('#transit')
  assert.equal(await page.innerText('#transit'),'VESPER → BRISA')
  if(process.env.SHOTS){await page.waitForTimeout(1100);await shot('crossing')}
  await page.waitForURL(/debrief=1/,{timeout:90000})
  await page.waitForSelector('body:not(.vesper) #dialogue')
  await dismiss(page)
  assert.equal((await state())[11],i)
  assert.equal((await state())[0],5)
  assert(!await page.isVisible('#danger'))
  await page.waitForSelector('#transit')
  await page.waitForSelector('#dialogue',{timeout:150000})
  await dismiss(page)
  await page.tap('#archive')
  assert.match(await page.innerText('#panel'),/galàxies/)
  assert.match(await page.innerText('#panel'),i?/quarantena/:/Nadir/)
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['brisa-pulse-v2'])[3]),[0])
 }
 console.log('Ending and return passed')
}finally{await browser.close()}
