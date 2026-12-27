import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:393,height:692}})
 await page.addInitScript(()=>localStorage.setItem('brisa-pulse-v2',JSON.stringify([0,...JSON.parse(sessionStorage.place||'[0,26]'),[],[0,1]])))
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 for(const [i,[x,z,axis,sign]] of [[0,26,0,1],[1.55,26,1,-1],[2,20,0,1],[8,20,1,1],[7.54,30.53,0,-1],[8,31.8,0,-1],[4,30,0,0]].entries()){
  if(i){
   await page.evaluate(place=>sessionStorage.place=JSON.stringify(place),[x,z])
   await page.reload()
  }
  await page.waitForSelector('#kit')
  assert.equal(await page.isVisible('#guide'),false)
  await page.tap('#task')
  await page.waitForSelector(sign?'#guide':'#act')
  if(process.env.SHOTS)await page.screenshot({path:picture('route'+i),quality:90})
  if(!sign){assert.equal(await page.isVisible('#guide'),false);break}
  const delta=await page.evaluate(()=>{
   if(document.querySelectorAll('#guide path').length!==1)throw Error('Expected one marker')
   const m=new DOMMatrix(getComputedStyle(document.querySelector('#guide svg')).transform)
   return [-m.c,-m.d]
  })
  console.log(x,z,delta)
  assert(delta[axis]*sign>.6)
 }
}finally{await browser.close()}
