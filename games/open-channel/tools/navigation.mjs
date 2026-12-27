import {createServer} from 'vite'
import {chromium} from 'playwright'
import {quiet} from '../../../skills/make-game/template/dev/quiet.mjs'
const server=await createServer({server:{port:0},logLevel:'error'})
await server.listen()
const b=await quiet(chromium).launch({args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:800,height:450},locale:'ca-ES'})
p.on('pageerror',console.log)
p.on("console",m=>{if(m.type()==="error") console.log(m.text().slice(0,800))})
await p.goto(server.resolvedUrls.local[0]+'?panel=0')
await p.waitForFunction(()=>window.__game?.state.ready)
// Follow only the eight arrow directions. No autopilot or access to the planned path.
const count=await p.evaluate(async()=>{
const m=await import('/src/game.ts')
m.G.paused=true
const {G,world:w,placePlayer,step}=m
const {nodes}=await import('/src/world.ts')
G.mode='walk';G.running=true;G.flags.keys=true
w.cabinDoor.target=w.cabinDoor.open=w.shedDoor.target=w.shedDoor.open=1
const log=[]
for(const [start,node] of [['car','yard'],['room','shed_out'],['shed_in','drum'],['drum','shed_in'],['shed_in','book'],['room','station'],['station','book'],['yard','tower'],['tower','jbox'],['jbox','p1'],['yard','opcar'],['opcar','hut'],['hut','door_in']]){
placePlayer(start,0)
window.__game.setInput({mz:0,lookX:0})
G.goal={kind:'reach',node}
const end=nodes[node]
let d,hint
for(let i=0;i<2000;i++){
step(.05)
hint=document.querySelector('#route').textContent
const turn='↑↗→↘↓↙←↖'.indexOf(hint[0])
d=Math.hypot(G.pos.x-end[0],G.pos.z-end[1])
if(d<(['door_in','shed_in'].includes(node)?.95:1.5))break
if(turn<0)throw Error('Missing arrow '+node)
window.__game.setInput({lookX:turn*Math.PI/4,mz:1})
}
if(d>=1.5)throw Error(start+' → '+node+' stuck at '+G.pos.toArray()+' '+hint)
log.push(node)
}
return log.length
})
console.log(count+' guided routes passed')
}finally{await b.close();await server.close()}
