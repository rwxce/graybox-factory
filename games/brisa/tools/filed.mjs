import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {dismiss} from './voyage.mjs'
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 for(const [x,z,id,label] of [[-2,10,0,'Nota recollida'],[8,20,4,'Cos inspeccionat']]){
  const page=await b.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
  await page.addInitScript(data=>{
   if(!localStorage['brisa-pulse-v2'])localStorage['brisa-pulse-v2']=JSON.stringify(data)
  },[0,x,z,[],[]])
  await page.goto(process.env.GAME_URL||'http://localhost:5173/')
  await page.tap('#act')
  await page.tap('#resume')
  await dismiss(page)
  for(const reload of [false,true]){
   if(reload)await page.reload()
   await page.waitForSelector('#filed')
   assert((await page.innerText('#filed')).includes(label))
   assert(!await page.isVisible('#focus'))
   assert(!await page.isVisible('#act'))
   await page.keyboard.press('e')
   assert(!await page.isVisible('#panel'))
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['brisa-pulse-v2'])[3]),[id])
  }
  await page.tap('#map')
  await page.tap('#journal')
  assert.equal(await page.locator('.evidence').count(),1)
  await page.close()
  console.log(label,'passed')
 }
}finally{await b.close()}
