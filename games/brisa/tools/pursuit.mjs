import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca-ES',viewport:{width:1040,height:650}})
 page.setDefaultTimeout(30000)
 await page.addInitScript(()=>localStorage.setItem('brisa-pulse-v2',JSON.stringify([1,8,26,[0]])))
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.waitForSelector('#danger:visible')
 assert.equal(await page.innerText('#danger'),'Et segueix')
 assert.equal(await page.locator('#pulse').count(),0)
 if(process.env.SHOT)await page.screenshot({path:process.env.SHOT})
 await page.keyboard.press('Space')
 assert.equal(await page.innerText('#danger'),'Et segueix')
 await page.waitForSelector('#panel[open]',{timeout:90000})
 assert.match(await page.innerText('#panel'),/atrapat/)
 const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('brisa-pulse-v2')))
 assert.deepEqual(checkpoint.slice(0,4),[1,4,30,[0]])
 await page.click('#resume')
 await page.click('#map')
 assert.match(await page.innerText('#panel'),/1\/4/)
 assert.match(await page.innerText('#task'),/02/)
 console.log('Chase without pulse, capture and checkpoint passed')
}finally{await browser.close()}
