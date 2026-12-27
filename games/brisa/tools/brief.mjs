import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 for(const [width,height,locale] of [[390,780,'ca'],[844,390,'es'],[1024,768,'en'],[1280,720,'ca'],[320,568,'ca']]){
  const p=await browser.newPage({locale,hasTouch:true,viewport:{width,height}})
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>console.error(e.message.slice(0,120)))
  await p.goto(process.env.GAME_URL||'http://localhost:5173/')
  await p.waitForSelector('.brief')
  for(let i=0;i<6;i++){
   if(i!==1)await p.waitForFunction(()=>document.querySelector('.demo video').currentTime>.08)
   else await p.waitForSelector('.demoMap .targetRoom path')
   if(process.env.SHOTS&&(width===390||i===1||i===5)){
    if(i===1)await p.waitForTimeout(1700)
    await p.screenshot({path:picture('brief-'+width+'-'+i)})
   }
   const overflow=await p.locator('#panel').evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight])
   assert(overflow.every(v=>v<=1),[width,i,overflow].join(' '))
   await p.tap('#nextStep')
  }
  await p.waitForSelector('#task')
  await p.tap('#pause')
  await p.locator('#panel button').nth(1).tap()
  await p.waitForSelector('.brief')
  await p.tap('#resume')
  await p.waitForSelector('#task')
  console.log(locale,width,'guide completed, reopened and skipped')
  await p.close()
 }
}finally{await browser.close()}
