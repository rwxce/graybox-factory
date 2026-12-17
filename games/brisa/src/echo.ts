import {vesper} from './chapter'
import {isStair} from './decks'
import * as T from 'three'
import {cell} from './decks'
let audio:AudioContext|undefined, volume:GainNode,muted=false
// Keep the mute envelope independent of the master level.
const masterLevel=3.2
export function wake(){
 if(!window.AudioContext||muted)return
 if(audio){if(audio.state==='suspended')void audio.resume();return}
 audio=new AudioContext()
 volume=audio.createGain()
 const master=audio.createGain(),limit=audio.createWaveShaper()
 master.gain.value=masterLevel
 // Linear below half scale, soft knee for overlapping effects and impacts.
 limit.curve=Float32Array.from({length:4097},(_,i)=>{
  const x=i/2048-1
  return Math.abs(x)<=.5?x:Math.sign(x)*(.5+.43*Math.tanh((Math.abs(x)-.5)/.43))
 })
 volume.connect(master).connect(limit).connect(audio.destination)
 for(const hz of [48,49.25,96,144.5,240,289]){
   const hum=audio.createOscillator(),gain=audio.createGain()
   hum.frequency.value=hz;gain.gain.value=hz>200?.005:.017
   hum.connect(gain).connect(volume);hum.start()
 }
}
export function mute(value:boolean){
 muted=value
 if(audio)volume.gain.setTargetAtTime(muted?0:1,audio.currentTime,.03)
}
export function ping(hz:number,d=.2,v=.08,end=hz,delay=0){
 if(!audio||muted)return
 const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay
 osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+d)
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(v,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+d)
 osc.connect(gain).connect(volume);osc.start(t);osc.stop(t+d)
}
export function echo(scene:T.Scene,pilot:T.Group){
 const light=new T.SpotLight(0xffedc4,95,11,.53,.73,1.32)
 // The beam throws real shadows; phones make do with the baked light and the sight mask.
 light.castShadow=!matchMedia('(pointer:coarse)').matches
 light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.002;light.shadow.normalBias=.03
 light.shadow.camera.near=.25
 const safety=new T.PointLight(0x96c6cb,4,3.8,1.62)
 const alarm=new T.PointLight(0xff281a,15,7,1.5)
 scene.add(light,light.target,safety,alarm)
 const dust=new T.BufferGeometry()
 dust.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:1452},(_,i)=>i%3===1?Math.random()*9-4:Math.random()*42-21),3))
 const flecks=new T.Points(dust,new T.PointsMaterial({color:0xcedeef,size:.021,transparent:true,opacity:.6}))
 scene.add(flecks)
 let nextNoise=3,step=0,last=new T.Vector3(),scare=-10,seen=-1
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 return (t:number,stage:number,hidden:boolean)=>{
  const {x,y,z}=pilot.position,a=pilot.rotation.y
  const dx=Math.sin(a),dz=Math.cos(a)
  const c=cell(x,z)!
  const dist=last.distanceTo(pilot.position)
  step+=dist>.45?0:dist;last.copy(pilot.position)
  if(!hidden&&t>nextNoise&&audio){
   nextNoise=t+6+Math.random()*9
   scrape(1.6+Math.random()*2,Math.random()>.5?.77:-.77,270+Math.random()*350,1530,.08)
   ping(182,1.9,.023,61,.19)
  }
  if(step>.95){
   scrape(.14,.06,670,110,.012)
   step=0;ping(isStair(c.id)?185:116,.10,.011,51)
  }
  if(stage===0)seen=-1
  if(stage!==seen&&((stage===1&&c.id===7)||(stage===2&&c.id===5)||(stage===3&&z< -14))){
   seen=stage;scare=t
   for(const delay of [0,.24,.85])ping(189,delay?.4:.18,.14,39,delay)
  }
  const elapsed=t-scare
  const pulse=reduced?1:1+.18*Math.sin(t*2.7)
  const dim=!reduced&&elapsed<1.7?.35+.65*Math.abs(Math.cos(elapsed*3)):1
  light.position.set(x+.37*dx,y+1.43,z+.37*dz)
  light.target.position.set(x+dx*3.1,y-.2,z+dz*3.1)
  light.intensity=hidden?0:dim*95
  safety.position.set(x,y+2,z+.5)
  safety.intensity=hidden?.5:dim*2.2
  alarm.position.set(Math.round(x/6)*6,c.y+1.6,Math.round(z/6)*6-1)
  alarm.intensity=pulse*(stage?1.1:1.6)
  flecks.position.y=Math.sin(t*.25)*.5
  return 1-dim
 }
}

// Short filtered textures rather than a repeating soundtrack.
function scrape(duration:number,pan:number,high:number,low:number,level:number,attack=Math.min(.11,duration*.08)){
 if(!audio||muted)return
 const n=Math.ceil(duration*audio.sampleRate)
 const buf=audio.createBuffer(1,n,audio.sampleRate),data=buf.getChannelData(0)
 for(let i=0;i<n;i++)data[i]=Math.random()*2-1
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter()
 const g=audio.createGain(),stereo=audio.createStereoPanner()
 const t=audio.currentTime
 stereo.pan.value=pan;source.buffer=buf
 filter.type='bandpass';filter.Q.value=2
 filter.frequency.setValueAtTime(high,t)
 filter.frequency.exponentialRampToValueAtTime(low,t+duration)
 g.gain.setValueAtTime(.0001,t)
 g.gain.exponentialRampToValueAtTime(level,t+attack)
 g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 source.connect(filter).connect(g).connect(stereo).connect(volume)
 source.start()
}
// Short, dry relay tick on the same muted bus as the ship.
export function radioOpen(){
 if(!audio||muted)return
 scrape(.24,0,3200,740,.045,.009)
 ping(980,.082,.021,870)
}
export function dialogueTick(){
 if(!audio||muted||document.hidden)return
 scrape(.036,0,1470+Math.random()*490,540,.018)
 ping(355+Math.random()*80,.042,.005,121)
}
export function impact(side=0){
 scrape(.78,side,2700,155,.34)
 ping(124,.76,.14,27)
 ping(623,.43,.042,102,.03)
 ping(284,.67,.034,139,.11)
}

// Dry impacts tied to travelled distance. The creature makes no sound at rest.
export function hunterSounds(){
 const range=16
 let stride=0,left=false,quietAt=0
 function reset(){stride=0;left=false}
 function update(_dt:number,distance:number,offset:number,travel:number){
  if(!audio||muted||document.hidden||distance>=range){reset();return}
  stride+=travel
  if(stride<(vesper?.7:.98))return
  stride%=vesper?.7:.98
  left=!left
  quietAt=audio.currentTime+.35
  const near=1-distance/range,level=.45*near*(.4+.6*near)
  const pan=Math.max(-.8,Math.min(.8,offset/Math.max(1,distance)))
  scrape(.085,pan,vesper?2200:980,230,level*.48,.006)
  ping(vesper?(left?293:251):(left?164:146),.145,level*.15,55)
 }
 return {reset,update,range,get ringing(){return !!audio&&audio.currentTime<quietAt}}
}
