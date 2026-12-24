import {decision,endingPreview,vesper,transfer,debrief,preview,guidePreview} from './chapter'
import {dialogue} from './dialogue'
import {nova} from './nova'
import {crew,remains} from './remains'
import {guidance} from './guidance'
import {createFright} from './fright'
import {night} from './night'
import {copy,story,setupHUD} from './language'
import {lockers,fronts,caches,isStair} from './decks'
import {createHunter} from './hunter'
import {approach,fitsDoors} from './decks'
import {cell,cells,chart,colors as stationColors,height,records as locations,directionsTo,stations,valid} from './decks'
import {echo,mute,ping,wake} from './echo'
import {worlds,globe} from './planets'
import {briefing} from './brief'
import {jump} from './finale'
import {secondFinger} from './hands'
const outcome=story.outcomes[decision??0]
let departing=debrief
let port=0,interrupted=false,closing=false
let flight:ReturnType<typeof jump>|undefined
import './style.css'
import * as T from 'three'
import {buildShip} from './ship'
import {dress} from './looks'
import {createPilot} from './pilot'
import {puzzle} from './puzzles'

setupHUD()
const names=copy.rooms,signals=copy.signals
const records=[...locations,...remains].map((point,i)=>({...point,title:copy.notes[2*i],text:copy.notes[2*i+1],thought:copy.thoughts[i],stamp:vesper?['02.10','02.18','02.21','01.53','02.24','02.26','02.29'][i]:['00.41','01.26','03.15','02.54','03.12','03.31','03.47'][i]}))
const el=(id:string)=>document.getElementById(id)!
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,520)
const renderer=new T.WebGLRenderer({canvas:el('world'),antialias:true})
renderer.shadowMap.enabled=!matchMedia('(pointer:coarse)').matches
renderer.shadowMap.type=T.PCFShadowMap
scene.background=new T.Color('#080e29')
const sun=new T.DirectionalLight(0xabc6bd,.19)
sun.position.set(8,33,12)
scene.add(sun,new T.HemisphereLight(0x89b3ac,0x615654,.22))
const stars=new T.BufferGeometry()
const points=Array.from({length:12000},(_,i)=>i%3===1?-6-Math.random()*25:Math.random()*110-55)
stars.setAttribute('position',new T.Float32BufferAttribute(points,3))
scene.add(new T.Points(stars,new T.PointsMaterial({color:0xb6daff,size:.068})))
// A dialogue pauses rendering, so even the first frame needs the finished suit.
async function loadPilot(){
 const boot=el('boot')
 for(;;){
  boot.textContent=(vesper?'VESPER':'BRISA')+' …'
  try{return await createPilot()}
  catch(error){
   console.warn('Pilot unavailable',error)
   boot.textContent=copy.suitError
   const retry=document.createElement('button')
   retry.textContent=copy.retry;boot.append(retry)
   await new Promise<void>(resolve=>{retry.onclick=()=>resolve()})
  }
 }
}
const loading=loadPilot()
const tick=buildShip(scene)
const pilot=await loading,pos=pilot.root.position
// Suits and creatures stand in the same light as the rooms.
const join=(o:T.Object3D)=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)dress(o.material)}
pilot.model.traverse(join)
const evidence=crew(scene,pilot.model)
el('boot').remove()
el('hud').hidden=false
scene.add(pilot.root)
pos.set(0,0,10)
const hunter=createHunter(scene)
hunter.root.traverse(join)
const novaRig=nova(scene,pilot.root)
const fright=createFright(scene,renderer)
const renderNight=night(renderer,camera,scene,pilot.root)
const parts=new Set<number>()
const explored=new Set<NonNullable<ReturnType<typeof cell>>>()
const floor=[...cells.values()]
// Old Vesper saves indexed seven square tiles per outer passage. Keep those
// indices readable after replacing each passage with four diagonal nodes.
const savedFloor=vesper?floor.flatMap(c=>c.id===14&&Math.abs(c.x)!==12?[c,c]:[c]):floor

function discover(){
 const here=cell(pos.x,pos.z)!
 const before=explored.size
 for(const c of floor){
  if(c.id!==here.id)continue
  if((c.id===8||c.id===14)&&Math.hypot(c.x-here.x,c.z-here.z)>3)continue
  explored.add(c)
 }
 if(explored.size!==before)drawPlan()
}
function drawPlan(){
 el('plan').innerHTML=chart(explored)
 const known=(x:number,z:number)=>explored.has(cell(x,z)!)
 el('extras').innerHTML=lockers.map(([x,z])=>!known(x,z)?'':'<path stroke="#81ffc4" stroke-width=".58" d="M'+(x-.77)+' '+(z-1)+'v2m.77 -2v2m.77 -2v2"/>').join('')+
 records.map(({x,z},i)=>!known(x,z)?'':found.has(i)?`<path d="M${x-.9} ${z}l.65 .68 1.22 -1.42" fill="none" stroke="#90c2af" stroke-width=".44"/>`:i>=4?`<circle cx="${x}" cy="${z}" r="1.1" fill="#ff8869"/>`:`<rect x="${x-.86}" y="${z-1.1}" width="1.72" height="2.2" fill="#ffe4ad" stroke="#382313" stroke-width=".26"/>`).join('')
}
let armed=false,dead=false,hidden=false,locker=-1,cache=-1,track=-1
let pace=0,finale=false,launch=0,restored=false
const grilleLight=new T.PointLight(0xffc7a6,0,5)
scene.add(grilleLight)
// The top-down model has cutaway walls. Close them from inside the cabinet.
const lining=new T.Group(),ceiling=new T.Group()
lining.add(ceiling)
scene.add(lining);lining.visible=false
const plate=new T.BoxGeometry(),steel=dress(new T.MeshStandardMaterial({color:0x4a4f58,roughness:.6}))
function liningPanel(x:number,y:number,z:number,w:number,h:number,d:number,parent: T.Group=lining){
 const panel=new T.Mesh(plate,steel);panel.scale.set(w,h,d);panel.position.set(x,y,z);parent.add(panel)
}
liningPanel(0,3.18,0,22,.12,22,ceiling)
for(let i=-8;i<=8;i+=2)liningPanel(0,3,i,22,.25,.25,ceiling)
for(const tile of floor)for(const [a,b] of [[2,0],[-2,0],[0,2],[0,-2]]){
 if(cell(tile.x+a,tile.z+b))continue
 liningPanel(tile.x+a/2,tile.y+1.66,tile.z+b/2,a?.16:2,3.3,b?.16:2)
}
const mist=new T.FogExp2(0x030304,.11)
let cabinet=0
function cover(value:boolean){
 hidden=value;release();pace=0
 if(value){
  cabinet=locker>=0?locker:lockers.findIndex(([x,z])=>Math.hypot(x-pos.x,z-pos.z)<2.5)
  const [u,v]=lockers[cabinet],[a,b]=fronts[cabinet]
  const x=u+2*a,z=v+2*b
  const exit=[[x+2*b,z-2*a],[x-2*b,z+2*a],[x+2*a,z+2*b]].find(([i,j])=>valid(i,j))
  hunter.hide(true,[x,z],exit)
  ceiling.position.set(u,pos.y,v)
  grilleLight.position.set(u+a*.86,pos.y+1.92,v+b*.86)
 }else hunter.hide(false)
 lining.visible=value
 grilleLight.intensity=value?9:0
 scene.fog=value?mist:null
 camera.fov=value?(camera.aspect<1?82:65):42;camera.updateProjectionMatrix()
 pilot.root.visible=!hidden
 el('slats').hidden=!hidden
 document.body.classList.toggle('covered',hidden)
 if(hidden)el('radio').hidden=true
 ping(value?167:90,.3,.055,value?54:188)
}
// Keep the mission card, map, action prompt and world pointer on one objective.
const clues=[0,4,1,6].map(i=>[records[i].x,records[i].z])
function needed(){
 const id=[0,4,1,6][stage]
 return vesper&&id!==undefined&&!found.has(id)?id:-1
}
function objective(){
 if(stage>=5||finale)return
 if(needed()>=0)return clues[stage]
 return track<0?stations[stage]:caches[track]
}
let bestDistance=Infinity, wandering=0, hint=0
function resetHint(){
 bestDistance=Infinity;wandering=hint=0
}
function destination(goal?:number[]){
 if(!goal)return ''
 const room=cell(goal[0],goal[1])!.id
 let fill='',edge=''
 for(const {x,z,id} of floor){
  if(id!==room)continue
  fill+='M'+(x-1)+' '+(z-1)+'h2v2h-2Z'
  for(const s of [-1,1]){
   if(cell(x+2*s,z)?.id!==room)edge+='M'+(x+s)+' '+(z-1)+'v2'
   if(cell(x,z+2*s)?.id!==room)edge+='M'+(x-1)+' '+(z+s)+'h2'
  }
 }
 return `<path fill="#f3a342" fill-opacity=".72" d="${fill}"/><path fill="none" stroke="#ffd28a" stroke-width=".34" stroke-linecap="square" d="${edge}"/>`
}
function updateMap(){
 resetHint()
 const order=vesper?[]:stage===0?[0,1]:stage===2?[2]:stage===3?[0,1,2]:[]
 track=order.find(i=>!parts.has(i))??-1
 const goal=objective()
 const room=track>=0?names[15+track]:names[stage===4?18:Math.min(3,stage)]
 const title=stage===5?copy.log:needed()>=0?(needed()<4?copy.read:copy.inspect)+' · '+records[needed()].title.split(' · ')[needed()<4?1:0]:finale?(armed?copy.kill:copy.build):track>=0?copy.part+' '+(parts.size+1)+'/3':labels[stage]
 const header=stage===5?copy.idle:copy.mission+' 0'+(stage+1)+' / 05 · '+room
 el('task').innerHTML='<small>'+header+'</small>'+title+'<span>'+stations.map((_,i)=>'<i style="background:'+(i<stage?'#65ffda':i===stage?'#ffc365':'#334359')+'"></i>').join('')+'</span>'
 drawPlan()
 el('destination').innerHTML=destination(goal)
 el('route').setAttribute('points','')
 previousStage=-1
}
function manual(reopen=false){
 release();briefing(panel,reopen,pos.x,pos.z)
}
function finish(){
 finale=false;done.add(3);stage=4;updateMap();save()
 launch=1.15;release()
}
function kit(){
 if(novaRig.firing||launch||busy||panel.open||flight||hidden||fright.active)return
 if(!finale){mapView();return}
 if(!armed){extra(7);return}
 if(hunter.target)novaRig.fire(hunter.root.position)
 else message(copy.armed)
}
function extra(i:number){
 busy=true;release();el('hud').hidden=true
 function close(){busy=false;el('hud').hidden=false}
 puzzle(i,()=>{
  close()
  if(i===7){armed=true;hunter.reset(stage,pos,false,true);message(copy.armed)}
  else{parts.add(i-4);message(copy.collected+' · '+parts.size+'/3')}
  updateMap();save();tone(583,.48)
 },close)
}
el('kit').onclick=kit
const atmosphere=echo(scene,pilot.root)

addEventListener('pointerdown',wake)
secondFinger()
addEventListener('keydown',wake,true)
const found=new Set<number>()
let note=-1,timer=0
function message(text?:string){
 if(stage>=5){el('radio').hidden=true;return}
 el('radio').textContent=text??(vesper?signals[stage]:stage===4?copy.tasks[4]:dead?copy.dead:signals[stage])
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
const colors=stationColors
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
 // Evidence may have been collected out of order. Only the medical timeline needs a console.
 if(vesper){
  if(found.has(0))done.add(0)
  if(done.has(1)&&found.has(1))done.add(2)
  if(done.has(2)&&found.has(6))done.add(3)
 }
 stage=done.size
 hunter.reset(stage,pos,dead||(finale&&!armed),finale)
 document.body.style.setProperty('--accent','#ffc365')
 updateMap()
}
function show(title:string,body:string,action:string,extra=false){
 release()
 panel.innerHTML='<small>'+(vesper?'VESPER':'BRISA')+' / '+copy.title.toUpperCase()+'</small><h1>'+title+'</h1>'+body+'<button id="resume">'+action+'</button>'+(extra?'<button id="restart">'+copy.restart+'</button>':'')
 el('resume').onclick=()=>panel.close()
 if(extra&&debrief){
  el('restart').onclick=restartStory
 }else if(extra)el('restart').onclick=()=>{
  show(copy.again,'<p>'+copy.warning+'</p>',copy.cancel)
  if(stage===5&&!vesper)el('resume').onclick=log
  const b=document.createElement('button');b.textContent=copy.reset;panel.append(b)
  b.onclick=()=>{fright.reset();cover(false);parts.clear();explored.clear();armed=dead=finale=false;launch=0;done.clear();found.clear();pos.set(0,0,10);refresh();save();message();panel.close();manual()}
 }
 panel.showModal()
}
function restartStory(){
 show(copy.again,'<p>'+copy.warning+'</p>',copy.cancel)
 const confirm=document.createElement('button')
 confirm.textContent=copy.reset;confirm.id='resetStory';panel.append(confirm)
 confirm.onclick=()=>{
  localStorage.removeItem('brisa-pulse-v2')
  localStorage.removeItem('vesper-watch-v1')
  const url=new URL(location.href)
  url.searchParams.delete('debrief');url.searchParams.set('chapter','1')
  location.replace(url)
 }
}
function recordPage(i:number){
 const r=records[i]
 return `<article class="evidence"><b>${r.stamp} UTC &nbsp; / &nbsp; ${i>=4?copy.inspect:copy.record}</b><p>${r.text}</p></article>`
}
function tally(){
 const n=[...found].filter(i=>i<4).length
 return n+'/4 · '+copy.bodies+' '+(found.size-n)+'/3'
}
function log(){
 const map=el('map').innerHTML.replace(/id="[^"]+"/g,'')
 const ending=debrief?outcome.title+'</p><p>'+outcome.log+'</p><p>'+story.home:vesper?story.ending[port]:found.size===records.length?copy.victory+'</p><p>'+copy.secret:copy.victory
 const transmissions='<details><summary>'+copy.comms+' · '+Math.min(stage+1,signals.length)+'/'+signals.length+'</summary>'+signals.slice(0,stage+1).map((text,i)=>'<p>0'+(i+1)+' / '+text+'</p>').join('')+'</details>'
 const intro=stage===5?ending:copy.guide+'</p><p>'+copy.act+'</p><p>'+copy.safety+'</p><p>'+(vesper?'':'NOVA · '+parts.size+'/3 — ')+copy.helpKit
 show(stage===5?copy.title:copy.log,map+'<p>'+intro+'</p>'+stations.map((_,i)=>'<section style="color:'+colors[i]+'">'+(done.has(i)?'✓ ':(vesper?'0'+(i+1)+' · ':['C · ','B · ','A · ','A · ','A · '][i]))+labels[i]+'</section>').join('')+transmissions+'<p>'+copy.logs+' · '+tally()+'</p>'+[...found].sort((a,b)=>records[a].stamp.localeCompare(records[b].stamp)).map(i=>'<details><summary>'+records[i].title+'</summary>'+recordPage(i)+'<p class="memory">Evan Ward · '+records[i].thought+'</p></details>').join(''),copy.next,true)
 if(debrief){el('resume').textContent=story.close;return}
 if(vesper)chapterButton()
 if(stage===5&&!vesper){
  const board=el('resume')
  board.id='transfer';board.textContent=story.board;board.onclick=switchShip
  if(flight)el('restart').remove()
  const replay=document.createElement('button');replay.id='replay'
  replay.textContent=copy.againFilm;replay.onclick=startFlight
  board.after(replay)
 }
}
function switchShip(){
 if(closing)return
 save();crossShips()
}
function crossShips(){
 closing=true
 panel.close();release();busy=true
 el('outro').hidden=el('hud').hidden=true
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){transfer(vesper&&stage===5);return}
 const fade=document.body.animate([{opacity:1},{opacity:0}],{duration:420,fill:'forwards'})
 fade.onfinish=()=>{
  flight?.dispose()
  interrupted=false
  flight=jump(scene,camera,pos,vesper?'return':'board')
  flight.frame(0)
  renderer.render(scene,camera)
  el('transit').hidden=false
  el('transit').textContent=vesper?'VESPER  →  BRISA':'BRISA  →  VESPER'
  fade.cancel()
  document.body.animate([{opacity:0},{opacity:1}],550)
  ping(96,3,.06,58)
 }
}
function chapterButton(){
 const b=document.createElement('button')
 b.id='transfer';b.textContent=vesper?story.returnShip:story.board;b.onclick=switchShip
 panel.insertBefore(b,el('resume'))
}
function startFlight(){
 panel.close();release()
 flight?.dispose()
 el('outro').hidden=true
 el('hud').hidden=true
 el('continue').textContent=endingPreview?outcome.title+' ↻':preview?copy.againFilm:debrief?copy.restart:story.board
 interrupted=false;flight=jump(scene,camera,pos,debrief?'home':'encounter')
 if(debrief)document.body.animate([{opacity:0},{opacity:1}],750)
 el('transit').hidden=false;el('transit').textContent=copy.course+'  /  LUMEN'
}
function endFlight(){
 if(!flight||el('outro').hidden)return
 // The journal overlays the encounter. Escape returns to the same shot.
 log()
}
panel.addEventListener('cancel',e=>{
 if(stage===5&&!vesper&&!debrief&&!flight){
  e.preventDefault()
  if(!el('transfer'))log()
 }
})
function continueFlight(){
 if(preview){location.reload();return}
 if(!debrief){switchShip();return}
 restartStory()
}
el('continue').onclick=continueFlight
const archive=document.createElement('button')
archive.textContent=copy.log;archive.id='archive';archive.onclick=endFlight
if(!preview)el('outro').prepend(archive)
function mapView(){
 const area=el('map').querySelector('svg')!.cloneNode(true) as SVGSVGElement
 area.setAttribute('viewBox',vesper?'-17 -17 34 34':'-19 -54 36 94')
 area.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'))
 const title=el('task').childNodes[1].textContent
 const summary=el('task').querySelector('small')!.textContent
 const legend=[['●',copy.here],['Ⅲ',copy.locker],['▤',copy.record],['●',copy.bodies],['▪',copy.unknown]]
 const key=legend.map(([symbol,name])=>`<div><b>${symbol}</b>${name}</div>`).join('')
 const percent=Math.round(explored.size/floor.length*100)
 show(copy.map,`<div class="atlas"><div class="blueprint">${area.outerHTML}</div><div class="legend"><small>${summary}</small><strong>${title}</strong>${key}<p>${copy.explored} · ${percent}%</p><button id="journal">${copy.log} · ${tally()}</button></div></div>`,copy.back)
 el('journal').onclick=()=>{panel.close();log()}
}
el('map').onclick=()=>{if(!launch&&!novaRig.firing)mapView()}
el('task').onclick=()=>{
 if(novaRig.firing||launch||hidden)return
 if(stage===5){log();return}
 if(finale){message(armed?copy.armed:copy.build);return}
 hint=7;wandering=0
}
function pause(){
 show(copy.paused,'<p>'+copy.help+'</p><label class="gentle"><input type="checkbox" id="gentle"> '+copy.gentle+'</label>',copy.resume,true)
 const option=el('gentle') as HTMLInputElement
 option.checked=fright.gentle;option.disabled=fright.forced
 option.onchange=fright.toggle
 const help=document.createElement('button')
 help.textContent=copy.manual
 help.onclick=()=>{panel.close();manual(true)}
 panel.insertBefore(help,el('restart'))
 if(vesper||stage===5)chapterButton()
}
el('pause').onclick=()=>{if(!launch&&!novaRig.firing)pause()}
let lines:{text:string,remote:boolean}[]=[]
const reflect=dialogue(()=>{
 if(lines.length){nextLine();return}
 release();busy=false
 if(departing){departing=false;startFlight();return}
 if(flight){
  if(debrief){
   flight.resolve(decision===1)
   el('transit').textContent=story.end+'  /  '+outcome.title
  }
  el('outro').hidden=false;return
 }
 el('hud').hidden=false
 if(closing)crossShips()
})
function nextLine(){
 const line=lines.shift()!
 if(debrief&&decision===1&&lines.length===1)flight?.resolve(true)
 reflect(line.text,line.remote)
}
function say(text:string,contact:typeof outcome.contact=[]){
 busy=true;release();el('radio').hidden=true;el('hud').hidden=true
 lines=text.split('\n').map(text=>({text,remote:false})).concat(contact)
 nextLine()
}
function readRecord(i:number){
 if(found.has(i))return
 ping(i>=4?119:690,.4,.06,i>=4?47:230)
 show(records[i].title,recordPage(i),copy.save)
 el('resume').onclick=()=>{
  found.add(i);note=-1
  if(vesper&&[0,1,6].includes(i))refresh()
  else updateMap()
  save()
  panel.close();say(records[i].thought)
 }
}
const inspect=el('inspect')
inspect.setAttribute('aria-label',copy.inspect)
inspect.onclick=()=>{
 if(!novaRig.firing&&!launch&&!busy&&!panel.open&&!flight&&!hidden&&!fright.active&&note>=4)readRecord(note)
}
function selectPlanet(){
 const cards=worlds.map((name,i)=>`<button data-world="${name}" aria-pressed="false">
  <div class="orb"><canvas aria-hidden="true"></canvas></div>${name}
  ${name==='Lumen'?'<small>'+copy.homeLabel+'</small>':''}</button>`).join('')
 show(copy.select,`<div class="worlds">${cards}</div>
  <div class="pilotComment"><b>Evan Ward</b><div role="status">${copy.chartHint}</div></div>
  <button id="depart" disabled>${copy.confirm}</button>`,copy.back)
 const depart=el('depart') as HTMLButtonElement
 const options=panel.querySelectorAll<HTMLButtonElement>('[data-world]')
 const comment=panel.querySelector<HTMLElement>('.pilotComment [role=status]')!
 options.forEach((b,i)=>{
  globe(b.querySelector('canvas')!,i)
  b.onclick=()=>{
   depart.disabled=worlds[i]!=='Lumen'
   options.forEach(o=>o.setAttribute('aria-pressed',String(o===b)))
   comment.textContent=copy.worlds[i]
   tone(310+i*38)
  }
 })
 depart.onclick=()=>{
  done.add(4);refresh();save();startFlight()
 }
}
function finalReport(){
 show(story.report,'<p>'+records[6].text+'</p><p>'+story.dilemma+'</p>'+story.ending.map((_,i)=>`<button data-decision="${i}">${i?story.send:story.seal}</button>`).join(''),copy.back)
 panel.querySelectorAll<HTMLButtonElement>('[data-decision]').forEach((b,i)=>b.onclick=()=>{
  panel.close();port=i;done.add(4);refresh();save();closing=true
  ping(i?340:133,1,.08,i?1100:35)
  say(story.ending[i])
 })
}
function interact(){
 if(novaRig.firing||launch||fright.active||busy||panel.open||flight)return
 if(hidden){cover(false);save();return}
 if(finale&&!armed){kit();return}
 if(!near&&cache>=0){extra(4+cache);return}
 if(!near&&locker>=0){cover(true);save();return}
 if(note>=0&&!near){
  readRecord(note);return
 }
 if(!near||stage>=5)return
 if(stage===4){if(vesper)finalReport();else selectPlanet();return}
 busy=true;release();tone(330);el('hud').hidden=true
 function close(){busy=false;el('hud').hidden=false}
 puzzle(stage,()=>{
  close()
  if(!vesper&&stage===3&&!dead){
   finale=true;refresh();save();message(armed?copy.armed:copy.build)
  }else{
   done.add(stage);refresh();save()
   if(vesper)say(signals[stage]);else message()
  }
  ;[392,494,587,784].forEach((n,i)=>setTimeout(()=>tone(n,.45),120*i))

 },close)
}
el('act').onclick=el('focus').onclick=interact
addEventListener('keydown',e=>{
 if(panel.open&&el('journal')&&e.code==='KeyM'&&!e.repeat){panel.close();return}
 if(panel.open)return
 if(flight&&!e.repeat&&['Enter','KeyE','Space'].includes(e.code)){e.preventDefault();if(!el('outro').hidden)continueFlight();return}
 if(novaRig.firing||launch||flight||busy||panel.open||e.repeat||fright.active)return
 keys.add(e.code)
 if(e.code==='KeyF')kit()
 if(e.code==='KeyE')interact()
 if(e.code==='KeyM')mapView()
 if(e.code==='Escape'){e.preventDefault();pause()}
})
addEventListener('keyup',e=>keys.delete(e.code))
let previousCell:ReturnType<typeof cell>,previousStage=-1
const slot=vesper?'vesper-watch-v1':'brisa-pulse-v2'
function save(){if(guidePreview||preview||debrief)return;try{localStorage.setItem(slot,JSON.stringify([stage,pos.x,pos.z,[...found],[...parts],armed,dead,track,hidden,finale,[...explored].map(c=>savedFloor.indexOf(c)),port]))}catch{}}
try{
 const [n,oldX,oldZ,notes,items,built,killed,,inside,pending,seen,landing]=guidePreview?[]:JSON.parse(localStorage.getItem(slot)??'[]')
 let x=oldX,z=oldZ
 // Move saves inside a newly installed locker to its clear front tile.
 const [lx,lz]=lockers.at(-1)!,[ax,az]=fronts.at(-1)!
 if(Math.abs(x-lx)<1.4&&Math.abs(z-lz)<1.4&&!valid(x,z)){
  x=lx+2*ax;z=lz+2*az
 }
 if(vesper&&Math.min(Math.abs(x),Math.abs(z))>=5&&!valid(x,z)){
  const u=Math.max(6,Math.min(12,(18+Math.abs(x)-Math.abs(z))/2))
  x=Math.sign(x)*u;z=Math.sign(z)*(18-u)
 }
 if(Number.isInteger(n)&&n>=0&&n<=5&&valid(x,z)){
  for(let i=0;i<n;i++)done.add(i)
  for(const i of items??[])if(Number.isInteger(i)&&caches[i])parts.add(i)
  armed=parts.size===3&&built===true;dead=armed&&killed===true
  if(Array.isArray(seen))for(const i of seen)if(Number.isInteger(i)&&savedFloor[i])explored.add(savedFloor[i])
  port=landing===1?1:0
  restored=true;finale=n===3&&pending===true&&!dead&&parts.size===3
  hidden=inside===true&&lockers.some(([u,v])=>Math.hypot(u-x,v-z)<2.5)
  pos.set(x,height(x,z),z);for(const i of notes??[])if(records[i])found.add(i)
 }
}catch{}
if(preview||debrief){
 for(let i=0;i<5;i++)done.add(i)
 dead=true;hidden=finale=false;restored=true
 pos.set(2,3,-48)
}
approach(1,[pos],done.size>=4);refresh();message(finale?(armed?copy.armed:copy.build):undefined);if(hidden)cover(true)
const entry=new URL(location.href)
if(entry.searchParams.has('guide')){
 entry.searchParams.delete('guide')
 if(guidePreview)panel.addEventListener('close',()=>location.replace(entry),{once:true})
 else history.replaceState(null,'',entry)
}
if(!restored){
 if(!vesper)manual(guidePreview)
}else if(stage===5&&!debrief&&!preview)log()
addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{release();save()})
const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
const target=new T.Vector3(),anchor=new T.Vector3()
let path:ReturnType<typeof directionsTo>=[]
let tilt=0
let last=performance.now(),time=0
const bearing=guidance(el('guide'),camera)
function checkpoint(){
 resetHint()
 const [cx,cz]=vesper?[[0,10],[0,12],[12,0],[0,-12],[-12,0]][stage]:finale?[0,-38]:[[0,10],[4,30],[-10,-2],[6,-12]][stage]
 pos.set(cx,height(cx,cz),cz)
 hunter.reset(stage,pos,dead,finale);save();near=false;note=-1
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
 if((busy&&!flight)||panel.open)return
 time+=dt
 if(flight){
  const arrived=flight.frame(dt)
  if(debrief){
   if(!interrupted&&el('transit').textContent!==story.flight[flight.phase])el('transit').textContent=story.flight[flight.phase]
  }
  renderNight(time,0,0,flight.reveal)
  if(arrived&&!interrupted){
   interrupted=true
   if(closing){
    const fade=document.body.animate([{opacity:1},{opacity:0}],{duration:700,fill:'forwards'})
    fade.onfinish=()=>transfer(vesper&&stage===5)
    return
   }
   if(debrief){say(story.final,outcome.contact);return}
   el('transit').textContent=copy.distressAlert
   ping(139,.88,.13,38);say(copy.distress)
  }
  return
 }
 if(launch>0){
  launch=Math.max(0,launch-dt)
  hunter.step(dt,time,3,pos,fright.gentle,pilot.root.rotation.y)
  renderNight(time,0,0)
  if(!launch){refresh();say(copy.after)}
  return
 }
 if(novaRig.firing){
  el('radio').hidden=el('act').hidden=inspect.hidden=el('focus').hidden=true
  el('kit').textContent=copy.shot
  if(novaRig.update(dt,true)&&hunter.defeat()){
   dead=true;el('kit').hidden=true;finish()
  }
  renderNight(time,0,0)
  return
 }
 const dx=vx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
 const dz=vz+held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
 const mag=hidden?0:Math.hypot(dx,dz)
 const fast=pointer!==-1?mag>.84:held('ShiftLeft','ShiftRight')
 pace=T.MathUtils.damp(pace,mag>.05?(fast?2.65:1.72):0,5.5,dt)
 const speed=mag>.05?pace:0
 approach(dt,hunter.active?[pos,hunter.root.position]:[pos],stage>=4)
 const canWalk=(x:number,z:number)=>valid(x,z)&&fitsDoors(x,z)
 const step=dt*speed*(isStair(cell(pos.x,pos.z)!.id)?.64:1)/Math.max(1,mag)
 if(canWalk(pos.x+dx*step,pos.z+dz*step)){
  pos.x+=dx*step;pos.z+=dz*step
 }else if(vesper&&cell(pos.x,pos.z)?.id===14&&Math.min(Math.abs(pos.x),Math.abs(pos.z))>6){
  const slope=-Math.sign(pos.x*pos.z)
  const slide=(dx+dz*slope)*.5*step
  if(canWalk(pos.x+slide,pos.z+slide*slope)){pos.x+=slide;pos.z+=slide*slope}
 }else{
  if(canWalk(pos.x+dx*step,pos.z))pos.x+=dx*step
  if(canWalk(pos.x,pos.z+dz*step))pos.z+=dz*step
 }
 if(mag>.05){
  const diff=Math.atan2(dx,dz)-pilot.root.rotation.y
  pilot.root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-18*dt))
 }
 pos.y=height(pos.x,pos.z)
 if(hunter.step(dt,time,stage,pos,fright.gentle,pilot.root.rotation.y)){
   if(!fright.begin(now,true))checkpoint()
   return
 }
 const dip=Math.max(vesper?0:fright.corridor(time,pos,stage),atmosphere(time,stage,hidden))
 if(!vesper&&fright.ambush(now,stage,pos))return
 evidence(time,found)
 const equipped=armed&&finale&&!hidden
 novaRig.update(dt,equipped,hunter.target?hunter.root.position:undefined)
 pilot.update(time,Math.min(mag,1)*speed/2.95,equipped);tick(time,done,found,objective(),hidden)
 const {x,z}=pos
 const zoom=T.MathUtils.clamp(.89/camera.aspect,1.02,1.33)
 const overhead=stations.some(([u,v])=>v>z&&Math.abs(x-u)<1.55&&v-z<3.8)?1:0
 tilt=T.MathUtils.damp(tilt,overhead,6,dt)
 camera.position.set(x,pos.y+(7.65+tilt*1.6)*zoom,z+(7.5-tilt*2.3)*zoom)
 camera.lookAt(x,pos.y+.74,z)
 if(hidden){
  const [u,v]=lockers[cabinet],[a,b]=fronts[cabinet]
  const breath=fright.gentle?0:Math.sin(time*2.7)*.012
  camera.position.set(u+a*.72,pos.y+1.55+breath,v+b*.72)
  camera.lookAt(u+a*3,pos.y+1.48,v+b*3)
 }
 camera.updateMatrixWorld()
 const c=cell(x,z)!
 if(c!==previousCell){
  discover()
  if(!objective())previousCell=c
 }
 const name=hidden?copy.inside:vesper?names[c.id]:(isStair(c.id)?'':c.y>0?'A / ':c.y<0?'C / ':'B / ')+names[c.id]
 if(el('room').textContent!==name)el('room').textContent=name
 el('me').setAttribute('cx',String(x));el('me').setAttribute('cy',String(z))
 near=false
 note=-1
 let closest=2.7,filed=-1
 records.forEach((r,i)=>{
  const d=Math.hypot(r.x-x,r.z-z)
  if(d>=2.7||Math.abs(height(r.x,r.z)-pos.y)>=.6)return
  if(found.has(i)){filed=i;return}
  if(i===needed()||(d<closest&&(note<0||note!==needed()))){note=i;closest=d}
 })
 const range=(pair:number[])=>Math.hypot(pair[0]-x,pair[1]-z)
 const reachable=(pair:number[])=>range(pair)<2.45&&Math.abs(cell(pair[0],pair[1])!.y-pos.y)<.2&&cell(x+(pair[0]-x)/2,z+(pair[1]-z)/2)
 locker=lockers.findIndex(pair=>reachable(pair))
 cache=track>=0&&reachable(caches[track])?track:-1
 if(note>=0&&note===needed())locker=-1
 if(note>=0&&locker>=0&&Math.hypot(x-records[note].x,z-records[note].z)<range(lockers[locker]))locker=-1
 const goal=objective()
 const arrow=el('guide')
 let guiding=false
 if(goal){
  near=needed()<0&&track<0&&range(goal)<3.05
  if(c!==previousCell||previousStage!==stage){
   previousCell=c;previousStage=stage
   // Keep the remaining line stable while traversing a straight run.
   path=path[1]===c&&path.at(-1)===cell(goal[0],goal[1])?path.slice(1):directionsTo(c,goal)
   el('route').setAttribute('points',path.map(n=>n.x+','+n.z).join(' '))
  }
  if(near||cache>=0||note>=0&&note===needed())resetHint()
  else if(!hidden&&path.length>1&&!document.hidden){
   const distance=(path.length-2)*2+Math.hypot(path[1].x-x,path[1].z-z)
   if(distance<bestDistance-.7){bestDistance=distance;wandering=0}
   else if(mag>.05&&hint<=0)wandering+=dt
   if(wandering>=18){hint=7;wandering=0;bestDistance=distance}
   hint=Math.max(0,hint-dt)
  }
  if(hint>0&&!hidden&&!near&&cache<0&&path.length>1){
   bearing(x,z,path,dt)
   guiding=true
  }
 }
 if(arrow.hidden===guiding)arrow.hidden=!guiding
 // Keep bodies independently selectable beside a console or locker.
 inspect.hidden=hidden||note<4||!(near||locker>=0||cache>=0||finale&&!armed)
 if(!inspect.hidden){
  const r=records[note]
  target.set(r.x,height(r.x,r.z)+.4,r.z).project(camera)
  inspect.style.left=(target.x+1)*innerWidth/2+'px'
  inspect.style.top=(1-target.y)*innerHeight/2+'px'
 }
 const object=near?stations[stage]:cache>=0?caches[cache]:locker>=0?lockers[locker]:note>=0?[records[note].x,records[note].z]:undefined
 const focus=el('focus')
 focus.hidden=hidden||!object||finale&&!armed
 if(object&&!focus.hidden){
  const [u,v]=object
  const h=near?1.34:locker>=0||cache>=0?1.04:.75
  const tablet=!near&&cache<0&&locker<0
  const body=tablet&&note>=4
  const offset=tablet&&!body?(vesper?-.39*Math.sign(u):.55):0
  const top=body?.4:tablet?(v===20?2.45:v===0?1.24:1.62):h
  target.set(u+offset,height(u,v)+top,v).project(camera)
  anchor.set(u+offset+1,height(u,v)+top,v).project(camera)
  const size=(anchor.x-target.x)*innerWidth*(near?1.32:cache>=0||locker>=0?.96:.63)
  focus.setAttribute("aria-label",near?copy.interact:cache>=0?copy.get:locker>=0?copy.hide:body?copy.inspect:copy.read)
  focus.style.width=size+'px';focus.style.height=size+'px'
  focus.style.left=(target.x+1)*innerWidth/2+'px'
  focus.style.top=(1-target.y)*innerHeight/2+'px'
 }
 const badge=el('filed')
 badge.hidden=hidden||filed<0||note>=0
 if(!badge.hidden){
  const label='✓ '+(filed<4?story.saved:story.bodySaved)
  if(badge.textContent!==label)badge.textContent=label
 }
 const state=stage===5?'':finale?(armed?(hunter.target?copy.fire:copy.wait):copy.build):'◇ NOVA  '+parts.size+'/3'
 if(el('kit').textContent!==state)el('kit').textContent=state
 el('kit').classList.toggle('ready',finale&&(!armed||hunter.target))
 el('kit').hidden=vesper||hidden||stage>=4
 el('kit').classList.toggle('combat',finale&&armed)
 el('act').hidden=finale&&!armed||!hidden&&!near&&note<0&&locker<0&&cache<0
 const action=hidden?copy.leave:near?copy.interact:cache>=0?copy.get:locker>=0?copy.hide:note>=4?copy.inspect:copy.read
 if(el('act').textContent!==action)el('act').textContent=action
 el('keys').style.visibility=!el('act').hidden?'hidden':''
 if(hidden)renderer.render(scene,camera)
 else renderNight(time,hunter.root.visible?1-T.MathUtils.smoothstep(hunter.root.position.distanceTo(pos),1,5):0,dip)
}
requestAnimationFrame(frame)
if(preview&&!endingPreview)requestAnimationFrame(startFlight)
if(debrief)requestAnimationFrame(()=>{
 document.body.animate([{opacity:0},{opacity:1}],750)
 say(story.home)
})
if(vesper&&!restored)requestAnimationFrame(()=>say(signals[0]))
