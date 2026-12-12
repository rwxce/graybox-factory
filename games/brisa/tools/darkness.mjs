import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
 for(const reduced of [false,true]){
  const page=await browser.newPage({locale:'ca',hasTouch:true,viewport:{width:390,height:780},reducedMotion:reduced?'reduce':'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.text().includes('Shader Error'))errors.push(m.text())})
  await page.addInitScript(()=>{
    localStorage.setItem('brisa-pulse-v2','[0,8,11,[]]')
    window.cut=false
    new MutationObserver(()=>{if(document.body?.classList.contains('visor'))window.cut=true})
     .observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
  })
  await page.goto(process.env.GAME_URL||'http://localhost:5173/')
  await page.tap('#pause')
  assert.equal(await page.isChecked('#gentle'),reduced)
  await page.tap('#resume')
  await page.keyboard.down('s')
  await page.waitForFunction(()=>Number(document.querySelector('#me').getAttribute('cy'))>16.3)
  await page.keyboard.up('s')
  assert.equal(await page.evaluate(()=>window.cut),!reduced)
  assert.deepEqual(errors,[])
  console.log(reduced?'Reduced motion':'Visor encounter','passed')
  await page.close()
 }
}finally{await browser.close()}
