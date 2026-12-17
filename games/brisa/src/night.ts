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

// Two blurred copies of the bright parts, a tight one and a wide one, make lamps glow.
function bloom(renderer:T.WebGLRenderer,flat:T.Camera){
 const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 const levels=[[target(),target()],[target(),target()]]
 const uniforms={map:{value:null as T.Texture|null},step:{value:new T.Vector2()},cut:{value:0}}
 const scene=new T.Scene()
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D map;uniform vec2 step;uniform float cut;
  void main(){
   vec3 sum=vec3(0.);
   for(int i=-5;i<=5;i++){
    vec3 c=min(texture2D(map,v+step*float(i)).rgb,vec3(6.));
    sum+=(cut>0.?c*smoothstep(cut,cut*2.2,max(c.r,max(c.g,c.b))):c)*exp(-float(i*i)*.11);
   }
   gl_FragColor=vec4(sum*.188,1.);
  }`
 })))
 const pass=(from:T.Texture,to:T.WebGLRenderTarget,x:number,y:number,cut=0)=>{
  uniforms.map.value=from;uniforms.step.value.set(x/to.width,y/to.height);uniforms.cut.value=cut
  renderer.setRenderTarget(to);renderer.render(scene,flat)
 }
 return {
  textures:levels.map(l=>l[1].texture),
  resize:(w:number,h:number)=>levels.forEach((l,i)=>l.forEach(t=>t.setSize(Math.ceil(w/(i?12:4)),Math.ceil(h/(i?12:4))))),
  render:(source:T.Texture)=>levels.forEach(([a,b],i)=>{
   pass(i?levels[0][1].texture:source,a,1,0,i?0:.62);pass(a.texture,b,0,1)
  })
 }
}

export function night(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,scene:T.Scene,pilot:T.Group){
 const mask=rangeMap()
 const light=matchMedia('(pointer:coarse)').matches
 const buffer=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),type:T.HalfFloatType,samples:4})
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const glow=bloom(renderer,flat)
 const uniforms={
  tight:{value:glow.textures[0]},wide:{value:glow.textures[1]},pixel:{value:new T.Vector2()},contact:{value:light?0:1},eye:{value:camera.position},
  frame:{value:buffer.texture},depthMap:{value:buffer.depthTexture},ranges:{value:mask.map},
  inverseVP:{value:new T.Matrix4()},origin:{value:pilot.position},direction:{value:new T.Vector2()},
  reveal:{value:0},clock:{value:0},fear:{value:0},dip:{value:0}
 }
 const mat=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 v;
  void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;
  uniform sampler2D frame, depthMap, ranges, tight, wide;
  uniform mat4 inverseVP;
  uniform vec3 origin,eye;
  uniform vec2 direction,pixel;
  uniform float clock,fear,dip,reveal,contact;
  float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 place(vec2 p){
    vec4 w=inverseVP*vec4(p*2.-1.,texture2D(depthMap,p).r*2.-1.,1.);
    return w.xyz/w.w;
  }
  // Filmic curve: lamps roll off to white and dark rooms keep some detail.
  vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){
    vec3 world=place(v);
    vec2 delta=world.xz-origin.xz;
    float dist=length(delta);
    float bearing=atan(delta.y,delta.x)/6.2831853;
    float wall=texture2D(ranges,vec2(bearing,.5)).r*10.;
    float visible=1.-smoothstep(wall+.16,wall+.75,dist);
    float cone=smoothstep(.72,.975,dot(direction,delta/max(dist,.001)));
    float field=1.-smoothstep(3.4+cone*2.4,8.6+cone*1.4,dist);
    vec2 off=(v-.5)*dot(v-.5,v-.5)*.006;
    vec3 col=vec3(texture2D(frame,v+off).r,texture2D(frame,v).g,texture2D(frame,v-off).b);
    // Corners and the feet of things hold less light.
    if(contact>0.){
      vec3 n=normalize(cross(dFdx(world),dFdy(world)));
      float spin=noise(gl_FragCoord.xy)*6.283,hidden=0.;
      float size=.42/max(1.,distance(eye,world));
      for(int i=0;i<10;i++){
        float a=spin+float(i)*2.4,r=sqrt((float(i)+.5)/10.)*size;
        vec3 d=place(v+vec2(cos(a)*pixel.y/pixel.x,sin(a))*r)-world;
        float l=length(d);
        hidden+=max(0.,dot(n,d)/max(l,.001)-.12)*(1.-smoothstep(.2,1.1,l));
      }
      col*=pow(max(0.,1.-hidden*.17),1.5);
    }
    vec3 shine=texture2D(tight,v).rgb*.2+texture2D(wide,v).rgb*.3;
    float fringe=length((v-.5)*vec2(1.2,1.3));
    float vignette=1.-.62*smoothstep(.35,.95,fringe);
    float exposure=(.07+.93*visible)*(.04+.96*field)*(.62+.6*cone)*vignette;
    exposure*=1.-dip*.74*smoothstep(.4,2.,dist);
    col=(col+shine)*exposure;
    // Dust hanging in the beam.
    float beam=cone*visible*(1.-smoothstep(1.,6.5,dist))*smoothstep(.2,.9,dist);
    float drift=.7+.3*sin(world.x*2.1+clock*.31)*sin(world.z*1.7-clock*.23);
    col+=vec3(.85,.93,1.)*beam*drift*.022*(1.-dip);
    float luma=dot(col,vec3(.27,.63,.1));
    col=mix(vec3(luma),col,1.12);
    col+=vec3(.07,.001,.001)*fear*smoothstep(.3,.95,fringe);
    col=film(col*1.35);
    // Cold shadows against the warm lamps.
    col=mix(col,col*vec3(.86,1.,1.12)+vec3(.0015,.0035,.006),1.-smoothstep(0.,.35,luma));
    col=linearToOutputTexel(vec4(col,1.)).rgb;
    float grain=noise(gl_FragCoord.xy+floor(clock*12.)*7.);
    col+=(grain-.5)*(.022+.03*fear);
    vec3 outside=texture2D(frame,v).rgb+shine*1.6;
    outside=mix(outside,film(outside),.6)*(1.-.35*smoothstep(.45,1.,fringe));
    gl_FragColor=mix(vec4(col,1.),linearToOutputTexel(vec4(outside,1.)),reveal);
  }`
 })
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
 // A slow computer gives up contact shadows first, then smooth edges and size.
 let quality=1,slow=0,before=0
 function measure(){
  const now=performance.now(),gap=now-before
  before=now
  if(quality===.6||document.hidden||gap>1500)return
  slow=Math.max(0,slow+(gap>26?gap:-gap*1.5))
  if(slow<1800)return
  slow=0;quality=quality===1?.8:.6
  uniforms.contact.value=0
  if(quality===.6){buffer.samples=0;buffer.dispose()}
  resize()
 }
 function resize(){
  const scale=quality*Math.min(1,900/innerHeight,1440/innerWidth)
  const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
  buffer.setSize(w,h);glow.resize(w,h);uniforms.pixel.value.set(w,h)
 }
 resize();addEventListener('resize',resize)
 return (time:number,threat:number,dip:number,reveal=0)=>{
  measure()
  uniforms.reveal.value=reveal
  mask.update(pilot.position)
  uniforms.direction.value.set(Math.sin(pilot.rotation.y),Math.cos(pilot.rotation.y))
  uniforms.clock.value=lowMotion?0:time
  uniforms.fear.value=threat
  uniforms.dip.value=lowMotion?0:dip
  renderer.setRenderTarget(buffer)
  renderer.render(scene,camera)
  glow.render(buffer.texture)
  uniforms.inverseVP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  renderer.setRenderTarget(null)
  renderer.render(screen,flat)
 }
}
