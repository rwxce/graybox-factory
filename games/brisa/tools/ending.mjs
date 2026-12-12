import {chromium} from 'playwright'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',hasTouch:true,isMobile:true,viewport:{width:390,height:780},reducedMotion:process.env.REDUCED?'reduce':'no-preference'})
 page.setDefaultTimeout(60000)
 page.on('pageerror',e=>console.error(e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(-300))})
 await page.addInitScript(()=>localStorage.setItem('brisa-pulse-v2','[3,0,-38,[],[0,1,2],true,true]'))
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.tap('#act')
 await page.waitForSelector('.bz-console')
 await page.evaluate(()=>{
  const buttons=document.querySelectorAll('.bz-work button')
  for(const i of [8,4,5,9,10,11,7,3])buttons[i].click()
 })
 await page.waitForSelector('#outro')
 for(const [width,height] of [[390,780],[940,600],[844,390]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(600)
  if(process.env.SHOTS)await page.screenshot({path:'/tmp/final-'+width+'.jpg',quality:90})
 }
 await page.tap('#continue')
 await page.waitForSelector('#panel[open]')
 await page.click('#panel button:first-of-type')
 await page.waitForSelector('#outro')
 await page.keyboard.press('Enter')
 await page.waitForSelector('#panel[open]')
 console.log('Exterior reveal, replay and return passed')
}finally{await browser.close()}
