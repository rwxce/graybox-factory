import {strict as assert} from 'node:assert'
import {cells,doors,route,stations,lockers,caches,fronts,directionsTo,valid,approach,fitsDoors,isStair,height} from '../src/decks.ts'
const start=[...cells.values()].filter(c=>!c.blocked)
for(const c of start){
 for(const target of [...stations,...caches,...lockers]){
  const path=directionsTo(c,target)
  assert.deepEqual([path.at(-1).x,path.at(-1).z],target)
  assert.equal(path.length,route(c,target).length)
 }
 if(!isStair(c.id))assert.equal(height(c.x,c.z+.5),c.y)
}
lockers.forEach(([x,z],i)=>assert(valid(x+2*fronts[i][0],z+2*fronts[i][1])))
if(stations[0][1]===14){
 for(const a of [-1,1])for(const b of [-1,1]){
  for(let i=0;i<=120;i++){
   const x=6+i*.05,z=18-x
   assert(valid(a*x,b*z)&&fitsDoors(a*x,b*z))
  }
  assert(!valid(10*a,10*b))
 }
}
if(doors.some(d=>d.z===-43)){
approach(1,[{x:2,z:-42}],false)
assert(!fitsDoors(2,-43))
approach(1,[{x:2,z:-42}],true)
assert(fitsDoors(2,-43))
}
for(const gate of doors){
 const {x,z,rot}=gate
 for(const sign of [-1,1]){
  gate.open=0
  assert(!fitsDoors(x,z))
  for(let i=0;i<60;i++){
   const off=sign*(1.48-i*.05)
   const pos={x:x+off*rot,z:z+off*(1-rot)}
   approach(1/60,[pos])
   assert(valid(pos.x,pos.z)&&fitsDoors(pos.x,pos.z),JSON.stringify({gate,pos}))
  }
  assert(!fitsDoors(x+(1-rot)*.8,z+rot*.8))
  approach(.15,[]);assert(gate.open<1)
  approach(.15,[{x,z}]);assert.equal(gate.open,1)
  approach(.5,[]);assert.equal(gate.open,0)
 }
}
console.log('Verified',start.length,'walkable cells,',doors.length,'doors both ways, obstruction and reversal')
