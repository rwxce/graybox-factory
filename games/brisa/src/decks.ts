import {vesper} from './chapter.ts'
export const isStair=(id:number)=>id===9||id===10||id===11
export const stations=vesper?[[0,14],[14,0],[0,-14],[-14,0],[0,-2]]:[[4,32],[-10,-4],[8,-12],[0,-40],[2,-50]]
export const lockers=vesper?[[-4,14],[14,4],[4,-14],[-14,-4],[-4,2],[4,10]]:[[10,-6],[-2,24],[-4,-14],[10,18],[-12,18],[-2,-20],[-6,-6],[8,36],[-4,-38],[2,12]]
// The door normal is shared by the model, eye position and search path.
export const fronts=vesper?[[1,0],[0,-1],[-1,0],[0,1],[1,0],[-1,0]]:[[-1,0],[1,0],[0,1],[-1,0],[1,0],[0,1],[0,1],[0,-1],[1,0],[0,-1]]
export const caches=vesper?[]:[[6,-6],[-2,26],[-8,-14]]
export const colors=['#ff944e','#78e0ad','#ef8291','#93e5ff','#74ffcb']
export const records=vesper?[{x:4,z:14},{x:-4,z:-14},{x:14,z:-4},{x:-14,z:4}]:[
 {x:-4,z:10},
 {x:-12,z:20},
 {x:-12,z:8},
 {x:6,z:0}
]
export type Cell={x:number,z:number,y:number,id:number,blocked:boolean}
export const cells=new Map<number,Cell>()
const key=(x:number,z:number)=>Math.round(x/2)+64*Math.round(z/2)
export function cell(x:number,z:number){
 const a=Math.abs(x),b=Math.abs(z)
 if(vesper&&a>=5&&b>=5){
  if(Math.abs(a+b-18)>1.8&&!(Math.min(a,b)<7&&Math.abs(Math.max(a,b)-12)<=1))return
  const u=Math.min(12,Math.max(6,2*Math.round((18+a-b)/4)))
  return cells.get(key(Math.sign(x)*u,Math.sign(z)*(18-u)))
 }
 return cells.get(key(x,z))
}
function room(id:number,l:number,r:number,a:number,b:number,y=0){
 for(let x=l;x<=r;x+=2)for(let z=a;z<=b;z+=2){
  const blocked=[...stations,...lockers,...caches].some(([u,v])=>x===u&&z===v)||records.some(p=>p.x===x&&p.z===z)
    ||(!vesper&&((id===12&&x===4&&(z===16||z===22))||(id===13&&x===0&&z===-22)
    ||(id===4&&x===-4)||(id===7&&x===-6&&z===18)||(id===3&&z===-42&&x!==2)
    ||(id===6&&x===-12)||(id===5&&x===4&&z===2)||(id===1&&x===-12&&z<0)))
  cells.set(key(x,z),{x,z,id,y,blocked})
 }
}
if(vesper){
 // Four pressure modules around a breached ring, with radial service tunnels.
 room(0,-4,4,10,14)
 room(1,10,14,-4,4)
 room(2,-4,4,-14,-10)
 room(3,-14,-10,-4,4)
 room(18,-4,4,-2,2)
 for(const s of [-1,1]){
  for(let i=4;i<=8;i+=2)room(8,0,0,i*s,i*s)
  for(let i=6;i<=8;i+=2)room(8,i*s,i*s,0,0)
  for(const t of [-1,1]){
   for(const [a,b] of [[6,12],[8,10],[10,8],[12,6]])room(14,s*a,s*a,t*b,t*b)
  }
 }
}else{
// Crew quarters, maintenance and the survey lab.
room(15,6,10,-6,-4)
room(8,8,8,-2,-2)
room(16,-2,2,24,26,-3)
room(17,-8,-4,-14,-10,3)
room(8,-2,0,-12,-12,3)
room(4,-4,2,8,12)
room(8,0,0,6,6)
room(5,0,8,0,4)
room(8,8,8,6,8)
room(12,2,10,16,22,-3)
room(8,8,8,24,28,-3)
room(14,-6,-6,24,30,-3)
room(14,-4,-2,30,30,-3)
room(0,0,8,30,36,-3)
room(8,-4,0,20,20,-3)
room(7,-12,-6,18,22,-3)
room(6,-12,-8,6,10)
room(8,-10,-10,2,4)
room(1,-12,-6,-6,0)
room(8,-4,-2,0,0)
room(8,2,2,-16,-8,3)
room(2,6,10,-14,-10,3)
room(8,4,4,-12,-12,3)
room(14,8,8,-20,-16,3)
room(14,6,6,-20,-20,3)
room(14,-6,-6,4,8)
room(14,-6,-2,4,4)
room(13,-4,4,-22,-18,3)
room(14,-4,-4,-34,-24,3)
room(8,2,2,-34,-24,3)
room(14,-2,0,-28,-28,3)
room(3,-4,4,-42,-36,3)
for(const [id,x,z,h] of [[9,8,10,0],[10,-10,12,0],[11,2,-6,3]]){
 for(let i=0;i<3;i++)room(id,x,x,z+i*2,z+i*2,h-i-.5)
}
room(8,2,2,-44,-44,3)
room(18,0,4,-50,-46,3)
}
export function height(x:number,z:number){
 const c=cell(x,z)!
 return isStair(c.id)?c.y+(c.z-z)*.5:c.y
}
export const doors=(vesper?[[0,9,0],[0,-9,0],[9,0,1],[-9,0,1],[12,5,0],[-12,5,0],[12,-5,0],[-12,-5,0]]:[
 [8,-3,0],[2,23,0],[-3,-12,1],
 [0,7,0],[8,5,0],[-10,5,0],[-10,1,0],[1,20,1],[-5,20,1],[-5,0,1],
 [2,-17,0],[5,-12,1],[8,29,0],[-1,30,1],[2,-35,0],[-4,-35,0],[2,-43,0]
]).map(([x,z,rot])=>({x,z,rot,open:0}))
export function approach(dt:number,actors:{x:number,z:number}[],cockpit=true){
 for(const gate of doors){
  const wanted=(gate.z!==-43||cockpit)&&actors.some(p=>{
   const dx=Math.abs(p.x-gate.x),dz=Math.abs(p.z-gate.z)
   return (gate.rot?dz:dx)<1.32&&(gate.rot?dx:dz)<(gate.open>.8?3.15:2.65)
  })
  gate.open=Math.min(1,Math.max(0,gate.open+dt*(wanted?5:-2.7)))
 }
}
export function fitsDoors(x:number,z:number){
 for(const d of doors){
  const a=Math.abs(x-d.x),b=Math.abs(z-d.z)
  const lateral=d.rot?b:a
  if((d.rot?a:b)<.49&&lateral<1.38&&lateral+.38>d.open*1.005)return false
 }
 return true
}
export function valid(x:number,z:number){
 const c=cell(x,z)
 if(!c||c.blocked)return false
 for(const a of [-.38,.38])for(const b of [-.38,.38]){
  const n=cell(x+a,z+b)
  if(!n||n.blocked||Math.abs(n.y-c.y)>1.01)return false
 }
 return true
}
export const directions=[[2,0],[-2,0],[0,2],[0,-2]]
const links=vesper?[...directions,[2,2],[2,-2],[-2,2],[-2,-2]]:directions
function neighbor(c:Cell,a:number,b:number){
 const n=cells.get(key(c.x+a,c.z+b))
 return a&&b&&(c.id!==14||n?.id!==14)?undefined:n
}
// The same floor plan drives navigation, collision, geometry and the chart.
export function route(start:Cell,goal:number[]){
 const queue=[start],prev=new Map<Cell,Cell>()
 prev.set(start,start)
 for(const c of queue){
  if(c.x===goal[0]&&c.z===goal[1]){
   const path=[c]
   while(path[0]!==start)path.unshift(prev.get(path[0])!)
   return path
  }
  for(const [a,b] of links){
   const n=neighbor(c,a,b)
   if(!n||prev.has(n)||Math.abs(c.y-n.y)>1.01)continue
   if(n.blocked&&(n.x!==goal[0]||n.z!==goal[1]))continue
   queue.push(n);prev.set(n,c)
  }
 }
 return []
}
export function chart(seen:Set<Cell>){
 return [...cells.values()].map(c=>{
  const {x,y,z,id,blocked}=c
  const color=!seen.has(c)?'#353d44':isStair(id)?'#d8b381':blocked?'#52616a':y>0?'#99afbe':y<0?'#ac8584':'#7c96a0'
  if(vesper&&id===14)return `<rect transform="translate(${x} ${z}) rotate(${x*z>0?-45:45})" x="-1.44" y="-1.1" width="2.88" height="2.2" fill="${color}"/>`
  return `<rect x="${x-1}" y="${z-1}" width="2.04" height="2.04" fill="${color}"/>`
 }).join('')
}

// Resolve ties between equally short routes by counting turns. The hunter
// keeps its cheaper breadth-first search, which runs every animation frame.
export function directionsTo(start:Cell,goal:number[]){
 const end=cell(goal[0],goal[1])!
 const distance=new Map<Cell,number>([[end,0]])
 const queue=[end]
 for(const c of queue){
  if(c===start)break
  for(const [a,b] of links){
   const n=neighbor(c,a,b)
   if(!n||n.blocked||distance.has(n)||Math.abs(c.y-n.y)>1.01)continue
   distance.set(n,distance.get(c)!+1)
   queue.push(n)
  }
 }
 const memo=new Map<Cell,{turns:number,next:Cell[] }[]>()
 function walk(c:Cell,heading:number):{turns:number,next:Cell[]}{
  if(c===end)return {turns:0,next:[]}
  const cache=memo.get(c)??[]
  if(cache[heading])return cache[heading]
  let best={turns:Infinity,next:[] as Cell[]}
  links.forEach(([a,b],i)=>{
    const n=neighbor(c,a,b)
    if(!n||distance.get(n)!==distance.get(c)!-1||Math.abs(c.y-n.y)>1.01)return
    const branch=walk(n,i)
    const turns=branch.turns+Number(heading!==-1&&heading!==i)
    if(turns<best.turns)best={turns,next:[n,...branch.next]}
  })
  cache[heading]=best;memo.set(c,cache)
  return best
 }
 return [start,...walk(start,-1).next]
}

// Start at the actual boots, not the nearest grid centre. Only cut across a
// corner if the entire segment has enough shoulder clearance for the pilot.
function trail(x:number,z:number,path:Cell[]){
 const points=[{x,z}]
 if(path.length<2)return points
 const c=path[0],n=path[1]
 const clear=(u:number,v:number,fromX=x,fromZ=z)=>{
  const count=Math.ceil(Math.hypot(u-fromX,v-fromZ)/.055)
  for(let i=1;i<count;i++)if(!valid(fromX+(u-fromX)*i/count,fromZ+(v-fromZ)*i/count))return false
  return true
 }
 if(vesper&&(c.id===14||n.id===14)){
  if(!clear(n.x,n.z))return [points[0],c]
  return [points[0],n]
 }
 const goal=path.at(-1)!
 const distance=Math.hypot(goal.x-x,goal.z-z)
 if(distance<6){
  const u=goal.x+(x-goal.x)*1.5/distance,v=goal.z+(z-goal.z)*1.5/distance
  if(valid(u,v)&&clear(u,v))return [...points,{x:u,z:v},goal]
 }
 const lateral=n.x===c.x?Math.abs(x-c.x):Math.abs(z-c.z)
 if(lateral>.32||!clear(n.x,n.z)){
  const u=n.x===c.x?c.x:x,v=n.z===c.z?c.z:z
  const corner=valid(u,v)&&clear(u,v)?{x:u,z:v}:c
  const amount=lateral>.32?1-.32/lateral:1
  const bend={x:x+(corner.x-x)*amount,z:z+(corner.z-z)*amount}
  points.push(clear(n.x,n.z,bend.x,bend.z)?bend:corner)
 }
 points.push(...path.slice(1,6))
 return points
}

export function lookAhead(x:number,z:number,path:Cell[]){
 const nodes=trail(x,z,path)
 let remaining=1.55
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i],span=Math.hypot(b.x-a.x,b.z-a.z)
  if(span>=remaining){
   const t=remaining/span
   return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}
  }
  remaining-=span
 }
 return nodes.at(-1)!
}
