// Exercise the actual input path, without the story autopilot, at the first weather reading.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { createServer } from 'vite'
const server=await createServer({server:{port:0},logLevel:'error'})
await server.listen()
const browser=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({locale:'ca-ES',viewport:{width:960,height:540}})
  await page.goto(server.resolvedUrls.local[0]+'?panel=0')
  await page.waitForFunction(()=>window.__game?.state.ready)
  await page.evaluate(async()=>{
    const m=await import('/src/game.ts')
    const {G,placePlayer,use,step}=m
    window.stationTest=m
    G.running=true; G.paused=true; G.torchOn=true
    document.querySelector('#title').hidden=true
    placePlayer([.75,1.25],Math.PI)
    G.pitch=-.35
    window.read=use('station'); window.read.next()
    for(let i=0;i<5;i++)step(1/30)
  })
  const advance=frames=>page.evaluate(n=>{
    const {G,step}=window.stationTest
    for(let i=0;i<n;i++)step(1/30)
    return {target:G.target,x:G.pos.x,z:G.pos.z,guide:document.getElementById('route').textContent}
  },frames)
  const walk=async(frames,yaw,pitch=0)=>{
    await page.evaluate(([yaw,pitch])=>{
      const g=window.__game
      g.setInput({lookX:g.G.yaw-yaw,lookY:g.G.pitch-pitch})
    },[yaw,pitch])
    await page.keyboard.down('w')
    const position=await advance(Math.round(frames*1.65/await page.evaluate(()=>window.__game.tune.walkSpeed)))
    await page.keyboard.up('w')
    return position
  }
  assert.equal((await advance(1)).target,'door')
  await page.keyboard.press('e');await advance(42)
  assert.ok((await walk(53,Math.PI)).z>3.9)
  const next=await walk(251,2.406)
  assert.match(next.guide,/Estació exterior/)
  assert.equal(next.target,'station')
  await page.keyboard.press('e');await advance(75)
  assert.ok(await page.evaluate(()=>window.read.next().done))
  await page.evaluate(()=>{window.read=window.stationTest.use('book');window.read.next()})
  assert.match((await advance(2)).guide,/Torna a la cabana/)
  const back=await walk(251,2.406-Math.PI)
  assert.ok(Math.abs(back.x-.75)<.15)
  assert.ok((await walk(52,0)).z<1.6)
  assert.equal((await walk(12,1.99,-.48)).target,'book')
  await page.keyboard.press('e');await advance(60)
  assert.ok(await page.evaluate(()=>window.read.next().done))
  console.log('Cabin → weather station → logbook passed')
  // At 22:30 the mug is on the sill, within reach from either side of the chair.
  for(const seated of [true,false]){
    await page.evaluate(seated=>{
      const {G,world,setMode,placePlayer,use}=window.stationTest
      world.placeCup(true)
      setMode(seated?'seated':'walk',0)
      if(!seated){placePlayer([-.95,1.1],Math.PI+.12);G.pitch=-.4}
      window.read=use('cup');window.read.next()
    },seated)
    const mug=await advance(5)
    assert.equal(mug.target,'cup')
    assert.match(mug.guide,/Agafa la tassa/)
    assert.doesNotMatch(mug.guide,/4 m/)
    await page.keyboard.press('e');await advance(32)
    assert.equal(await page.evaluate(()=>{
      const {G,render,world}=window.stationTest
      render()
      return G.action?.id==='cup'&&!world.cup.visible
    }),true)
    await advance(40)
    assert.ok(await page.evaluate(()=>{
      const {render,world}=window.stationTest
      render()
      return window.read.next().done && world.cup.visible
    }))
  }
  console.log('Window mug pickup passed while seated and standing')
  await page.evaluate(()=>{
    const {G,setMode,tuneIn}=window.stationTest
    G.radio.on=true;G.power=true;setMode('seated',0)
    window.call=tuneIn(2);window.call.next()
  })
  const press=async()=>{await page.keyboard.press('e');await advance(36)}
  const mode=()=>page.evaluate(()=>window.stationTest.G.mode)
  await press()
  assert.equal(await mode(),'down')
  await press()
  await page.keyboard.down('w');await advance(1);await page.keyboard.up('w')
  assert.equal(await mode(),'walk')
  assert.equal((await advance(30)).target,'radio')
  await press()
  assert.equal(await mode(),'seated')
  await press()
  assert.equal(await mode(),'down')
  assert.ok(await page.evaluate(()=>{
    const {G,step}=window.stationTest
    for(let i=0;i<120;i++){
      const hint=document.querySelector('#route').textContent
      window.__game.setInput({mx:hint.startsWith('←')?-1:hint.startsWith('→')?1:0})
      step(1/30)
      if(window.call.next().done)return true
    }
  }))
  console.log('Radio → stand → sit → tune passed')
  const gains=await page.evaluate(async()=>{
    const {sound}=window.stationTest
    sound.start();await sound.ctx.resume()
    const base={desk:true,deskSignal:0,hand:true,handSignal:.7,tuning:false,receiving:false,inside:true,humNear:1,outside:.2,whisper:0,engine:0}
    const probe=async(tuning)=>{
      for(let i=0;i<24;i++)sound.update(.02,{...base,tuning})
      await new Promise(resolve=>setTimeout(resolve,620))
      return [sound.deskStatic.gain.value,sound.handStatic.gain.value,sound.hum.gain.value]
    }
    return [await probe(false),await probe(true),await probe(false)]
  })
  console.log('Static and generator gains',gains)
  assert.ok(gains[0][0]===0&&gains[1][0]>.01&&gains[2][0]<.00001&&gains.every(g=>g[1]===0&&g[2]>.03))
}finally{
  await browser.close()
  await server.close()
}
