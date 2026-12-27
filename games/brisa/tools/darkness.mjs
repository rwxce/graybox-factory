import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'

const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try {
 for(const [stage,reduced] of [[0,false],[1,false],[1,true]]){
  const page=await browser.newPage({locale:'ca',hasTouch:true,viewport:{width:390,height:780},reducedMotion:reduced?'reduce':'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text())})
  await page.addInitScript(stage=>{
    localStorage.setItem('brisa-pulse-v2',stage?'[1,-10,20,[],[0,1]]':'[0,8,11,[],[0,1]]')
    window.cut=false
    new MutationObserver(()=>{if(document.body?.classList.contains('visor'))window.cut=true})
     .observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
  },stage)
  await page.goto(process.env.GAME_URL||'http://localhost:5173/')
  await page.tap('#pause')
  assert.equal(await page.isChecked('#gentle'),reduced)
  await page.tap('#resume')
  await page.keyboard.down(stage?'w':'s')
  await page.waitForFunction(stage=>{const z=Number(document.querySelector('#me').getAttribute('cy'));return stage?z<14:z>16.3},stage)
  await page.keyboard.up(stage?'w':'s')
  assert.equal(await page.evaluate(()=>window.cut),stage===1&&!reduced)
  assert.deepEqual(errors,[])
  console.log(!stage?'Safe opening':reduced?'Reduced motion':'Visor encounter','passed')
  await page.close()
 }
}finally{await browser.close()}
