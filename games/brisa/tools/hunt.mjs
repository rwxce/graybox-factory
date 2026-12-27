import {createServer} from 'vite'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5188}})
await server.listen()
const browser=await quiet(chromium).launch()
try{
 let ducts=0
 for(const chapter of [1,2]){
  const page=await browser.newPage()
  await page.route('**/hunt.html',r=>r.fulfill({contentType:'text/html',body:'<div id="danger"></div>'}))
  await page.goto(server.resolvedUrls.local[0]+'hunt.html?chapter='+chapter)
  const runs=await page.evaluate(async chapter=>{
   const {createHunter}=await import('/src/hunter.ts')
   const {height,approach,valid,cell,isStair,route,lockers,fronts}=await import('/src/decks.ts')
   const hunter=createHunter({add(){}})
   const p=hunter.root.position.clone()
   p.set(0,0,10)
   const rooms=new Set()
   for(let i=0;i<60;i++){
    hunter.reset(0,p)
    const h=hunter.root.position.clone()
    const room=cell(h.x,h.z).id
    if(room===cell(p.x,p.z).id||h.distanceTo(p)<9)throw Error('Unsafe opening')
    rooms.add(room)
    approach(1,[p,h])
    if(hunter.step(1/30,0,0,p,true,0)||!hunter.active||hunter.root.visible)throw Error('Opening encounter')
    if(hunter.root.position.equals(h))throw Error('Idle patrol '+JSON.stringify(h))
   }
   if(rooms.size<2)throw Error('No spawn variation')
   hunter.reset(1,p)
   hunter.root.position.set(0,0,12)
   hunter.step(1/30,0,1,p,true,0)
   if(hunter.root.position.z>=12)throw Error('Delayed pursuit')
   hunter.reset(4,p)
   if(hunter.active)throw Error('Pursuit after resolution')
   const runs=[]
   const routes=chapter===2?[
    [[0,10],[0,12]],[[0,12],[12,-2],[12,0]],[[12,0],[-2,-14],[0,-12]],[[0,-12],[-12,2],[-12,0]]
   ].map(([start,...waypoints])=>{
    const points=[start]
    for(const goal of waypoints)points.push(...route(cell(...points.at(-1)),goal).slice(1).map(c=>[c.x,c.z]))
    return points
   }):[
    [[0,10],[0,4],[8,4],[8,-4],[6,-4],[8,-4],[8,20],[2,20],[2,26],[0,26],[2,26],[2,20],[8,20],[8,30],[4,30]],
    [[4,30],[-6,30],[-6,20],[-10,20],[-10,-2]],
    [[-10,-2],[-10,0],[2,0],[2,-12],[-8,-12],[6,-12]],
    [[6,-12],[2,-12],[2,-38],[0,-38]]
   ]
   for(const speed of [1.72,2.65])for(const [stage,points] of routes.entries()){
    const [[x,z],...steps]=points
    p.set(x,height(x,z),z)
    hunter.reset(stage,p)
    if(!hunter.active)throw Error("Wrong stage")
    const result={stage,speed,seen:false,caught:false,ducts:0}
    runs.push(result)
    let t=0
    outer:for(const [u,v] of steps){
     while(Math.hypot(u-p.x,v-p.z)>.001){
      const dt=1/30
      const angle=Math.atan2(u-p.x,v-p.z)
      const step=Math.min(Math.hypot(u-p.x,v-p.z),dt*speed*(isStair(cell(p.x,p.z).id)?.64:1))
      p.x+=step*Math.sin(angle);p.z+=step*Math.cos(angle);p.y=height(p.x,p.z)
      const before=hunter.root.position.clone()
      approach(dt,[p,hunter.root.position])
      result.caught=hunter.step(dt,t+=dt,stage,p,true,angle)
      const h=hunter.root.position
      if(!valid(h.x,h.z))throw Error('Hunter left deck')
      if(before.distanceTo(h)>1){
       result.ducts++
       if(p.distanceTo(h)<8||hunter.root.visible)throw Error('Unsafe entrance')
      }
      result.seen ||= hunter.root.visible
      if(result.caught){result.where=[Math.round(p.x),Math.round(p.z)];break outer}
     }
    }
   }
   const {copy}=await import('/src/language.ts')
   const warning=document.querySelector('#danger')
   for(const [i,[u,v]] of lockers.entries()){
    const [a,b]=fronts[i],x=u+2*a,z=v+2*b
    const exit=[[x+2*b,z-2*a],[x-2*b,z+2*a],[x+2*a,z+2*b]].find(([i,j])=>valid(i,j))
    p.set(x,height(x,z),z)
    hunter.reset(1,p)
    hunter.hide(true,[x,z],exit)
    let approached=false,quiet=0
    for(let n=0;n<3600&&quiet<90;n++){
     approach(1/30,[p,hunter.root.position])
     hunter.step(1/30,n/30,1,p,true,0)
     if(hunter.root.visible)approached=true
     if(!warning.hidden&&warning.textContent===copy.clear){
      if(!approached||hunter.root.visible)throw Error('False silence at locker '+i)
      quiet++
     }else if(quiet)throw Error('Search resumed after silence')
    }
    if(!quiet)throw Error('Search never finished at locker '+i)
   }
   return runs
  },chapter)
  console.table(runs)
  ducts+=runs.reduce((sum,r)=>sum+r.ducts,0)
  const walks=runs.filter(r=>r.speed===1.72&&r.stage>0)
  const sprints=runs.filter(r=>r.speed===2.65)
  assert(walks.every(r=>r.seen))
  assert(walks.some(r=>!r.caught))
  assert(sprints.filter(r=>r.stage>0&&r.seen).length>=2)
  assert(sprints.filter(r=>!r.caught).length>=2)

  assert(runs.every(r=>!r.caught||r.seen))
  await page.close()
 }
 console.log("Safe duct interceptions",ducts)
}finally{await browser.close();await server.close()}
