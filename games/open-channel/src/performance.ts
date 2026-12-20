import * as T from 'three'
import { Glove, type Grip } from './glove'
import { M } from './looks'
import { things, type World } from './world'
import type { G } from './game'

const V=T.Vector3,Q=T.Quaternion, smooth=T.MathUtils.smoothstep
const rot=(x=0,y=0,z=0)=>new Q().setFromEuler(new T.Euler(x,y,z))
const phase=(p:number,a:number,b:number,c:number,d:number)=>smooth(p,a,b)*(1-smooth(p,c,d))
export const duration:Record<string,number>={
  door:.5,shedDoor:.6,mycar:.7,car:1.3,coffee:1.6,cup:2.15,handheld:1.1,tin:1.45,
  book:1,rules:.65,coat:.8,radio:.5,station:1.5,generator:1.05,can:4,drum:3,
  box:2.4,junction:2.6,chair:.95,tent:1.18,hut:.88,dinner:1.05,bunk:.9
}

// Hand sockets in metres in eye coordinates. The same perspective as the world, with
// separate depth, keeps a sleeve from being cut off by a desk or the dashboard.
export class Performance {
  scene=new T.Scene()
  eye=new T.PerspectiveCamera(68,1,.005,12)
  left=new Glove(this.scene,-1)
  right=new Glove(this.scene,1)
  props:Record<string,T.Object3D>={}
  line=new T.Mesh(new T.CylinderGeometry(1,1,1,12),new T.MeshStandardMaterial({color:0xe4b154,roughness:.22}))
  cord=new T.Mesh(new T.CylinderGeometry(1,1,1,8),M.frame)
  private mask=new T.Mesh(new T.TorusGeometry(.193,.018,10,48),new T.MeshBasicMaterial({colorWrite:false}))
  private phone=document.getElementById('phone')!
  private paper=document.querySelector('#page > div')!
  private light=new T.DirectionalLight(0xffebce,2.4)
  constructor(private world:World,private camera:T.PerspectiveCamera){
    this.light.position.set(-2,4,1)
    this.scene.add(this.light,new T.HemisphereLight(0xc0d9fb,0x928979,1.48),this.line,this.cord)
    this.mask.renderOrder=-1;this.scene.add(this.mask)
    const rim=new T.DirectionalLight(0xadceff,2.0);rim.position.set(1,2,-3);this.scene.add(rim)
    const pencil=new T.Mesh(new T.CylinderGeometry(.004,.004,.168,8),M.marker)
    const grip=new T.Mesh(new T.CylinderGeometry(.014,.014,.112,14),M.knob)
    const torch=new T.Mesh(new T.CylinderGeometry(.022,.019,.19,24),M.radio)
    for(const y of [.044,.06,.076]){
      const head=new T.Mesh(new T.CylinderGeometry(.038,.037,.014,28),M.knob)
      head.position.y=y;torch.add(head)
    }
    const lens=new T.Mesh(new T.CylinderGeometry(.035,.035,.012,28),new T.MeshBasicMaterial({color:0xfff4ce}))
    lens.position.y=.092;torch.add(lens)
    for(const [id,p] of Object.entries({mic:world.mic,can:world.can,cup:world.cup,handheld:world.handheld,tin:world.keys,book:world.book,pencil,grip,torch})){
      this.props[id]=p.clone();this.scene.add(this.props[id])
    }
  }

  focus(g:typeof G) {
    const a=g.action
    if(!a || (g.mode!=='walk' && !(g.mode==='seated' && a.id==='cup'))) return
    const p=a.t/a.dur,c=this.camera,id=a.id
    const pour=id==='can'&&!g.flags.fetchCan || id==='generator'&&g.flags.carryCan
    const anchor=things[id].pos.clone(),w=this.world
    const pos=c.position.clone(), aim=anchor.clone()
    let k=phase(p,0,.2,.81,1)
    if(id==='can'||pour){
      // Kneel beside the handle, stand with the can, then lean over the filler.
      const moving=id==='can'?smooth(p,.295,.46):1
      const atTank=moving*(1-smooth(p,.72,.82))
      const neck=w.tank.getWorldPosition(new V())
      const handle=w.can.localToWorld(new V(.02,.22,0))
      const floor=handle.clone().add(new V(.21,.30,-.345))
      if(id==='can'&&!pour){
        aim.copy(handle);pos.copy(floor); k=phase(p,0,.15,.41,.92)
      }else{
        const travel=phase(p,.31,.43,.75,.81)
        aim.copy(handle).lerp(neck.clone().add(new V(.115,.248,0)),atTank)
        pos.copy(floor).lerp(neck.clone().add(new V(.15,.43,-.49)),atTank)
        pos.y+=.36*Math.sin(travel*Math.PI)
        k=phase(p,0,.105,.935,1)
      }
    }else if(id==='junction'||id==='box'){
      aim.z+=id==='box'?.31:.1
      pos.copy(aim).add(new V(.06,.17,.48))
    }else if(id==='station'){
      pos.set(-10,anchor.y+.11,15.23); aim.z=15.75
    }else if(id==='generator'){
      pos.set(2.91,.73,11.74);aim.set(2.91,.48,12.21)
    }else if(id==='drum'){
      pos.set(6.29,.82,12.57);aim.set(6.29,.525,12.95)
    }else{
      if(id==='handheld'||id==='cup'||id==='book')aim.copy(w[id].getWorldPosition(new V()))
      if(id==='tin')aim.copy(w.keys.getWorldPosition(new V()))
      if(id==='door')aim.copy(w.doorPivot.localToWorld(new V(.76,1,g.pos.z<2.5?-.08:.085)))
      if(id==='shedDoor')aim.copy(w.shedPivot.localToWorld(new V(.84,1,-.068)))
      if(id==='coffee')aim.copy(w.machine.localToWorld(new V(-.15,.12,.065)))
      const delta=pos.sub(aim)
      delta.setLength(Math.min(delta.length(),.49)).add(aim)
      if(id==='cup'||id==='tin')k=phase(p,0,.15,.92,1)
      if(id==='handheld'||id==='book')k=phase(p,0,.18,.62,1)
    }
    const target=new Q().setFromRotationMatrix(new T.Matrix4().lookAt(pos,aim,c.up))
    c.position.lerp(pos,k);c.quaternion.slerp(target,k)
  }

  private span(mesh:T.Mesh,start:T.Vector3,end:T.Vector3,r:number) {
    mesh.visible=true;mesh.position.lerpVectors(start,end,.5)
    mesh.scale.set(r,start.distanceTo(end),r)
    mesh.quaternion.setFromUnitVectors(new V(0,1,0),end.clone().sub(start).normalize())
  }
  update(g:typeof G){
    this.scene.updateMatrixWorld()
    const c=this.camera,w=this.world,eye=this.eye
    c.updateMatrixWorld()
    eye.fov=c.fov;eye.aspect=c.aspect;eye.updateProjectionMatrix()
    const local=(v:T.Vector3)=>c.worldToLocal(v.clone())
    const point=(m:T.Object3D,v=new V())=>local(m.localToWorld(v))
    const orientation=(m:T.Object3D)=>c.quaternion.clone().invert().multiply(m.getWorldQuaternion(new Q()))
    const a=g.action,id=a?.id,p=a?a.t/a.dur:0,t=g.t
    const sway=.005*Math.sin(g.bob),x=Math.min(.205,c.aspect*.137)
    this.mask.visible=false
    const rest=(sign:number)=>new V(sign*x,-.39,-.18)
    const reach=phase(p,0,.27,.68,1),curl=phase(p,.17,.34,.68,.86)
    this.left.hide();this.right.hide()
    this.line.visible=this.cord.visible=false
    for(const item of Object.values(this.props))item.visible=false
    this.light.color.setHex(g.power?0xffdda1:0xd9e4ff)
    w.mic.visible=true
    w.cup.visible=!g.flags.sipping
    w.can.visible=!g.flags.carryCan
    w.keys.visible=!g.flags.keys
    w.book.visible=!g.pageOpen
    w.cap.visible=true
    const connected=w.jled.material.color.g>.5
    const contact=id==='junction'?smooth(p,.27,.68):Number(connected)
    const switched=id==='box'?phase(p,.29,.51,connected?1:.53,connected?1.2:.69):Number(w.boxLed.material.color.g>.5)
    w.connect(contact,.63-switched*1.24)
    const radio=this.props.handheld
    const place=(item:T.Object3D,v:T.Vector3,q=new Q())=>{
      item.visible=true;item.position.copy(v);item.quaternion.copy(q)
    }
    const sock=(item:T.Object3D,x:number,y:number,z:number)=>item.localToWorld(new V(x,y,z))
    const grab=(hand:Glove,target:T.Vector3,angle:T.Quaternion,amount=reach,bend=curl,grip:Grip='round')=>{
      const v=rest(hand===this.left?-1:1).lerp(target,amount)
      v.y+=.043*Math.sin(amount*Math.PI)
      hand.pose(v,angle,bend,grip)
    }
    // Both gloves follow the rotating steering rim, including during the parking turn.
    if(g.mode==='car'){
      const car=w.myCar
      place(this.mask,point(car.wheel),orientation(car.wheel))
      for(const s of [-1,1]){
        const v=point(car.wheel,new V(s*.181,.067,0))
        const hand=s<0?this.left:this.right
        const turn=orientation(car.wheel).multiply(rot(0,0,s*.34))
        const release=Math.min(1,-car.door.rotation.y*2)
        if(s<0 && release) v.lerp(point(car.door,new V(.04,.77,.71)),release)
        hand.pose(v,turn,.97)
      }
    }
    // Map the physical width of the handset onto its live HTML screen, including the lift.
    if(!this.phone.hidden || g.pageOpen){
      const phone=!this.phone.hidden
      const box=(phone?this.phone:this.paper).getBoundingClientRect()
      const unit=(phone?.085:.235)/Math.max(1,box.width)
      const z=-.29
      const halfW=innerWidth*unit*.5,halfH=innerHeight*unit*.5
      eye.projectionMatrix.makeOrthographic(-halfW,halfW,halfH,-halfH,.005,4)
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
      const center=new V((box.left+box.width*.5-innerWidth*.5)*unit,(innerHeight*.5-box.top-box.height*.68)*unit,z)
      if(phone){
        this.right.pose(center,rot(0,0,-.045),.93,'phone')
        this.left.hide()
      }else{
        this.left.pose(center.clone().add(new V(-.077,0,0)),rot(0,0,.16),.94,'phone')
        this.right.pose(center.clone().add(new V(.077,-.012,0)),rot(0,0,-.12),.96,'phone')
      }
      return
    }
    if(g.mode==='seated' && g.sub?.who==='jan'){
      const mic=this.props.mic
      place(mic,new V(.125,-.096,-.237),rot(-.26,-.33,.16))
      this.right.pose(mic.position.clone().add(new V(0,-.021,0)),mic.quaternion,1,'radio')
      w.mic.visible=false
    }
    const idle=g.mode==='walk' && !a
    if(g.mode==='down'){
      const angle=Math.sin(g.radio.freq*2.7)*.34
      this.left.pose(point(w.tuner,new V(0,.026,0)),rot(-.35,0,angle),.72)
    }
    if(id==='handheld'||(idle && g.hasHandheld && g.hand.on)){
      const raised=g.sub?.bus==='hand'
      const dest=new V(-x,(raised?-.114:-.184)+sway,-.36)
      const lift=id==='handheld'?smooth(p,.35,.62):1
      const q=orientation(w.handheld).slerp(rot(-.17,.29,-.13),lift)
      place(radio,point(w.handheld).lerp(dest,lift),q)
      w.handheld.visible=false
      grab(this.left,sock(radio,0,-.03,0),q,id?smooth(p,.09,.26):1,id?smooth(p,.23,.345):1,'radio')
    }
    if(idle && g.torchOn && !g.flags.carryCan && !g.flags.sipping){
      const torch=this.props.torch
      place(torch,new V(x,-.205+sway,-.343),rot(-1.28,-.08,.32))
      this.right.pose(torch.position,torch.quaternion,1)
    }
    if(id==='cup'||g.flags.sipping){
      const mug=this.props.cup,stay=g.flags.sipping||g.flags.lastCup
      const lift=id==='cup'?smooth(p,.295,.54)*(stay?1:1-smooth(p,.69,.845)):1
      const sip=id==='cup'?phase(p,.5,.61,.66,.76):0
      w.cup.visible=false
      const to=new V(.032,-.095+.043*sip,-.293+.126*sip)
      const q=orientation(w.cup).slerp(rot(.07+.43*sip,Math.PI/2,0),lift)
      place(mug,point(w.cup).lerp(to,lift),q)
      const close=id?smooth(p,.205,.29)*(stay?1:1-smooth(p,.85,.91)):1
      const hold=id?smooth(p,.06,.21)*(stay?1:1-smooth(p,.91,1)):1
      const wrist=q.clone().multiply(rot(0,-Math.PI/2,0))
      grab(this.right,sock(mug,0,-.004,.074),wrist,hold,close,'mug')
      return
    }
    if(id==='can'||id==='drum'||g.flags.carryCan){
      const item=this.props.can
      const carry=new V(x,-.38+sway,-.425), floor=point(w.can)
      const floorQ=orientation(w.can),carryQ=rot(.12,Math.PI,0)
      const pour=id==='generator'||(id==='can'&&!g.flags.fetchCan)
      const nozzle=new V(-.208,.249,0)
      // Lift only after the fingers close. Both hand contacts are in can space.
      const pickup=g.flags.carryCan?1:smooth(p,.19,.30)
      const replace=pour?smooth(p,.82,.90):0
      const held=pickup*(1-replace)
      const v=floor.clone().lerp(carry,held)
      const q=floorQ.clone().slerp(carryQ,held)
      const tilt=pour?phase(p,.48,.54,.67,.725):0
      const fill=pour?phase(p,.43,.48,.725,.765):id==='drum'?phase(p,.08,.28,.74,.92):0
      if(fill>0){
        const mouth=pour?point(w.tank,new V(0,.029,0)):local(new V(6.4,.58,12.91))
        const direction=c.quaternion.clone().invert().multiply(pour?rot(0,0,1.13+tilt*.46):rot(0,Math.PI,0))
        const spout=mouth.clone().add(new V(0,pour?.12:-.12,0).applyQuaternion(c.quaternion.clone().invert()))
        const installed=spout.clone().sub(nozzle.clone().applyQuaternion(direction))
        q.slerp(direction,fill)
        v.lerp(installed,fill)
        v.y+=.11*Math.sin(fill*Math.PI)
        if((pour?tilt>.55:fill===1))this.span(this.line,mouth,spout,.007+.001*Math.sin(t*35))
      }
      w.cap.visible=!(pour && p>.395&&p<.78)
      w.can.visible=false
      place(item,v,q)
      item.children[item.children.length-1].visible=fill<.2
      const grip=(g.flags.carryCan?1:smooth(p,.035,.15))*(pour?1-smooth(p,.935,1):1)
      const closed=(g.flags.carryCan?1:smooth(p,.14,.19))*(pour?1-smooth(p,.9,.937):1)
      const handle=sock(item,.02,.22,0)
      // Rotate the grasp with the steel handle while keeping the wrist facing the operator.
      const handleAxis=new V(1,0,0).applyQuaternion(q)
      const axisAngle=Math.atan2(-handleAxis.x,handleAxis.y)
      const hold=rot(0,0,axisAngle).multiply(rot(Math.asin(T.MathUtils.clamp(handleAxis.z,-1,1))))
      grab(this.right,handle,hold,grip,closed)
      if(pour)grab(this.left,sock(item,.115,-.13,-.08),rot(-.23,.3,.28),fill,fill*.76)
      if(id==='drum')grab(this.left,local(new V(6.4,.718,12.944)),rot(0,0,1.45*reach))
      return
    }
    if(!id)return
    let target=local(things[id].pos)
    if(id==='generator'){
      const anchor=point(w.generator,new V(-.19,0,-.405))
      const pull=phase(p,.32,.49,.56,.81)
      target=anchor.clone().add(new V(.035+.158*pull,.03+.215*pull,.063+.34*pull))
      this.span(this.cord,anchor,target,.003)
      place(this.props.grip,target,rot(.1,0,1.28))
      grab(this.right,target,rot(.1,0,1.28),phase(p,0,.29,.82,1),phase(p,.19,.3,.84,.96))
      return
    }
    if(id==='tin'){
      const keys=this.props.tin
      const lift=smooth(p,.31,.54)
      target=point(w.keys).lerp(new V(.054,-.008-.42*smooth(p,.78,1),-.28),lift)
      w.keys.visible=false
      place(keys,target,rot(-1.52*(1-lift),.55*Math.sin(10*p),.22*Math.sin(16*p)))
      grab(this.right,target.clone().add(new V(0,.02,0)),rot(0,0,-.46),smooth(p,.05,.22),smooth(p,.22,.30),'pinch')
      return
    }
    if(id==='book'){
      if(things.book.label==='write'){
        target=point(w.book,new V(Math.sin(t*5)*.043,.021,.068-(p*7%1)*.067))
        const q=rot(.36,.14,-.47)
        target.add(new V(0,.084,0).applyQuaternion(q))
        target.lerp(rest(1),1-reach)
        place(this.props.pencil,target,q)
        this.right.pose(target,q,1,'pinch')
        grab(this.left,point(w.book,new V(.106,.021,0)),rot(0,0,.38))
        return
      }else{
        const lift=smooth(p,.34,.62)
        const book=this.props.book
        w.book.visible=false
        place(book,point(w.book).lerp(new V(0,-.084,-.37),lift),orientation(w.book).slerp(rot(1.25,0,0),lift))
        grab(this.left,sock(book,-.105,0,.056),rot(0,0,.08),smooth(p,.06,.23),smooth(p,.22,.33))
        grab(this.right,sock(book,.105,0,.058),rot(0,0,-.08),smooth(p,.06,.23),smooth(p,.22,.33))
        return
      }
    }
    if(id==='door')target=point(w.doorPivot,new V(.76,1,g.pos.z<2.5?-.08:.085))
    if(id==='shedDoor')target=point(w.shedPivot,new V(.84,1,-.068))
    if(id==='coffee'){
      target=point(w.machine,new V(-.15,.12,.065))
      const stream=phase(p,.31,.4,.78,.85)
      if(stream)this.span(this.line,point(w.machine,new V(-.15,.01,0)),point(w.machine,new V(-.15,-.068,0)),stream*.004)
    }
    if(id==='coat')target=point(w.coat,new V(.125,-.68-.085*curl,-.2))
    if(id==='station'){
      const key=local(things.station.pos.clone().add(new V(-.205,-.175,-.27)))
      const q=rot(-.18,0,.1)
      key.sub(new V(.026,.046,-.098).applyQuaternion(q))
      key.z+=.038*(1-phase(p,.32,.45,.53,.65))
      grab(this.right,key,q,reach,curl,'point')
      return
    }
    if(id==='junction')target=point(w.plug,new V(0,0,.021))
    if(id==='box')target=point(w.breaker,new V(.017,0,.124))
    grab(this.right,target,rot(-.24,.1,Math.sin(p*Math.PI)*.44),reach,curl*.87)
  }
}
