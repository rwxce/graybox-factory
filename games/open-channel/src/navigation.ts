import { tune } from './tuning.js'
import type { G } from './game'
import { inside, insideShed, nodes, route, things, type World } from './world'
import { copy, langIndex } from './strings'

const guide=document.createElement('div')
guide.id='route';guide.hidden=true;document.body.appendChild(guide)
const local=(ca:string,es:string,en:string)=>[ca,es,en][langIndex]
const outside=local('Surt per la porta','Sal por la puerta','Go through the door')
const home=local('Torna a la cabana','Vuelve a la cabaña','Return to the cabin')
const station=local('Estació exterior · llum ambre','Estación exterior · luz ámbar','Weather station · amber light')
const shed=local('Ves al cobert','Ve al cobertizo','Go to the shed')
export function actionLabel(g:typeof G,id:string){
  if(id==='can'&&g.flags.fetchCan)return local('Agafa la garrafa','Coge la garrafa','Take the fuel can')
  if(id==='generator'&&g.flags.carryCan)return copy.act.can
  return copy.act[things[id].label as keyof typeof copy.act]
}

// Keep the chosen path through each fork. Picking the nearest landmark every frame
// can make the arrow alternate between two trails as the player crosses a junction.
let destination='',trail:string[]=[],nearest=Infinity
function waypoint(x:number,z:number,node:string){
  const dist=(key:string)=>Math.hypot(nodes[key][0]-x,nodes[key][1]-z)
  if(destination!==node||!trail.length||dist(trail[0])>nearest+3){
    destination=node
    trail=route([x,z],node)
    nearest=Infinity
    if(trail.length>1){
      const [ax,az]=nodes[trail[0]],[bx,bz]=nodes[trail[1]]
      if((x-ax)*(bx-ax)+(z-az)*(bz-az)>0)trail.shift()
    }
  }
  while(trail.length>1&&dist(trail[0])<1.15){
    trail.shift()
    nearest=Infinity
  }
  nearest=Math.min(nearest,dist(trail[0]))
  return trail[0]
}

function hint(g:typeof G,w:World){
  const {goal,mode,pos:{x,z}}=g
  if(g.phoneOpen||g.pageOpen||g.action||g.choiceOpts||mode==='cine')return ''
  const touch=document.body.classList.contains('touch')
  if(goal.kind==='phone')return (touch?'':'Q · ')+copy.phone
  if(goal.kind==='lookup')return '↑  '+copy.lookUp
  if(goal.kind==='tune'){
    if(mode==='seated')return (touch?'↓  ':'E · ')+copy.tune
    if(mode==='down')return (g.radio.signal>=tune.lockAt?'●':g.radio.freq<g.radio.targetFreq?'→':'←')+'  '+copy.tune+'  ·  '+goal.ch
  }
  const id=goal.kind==='use'?goal.id:goal.kind==='tune'||goal.kind==='sit'?'radio':''
  const node=goal.kind==='reach'?goal.node:id?things[id].stand:''
  if(node!==destination)trail=[]
  if(!node)return ''
  if(mode==='down')return '↑  '+copy.lookUp
  if(mode==='seated')return id&&(id==='desk'||id==='off'||g.target===id)?'↓  '+actionLabel(g,id):(touch?'↑  ':'W · ')+copy.stand
  if(mode!=='walk')return ''
  let [tx,tz]=nodes[node]
  let label=copy.obj[g.state.objective as keyof typeof copy.obj]||home
  if(id){
    const p=things[id].pos
    tx=p.x;tz=p.z
    label=id==='station'?station:actionLabel(g,id)
  }else if(node==='shed_out'||node==='shed_in')label=shed
  else if(node==='room')label=copy.obj.enter
  else if(node==='yard'&&g.state.chapter===0)label=copy.obj.enter
  const room=inside(x,z),store=insideShed(x,z)
  let distance=Math.hypot(tx-x,tz-z)
  // Approach each threshold head on, then aim past it until the player has cleared the jamb.
  const cabinCross=id!=='door' && room!==inside(tx,tz)
  const shedCross=id!=='shedDoor' && store!==insideShed(tx,tz)
  if((cabinCross&&!store&&(room||z>3.2||Math.abs(x-.75)<.65)&&z<23&&Math.abs(x)<14)||(shedCross&&!room)){
    const cabin=cabinCross&&!store
    const leaving=cabin?room:store
    const open=(cabin?w.cabinDoor:w.shedDoor).target>.5
    tx=cabin?.75:2.5
    const threshold=cabin?2.5:10.5
    const dir=(leaving?1:-1)*(cabin?1:-1)
    tz=threshold+(Math.abs(x-tx)>.39?-dir*1.14:open?dir*1.12:0)
    label=leaving?outside:cabin?home:shed
    if(!open&&Math.hypot(x-tx,z-threshold)<1.7)label=cabin?copy.act.door:copy.act.shedDoor
    distance=Math.hypot(tx-x,tz-z)
    if(!cabin&&!leaving&&z>10&&x>4.3){tx=6.4;tz=9.4}
  }else if(room&&z>1.5&&Math.abs(x-.75)<.48&&tx<0){
    tx=.4;tz=.8
  }else if(!room&&Math.abs(x-.75)<.55&&z>=2.5&&z<3.25&&tz>4){
    tx=.75;tz=4
  }else if(!room&&!store&&id!=='door'&&id!=='shedDoor'&&distance>2.6){
    const next=waypoint(x,z,node)
    if(next!==node)[tx,tz]=nodes[next]
  }
  const angle=Math.atan2(tx-x,z-tz)+g.yaw
  const arrow='↑↗→↘↓↙←↖'[(Math.round(angle*4/Math.PI)%8+8)%8]
  return arrow+'  '+label+'  ·  '+Math.ceil(distance)+' m'
}

export function directions(g:typeof G,w:World){
  const text=hint(g,w)
  guide.hidden=!text
  if(guide.textContent!==text)guide.textContent=text
}
