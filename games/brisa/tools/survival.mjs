import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
const url=process.env.GAME_URL||'http://localhost:5173/'
const page=await b.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:390,height:780}})
page.on('pageerror',console.error)
page.setDefaultTimeout(45000)
try{
 await page.goto(url)
 await page.tap('#resume')
 async function start(data){
  await page.evaluate(d=>sessionStorage.setItem('testSave',JSON.stringify(d)),data)
  await page.reload()
  await page.waitForSelector('#kit')
 }
 await page.addInitScript(()=>{
  if(sessionStorage.testSave){localStorage.setItem('brisa-pulse-v2',sessionStorage.testSave);sessionStorage.removeItem('testSave')}
 })
 await start([1,8,18,[]])
 await page.tap('#act')
 await page.waitForSelector('#slats')
 if(process.env.SHOTS)await page.screenshot({path:picture('locker')})
 await page.keyboard.down('s');await page.waitForTimeout(1400);await page.keyboard.up('s')
 assert.equal(await page.getAttribute('#me','cy'),'18')
 await page.reload();await page.waitForSelector('#slats')
 await page.tap('#act');await page.waitForSelector('#slats',{state:'hidden'})
 console.log('Locker entry, movement lock, save and exit passed')
 for(const [i,[x,z,steps]] of [[6,-4,[0,4,1,5,2,3]],[0,26,[0,0,1,1,1,1,1,2,2,2]],[-8,-12,[2,0,3,1,0,2]],[0,-38,[2]]].entries()){
  await start([i===3?3:i===2?2:0,x,z,[],[0,1,2].slice(0,i),false,false,-1,false,i===3])
  await page.tap(i===3?'#kit':'#act')
  await page.waitForSelector('.bz-console')
  if(process.env.SHOTS)await page.screenshot({path:picture('console'+i)})
  for(const n of steps)await page.locator('.bz-work button').nth(n).tap()
  await page.waitForSelector('.bz-console',{state:'detached'})
  const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('brisa-pulse-v2')))
  assert.equal(result[4].length,Math.min(i+1,3))
  assert.equal(result[5],i===3)
  console.log('Panel',i+1,'passed')
 }
 await start([3,0,-38,[],[0,1,2],true,false,-1,false,true])
 const control=await page.waitForSelector('#kit.ready')
 const box=await control.boundingBox()
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
 await page.waitForSelector('#dialogue')
 await page.reload()
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('brisa-pulse-v2')).slice(5,7)),[true,true])
 console.log('NOVA and permanent defeat passed')
}finally{await b.close()}
