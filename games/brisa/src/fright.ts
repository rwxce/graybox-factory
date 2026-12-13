import {vesper} from './chapter'
import * as T from 'three'
import {impact,ping} from './echo'
import {effigy} from './hunter'

// A separate lens lets the creature reach the visor without moving the player.
export function createFright(scene:T.Scene,renderer:T.WebGLRenderer){
 const apparition=effigy()
 scene.add(apparition.root)
 apparition.root.visible=false
 const inset=new T.Scene()
 inset.background=new T.Color(0x030204)
 const lens=new T.PerspectiveCamera(54,1,.04,10)
 const monster=effigy()
 inset.add(monster.root)
 const rim=new T.PointLight(0xff1006,10,5)
 const key=new T.PointLight(0xe2efdb,3,4)
 rim.position.set(-1.3,2.4,-.54)
 key.position.set(.9,2.95,1.42)
 inset.add(rim,key)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let gentle=reduced.matches
 try{gentle=gentle||localStorage.getItem('brisa-gentle')==='1'}catch{}
 let start=-1,caught=false,passed=false,first=false,shadowAt=-10
 let pulse=-10
 function toggle(){
  gentle=!gentle
  try{localStorage.setItem('brisa-gentle',gentle?'1':'0')}catch{}
 }
 function reset(){first=passed=false;shadowAt=pulse=-10;apparition.root.visible=false}
 function begin(now:number,capture:boolean){
   if(gentle||reduced.matches){ping(165,.6,.05,47);return false}
   start=now;caught=capture
   apparition.root.visible=false
   impact(capture?-.25:.28)
   document.body.classList.add('visor')
   return true
 }
 function play(now:number){
   const f=(now-start)/(caught?1000:670)
   if(f>=1){
    start=-1
    document.body.classList.remove('visor')
    return caught?'caught':'done'
   }
   const rush=1-Math.pow(1-Math.min(1,f*2.7),3)
   lens.aspect=innerWidth/innerHeight
   lens.updateProjectionMatrix()
   monster.animate(f*.5,true,false)
   monster.root.rotation.y=.23*(1-rush)-.07
   monster.root.rotation.z=.07*Math.sin(f*13)
   const z=3.9-rush*1.94+Math.max(0,1/lens.aspect-1)*.52
   lens.position.set(.16-.19*rush,(vesper?1.6:2.92)+.19*rush,z)
   lens.lookAt(0,vesper?.9:2.06,.77)
   lens.rotateZ(.18-.27*rush+.02*Math.sin(f*38))
   const fade=1-T.MathUtils.smoothstep(f,.62,1)
   key.intensity=fade*(.2+2.6*rush)
   rim.intensity=fade*9
   monster.glow.intensity=1.6*fade
   renderer.render(inset,lens)
   return 'playing'
 }
 function corridor(t:number,p:T.Vector3,stage:number){
   if(stage===1&&Math.abs(p.x)<1&&p.z<8.3&&p.z>6&&!first){
     first=true;shadowAt=t
     ping(152,.57,.082,42)
   }
   const a=t-shadowAt
   apparition.root.visible=a>=0&&a<.91&&!gentle&&!reduced.matches&&stage===1
   if(apparition.root.visible){
    apparition.root.position.set(Math.pow(a,2)*5.7,0,4)
    apparition.root.rotation.y=a<.26?0:1.55
    apparition.animate(t,true,false)
    apparition.glow.intensity=1.2
   }
   if(stage===1&&p.x< -8&&p.z>16&&p.z<19&&!passed&&pulse<0){
    pulse=t;ping(225,.45,.06,58);ping(156,.57,.07,41,.25)
   }
   return passed||gentle||reduced.matches?0:T.MathUtils.smoothstep(t-pulse,0,.7)*Number(pulse>=0&&stage===1&&p.x< -8&&p.z>12&&p.z<19)
 }
 function ambush(now:number,stage:number,p:T.Vector3){
   if(stage!==1||passed||pulse<0||p.z<12||p.z>15||p.x> -8)return false
   passed=true
   return begin(now,false)
 }
 return {get active(){return start>=0},get gentle(){return reduced.matches||gentle},get forced(){return reduced.matches},toggle,begin,play,reset,corridor,ambush}
}
