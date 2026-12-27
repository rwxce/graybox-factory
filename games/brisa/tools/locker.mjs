import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 page.on('pageerror',e=>console.log(e.message.slice(0,200)))
 await page.addInitScript(()=>localStorage.setItem('brisa-pulse-v2','[1,8,18,[],[0,1]]'))
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.tap('#act')
 await page.waitForSelector('#slats')
 for(let i=0;i<9;i++){
  await page.evaluate(()=>new Promise(r=>{let n=9;function loop(){if(!--n)r();else requestAnimationFrame(loop)}loop()}))
  if(process.env.SHOTS)await page.screenshot({path:picture('grille'+i)})
  assert.equal(await page.isVisible('#panel'),false)
 }
 await page.tap('#act')
 await page.waitForSelector('#slats',{state:'hidden'})
 console.log('Search, concealment and exit passed')
}finally{await b.close()}
