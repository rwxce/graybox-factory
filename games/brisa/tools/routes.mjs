import assert from 'node:assert/strict'
import {cell,cells,lookAhead,directionsTo,caches,stations,valid} from '../src/decks.ts'

// Steer along the underlying path, including positions off the centre of a tile.
let runs=0
for(const goal of [...stations,...caches]){
 const paths=new Map()
 for(const start of cells.values())if(!start.blocked)paths.set(start,directionsTo(start,goal))
 for(const start of paths.keys()){
  let x=start.x+.5,z=start.z-.4
  let path=paths.get(start)
  for(let i=0;;i++){
   const here=cell(x,z)
   if(Math.hypot(x-goal[0],z-goal[1])<(stations.includes(goal)?3.05:2.45)&&here.y===path.at(-1).y)break
   assert(i<1100&&valid(x,z),'Blocked '+JSON.stringify({x,z,goal,start}))
   if(path[0]!==here)path=path[1]===here?path.slice(1):paths.get(here)
   const next=lookAhead(x,z,path)
   const dx=next.x-x,dz=next.z-z,scale=Math.min(1,.14/Math.hypot(dx,dz))
   if(valid(x+dx*scale,z))x+=dx*scale
   if(valid(x,z+dz*scale))z+=dz*scale
  }
  runs++
 }
}
console.log(runs,'routes reached their interaction range')
