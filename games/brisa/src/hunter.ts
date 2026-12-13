import {copy} from './language'
import * as T from 'three'
import {cell,route,valid,height,fitsDoors,cells,isStair} from './decks'
import {impact,ping} from './echo'

// A seeded tissue grain and hairline fractures wrap the deformed surfaces.
function patina(pale:boolean){
 const c=document.createElement('canvas');c.width=c.height=256
 const g=c.getContext('2d')!
 let seed=8147
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 g.fillStyle=pale?'#d7ccb2':'#4c2631';g.fillRect(0,0,256,256)
 for(let i=0;i<12000;i++){
  const light=rand()>.51
  g.fillStyle=light?'#fedba726':'#12070e38'
  g.fillRect(rand()*256,rand()*256,rand()*2,rand()*5)
 }
 for(let i=0;i<(pale?24:105);i++){
  let x=rand()*256,y=rand()*256
  g.beginPath();g.moveTo(x,y)
  for(let n=0;n<11;n++){x+=(rand()-.5)*12;y+=rand()*6;g.lineTo(x,y)}
  g.strokeStyle=pale?'#2a110b94':'#b6504380';g.lineWidth=.25+rand();g.stroke()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:pale?.016:.06,roughness:pale?.51:.76})
}
export function effigy(){
 const root=new T.Group(),body=new T.Group(),skull=new T.Group()
 root.add(body);body.add(skull)
 const shell=patina(true),skin=patina(false)
 const pit=new T.MeshStandardMaterial({color:0x100913}),wire=new T.MeshStandardMaterial({color:0x442833,metalness:.45})
 const ember=new T.MeshBasicMaterial({color:'#ff3c18'}),white=new T.MeshBasicMaterial({color:'#ffedbe'})
 const sphere=new T.SphereGeometry(1,16,12),tooth=new T.ConeGeometry(1,1,7)
 function piece(parent:T.Group,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number,geo:T.BufferGeometry=sphere){
  const n=new T.Mesh(geo,m);n.scale.set(a,b,c);n.position.set(x,y,z);parent.add(n);return n
 }
 function tendon(parent:T.Group,m:T.Material,r:number,...path:number[][]){
  const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)))
  const n=new T.Mesh(new T.TubeGeometry(curve,12,r,6,false),m);parent.add(n);return n
 }
 piece(body,skin,0,1.35,0,.32,.6,.26).rotation.x=.33
 piece(body,skin,0,1.81,.15,.54,.35,.32)
 piece(body,pit,0,1.57,.32,.19,.38,.1)
 piece(body,ember,0,1.61,.417,.027,.19,.019)
 piece(body,skin,0,2,.22,.21,.42,.23)
 const limbs:T.Group[]=[],legs:T.Group[]=[],tendrils:T.Mesh[]=[]
 for(const s of [-1,1]){
  for(let j=0;j<5;j++){
   const h=1.85-j*.133,r=.45-j*.038
   tendon(body,shell,.035, [0,h,-.14],[s*r,h+.08,.07],[s*r*.77,h,.32],[s*.085,h-.115,.408-j*.015])
  }
  const leg=new T.Group();leg.position.set(s*.175,1.05,0);body.add(leg);legs.push(leg)
  tendon(leg,skin,.109,[0,0,0],[s*.19,-.45,.23],[s*.09,-.81,-.14],[s*.11,-.99,.16])
  piece(leg,shell,s*.19,-.45,.23,.102,.127,.1)
  piece(leg,pit,s*.11,-1,.18,.11,.075,.22)
  const arm=new T.Group();arm.position.set(.49*s,1.87,.08);body.add(arm);limbs.push(arm)
  piece(arm,shell,0,0,0,.155,.17,.19)
  tendon(arm,skin,.107,[0,0,0],[.26*s,-.69,-.16],[.24*s,-.94,.04],[.18*s,-1.23,.38])
  tendon(arm,shell,.041,[s*.09,-.06,.08],[s*.33,-.68,-.08],[s*.23,-1.19,.4])
  piece(arm,skin,s*.18,-1.26,.39,.148,.19,.115)
  for(let j=-2;j<=2;j++){
   const x=s*(.18+j*.058)
   tendon(arm,shell,.019,[x,-1.33,.4],[x+j*.035,-1.52,.46],[x+j*.043,-1.63+.04*Math.abs(j),.64])
  }
  for(let j=0;j<4;j++){
   const a=s*(.37+j*.09)
   tendrils.push(tendon(body,j===1?skin:wire,.024+j*.004,[s*.1,1.8,-.08],[a,2.1,-.28],[a*1.17,2.41-j*.18,-.38],[a*1.42,2.18-j*.29,-.6],[a*1.23,1.75-j*.31,-.77]))
  }
 }
 skull.position.set(0,2.21,.44)
 piece(skull,skin,0,.015,-.045,.355,.412,.336)
 piece(skull,pit,0,-.116,.245,.238,.337,.138)
 for(const s of [-1,1]){
  const mask=piece(skull,shell,s*.158,.075,.17,.195,.345,.202)
  mask.rotation.z=-s*.18
  piece(skull,pit,s*.144,.098,.346,.113,.087,.047).rotation.z=s*.31
  piece(skull,ember,s*.141,.098,.388,.043,.039,.022)
  piece(skull,white,s*.141,.098,.41,.014,.026,.008)
  tendon(skull,shell,.043,[s*.255,-.01,.26],[s*.237,-.27,.28],[s*.088,-.435,.32])
  for(let j=0;j<5;j++){
   const f=j*.041
   piece(skull,shell,s*(.025+f),-.125+f*.23,.392-f*.19,.021,.118+j*.011,.024,tooth).rotation.z=Math.PI+s*.21
   piece(skull,shell,s*(.025+f),-.365+f*.36,.364,.02,.128,.021,tooth)
  }
 }
 const glow=new T.PointLight(0xff351f,3.8,3.7)
 glow.position.set(0,2.4,1.52);body.add(glow)
 function animate(t:number,running:boolean,dazed:boolean){
  const walk=running?Math.sin(t*8):0
  body.position.y=.045*Math.abs(walk)
  body.rotation.x=dazed?-.33:.13
  skull.rotation.set(-.65+Math.sin(t*3)*.07,Math.sin(t*1.3)*.19,.23+.17*Math.sin(t*2.7))
  limbs.forEach((v,i)=>{v.rotation.x=-.26+(i?1:-1)*walk*.56;legs[i].rotation.x=(i?-1:1)*walk*.67})
  tendrils.forEach((v,i)=>v.rotation.x=.11*Math.sin(t*3+i))
  glow.color.set(dazed?0x62eeff:0xff351f)
 }
 return {root,animate,glow}
}
export function createHunter(scene:T.Scene){
 const {root,animate}=effigy()
 scene.add(root);root.visible=false
 const p=root.position
 const warning=document.getElementById('danger')!
 let active=false,canStrike=false,concealed=false,burst=0
 const shards=new T.InstancedMesh(new T.OctahedronGeometry(.087),new T.MeshBasicMaterial({color:0xb1ffed}),64)
 scene.add(shards);shards.visible=false
 function defeat(){
   if(!canStrike||!active||concealed)return false
   root.visible=active=canStrike=false
   warning.hidden=true
   shards.position.copy(p);shards.visible=true;burst=1
   ping(92,.84,.16,39);ping(1560,.9,.071,68);return true
 }
 let withdrawn=false,passed=false
 let passing:number[]|undefined
 function hide(value:boolean,front?:number[],exit?:number[]){
  concealed=value;tracking=0;withdrawn=passed=false
  passing=exit
  if(!value){grace=2;quiet=0;noise=0;cooldown=Math.max(cooldown,20)}
  else if(active&&front){
   last.set(front[0],height(front[0],front[1]),front[1])
   searchTime=0;grace=Math.min(.35,grace)
  }
 }
 let alarmReady=true,showdown=false
 let searchTime=0,patrolIndex=0
 const patrols=[[[8,4],[8,20],[0,4]],[[8,20],[-10,20],[-10,6]],[[0,4],[-8,0],[2,-10]],[[8,-20],[-4,-28],[2,-38]]]
 let current=-1,tracking=0,grace=0,beat=0
 const last=new T.Vector3()
 const starts=[[0,10],[8,22],[-10,10],[-4,-24]]
 const previous=new T.Vector3()
 let quiet=0,noise=0,cooldown=0,travel=0
 const exits=[...cells.values()].filter(c=>!c.blocked&&!isStair(c.id)&&c.id!==8&&c.id!==14)
 // Distant pursuit can switch to a side room via the service ducts.
 // Require a blind corner, enough warning distance and a short walking route.
 function intercept(player:T.Vector3,dx:number,dz:number){
  const origin=cell(player.x,player.z)!
  const candidates=exits.filter(c=>{
   const a=c.x-player.x,b=c.z-player.z,r=Math.hypot(a,b)
   return r>=8&&r<=13&&a*dx+b*dz>0&&Math.abs(c.y-player.y)<=3
  })
  while(candidates.length){
   const [c]=candidates.splice(Math.floor(Math.random()*candidates.length),1)
   const path=route(origin,[c.x,c.z])
   if(path.length<5||path.length>9)continue
   const blocked=Array.from({length:24},(_,i)=>(i+1)/25).some(f=>
    !valid(player.x+(c.x-player.x)*f,player.z+(c.z-player.z)*f))
   if(!blocked)continue
   p.set(c.x,c.y,c.z);last.copy(player);grace=1.35
   ping(137,.38,.06,42);ping(92,.52,.06,37,.32)
   return true
  }
  return false
 }
 function reset(stage:number,player:T.Vector3,dead=false,finale=false,awake=false){
  withdrawn=passed=false;showdown=finale;passing=undefined;current=stage;alarmReady=true;searchTime=0;patrolIndex=0;grace=2;tracking=0
  root.visible=canStrike=concealed=false
  previous.copy(player);quiet=noise=travel=0;cooldown=18.5
  active=!dead&&(stage>0||awake)&&stage<4
  warning.hidden=true;shards.visible=false;burst=0
  if(!active)return
  const [x,z]=finale?[2,-32]:starts[stage]
  p.set(x,height(x,z),z)
  if(p.distanceTo(player)<4&&!finale){
   const [u,v]=patrols[stage].find(([a,b])=>Math.hypot(a-player.x,b-player.z)>5)!
   p.set(u,height(u,v),v)
  }
  last.copy(player)
 }
 function step(dt:number,t:number,stage:number,player:T.Vector3,gentle:boolean,facingAngle:number){
  if(stage!==current)reset(stage,player)
  if(burst>0){
    burst=Math.max(0,burst-dt)
    const m=new T.Object3D()
    for(let i=0;i<64;i++){
      const r=(1-burst)*(1+i%6)*.46
      m.position.set(Math.sin(i*4.2)*r,.4+i%11*.17+(1-burst)*1.6,Math.cos(i*4.2)*r)
      m.scale.setScalar(burst);m.updateMatrix();shards.setMatrixAt(i,m.matrix)
    }
    shards.instanceMatrix.needsUpdate=true;shards.visible=burst>0
  }
  const dx=player.x-previous.x,dz=player.z-previous.z
  const stride=Math.hypot(dx,dz)
  previous.copy(player)
  if(!active&&stage===0&&!concealed){
   travel+=stride
   if(travel>=28)reset(stage,player,false,false,true)
  }
  if(!active)return false
  grace=Math.max(0,grace-dt)
  const distance=p.distanceTo(player)
  // Once out of sight after a locker search, leave the exit clear.
  if(concealed&&passed&&distance>7&&!showdown){
   if(!withdrawn){
    const far=[...patrols[stage]].sort(([a,b],[x,z])=>
     Math.hypot(x-player.x,z-player.z)-Math.hypot(a-player.x,b-player.z))[0]
    p.set(far[0],height(far[0],far[1]),far[1]);last.copy(p)
    root.visible=false;withdrawn=true
    warning.textContent=copy.clear
   }
   return false
  }
  let sees=!concealed&&distance<8
  for(let k=.22;k<distance&&sees;k+=.22){
   const f=k/distance
   const x=p.x+(player.x-p.x)*f,z=p.z+(player.z-p.z)*f
   sees=valid(x,z)&&fitsDoors(x,z)
  }
  if(sees&&tracking<=0&&!showdown)grace=Math.max(grace,1.25)
  if(sees){tracking=3;last.copy(player)}
  else tracking=Math.max(0,tracking-dt)
  // Sample footsteps in bursts. Staying still or hiding leaves a stale trail.
  cooldown=Math.max(0,cooldown-dt)
  if(sees||concealed||showdown){quiet=noise=0}
  else if(stride>.001){
   quiet+=dt
   noise+=stride*(stride>dt*1.85?1.9:1)
   if(noise>=5){
    noise=0
    const trail=route(cell(p.x,p.z)!,[cell(player.x,player.z)!.x,cell(player.x,player.z)!.z])
    if(quiet>=20&&!cooldown&&distance>12&&trail.length>9&&!root.visible&&intercept(player,dx,dz)){
     cooldown=45;quiet=0;tracking=0
     return false
    }
    if(trail.length<=(stride>dt*1.85?6:4)||quiet>=14){
     last.copy(player);searchTime=0
     tracking=Math.max(tracking,1.8)
    }
   }
  }
  if(!sees&&p.distanceTo(last)<.42){
   searchTime+=dt
   if(passing&&searchTime>.52){
    last.set(passing[0],height(passing[0],passing[1]),passing[1])
    passing=undefined;passed=true;searchTime=0
    ping(77,.48,.075,36)
   }else if(searchTime>1.8){
    const patrol=patrols[stage]
    const [x,z]=patrol[patrolIndex++%patrol.length]
    last.set(x,height(x,z),z);searchTime=0
   }
  }else searchTime=0
  const chasing=tracking>0
  const here=cell(p.x,p.z)!
  const dest=cell(last.x,last.z)!
  const path=route(here,[dest.x,dest.z])
  const next=path[1]??dest
  // Center on a corridor before turning. A direct diagonal can clip door jambs.
  let tx=next.x,tz=next.z
  if(here===dest){tx=last.x;tz=last.z}
  else if(next.x!==here.x&&Math.abs(p.z-here.z)>.08)tx=here.x
  else if(next.z!==here.z&&Math.abs(p.x-here.x)>.08)tz=here.z
  const a=tx-p.x,b=tz-p.z,d=Math.hypot(a,b)
  const moving=grace<=0&&d>.03
  if(moving){
   const amount=Math.min(1,dt*(concealed&&distance<3?1.06:chasing?2.23:1.62)/d)
   const x=p.x+a*amount,z=p.z+b*amount
   if(valid(x,z)&&fitsDoors(x,z))p.set(x,height(x,z),z)
  }
  const facing=sees?Math.atan2(player.x-p.x,player.z-p.z):Math.atan2(a,b)
  const diff=facing-root.rotation.y
  root.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*11)
  const front=((p.x-player.x)*Math.sin(facingAngle)+(p.z-player.z)*Math.cos(facingAngle))/Math.max(.01,distance)
  root.visible=(sees&&(distance<(showdown?4.2:3.65)||front>.68&&distance<5))||(concealed&&distance<7)
  canStrike=sees&&root.visible&&distance<=4.2
  if(root.visible)animate(t,moving,false)
  const close=distance<7&&path.length<=7
  if(distance>6)alarmReady=true
  if(!gentle&&sees&&distance<2.8&&alarmReady){
   alarmReady=false
   impact(Math.max(-.8,Math.min(.8,(p.x-player.x)*.35)))
  }
  warning.hidden=!concealed&&(!close||!sees||distance>4.5)
  warning.textContent=concealed?(close?copy.nearby:copy.clear):copy.chase
  if(close&&t>beat){
    ping(82,.23,.13,31);ping(69,.19,.08,34,.19);beat=t+.4+distance*.09
  }
  return sees&&distance<.89&&grace<=0
 }
 return {step,reset,root,hide,defeat,get active(){return active},get target(){return canStrike}}
}
