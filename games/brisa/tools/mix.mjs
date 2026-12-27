import {createServer} from 'vite'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5188}})
await server.listen()
const browser=await quiet(chromium).launch()
try{
 const page=await browser.newPage()
 await page.route('**/mix.html',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}))
 await page.goto(server.resolvedUrls.local[0]+'mix.html')
 const result=await page.evaluate(async()=>{
  const {wake,mute,impact,ping,dialogueTick}=await import('/src/echo.ts')
  const ctx=new OfflineAudioContext(2,48000*3,48000)
  window.AudioContext=function(){return ctx}
  wake()
  let clicks=0
  const source=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{clicks++;return source()}
  dialogueTick()
  if(clicks!==1)throw Error('Missing dialogue sound')
  const at=async(t,fn)=>{await ctx.suspend(t);fn();await ctx.resume()}
  const events=[at(.5,()=>{mute(true);dialogueTick();if(clicks!==1)throw Error("Muted dialogue sound")}),at(1,()=>mute(false)),at(2,()=>{
   impact()
   for(let i=0;i<8;i++)ping(690,.4,.18,43)
  })]
  const buffer=await ctx.startRendering()
  await Promise.all(events)
  const data=buffer.getChannelData(0)
  const rms=t=>Math.sqrt(data.slice(t,t+9600).reduce((sum,x)=>sum+x*x,0)/9600)
  return {ambient:rms(9600),muted:rms(36000),restored:rms(67200),peak:data.reduce((a,x)=>Math.max(a,Math.abs(x)),0)}
 })
 console.log(result)
 assert(result.ambient>.05&&result.restored>.05&&result.muted<.0002)
 assert(result.peak>.7&&result.peak<.95)
 // Render the creature alone, excluding the ship's continuous hum.
 const levels=await page.evaluate(async()=>{
  const {wake,hunterSounds}=await import('/src/echo.ts?isolated')
  const ctx=new OfflineAudioContext(2,48000*7,48000)
  window.AudioContext=function(){return ctx}
  const oscillator=ctx.createOscillator.bind(ctx)
  ctx.createOscillator=()=>{
   const node=oscillator()
   node.start=()=>{}
   return node
  }
  wake()
  ctx.createOscillator=oscillator
  const sounds=hunterSounds()
  const at=async(t,distance,travel)=>{await ctx.suspend(t);sounds.reset();sounds.update(.03,distance,0,travel);await ctx.resume()}
  const events=[at(.1,16,1),at(1.1,9,0),at(2.1,5,0),at(3.1,1,0),at(4.1,9,1),at(5.1,5,1),at(6.1,1,1)]
  const data=(await ctx.startRendering()).getChannelData(0)
  await Promise.all(events)
  return events.map((_,i)=>Math.sqrt(data.slice(i*48000,(i+1)*48000).reduce((a,v)=>a+v*v,0)/48000))
 })
 console.log('Creature RMS',levels)
 assert.equal(levels[0],0)
 assert.deepEqual(levels.slice(1,4),[0,0,0])
 assert(levels[4]>0&&levels[4]<levels[5]&&levels[5]<levels[6])
 for(let i=1;i<=3;i++)assert(levels[i+3]>levels[i])
}finally{await browser.close();await server.close()}
