// Films the game again for the briefing and the website, frame by frame on a made-up clock, so a slow
// computer gives the same clips. Needs ffmpeg and a running `npm run dev` (or GAME_URL).
// Usage: node tools/clips.mjs [move guide note hide part orbit cover]
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import {scratch} from '../../../skills/make-game/template/dev/scratch.mjs'

const here=path=>fileURLToPath(new URL(path,import.meta.url))
const url=process.env.GAME_URL||'http://localhost:5173/'
// stage, position, parts held, seconds before filming, and what happens at each second.
const clips={
 move:{save:[0,0,10,[],[]],keys:[[0,'down','KeyW'],[3.6,'up','KeyW']]},
 guide:{save:[0,0,10,[],[]],keys:[[0,'down','KeyW'],[.9,'up','KeyW'],[1,'click','#task']],show:'#guide'},
 note:{save:[0,0,10,[],[]],keys:[[0,'down','KeyA'],[.9,'up','KeyA']],show:'#focus'},
 hide:{save:[0,7.4,18,[],[]],keys:[[0,'down','KeyD'],[.7,'up','KeyD'],[1.9,'press','KeyE']],show:'#focus,#slats'},
 part:{save:[0,8,-2,[],[]],keys:[[0,'down','KeyW'],[1.6,'up','KeyW']],show:'#focus'},
 orbit:{query:'?film=vesper',seconds:8,fps:14,size:[1080,720],out:here('../../../site/public/games/orbit')},
 cover:{save:[3,2,-19,[],[0,1,2]],keys:[[0,'down','KeyW'],[.2,'up','KeyW']],seconds:1.75,fps:4,size:[1040,650],hud:true,out:here('../../../site/public/games/brisa')}
}
const wanted=process.argv.slice(2),work=scratch('brisa-clips')
const browser=await quiet(chromium).launch({args:process.platform==='darwin'?['--use-angle=metal']:['--enable-unsafe-swiftshader']})
try{
 for(const [name,clip] of Object.entries(clips)){
  if(wanted.length&&!wanted.includes(name))continue
  const {save,query='',keys=[],show,hud,seconds=4,fps=10,size=[512,384],out=here('../src/brief/'+name)}=clip
  const page=await browser.newPage({locale:'en-US',viewport:{width:size[0],height:size[1]}})
  page.on('pageerror',e=>{throw e})
  await page.addInitScript(save=>{
   if(save)localStorage.setItem('brisa-pulse-v2',JSON.stringify(save))
   let clock=1000,queue=[]
   performance.now=()=>clock
   window.requestAnimationFrame=f=>queue.push(f)
   window.advance=ms=>{for(let t=0;t<ms;t+=1000/60){clock+=1000/60;const now=queue;queue=[];now.forEach(f=>f(clock))}}
  },save)
  await page.goto(url+query)
  await page.waitForSelector('#boot',{state:'detached'})
  if(!hud)await page.addStyleTag({content:`body>*:not(canvas):not(#hud):not(#slats),#hud>*{visibility:hidden!important}${show??'#none'}{visibility:visible!important}`})
  if(!query)await page.evaluate(()=>advance(600))
  const folder=join(work,name)
  mkdirSync(folder)
  const todo=[...keys]
  for(let i=0;i<seconds*fps;i++){
   while(todo.length&&todo[0][0]<=i/fps){
    const [,type,target]=todo.shift()
    if(type==='click')await page.evaluate(s=>document.querySelector(s).click(),target)
    else if(type==='press')await page.keyboard.press(target)
    else await page.keyboard[type](target)
   }
   await page.evaluate(ms=>advance(ms),1000/fps)
   writeFileSync(join(folder,String(i).padStart(3,'0')+'.png'),await page.screenshot())
  }
  await page.close()
  const ffmpeg=(...args)=>execFileSync('ffmpeg',['-v','error','-y',...args])
  if(name!=='cover')ffmpeg('-framerate',String(fps),'-i',join(folder,'%03d.png'),'-c:v','libx264','-preset','veryslow','-crf',name==='orbit'?'25':'27','-pix_fmt','yuv420p','-movflags','+faststart','-an',out+'.mp4')
  // The still stands in for the clip when motion is reduced, so it shows the end of the action.
  ffmpeg('-i',join(folder,String(Math.floor(seconds*fps*.9)).padStart(3,'0')+'.png'),'-q:v','4',out+'.jpg')
  console.log(name)
 }
}finally{await browser.close()}
