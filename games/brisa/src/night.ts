import * as T from 'three'
import {cell,doors} from './decks'

// Range per bearing, in deck coordinates. One sweep covers all screen pixels.
function rangeMap(){
 const count=384
 const ranges=new Uint8Array(count)
 const map=new T.DataTexture(ranges,count,1,T.RedFormat)
 map.minFilter=map.magFilter=T.LinearFilter
 map.wrapS=T.RepeatWrapping
 const rays=Array.from({length:count},(_,i)=>{
  const a=(i+.5)*Math.PI*2/count
  return [Math.cos(a),Math.sin(a)]
 })
 let key=''
 function update(p:T.Vector3){
  const next=[Math.round(p.x*24),Math.round(p.z*24),...doors.map(d=>Math.round(d.open*6))].join(':')
  if(next===key)return
  key=next
  const nearby=doors.filter(d=>d.open<.98&&Math.hypot(p.x-d.x,p.z-d.z)<10)
  rays.forEach(([a,b],i)=>{
    let distance=.1
    for(;distance<10;distance+=.12){
      const x=p.x+a*distance,z=p.z+b*distance
      const tile=cell(x,z)
      if(!tile||Math.abs(tile.y-p.y)>3.01)break
      if(nearby.some(d=>{
       const dx=Math.abs(d.x-x),dz=Math.abs(d.z-z)
       const side=d.rot?dz:dx
       return (d.rot?dx:dz)<.1&&side<1.02&&side>=d.open
      }))break
    }
    ranges[i]=Math.min(255,Math.round(distance*25.5))
  })
  map.needsUpdate=true
 }
 return {map,update}
}

export function night(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,scene:T.Scene,pilot:T.Group){
 const mask=rangeMap()
 const buffer=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  frame:{value:buffer.texture},depthMap:{value:buffer.depthTexture},ranges:{value:mask.map},
  inverseVP:{value:new T.Matrix4()},origin:{value:pilot.position},direction:{value:new T.Vector2()},
  reveal:{value:0},clock:{value:0},fear:{value:0},dip:{value:0}
 }
 const mat=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 v;
  void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;
  uniform sampler2D frame, depthMap, ranges;
  uniform mat4 inverseVP;
  uniform vec3 origin;
  uniform vec2 direction;
  uniform float clock,fear,dip,reveal;
  float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){
    float depth=texture2D(depthMap,v).r;
    vec4 world=inverseVP*vec4(v*2.-1.,depth*2.-1.,1.);
    vec2 delta=world.xz/world.w-origin.xz;
    float dist=length(delta);
    float bearing=atan(delta.y,delta.x)/6.2831853;
    float wall=texture2D(ranges,vec2(bearing,.5)).r*10.;
    float visible=1.-smoothstep(wall+.16,wall+.65,dist);
    float cone=smoothstep(.72,.975,dot(direction,delta/max(dist,.001)));
    float field=1.-smoothstep(2.4+cone*2.,6.2+cone*2.,dist);
    vec3 col=texture2D(frame,v).rgb;
    float luma=dot(col,vec3(.27,.63,.1));
    float red=max(0.,col.r-max(col.g,col.b));
    col=mix(vec3(luma)*vec3(.83,.99,.94),col,.44+.5*red);
    float fringe=length((v-.5)*vec2(1.38,1.52));
    float vignette=1.-.88*smoothstep(.32,.85,fringe);
    float exposure=(.14+.86*visible)*(.035+.965*field)*vignette;
    exposure*=1.-dip*.74*smoothstep(.4,2.,dist);
    col*=exposure*(.84+.44*cone);
    col=pow(max(vec3(0.),col),vec3(.54));
    col+=vec3(.22,.003,.001)*fear*smoothstep(.27,.91,fringe);
    float grain=noise(gl_FragCoord.xy+floor(clock*12.)*7.);
    col+=vec3((grain-.5)*(.019+.048*min(1.,luma*3.)+.036*fear));
    col*=.97+.03*sin(gl_FragCoord.y*3.14159);
    gl_FragColor=mix(vec4(col,1.),linearToOutputTexel(texture2D(frame,v)),reveal);
  }`
 })
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
 function resize(){
  const scale=Math.min(1,900/innerHeight,1440/innerWidth)
  buffer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale))
 }
 resize();addEventListener('resize',resize)
 return (time:number,threat:number,dip:number,reveal=0)=>{
  uniforms.reveal.value=reveal
  mask.update(pilot.position)
  uniforms.direction.value.set(Math.sin(pilot.rotation.y),Math.cos(pilot.rotation.y))
  uniforms.clock.value=lowMotion?0:time
  uniforms.fear.value=threat
  uniforms.dip.value=lowMotion?0:dip
  renderer.setRenderTarget(buffer)
  renderer.render(scene,camera)
  uniforms.inverseVP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  renderer.setRenderTarget(null)
  renderer.render(screen,flat)
 }
}
