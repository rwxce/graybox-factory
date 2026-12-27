import {createServer} from 'vite'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const server=await createServer({server:{host:'127.0.0.1',port:5193}})
await server.listen()
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
 page.on('pageerror',err=>console.error(err.message.slice(0,120)))
 page.setDefaultTimeout(12000)
 let attempts=0,release
 const delay=new Promise(resolve=>{release=resolve})
 await page.route('**/pilot.glb',async route=>{
  if(++attempts===1)return route.abort()
  await delay
  await route.continue()
 })
 await page.goto(server.resolvedUrls.local[0]+'?chapter=1&debrief=1',{waitUntil:'commit'})
 await page.tap('#boot button')
 await page.waitForSelector('#boot button',{state:'detached'})
 assert(!await page.isVisible('#hud'))
 assert(!await page.isVisible('#dialogue'))
 release()
 await page.waitForSelector('#dialogue')
 assert.equal(attempts,2)
 assert.equal(await page.locator('#boot').count(),0)
 assert.match(await page.getAttribute('#dialogue','aria-label'),/Escaneig net/)
 console.log('Debrief waits for pilot geometry after failed and delayed loads')
 if(process.env.GAME_URL){
  const url=new URL(process.env.GAME_URL)
  for(const chapter of [1,2]){
   url.searchParams.set('chapter',chapter)
   if(chapter===1)url.searchParams.set('debrief','1')
   else url.searchParams.delete('debrief')
   await page.goto(url.href)
   await page.waitForSelector('#dialogue')
   await page.waitForSelector('#dialogue[data-typing="false"]')
   if(process.env.SHOTS)await page.screenshot({path:picture('pilot-ready-'+chapter)})
   console.log(await page.getAttribute('#dialogue','aria-label'))
  }
 }
}finally{await browser.close();await server.close()}
