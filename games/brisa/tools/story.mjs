import {dismiss,sail} from './voyage.mjs'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,200))})
 page.setDefaultTimeout(75000)
 const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:picture('br-'+n)})}
 await page.addInitScript(()=>localStorage.setItem('brisa-pulse-v2',sessionStorage.test||'[0,8,20,[],[]]'))
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.waitForSelector('#focus')
 await page.waitForTimeout(1000)
 await shot('body')
 await page.tap('#focus')
 assert.match(await page.innerText('#panel'),/Biel/)
 assert.doesNotMatch(await page.innerText('#panel'),/Penso|Va morir/)
 await shot('panel')
 await page.tap('#resume')
 await page.waitForFunction(()=>document.querySelector('#dialogue span').textContent.includes('Va morir'))
 await shot('dialogue')
 while(await page.isVisible('#dialogue'))await page.tap('#dialogue')
 await page.tap('#map')
 await page.tap('#journal')
 assert.match(await page.innerText('#panel'),/Cossos 1\/3/)
 console.log('Body, inner voice and journal passed')
 for(const [save,id,who] of [
  ['[0,-8,0,[],[]]','#focus','Ada'],
  ['[3,0,-38,[],[0,1,2]]','#inspect','Ona'],
  ['[0,-2,10,[],[]]','#focus','Ona']
 ]){
  await page.evaluate(data=>sessionStorage.test=data,save)
  await page.reload()
  await page.tap(id)
  assert((await page.innerText('#panel')).includes(who))
  await page.tap('#resume')
 }
 console.log('Other bodies, console overlap and note passed')
 await page.evaluate(()=>sessionStorage.test='[3,0,-38,[0,1,2,3,4,5,6],[0,1,2],true,false,-1,false,true]')
 await page.reload()
 await page.waitForSelector('#kit.ready')
 await shot('aim')
 await page.waitForFunction(()=>document.querySelector('#kit').textContent.includes('Descàrrega'))
 await shot('bolt')
 await dismiss(page)
 await page.waitForSelector('#task')
 assert.match(await page.innerText('#task'),/Lumen/)
 await page.evaluate(()=>sessionStorage.test='[4,2,-48,[0,1,2,3,4,5,6],[0,1,2],true,true]')
 await page.reload()
 await sail(page)
 await page.tap('#archive')
 assert.match(await page.innerText('#panel'),/setena veu/)
 assert.deepEqual(errors,[])
 console.log('Automatic shot, impact and complete archive ending passed')
}finally{await browser.close()}
