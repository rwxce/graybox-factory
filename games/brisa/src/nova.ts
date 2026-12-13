import * as T from 'three'
import {ping} from './echo'

// A fork of orbiting glass held in the astronaut's right hand.
export function nova(scene:T.Scene,pilot:T.Group){
 const device=new T.Group(),tip=new T.Object3D()
 pilot.add(device);device.position.set(.26,1.17,.43);device.visible=false
 const dark=new T.MeshStandardMaterial({color:0x273139,metalness:.6})
 const ceramic=new T.MeshStandardMaterial({color:0xc2b692})
 const energy=new T.MeshBasicMaterial({color:0x86ffed})
 function block(m:T.Material,x:number,y:number,z:number,w:number,h:number,l:number){
  const n=new T.Mesh(new T.BoxGeometry(w,h,l),m)
  n.position.set(x,y,z);device.add(n);return n
 }
 block(dark,0,0,.14,.21,.23,.62)
 block(ceramic,0,.09,.08,.23,.09,.39)
 for(const side of [-1,1]){
  block(ceramic,.123*side,0,.48,.066,.131,.54)
  block(energy,.123*side,.075,.49,.032,.024,.46)
 }
 const crystal=new T.Mesh(new T.OctahedronGeometry(.11),energy)
 crystal.position.z=.61;crystal.scale.z=1.85;device.add(crystal)
 tip.position.z=.78;device.add(tip)
 const bolt=new T.Mesh(new T.SphereGeometry(.12),energy)
 const trail=new T.Mesh(new T.CylinderGeometry(.027,.082,1,8),new T.MeshBasicMaterial({color:0xafffff,transparent:true,opacity:.84}))
 const light=new T.PointLight(0x66ffec,0,4)
 scene.add(light,bolt,trail);bolt.visible=trail.visible=false
 const start=new T.Vector3(),end=new T.Vector3(),up=new T.Vector3(0,1,0)
 let age=-1,lock=0
 function fire(target:T.Vector3){
  if(age>=0)return
  pilot.rotation.y=Math.atan2(target.x-pilot.position.x,target.z-pilot.position.z)
  tip.getWorldPosition(start);end.copy(target);end.y+=1.36
  age=0;bolt.visible=trail.visible=true;bolt.position.copy(start)
  ping(1090,.32,.12,59);ping(156,.36,.15,36)
 }
 function update(dt:number,enabled:boolean,target?:T.Vector3){
  device.visible=enabled
  crystal.rotation.z+=dt*4
  if(age<0){
   lock=enabled&&target?lock+dt:0
   if(enabled&&target){
    pilot.rotation.y=Math.atan2(target.x-pilot.position.x,target.z-pilot.position.z)
    if(lock>.78||target.distanceTo(pilot.position)<2.05)fire(target)
   }
   tip.getWorldPosition(light.position)
   light.intensity=enabled?1+lock*3:0
   return false
  }
  age+=dt
  const f=Math.min(1,age/.25)
  bolt.position.lerpVectors(start,end,f)
  light.position.copy(bolt.position);light.intensity=6+f*5
  trail.position.lerpVectors(start,bolt.position,.5)
  trail.scale.y=start.distanceTo(bolt.position)
  trail.quaternion.setFromUnitVectors(up,end.clone().sub(start).normalize())
  device.position.z=.43-.16*Math.sin(Math.PI*f)
  if(f<1)return false
  age=-1;lock=0;light.intensity=0;bolt.visible=trail.visible=false
  return true
 }
 return {fire,update,get firing(){return age>=0}}
}
