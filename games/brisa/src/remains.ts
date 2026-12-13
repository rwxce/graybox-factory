import {vesper} from './chapter'
import * as T from 'three'
import {height} from './decks'

// The bodies lie along the edges of walkable tiles, below the pilot's knees.
export const remains=vesper?[{x:12,z:-2},{x:2,z:-10},{x:-12,z:2}]:[{x:10,z:20},{x:-8,z:-2},{x:0,z:-36}]
export function crew(scene:T.Scene,model:T.Group){
 const lights=remains.map(({x,z},i)=>{
  const group=model.clone()
  scene.add(group)
  group.position.set(x,height(x,z)+.29,z)
  group.rotation.set(0,[.28,-.85,1.26][i],0)
  group.rotateX(-Math.PI/2)
  group.translateY(-.92)
  group.traverse(o=>{
   if(o instanceof T.Mesh){
    o.material=o.material.clone()
    o.material.color?.multiply(new T.Color(.72,.74,.72))
    o.material.emissive?.copy(o.material.color)
    o.material.emissiveIntensity=.08
   }
  })
  const joint=(name:string)=>group.getObjectByName(name)!
  joint('Helmet').rotation.y=i===1?-.82:.71
  joint('ArmLeft').rotation.z=-1.24
  joint('ArmRight').rotation.z=i===1?2.75:.53
  joint('ElbowLeft').rotation.z=-.8
  joint('ElbowRight').rotation.z=i===1?.79:-1.56
  joint('LegLeft').rotation.z=-.32
  joint('KneeLeft').rotation.z=.51
  if(!vesper&&i===2){
   const thread=new T.Mesh(new T.TorusGeometry(.081,.012,6,16),new T.MeshBasicMaterial({color:0xb12c22}))
   thread.rotation.x=Math.PI/2;thread.position.y=-.244
   joint('ElbowLeft').add(thread)
  }
  const stain=new T.MeshBasicMaterial({color:0x230b11,transparent:true,opacity:.77,depthWrite:false})
  const disk=new T.CircleGeometry(1,17)
  for(let n=0;n<16;n++){
   const blot=new T.Mesh(disk,stain)
   const size=n===0?.52:.16/(1+n*.18)
   blot.scale.set(size*1.35,size,1)
   blot.rotation.x=-Math.PI/2
   blot.position.set(x+Math.sin(n*15)*n*.052,height(x,z)+.036,z+Math.sin(n*3)*n*.061)
   scene.add(blot)
  }
  const tag=new T.Mesh(new T.BoxGeometry(.14,.08,.08),new T.MeshBasicMaterial({color:0xff9b79}))
  tag.position.set(.13,1.3,.24);group.add(tag)
  const glow=new T.Sprite(new T.SpriteMaterial({map:halo(),color:0xff885a,blending:T.AdditiveBlending,depthWrite:false}))
  tag.add(glow)
  return glow
 })
 return (t:number,found:Set<number>)=>lights.forEach((g,i)=>{
  g.scale.setScalar(found.has(i+4)?0:1.04+.31*Math.sin(t*3+i))
 })
}
function halo(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64
 const c=canvas.getContext('2d')!,gradient=c.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'white');gradient.addColorStop(.24,'#ffffff55');gradient.addColorStop(1,'#ffffff00')
 c.fillStyle=gradient;c.fillRect(0,0,64,64)
 return new T.CanvasTexture(canvas)
}
