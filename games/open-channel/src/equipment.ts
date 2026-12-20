import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { M } from './looks'

const V=T.Vector3
function piece(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
  const obj=new T.Mesh(geometry,material)
  obj.position.set(x,y,z);parent.add(obj);return obj
}
function rod(parent:T.Object3D,points:number[][],radius:number,mat:T.Material){
  const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new V(x,y,z)))
  return piece(parent,new T.TubeGeometry(path,24,radius,10),mat)
}
export function equipment(generator:T.Mesh,drum:T.Mesh){
  const can=new T.Group()
  piece(can,new RoundedBoxGeometry(.298,.356,.16,5,.029),M.can)
  for(const z of [-.078,.078]){
    for(const dir of [-1,1]) rod(can,[[-.112,.132*dir,z],[0,0,z],[.112,-.132*dir,z]],.009,M.can)
  }
  for(const z of [-.03,0,.03]) rod(can,[[-.065,.164,z],[-.045,.22,z],[.09,.22,z],[.122,.158,z]],.011,M.can)
  rod(can,[[-.104,.16,0],[-.112,.204,0],[-.208,.249,0]],.021,M.metal)
  const lid=piece(can,new T.CylinderGeometry(.026,.026,.027,24),M.knob,-.206,.249,0)
  lid.rotation.z=1.12
  const tank=piece(generator,new T.CylinderGeometry(.066,.06,.048,30),M.metal,.087,.392,-.17)
  piece(tank,new T.CylinderGeometry(.048,.048,.01,24),M.knob,0,.024)
  const cap=piece(tank,new T.CylinderGeometry(.063,.063,.029,30),M.knob,0,.044)
  piece(cap,new RoundedBoxGeometry(.104,.023,.022,2,.005),M.metal,0,.017)
  for(const x of [-.56,.56]) rod(generator,[[x,-.35,-.39],[x,.36,-.39],[x,.418,-.31],[x,.418,.31],[x,.35,.39],[x,-.35,.39]],.029,M.knob)
  for(let i=0;i<9;i++) piece(generator,new RoundedBoxGeometry(.34,.018,.02,2,.006),M.knob,.315,.16-i*.04,-.355)
  piece(generator,new T.CylinderGeometry(.208,.208,.052,40),M.knob,-.19,0,-.36).rotation.x=Math.PI/2
  for(const r of [.068,.098,.128,.158,.188]) piece(generator,new T.TorusGeometry(r,.006,8,36),M.metal,-.19,0,-.39)
  for(const y of [-.42,-.19,.19,.42]) piece(drum,new T.TorusGeometry(.298,.013,8,40),M.metal,0,y).rotation.x=Math.PI/2
  rod(drum,[[0,.21,-.26],[0,.21,-.46],[0,.13,-.49]],.023,M.metal)
  piece(drum,new T.TorusGeometry(.06,.009,8,28),M.can,0,.267,-.397).rotation.x=Math.PI/2
  const keys=new T.Group()
  const brass=new T.MeshStandardMaterial({color:0xd9ab61,roughness:.36,metalness:.18})
  piece(keys,new T.TorusGeometry(.022,.002,8,32),M.metal)
  for(const sign of [-1,1]){
    const key=piece(keys,new T.TorusGeometry(.012,.003,8,22),brass,sign*.01,-.028)
    key.rotation.z=sign*.23
    piece(key,new T.BoxGeometry(.008,.045,.004),brass,0,-.032)
    for(const y of [-.052,-.044])piece(key,new T.BoxGeometry(.007,.005,.004),brass,.006,y)
  }
  return {can,lid,keys,tank,cap}
}
