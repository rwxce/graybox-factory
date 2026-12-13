import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {dismiss} from './voyage.mjs'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 page.on('pageerror',e=>console.log('Error',e.message.slice(0,200)))
 page.setDefaultTimeout(20000)
 await page.addInitScript(()=>{
  if(!localStorage.getItem('brisa-pulse-v2'))localStorage.setItem('brisa-pulse-v2','[5,2,-48,[0],[0,1,2],true,true]')
 })
 const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:'/tmp/ves-'+n+'.jpg'})}
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.tap('#transfer')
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
 for(const [stage,[x,z,id,u,v,solution]] of [
  [2,14,0,0,12,[0,2,3,3,3,4,6,7]],
  [12,-2,4,12,0,[1,2,0]],
  [-2,-14,1,0,-12,[]],
  [-12,2,6,-12,0,[0,5,1,3,2,4]]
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
  await move(u,v)
  await page.tap('#act')
  await page.waitForSelector('.bz-console')
  await shot('console'+stage)
  await page.evaluate(steps=>{
   const buttons=document.querySelectorAll('.bz-work button')
   for(const i of steps)buttons[i].click()
   document.querySelectorAll('.bz-work input').forEach((input,i)=>{
    input.value=String(5-i);input.dispatchEvent(new Event('input'))
   })
  },solution)
  await dismiss(page)
  assert.equal((await state())[0],stage+1)
  console.log('Vesper sector',stage+1,'passed')
 }
 await move(0,0)
 await page.tap('#act')
 const checkpoint=await state()
 await page.tap('[data-decision="0"]')
 await dismiss(page)
 await page.waitForSelector('#transfer')
 assert.equal((await state())[0],5)
 assert.equal((await state())[11],0)
 await page.evaluate(data=>sessionStorage.test=JSON.stringify(data),checkpoint)
 await page.reload()
 await page.tap('#act')
 await page.tap('[data-decision="1"]')
 await dismiss(page)
 await page.waitForSelector('#transfer')
 assert.equal((await state())[11],1)
 assert.equal((await state())[0],5)
 await page.tap('#transfer')
 await page.waitForSelector('body:not(.vesper) #transfer')
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['brisa-pulse-v2'])[3]),[0])
 console.log('Ending and return passed')
}finally{await browser.close()}
