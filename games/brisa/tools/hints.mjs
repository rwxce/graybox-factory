import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:360,height:640}})
 page.setDefaultTimeout(110000)
 await page.goto(process.env.GAME_URL||'http://localhost:5173/')
 await page.tap('#resume')
 await page.waitForSelector('#kit')
 assert.equal(await page.isVisible('#guide'),false)
 await page.tap('#task')
 await page.waitForSelector('#guide')
 await page.waitForSelector('#guide',{state:'hidden'})
 console.log('Requested hint expired')
 await page.keyboard.down('s')
 await page.waitForSelector('#guide')
 await page.keyboard.up('s')
 console.log('No progress hint passed')
}finally{await browser.close()}
