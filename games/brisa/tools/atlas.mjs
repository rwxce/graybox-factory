import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:393,height:852}})
 const url=process.env.GAME_URL||'http://localhost:5173/'
 page.on('pageerror',e=>console.log(e.message.slice(0,160)))
 async function shot(id){
  if(process.env.SHOTS){await page.waitForTimeout(600);await page.screenshot({path:picture('mg-'+id),quality:90})}
 }
 await page.goto(url)
 await page.waitForSelector('.brief')
 await shot('manual')
 await page.tap('#resume')
 await page.waitForSelector('#route[points]:not([points=""])',{state:'attached'})
 assert.equal(await page.isVisible('#guide'),false)
 await page.tap('#task')
 await page.waitForSelector('#guide')
 await page.tap('#map')
 await shot('map')
 const before=await page.innerText('.legend p')
 assert.equal(await page.locator('#extras rect').count(),1)
 await page.tap('#resume')
 await page.keyboard.down('a')
 await page.waitForSelector('#focus')
 await page.keyboard.up('a')
 await shot('note')
 await page.tap('#focus')
 assert.match(await page.innerText('#panel'),/Càpsula/)
 await page.tap('#resume')
 await page.waitForSelector('#dialogue')
 while(await page.isVisible('#dialogue'))await page.tap('#dialogue')
 assert.equal(await page.locator('#extras rect').count(),0)
 await page.keyboard.down('d')
 await page.waitForFunction(()=>Number(document.querySelector('#me').getAttribute('cx'))>-.25)
 await page.keyboard.up('d')
 await page.keyboard.down('w')
 await page.waitForFunction(()=>Number(document.querySelector('#me').getAttribute('cy'))<4)
 await page.keyboard.up('w')
 await page.keyboard.press('m')
 const after=await page.innerText('.legend p')
 assert.notEqual(after,before)
 await page.reload()
 await page.tap('#map')
 assert.equal(await page.innerText('.legend p'),after)
 await page.setViewportSize({width:844,height:390})
 await shot('mapWide')
 await page.tap('#journal')
 assert.match(await page.innerText('#panel'),/Càpsula/)
 console.log(before,after,'progress and journal verified')
}finally{await b.close()}
