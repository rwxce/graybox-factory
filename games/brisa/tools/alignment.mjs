import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
import {picture} from './shots.mjs'
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
 const page=await b.newPage({locale:'ca',isMobile:true,hasTouch:true,viewport:{width:393,height:852}})
 const url=process.env.GAME_URL||'http://localhost:5173/'
 async function shot(id){
  if(process.env.SHOTS){await page.waitForTimeout(500);await page.screenshot({path:picture('mg-'+id),quality:90})}
 }
 await page.goto(url)
 await page.waitForSelector('.brief')
 await shot('manual')
 await page.tap('#resume')
 await page.waitForSelector('#route[points]:not([points=""])',{state:'attached'})
 assert.equal(await page.isVisible('#guide'),false)
 await page.tap('#task')
 await page.waitForSelector('#guide')
 await shot('guide')
 await page.addInitScript(()=>{
  if(sessionStorage.seed)localStorage.setItem('brisa-pulse-v2',sessionStorage.seed)
 })
 for(const chart of [false,true]){
  await page.evaluate(data=>sessionStorage.setItem('seed',JSON.stringify(data)),chart?[3,0,-38,[],[0,1,2],true,true]:[0,6,-4,[]])
  // Seed the next station after the outgoing page saves.
  await page.reload()
  await page.waitForSelector('#focus')
  assert.equal(await page.isVisible('#guide'),false)
  await shot(chart?'bridge':'focus')
  await page.tap('#act')
  const board=chart?'.bz-chart':'.sockets'
  await page.waitForSelector(board)
  for(const i of chart?[8,4,5,9,10,11,7]:[0,4,1,5])await page.locator(board+' button').nth(i).tap()
  for(const [width,height] of [[393,852],[844,390],[320,640],[1024,700]]){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(300)
   const errors=await page.evaluate(chart=>{
    const board=document.querySelector(chart?'.bz-chart':'.sockets')
    const buttons=board.querySelectorAll('button')
    const svg=board.querySelector('svg')
    const errors=[]
    function compare(i,pt,side){
     const b=buttons[i].getBoundingClientRect(),p=pt.matrixTransform(svg.getScreenCTM())
     errors.push(Math.hypot(p.x-(b.left+b.width*(1+side)/2),p.y-(b.top+b.height/2)))
    }
    if(chart)[12,8,4,5,9,10,11,7].forEach((i,k)=>compare(i,svg.querySelector('polyline').points.getItem(k),0))
    else svg.querySelectorAll('path').forEach((path,i)=>{
     compare(i,path.getPointAtLength(0),1)
     compare(i+4,path.getPointAtLength(path.getTotalLength()),-1)
    })
    return errors
   },chart)
   console.log(board,width,Math.max(...errors),'px')
   assert(errors.length&&Math.max(...errors)<1)
   await shot(board.slice(1)+width)
  }
  await page.tap('.bz-close')
  await page.setViewportSize({width:393,height:852})
 }
}finally{await b.close()}
