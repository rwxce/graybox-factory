import {createFright} from './fright'
import {night} from './night'
import {copy,setupHUD} from './language'
import {lockers,caches,isStair} from './decks'
import {createHunter} from './hunter'
import {approach,fitsDoors} from './decks'
import {cell,chart,colors as stationColors,height,records as locations,route,stations,valid} from './decks'
import {echo,mute,ping,wake} from './echo'
import {jump} from './finale'
let flight:ReturnType<typeof jump>|undefined
import './style.css'
import * as T from 'three'
import {buildShip} from './ship'
import {createPilot} from './pilot'
import {puzzle} from './puzzles'

setupHUD()
const names=copy.rooms,signals=copy.signals
const records=locations.map((point,i)=>({...point,title:copy.notes[2*i],text:copy.notes[2*i+1]}))
const el=(id:string)=>document.getElementById(id)!
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,520)
const renderer=new T.WebGLRenderer({canvas:el('world'),antialias:true})
renderer.shadowMap.enabled=!matchMedia('(pointer:coarse)').matches
renderer.shadowMap.type=T.PCFShadowMap
scene.background=new T.Color('#080e29')
const sun=new T.DirectionalLight(0xabc6bd,.19)
sun.position.set(8,33,12)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:.1,far:80})
sun.shadow.mapSize.set(1024,1024)
sun.shadow.normalBias=.025
scene.add(sun,new T.HemisphereLight(0x89b3ac,0x615654,.22))
const stars=new T.BufferGeometry()
const points=Array.from({length:12000},(_,i)=>i%3===1?-6-Math.random()*25:Math.random()*110-55)
stars.setAttribute('position',new T.Float32BufferAttribute(points,3))
scene.add(new T.Points(stars,new T.PointsMaterial({color:0xb6daff,size:.068})))
const tick=buildShip(scene), pilot=createPilot(),pos=pilot.root.position
scene.add(pilot.root)
pos.set(0,0,10)
const hunter=createHunter(scene)
const fright=createFright(scene,renderer)
const renderNight=night(renderer,camera,scene,pilot.root)
const parts=new Set<number>()
let armed=false,dead=false,hidden=false,locker=-1,cache=-1,track=-1
let pace=0
function cover(value:boolean){
 hidden=value;hunter.hide(value);release();pace=0
 pilot.root.visible=!hidden
 el('slats').hidden=!hidden
 document.body.classList.toggle('covered',hidden)
 if(hidden)el('radio').hidden=true
 ping(value?167:90,.3,.055,value?54:188)
}
function updateMap(){
 el('extras').innerHTML=lockers.map(([x,z])=>'<path stroke="#79ffb8" stroke-width=".58" d="M'+(x-.77)+' '+(z-1)+'v2m.77 -2v2m.77 -2v2"/>').join('')+
 caches.map(([x,z],i)=>parts.has(i)?'':'<path fill="#ffc365" d="M'+x+' '+(z-1.6)+'l1.5 1.6 -1.5 1.6 -1.5 -1.6Z"/>').join('')
 previousStage=-1
}
function kit(){
 if(busy||panel.open||flight||hidden||fright.active)return
 if(dead){log();return}
 if(armed){
  if(hunter.defeat()){
    dead=true;save();message(copy.dead)
  }else message(copy.armed)
  return
 }
 if(parts.size===3){extra(7);return}
 show('NOVA · '+parts.size+'/3','<p>'+copy.helpKit+'</p>',copy.track)
 el('resume').onclick=()=>{track=-1;updateMap();panel.close()}
 caches.forEach((_,i)=>{
   const b=document.createElement('button')
   b.disabled=parts.has(i)
   b.textContent=(b.disabled?'✓ ':'◇ ')+['B','C','A'][i]+' / '+names[15+i]
   b.onclick=()=>{track=i;updateMap();panel.close()}
   panel.insertBefore(b,el('resume'))
 })
}
function extra(i:number){
 busy=true;release();el('hud').hidden=true
 function close(){busy=false;el('hud').hidden=false}
 puzzle(i,()=>{
  close()
  if(i===7){armed=true;message(copy.armed)}
  else{parts.add(i-4);track=-1;message(parts.size===3?copy.build:copy.collected+' · '+parts.size+'/3')}
  updateMap();save();tone(583,.48)
 },close)
}
el('kit').onclick=kit
const atmosphere=echo(scene,pilot.root)
el('plan').innerHTML=chart()
addEventListener('pointerdown',wake)
addEventListener('keydown',wake)
const found=new Set<number>()
let note=-1,timer=0
function message(text?:string){
 if(stage>=4){el('radio').hidden=true;return}
 el('radio').textContent=text??(dead?copy.dead:signals[stage])
 el('radio').hidden=false
 clearTimeout(timer)
 timer=window.setTimeout(()=>el('radio').hidden=true,6200)
}
const resize=()=>{
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2300000/(innerWidth*innerHeight))))
  renderer.setSize(innerWidth,innerHeight,false)
}
resize()
addEventListener('resize',resize)
const labels=copy.tasks
const colors=[...stationColors,'#65ffda']
const panel=el('panel') as HTMLDialogElement
const done=new Set<number>()
let stage=0,busy=false,near=false,muted=false
function tone(f:number,d=.16){wake();ping(f,d)}
function soundIcon(){
 el('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="'+(muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8M19 5q7 7 0 14')+'"/></svg>'
}
soundIcon()
el('sound').onclick=()=>{muted=!muted;mute(muted);soundIcon();tone(440)}
const keys=new Set<string>()
let vx=0,vz=0,pointer=-1
function release(){
 keys.clear();vx=vz=0;pointer=-1
 stick.style.transform=''
}
const stick=el('stick').firstElementChild as HTMLElement
const drag=(e:PointerEvent)=>{
 if(pointer!==e.pointerId)return
 const r=el('stick').getBoundingClientRect()
 const x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
 const radius=r.width*.31,scale=Math.max(radius,Math.hypot(x,z))
 vx=x/scale;vz=z/scale
 stick.style.transform='translate('+vx*radius+'px,'+vz*radius+'px)'
}
el('stick').onpointerdown=e=>{
 if(pointer!==-1)return
 pointer=e.pointerId;el('stick').setPointerCapture(pointer);drag(e)
}
el('stick').onpointermove=drag
el('stick').onlostpointercapture=release
addEventListener('blur',release)
function refresh(){
 stage=done.size
 hunter.reset(stage,pos,dead)
 document.body.style.setProperty('--accent',colors[stage])
 el('task').innerHTML='<small>'+(stage===4?'4 / 4 · '+copy.idle:copy.mission+' 0'+(stage+1)+' / 04 · '+names[stage])+'</small>'+labels[stage]+'<span>'+stations.map((_,i)=>'<i style="background:'+(i<stage?'#65ffda':i===stage?colors[i]:'#334359')+'"></i>').join('')+'</span>'
 el('dots').innerHTML=stations.map(([x,z],i)=>'<circle cx="'+x+'" cy="'+z+'" r="'+(i===stage?2.3:1.55)+'" fill="'+(done.has(i)?'#65ffda':colors[i])+'" opacity="'+(i>stage?.45:1)+'"/>').join('')
}
function show(title:string,body:string,action:string,extra=false){
 release()
 panel.innerHTML='<small>BRISA / '+copy.title.toUpperCase()+'</small><h1>'+title+'</h1>'+body+'<button id="resume">'+action+'</button>'+(extra?'<button id="restart">'+copy.restart+'</button>':'')
 el('resume').onclick=()=>panel.close()
 if(extra)el('restart').onclick=()=>{
  show(copy.again,'<p>'+copy.warning+'</p>',copy.cancel)
  const b=document.createElement('button');b.textContent=copy.reset;panel.append(b)
  b.onclick=()=>{fright.reset();cover(false);parts.clear();armed=dead=false;track=-1;updateMap();done.clear();found.clear();pos.set(0,0,10);refresh();save();message();panel.close()}
 }
 panel.showModal()
}
function log(){
 const map=el('map').innerHTML.replace(/id="[^"]+"/g,'')
 const ending=dead?copy.victory:found.size===4?copy.secret:copy.ending
 const intro=stage===4?ending:copy.guide
 show(stage===4?copy.title:copy.log,map+'<p>'+intro+'</p>'+stations.map((_,i)=>'<section style="color:'+colors[i]+'">'+(done.has(i)?'✓ ':['C · ','B · ','A · ','A · '][i])+labels[i]+'</section>').join('')+'<p>'+copy.logs+' · '+found.size+'/4</p>'+[...found].map(i=>'<details><summary>'+records[i].title+'</summary><p>'+records[i].text+'</p></details>').join(''),copy.next,true)
 if(stage===4){
  const replay=document.createElement('button')
  replay.textContent=copy.againFilm;replay.onclick=startFlight
  panel.insertBefore(replay,el('resume'))
 }
}
function startFlight(){
 panel.close();release()
 el('hud').hidden=true
 el('continue').textContent=copy.next
 flight=jump(scene,camera,pos)
}
function endFlight(){
 if(!flight||el('outro').hidden)return
 flight.dispose();flight=undefined
 el('outro').hidden=true;el('hud').hidden=false;log()
}
el('continue').onclick=endFlight
el('map').onclick=el('task').onclick=log
function pause(){
 show(copy.paused,'<p>'+copy.help+'</p><label class="gentle"><input type="checkbox" id="gentle"> '+copy.gentle+'</label>',copy.resume,true)
 const option=el('gentle') as HTMLInputElement
 option.checked=fright.gentle;option.disabled=fright.forced
 option.onchange=fright.toggle
}
el('pause').onclick=pause
function interact(){
 if(fright.active||busy||panel.open||flight)return
 if(hidden){cover(false);save();return}
 if(!near&&cache>=0){extra(4+cache);return}
 if(!near&&locker>=0){cover(true);save();return}
 if(note>=0&&!near){
  found.add(note);save();ping(690,.4,.06,230)
  show(records[note].title,'<p>'+records[note].text+'</p>',copy.save);return
 }
 if(!near||stage>=4)return
 busy=true;release();tone(330);el('hud').hidden=true
 function close(){busy=false;el('hud').hidden=false}
 puzzle(stage,()=>{
  close();done.add(stage);refresh();save();message()
  ;[392,494,587,784].forEach((n,i)=>setTimeout(()=>tone(n,.45),120*i))
  if(stage===4)startFlight()
 },close)
}
el('act').onclick=interact
addEventListener('keydown',e=>{
 if(flight&&!e.repeat&&['Enter','KeyE','Space'].includes(e.code)){e.preventDefault();endFlight();return}
 if(flight||busy||panel.open||e.repeat||fright.active)return
 keys.add(e.code)
 if(e.code==='KeyF')kit()
 if(e.code==='KeyE')interact()
 if(e.code==='KeyM')log()
 if(e.code==='Escape'){e.preventDefault();pause()}
})
addEventListener('keyup',e=>keys.delete(e.code))
let previousCell:ReturnType<typeof cell>,previousStage=-1
const slot='brisa-pulse-v2'
function save(){try{localStorage.setItem(slot,JSON.stringify([stage,pos.x,pos.z,[...found],[...parts],armed,dead,track,hidden]))}catch{}}
try{
 const [n,x,z,notes,items,built,killed,dest,inside]=JSON.parse(localStorage.getItem(slot)??'[]')
 if(Number.isInteger(n)&&n>=0&&n<=4&&valid(x,z)){
  for(let i=0;i<n;i++)done.add(i)
  for(const i of items??[])if(Number.isInteger(i)&&caches[i])parts.add(i)
  armed=parts.size===3&&built===true;dead=armed&&killed===true
  if(caches[dest]&&!parts.has(dest))track=dest
  hidden=inside===true&&lockers.some(([u,v])=>Math.hypot(u-x,v-z)<2.5)
  pos.set(x,height(x,z),z);for(const i of notes??[])if(records[i])found.add(i)
 }
}catch{}
approach(1,[pos]);refresh();updateMap();message();if(hidden)cover(true)
addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{release();save()})
const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
const target=new T.Vector3()
let path:ReturnType<typeof route>=[]
let tilt=0
let last=performance.now(),time=0
el('guide').innerHTML='<svg viewBox="0 0 36 36"><path d="M18 3 33 31 18 24 3 31Z"/></svg>'
function checkpoint(){
 const [cx,cz]=[[0,10],[4,30],[-10,-2],[6,-12]][stage]
 pos.set(cx,height(cx,cz),cz)
 hunter.reset(stage,pos,dead);save();near=false;note=-1
 ping(187,.81,.12,28)
 show(copy.caught,'<p>'+copy.caughtHelp+'</p>',copy.retry)
}
function frame(now:number){
 requestAnimationFrame(frame)
 const dt=Math.min(flight ? .25 : .06,(now-last)/1000);last=now
 if(fright.active){
   const result=fright.play(now)
   if(result==='playing')return
   if(result==='caught'){checkpoint();return}
 }
 if(busy||panel.open)return
 time+=dt
 if(flight){
  const arrived=flight.frame(dt)
  if(flight.reveal<1)renderNight(time,0,0,flight.reveal)
  else renderer.render(scene,camera)
  if(arrived&&el('outro').hidden){el('outro').hidden=false;tone(880,.85)}
  return
 }
 const dx=vx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
 const dz=vz+held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
 const mag=hidden?0:Math.hypot(dx,dz)
 const fast=pointer!==-1?mag>.84:held('ShiftLeft','ShiftRight')
 pace=T.MathUtils.damp(pace,mag>.05?(fast?3.54:2.33):0,5.5,dt)
 const speed=mag>.05?pace:0
 approach(dt,hunter.active?[pos,hunter.root.position]:[pos])
 const canWalk=(x:number,z:number)=>valid(x,z)&&fitsDoors(x,z)
 const step=dt*speed*(isStair(cell(pos.x,pos.z)!.id)?.64:1)/Math.max(1,mag)
 if(canWalk(pos.x+dx*step,pos.z))pos.x+=dx*step
 if(canWalk(pos.x,pos.z+dz*step))pos.z+=dz*step
 if(mag>.05){
  const diff=Math.atan2(dx,dz)-pilot.root.rotation.y
  pilot.root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-18*dt))
 }
 pos.y=height(pos.x,pos.z)
 if(hunter.step(dt,time,stage,pos,fright.gentle,pilot.root.rotation.y)){
   if(!fright.begin(now,true))checkpoint()
   return
 }
 const dip=Math.max(fright.corridor(time,pos,stage),atmosphere(time,stage,hidden))
 if(fright.ambush(now,stage,pos))return
 pilot.update(time,Math.min(mag,1)*speed/3.54);tick(time,done)
 const {x,z}=pos
 const zoom=T.MathUtils.clamp(.89/camera.aspect,1.02,1.33)
 const overhead=stations.some(([u,v])=>v>z&&Math.abs(x-u)<1.55&&v-z<3.8)?1:0
 tilt=T.MathUtils.damp(tilt,overhead,6,dt)
 camera.position.set(x,pos.y+(7.65+tilt*1.6)*zoom,z+(7.5-tilt*2.3)*zoom)
 camera.lookAt(x,pos.y+.74,z)
 const c=cell(x,z)!
 const name=hidden?copy.inside:(isStair(c.id)?'':c.y>0?'A / ':c.y<0?'C / ':'B / ')+names[c.id]
 if(el('room').textContent!==name)el('room').textContent=name
 el('me').setAttribute('cx',String(x));el('me').setAttribute('cy',String(z))
 near=false
 note=records.findIndex(r=>Math.hypot(r.x-x,r.z-z)<2.7)
 const range=(pair:number[])=>Math.hypot(pair[0]-x,pair[1]-z)
 const reachable=(pair:number[])=>range(pair)<2.45&&Math.abs(cell(pair[0],pair[1])!.y-pos.y)<.2&&cell(x+(pair[0]-x)/2,z+(pair[1]-z)/2)
 locker=lockers.findIndex(pair=>reachable(pair))
 cache=caches.findIndex((pair,i)=>!parts.has(i)&&reachable(pair))
 if(locker>=0&&cache>=0&&range(lockers[locker])<range(caches[cache]))cache=-1
 if(note>=0&&locker>=0&&Math.hypot(x-records[note].x,z-records[note].z)<range(lockers[locker]))locker=-1
 if(stage<4){
  const [u,v]=stations[stage]
  const goal=track>=0?caches[track]:stations[stage]
  near=Math.hypot(x-u,z-v)<3.05
  if(c!==previousCell||previousStage!==stage){
  previousCell=c;previousStage=stage
  path=track<0&&stage===1&&c.y===-3&&c.z>=18
    ?route(c,[-10,18]).slice(0,-1).concat(route(cell(-10,18)!,stations[stage]))
    :route(c,goal)
  el('route').setAttribute('points',path.map(n=>n.x+','+n.z).join(' '))
  }
  let next=path[1]??c
  for(let i=2;i<path.length&&i<4;i++){
    if(path[i].x!==c.x&&path[i].z!==c.z)break
    next=path[i]
  }
  const final=next.x===goal[0]&&next.z===goal[1]
  target.set(next.x,next.y+(final?2.9:.48),next.z).project(camera)
  let a=target.x*innerWidth/2,b=-target.y*innerHeight/2
  const factor=Math.max(1,Math.abs(a)/(innerWidth*.39),Math.abs(b)/(innerHeight*.245))
  const arrow=el('guide')
  arrow.style.left=innerWidth/2+a/factor+'px'
  arrow.style.top=innerHeight/2+b/factor+Math.sin(time*4)*3+'px'
  arrow.style.rotate=(factor>1||!final?Math.atan2(a,-b):Math.PI)+'rad'
 }else el('route').setAttribute('points','')
 el('guide').hidden=hidden||stage===4||(track===-1?near:cache===track)||(!el('danger').hidden&&hunter.root.position.distanceTo(pos)<4.5)
 const state=dead?'✓ NOVA':armed?(hunter.target?copy.fire:copy.ready):parts.size===3?copy.build:'◇ NOVA  '+parts.size+'/3'
 if(el('kit').textContent!==state)el('kit').textContent=state
 el('kit').classList.toggle('ready',armed&&!dead&&hunter.target)
 el('kit').hidden=hidden||stage===4
 el('act').hidden=!hidden&&!near&&note<0&&locker<0&&cache<0
 const action=hidden?copy.leave:near?copy.interact:cache>=0?copy.get:locker>=0?copy.hide:found.has(note)?copy.reread:copy.read
 if(el('act').textContent!==action)el('act').textContent=action
 el('keys').style.visibility=!el('act').hidden?'hidden':''
 renderNight(time,hunter.root.visible?1-T.MathUtils.smoothstep(hunter.root.position.distanceTo(pos),1,5):0,dip)
}
requestAnimationFrame(frame)
