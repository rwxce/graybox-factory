import {Vector3,type PerspectiveCamera} from 'three'
import {lookAhead,height,type Cell} from './decks'

// A single bearing beside the pilot. Sample the walkable path privately,
// blending across bends so the cue cannot point back to a tile centre.
export function guidance(host:HTMLElement,camera:PerspectiveCamera){
 host.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 16 12 7 21 16 12 12Z"/></svg>'
 const icon=host.firstElementChild as SVGSVGElement
 const v=new Vector3()
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let angle=0
 function project(x:number,z:number){
  v.set(x,height(x,z)+.12,z).project(camera)
  return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2}
 }
 return (x:number,z:number,path:Cell[],dt:number)=>{
  const target=lookAhead(x,z,path)
  const origin=project(x,z),aim=project(target.x,target.z)
  const heading=Math.atan2(aim.x-origin.x,origin.y-aim.y)
  const delta=heading-angle
  angle=host.hidden||reduced.matches?heading:angle+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*12))
  const sx=Math.sin(angle),sy=-Math.cos(angle)
  const radius=Math.min(innerWidth*.225,innerHeight*.14,106)
  host.style.left=innerWidth/2+sx*radius+'px'
  host.style.top=innerHeight/2+sy*radius+'px'
  icon.style.transform='rotate('+angle+'rad)'
 }
}
