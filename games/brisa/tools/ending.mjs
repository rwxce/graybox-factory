import {sail,encounter} from './voyage.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',hasTouch:true,isMobile:true,viewport:{width:390,height:780},reducedMotion:process.env.REDUCED?'reduce':'no-preference'})
 page.setDefaultTimeout(60000)
 page.on('pageerror',e=>console.error(e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-300))})
 await page.addInitScript(()=>localStorage.setItem('brisa-pulse-v2','[4,2,-48,[],[0,1,2],true,true]'))
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.waitForSelector('#act')
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/helm.jpg'})
 await sail(page,1)
 for(const [width,height] of [[390,780],[940,600],[844,390]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(600)
  if(process.env.SHOTS)await page.screenshot({path:'/tmp/final-'+width+'.jpg',quality:90})
 }
 await page.tap('#continue')
 await page.waitForSelector('#panel[open]')
 await page.click('#panel button:first-of-type')
 await encounter(page)
 await page.keyboard.press('Enter')
 await page.waitForSelector('#panel[open]')
 console.log('Exterior reveal, replay and return passed')
}finally{await browser.close()}
