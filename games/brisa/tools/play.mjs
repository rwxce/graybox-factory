import {dismiss,sail} from './voyage.mjs'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
// Without GAME_URL it builds the game and serves it itself.
let url = process.env.GAME_URL
if (!url) {
  const { execSync } = await import('node:child_process'), { preview } = await import('vite'), root = new URL('..', import.meta.url).pathname
  if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'inherit' })
  const server = await preview({ root, preview: { port: 0 }, logLevel: 'error' }); server.httpServer.unref(); url = server.resolvedUrls.local[0]
}
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({locale:'ca-ES',viewport:{width:1200,height:760}})
p.on('pageerror',console.error)
p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
try {
 p.setDefaultTimeout(45000)
 // The monster starts in a room drawn by chance, and this walk never hides: with some rooms it is caught, as anybody would be. These draws keep it away (2,800 walks simulated, none caught); its hunt is tested in hunt.mjs.
 await p.addInitScript(()=>{const chance=Math.random;Math.random=()=>.6+.35*chance()})
 await p.goto(url)
 await p.click('#resume')
 await p.locator('#task small').waitFor()
 await p.setViewportSize({width:390,height:700})
 await p.mouse.move(88,612);await p.mouse.down();await p.mouse.move(88,539)
 await p.waitForFunction(()=>Number(document.querySelector('#me').getAttribute('cy'))<4.2)
 await p.mouse.up()
 const move=async(x,z)=>{
  await p.evaluate(([x,z])=>new Promise((resolve,reject)=>{
   const start=performance.now()
   let held=''
   const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}))
   key('keydown','ShiftLeft')
   function frame(){
    if(performance.now()-start>160000||document.querySelector('#panel[open]'))return reject(new Error((document.querySelector('#panel[open]')?.innerText??'160 seconds')+' stopped it at '+document.querySelector('#me').outerHTML))
    const me=document.querySelector('#me')
    const dx=x-Number(me.getAttribute('cx')),dz=z-Number(me.getAttribute('cy'))
    const next=Math.abs(dx)>.22?(dx>0?'KeyD':'KeyA'):Math.abs(dz)>.22?(dz>0?'KeyS':'KeyW'):''
    if(held!==next){
     key('keyup',held)
     if(next)key('keydown',next)
     held=next
    }
    if(!next){key('keyup','ShiftLeft');resolve()}
    else requestAnimationFrame(frame)
   }
   frame()
  }),[x,z])
 }
 const paths=[
  [[0,4],[8,4],[8,-4],[6,-4]],
  [[8,-4],[8,20],[2,20],[2,26],[0,26]],
  [[2,26],[2,20],[8,20],[8,30],[4,30]],
  [[-6,30],[-6,20],[-10,20],[-10,-2]],
  [[-10,0],[2,0],[2,-12],[-8,-12]],
  [[6,-12]],
  [[2,-12],[2,-38],[0,-38]], []
 ]
 const solutions=[[0,4,1,5,2,3],[0,0,1,1,1,1,1,2,2,2],[0,2,3,3,3,4,6,7],[1,1,1,5,2,2,2,2],[2,0,3,1,0,2],[],[8,4,5,9,10,11,7,3],[2]]
 for(const [index,steps] of solutions.entries()){
  for(const [x,z] of paths[index]){
   await move(x,z)
   console.log('Reached',x,z)
  }
  if(index===7){
   await p.click('#kit')
   await p.evaluate(()=>{
    const button=document.querySelector('#kit')
    const watch=new MutationObserver(()=>{
     if(button.textContent==='Dispara'){
      watch.disconnect()
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF'}))
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyF'}))
      window.manualFire=true
     }
    })
    watch.observe(button,{childList:true})
   })
  }
  else if(!index)await p.click('#act')
  else await p.keyboard.press('e')
  await p.waitForSelector('.bz-console')
  await p.evaluate(steps=>{
   const buttons=document.querySelectorAll('.bz-work button')
   for(const i of steps)buttons[i].click()
   document.querySelectorAll('.bz-work input').forEach((input,i)=>{
    input.value=String(5-i);input.dispatchEvent(new Event('input'))
   })
  },steps)
  await p.waitForSelector('.bz-console',{state:'detached'})
  console.log('Mission',index+1,'passed')
  if(index===4){
    await move(-4,-12)
    await p.keyboard.press('e')
    await p.waitForSelector('#slats')
    for(const text of ['Passes a prop','Silenci']){
     await p.waitForFunction(t=>document.querySelector('#danger').textContent===t,text,{timeout:160000})
    }
    await p.keyboard.press('e')
    await p.waitForSelector('#slats',{state:'hidden'})
  }
  if(!index){
    await p.reload();await p.waitForSelector('#task small')
    await p.setViewportSize({width:640,height:400})
  }
 }
 await p.waitForFunction(()=>window.manualFire)
 await dismiss(p)
 await move(2,-38)
 await move(2,-48)
 await sail(p)
 await p.click('#archive')
 await p.waitForSelector('#panel[open]')
} finally {await b.close()}
