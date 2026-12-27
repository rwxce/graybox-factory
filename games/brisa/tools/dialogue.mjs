import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import strings from '../src/strings.json' with {type:'json'}
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 page.on('pageerror',e=>console.error(e.message.slice(0,200)))
 await page.addInitScript(()=>{
  localStorage.setItem('make-games-ai:lang',sessionStorage.lang||'ca')
  localStorage.setItem('brisa-pulse-v2',sessionStorage.test||'[0,6,2,[],[]]')
 })
 const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:picture('memory-'+n)})}
 for(const [width,height,lang,save,index,tiles] of [
  [390,780,'ca',[0,6,2,[],[]],3,6],
  [320,568,'es',[0,8,20,[],[0,1]],4,20],
  [844,390,'en',[2,-8,0,[],[0,1,2]],5,9]
 ]){
  await page.setViewportSize({width,height})
  if(index===3)await page.goto(process.env.GAME_URL||'http://localhost:5173/')
  else{
   await page.evaluate(([save,lang])=>{sessionStorage.test=JSON.stringify(save);sessionStorage.lang=lang},[save,lang])
   await page.reload()
  }
  await page.waitForSelector('#focus')
  assert.equal((await page.getAttribute('#destination path','d')).split('M').length-1,tiles)
  assert.equal(await page.locator('#destination circle').count(),0)
  await shot('map'+width)
  await page.tap('#focus')
  assert.equal(await page.isVisible('#dialogue'),false)
  assert.equal(await page.textContent('#dialogue b'),'Evan Ward')
  assert(!(await page.innerText('#panel')).includes(strings[lang].thoughts[index]))
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['brisa-pulse-v2'])[3]),[])
  await page.tap('#resume')
  await page.waitForSelector('#dialogue')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['brisa-pulse-v2'])[3]),[index])
  assert(await page.locator('#dialogue img').evaluate(img=>img.naturalWidth>0))
  await page.waitForFunction(()=>document.querySelector('#dialogue span').textContent.length>=2)
  assert.equal(await page.getAttribute('#dialogue','data-typing'),'true')
  const pages=[]
  while(await page.isVisible('#dialogue')){
   assert(pages.length<8)
   if(lang==='ca')await page.waitForSelector('#dialogue[data-typing=false]')
   else if(lang==='en')await page.keyboard.press('Enter')
   else await page.touchscreen.tap(22,55)
   assert.equal(await page.getAttribute('#dialogue','data-typing'),'false')
   await shot('bar'+width)
   pages.push(await page.textContent('#dialogue span'))
   assert(await page.locator('#dialogue span').evaluate(e=>e.scrollHeight<=e.clientHeight+1))
   if(lang==='en')await page.keyboard.press('Enter')
   else if(lang==='ca')await page.mouse.click(24,40)
   else await page.touchscreen.tap(width-30,44)
  }
  assert.equal(pages.join(' '),strings[lang].thoughts[index].replaceAll('\n',' '))
  if(width===320)assert(pages.length>1)
  console.log(lang,width,pages.length,'pages and',tiles,'highlighted cells')
 }
}finally{await browser.close()}
