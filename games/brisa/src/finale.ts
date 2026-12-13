import * as T from 'three'
import {ping} from './echo'

// A continuous cutaway-to-hull transition in the same scene and coordinates.
export function jump(scene:T.Scene,camera:T.PerspectiveCamera,from:T.Vector3,port:number,home=false){
 const orientation=camera.quaternion.clone(),start=camera.position.clone(),aim=from.clone()
 aim.y+=.74
 const interior=scene.children.filter(n=>n.visible)
 const exterior=new T.Group()
 const panels=new T.Group()
 const sky=new T.Group()
 exterior.add(panels,sky)
 scene.add(exterior)
 const paint=(color:string)=>new T.MeshStandardMaterial({color,roughness:.5,metalness:.27,side:T.DoubleSide})
 const ivory=paint('#cbd1c7'),grey=paint('#667589'),dark=paint('#1c2839'),scarlet=paint('#de4929')
 const lit=new T.MeshBasicMaterial({color:'#96f8ff'}),amber=new T.MeshBasicMaterial({color:'#ff9c52'})
 const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2)
 function mesh(parent:T.Group,geometry:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,w=1,h=1,d=1){
  const piece=new T.Mesh(geometry,m)
  piece.position.set(x,y,z);piece.scale.set(w,h,d);parent.add(piece);return piece
 }
 const halves:T.Group[]=[],jets:T.Sprite[]=[]
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 gradient.addColorStop(0,'white');gradient.addColorStop(.15,'#71e6ffcb');gradient.addColorStop(.46,'#239eff59');gradient.addColorStop(1,'#276dff00')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const glow=new T.SpriteMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 // Each section describes longitudinal position, beam and roof height.
 const sections=[[-54,.42,1],[-49,5,4],[-44,8,7],[-34,10,7],[-24,11,7],[-16,13,7],[-8,14,7],[0,15,5],[14,15,4],[25,14,4],[40,12,3],[46,9,2]]
 for(const side of [-1,1]){
  const half=new T.Group();panels.add(half);halves.push(half)
  const box=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>mesh(half,cube,m,side*x,y,z,w,h,d)
  const tube=(m:T.Material,x:number,y:number,z:number,r:number,d:number)=>mesh(half,cylinder,m,side*x,y,z,r,r,d)
  function ring([z,w,h]:number[]){
    return [[0,h+.5,z],[side*w*.67,h,z],[side*w,h-2.8,z],[side*w,-4,z],[side*w*.64,-6.8,z],[0,-7,z]]
  }
  for(let i=1;i<sections.length;i++){
    const a=ring(sections[i-1]),b=ring(sections[i])
    for(let j=0;j<5;j++){
      const vertices=[a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]].flat()
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals()
      const m=j>=2?dark:i===4||i===9?scarlet:j===0?ivory:grey
      mesh(half,geo,m,0,0,0)
    }
  }
  box(dark,4.6,-2,46,9.3,8.5,.4)
  box(grey,2.1,7.44,-30,3.8,.56,22)
  box(dark,2.05,7.86,-37,3.7,.45,6)
  for(let i=0;i<5;i++)box(lit,.42+i*.73,8.1,-38,.52,.06,2.4)
  for(let i=0;i<7;i++){
    box(dark,5.1,7.16,-29+i*2,2.1,.43,1.35)
    box(grey,5.1,7.46,-29+i*2,1.7,.23,.55)
  }
  for(let i=0;i<9;i++){
    box(dark,8.5,4.35,i*3.9+1,2.3,.77,3.55)
    box(i===1?scarlet:grey,8.5,4.8,i*3.9+1,1.99,.23,3.18)
    box(amber,8.4,4.96,i*3.9+.3,1,.04,.22)
  }
  box(dark,12,0,25,11,3,16)
  box(grey,15,1.6,25,7,1.3,12)
  box(scarlet,16.9,2.3,27,2,.14,8)
  tube(dark,17,1,32,3.35,27)
  tube(ivory,17,1,28,3.53,14)
  tube(scarlet,17,1,34,3.6,2.1)
  tube(grey,17,1,18,2.3,7)
  tube(dark,17,1,12,1.15,12)
  tube(amber,17,1,6,.45,.32)
  for(const [x,y,z,r] of [[17,1,46,3.1],[5,-.4,49,4.2]]){
    tube(dark,x,y,z-4,r,9)
    for(let j=0;j<5;j++)tube(j===3?scarlet:grey,x,y,z-6+j*1.35,r*1.045,.57)
    tube(grey,x,y,z+.38,r*.91,.7)
    tube(dark,x,y,z+.79,r*.78,.21)
    tube(lit,x,y,z+.95,r*.57,.21)
    const jet=new T.Sprite(glow);jet.position.set(side*x,y,z+1.4);half.add(jet);jets.push(jet)
  }
  box(grey,5.3,4.64,28,3,1.4,21)
  for(let i=0;i<9;i++)box(dark,5.3,5.4,20+i*2,2.65,.31,1.35)
  box(ivory,2,5.1,18,3.87,1.4,28)
  box(scarlet,1.98,5.9,25,3.85,.22,2.3)
  for(let i=0;i<10;i++)box(i%4?lit:amber,15.04,.45,1.33*i,.15,.38,.77)
 }
 const decal=document.createElement('canvas')
 decal.width=1024;decal.height=256
 const g=decal.getContext('2d')!
 g.fillStyle='#192031';g.font='bold 143px monospace';g.textAlign='center';g.fillText('BRISA   07',512,174)
 const label=mesh(panels,new T.PlaneGeometry(17,4.25),new T.MeshBasicMaterial({map:new T.CanvasTexture(decal),transparent:true}),0,5.84,14)
 label.rotation.set(-Math.PI/2,0,-Math.PI/2)
 const key=new T.DirectionalLight(0xffe6c6,3.3),fill=new T.DirectionalLight(0x84baff,2.6)
 key.position.set(44,40,-43);fill.position.set(-42,14,32)
 const rim=new T.HemisphereLight(0xc9d6ff,0x29304c,.65)
 panels.add(key,fill,rim)
 const stars=new T.BufferGeometry()
 const samples=[]
 for(let i=0;i<4900;i++){
   const v=new T.Vector3().randomDirection().multiplyScalar(480)
   samples.push(v.x,v.y,v.z)
 }
 stars.setAttribute('position',new T.Float32BufferAttribute(samples,3))
 sky.add(new T.Points(stars,new T.PointsMaterial({color:0xc2d7ff,size:1.04})))
 const planetMaterial=new T.ShaderMaterial({
  uniforms:{ruin:{value:0}},
  vertexShader:`varying vec3 n; varying vec3 local;
  void main(){local=normal;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float ruin;varying vec3 n;varying vec3 local;
  float hash(vec2 p){return fract(sin(dot(p,vec2(23.41,67.17)))*4129.134);}
  float noise(vec2 p){
   vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float terrain(vec2 p){
   float v=0.,a=.53;
   for(int i=0;i<6;i++){v+=a*noise(p);p=mat2(1.7,-1.2,1.2,1.7)*p+13.;a*=.5;}
   return v;
  }
  void main(){
   vec3 norm=normalize(n);
   float rim=pow(1.-max(0.,norm.z),3.);
   float sun=max(0.,dot(norm,normalize(vec3(.8,.25,.3))));
   vec2 p=local.xy+local.z*vec2(.31,.1);
   float h=terrain(p*4.8+2.7);
   vec3 ocean=mix(vec3(.008,.045,.18),vec3(.04,.44,.55),smoothstep(.41,.54,h));
   vec3 land=mix(vec3(.07,.24,.14),vec3(.56,.44,.24),smoothstep(.58,.8,h));
   vec3 base=mix(ocean,land,smoothstep(.55,.564,h));
   float clouds=terrain(p*vec2(7.,19.)+1.6*terrain(p*6.));
   vec3 c=mix(base,vec3(.94,.97,1.),smoothstep(.51,.73,clouds))*(.04+sun);
   c+=vec3(.24,.74,1.)*rim*(.4+sun);
   if(ruin>0.){
    vec2 broken=p+vec2(h,clouds)*.085;
    float fault=abs(terrain(broken*2.7+1.4)-.52);
    float vents=terrain(p*14.+clouds*.32);
    float scar=exp(-fault*104.)*(.25+smoothstep(.38,.6,vents));
    float fire=smoothstep(.57,.74,vents)*smoothstep(.4,.55,h);
    vec3 coal=c*vec3(.39,.29,.32)+vec3(.018,.004,.002);
    coal+=vec3(.95,.085,.003)*(scar*1.35+fire*2.+exp(-fault*18.)*.19);
    coal+=vec3(1.,.52,.1)*pow(fire,3.)+vec3(.92,.17,.025)*rim*sun;
    c=mix(c,coal,ruin);
   }
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`
 })
 const planet=mesh(sky,new T.SphereGeometry(76,80,54),planetMaterial,0,0,0)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 // Vesper is a broken rotating habitat with a missing section and cold pods.
 const wreck=new T.Group()
 sky.add(wreck)
 const rust=paint('#774035'),ash=paint('#535454'),char=paint('#22212c')
 const alarm=new T.MeshBasicMaterial({color:0xe32915})
 for(let i=0;i<26;i++){
  const a=i*Math.PI/14
  const segment=new T.Group()
  wreck.add(segment);segment.rotation.z=a
  mesh(segment,cube,i%4===0?rust:ash,25,0,0,6,5.25,8)
  mesh(segment,cube,char,25,0,4,4,4.7,1)
  mesh(segment,cylinder,i%3?grey:rust,25,0,5,1.4,1.4,3)
  if(i%4===1)mesh(segment,cube,char,13,0,0,21,1.5,2)
  if(i%5===1)mesh(segment,cube,alarm,28.2,0,2,.56,2,1)
 }
 mesh(wreck,cylinder,char,0,0,0,6,6,55)
 for(let i=0;i<8;i++)mesh(wreck,cylinder,i%3?ash:rust,0,0,i*6-21,8,8,4)
 for(const side of [-1,1]){
  mesh(wreck,cube,char,side*27,0,-18,55,1,1)
  for(let i=0;i<(side<0?5:3);i++){
   const panel=mesh(wreck,cube,dark,side*(36+i*5),0,-18,4,18,1)
   panel.rotation.x=.45+i*.07
   mesh(wreck,cube,ash,side*(34+i*5),0,-18,.32,19,.78).rotation.x=panel.rotation.x
  }
 }
 for(let i=0;i<37;i++){
  const shard=mesh(wreck,cube,i%3?ash:rust,24+Math.sin(i*9)*13,-9-i*.68,Math.sin(i*13)*18,.46,1+i%4,.61)
  shard.rotation.set(i,3*i,.8*i)
 }
 const outbound=new T.Group()
 sky.add(outbound)
 if(home){
  const plume=new T.ConeGeometry(.29,4,8).rotateX(-Math.PI/2)
  const blue=new T.MeshBasicMaterial({color:0x74cfff,transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false})
  for(let i=0;i<16;i++){
   const shuttle=new T.Group()
   outbound.add(shuttle)
   mesh(shuttle,cube,grey,0,0,0,1.3,1,4.4)
   mesh(shuttle,cube,ivory,0,.26,-.45,1.04,.8,3.8)
   mesh(shuttle,cube,dark,0,.68,-1.34,.9,.13,1)
   mesh(shuttle,cube,amber,0,.7,-1.85,.64,.12,.08)
   for(const side of [-1,1]){
    mesh(shuttle,cube,grey,side*1.29,0,.43,2.4,.28,1.32).rotation.y=-side*.43
    mesh(shuttle,cylinder,ivory,side*1.68,0,1,.46,.46,2.78)
    mesh(shuttle,cylinder,scarlet,side*1.68,0,1.74,.47,.47,.46)
    mesh(shuttle,cylinder,lit,side*1.68,0,2.43,.34,.34,.15)
    mesh(shuttle,plume,blue,side*1.68,0,4.5)
    const flare=new T.Sprite(glow);flare.position.set(side*1.68,0,3.3);flare.scale.setScalar(4);shuttle.add(flare)
   }
  }
 }
 let time=reduced?(home?20:18):0
 let alarmed=false
 const smooth=T.MathUtils.smoothstep
 let fired=false
 function frame(dt:number){
  time+=dt
  const pull=smooth(time,0,5),seal=smooth(time,2,4.8),turn=smooth(time,3.8,9.3)
  const narrow=T.MathUtils.clamp((1.1-camera.aspect)/.65,0,1.25)
  const radius=Math.max(128+narrow*71,92/camera.aspect)
  const travel=smooth(time,6,14),brake=home?smooth(time,7,13):smooth(time,11,16)
  const angle=turn*(1.02-.97*narrow)*(1-travel*.78)
  const elevation=1.16-turn*(.61-.37*narrow)
  const eye=new T.Vector3(-Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation))
  camera.position.lerpVectors(start,eye.multiplyScalar(radius),pull)
  camera.lookAt(aim.clone().multiplyScalar(1-pull))
  camera.updateMatrixWorld()
  const power=smooth(time,2,4.7)
  key.intensity=3.3*power;fill.intensity=2.6*power;rim.intensity=.65*power
  panels.visible=time>2
  halves[0].position.x=-30*(1-seal);halves[1].position.x=30*(1-seal)
  label.visible=seal===1
  if(seal>=.99)for(const obj of interior)obj.visible=false
  sky.position.copy(camera.position)
  sky.visible=time>1.6
  planet.scale.setScalar(.54+.83*travel)
  planet.position.set((-102+52*narrow)*(port?1:-1),89,-347).applyQuaternion(camera.quaternion)
  planet.rotation.set(.28,port?1.1:.28,.25+.12*travel)
  panels.position.set(-radius*(.21-.15*narrow)*brake,-radius*.085*brake,0).applyQuaternion(camera.quaternion)
  panels.scale.setScalar(1-.48*brake)
  if(home){
   const approach=smooth(time,5,16)
   rim.intensity+=approach*.86
   const size=Math.min(1,camera.aspect*1.34)
   const r=(23+63*approach)*size
   const y=55-35*approach
   planetMaterial.uniforms.ruin.value=smooth(time,6,12)
   planet.position.set(0,y,-335).applyQuaternion(camera.quaternion)
   planet.scale.setScalar(r/76)
   planet.quaternion.copy(camera.quaternion)
   planet.rotateY(.24+.27*approach+(reduced?0:.027*Math.sin(time*.12)))
   planet.rotateZ(.18)
   panels.position.set(-radius*(.28-.22*narrow)*brake,-radius*(.19-.036*narrow)*brake,0).applyQuaternion(camera.quaternion)
   panels.scale.setScalar(1-.62*brake)
   if(!fired&&time>4.8){ping(72,3,.09,149);fired=true}
   if(!alarmed&&time>14){alarmed=true;ping(236,.56,.05,129);ping(180,.88,.04,66,.66)}
   jets.forEach((s,i)=>s.scale.setScalar((9+12*approach)*(1-.66*brake)*(reduced?1:1+.045*Math.sin(time*8+i))))
   // All shuttles move out from the visible hemisphere, past the camera.
   outbound.quaternion.copy(camera.quaternion)
   outbound.children.forEach((v,i)=>{
    const age=((reduced?21:time)-9-i*.53)
    v.visible=age>0
    if(!v.visible)return
    const u=(age%10)/10
    const a=i*2.4+.42
    const side=Math.cos(a),up=Math.sin(a)
    const spread=r*(.33+.53*u)+u*45
    v.position.set(side*spread,y+up*spread,-335+r*.95+u*(321-r*.95))
    v.rotation.set(-up*.52,Math.PI+side*.52,-a+.25)
    v.scale.setScalar((1.43+i%3*.35)*smooth(u,0,.09)*(1-smooth(u,.88,1)))
   })
   wreck.visible=false
   return time>=21
  }
  wreck.visible=time>7
  wreck.position.set(radius*(.23-.17*narrow),radius*.09,-radius*(1.9-.94*brake)).applyQuaternion(camera.quaternion)
  wreck.quaternion.copy(camera.quaternion)
  wreck.rotateZ(-.35+.32*brake);wreck.rotateY(.58);wreck.rotateX(.21)
  wreck.scale.setScalar(.01+(.87-.4*narrow)*smooth(time,7,15))
  alarm.color.setScalar(.1);alarm.color.r=reduced?.7:.45+.4*Math.sin(time*4)
  if(!alarmed&&time>11){alarmed=true;ping(320,.7,.07,170);ping(320,.7,.07,170,.94)}
  if(!fired&&time>4.8){ping(72,2.6,.096,149);fired=true}
  jets.forEach((s,i)=>s.scale.setScalar((8+10*smooth(time,4.5,6))*(1-.94*brake)*(reduced?1:1+.05*Math.sin(time*8+i))))
  return time>16
 }
 function dispose(){
  camera.position.copy(start);camera.quaternion.copy(orientation);camera.updateMatrixWorld()
  scene.remove(exterior)
  for(const obj of interior)obj.visible=true
  exterior.traverse(n=>{
    if(n instanceof T.Mesh||n instanceof T.Sprite||n instanceof T.Points){
      if(!(n instanceof T.Sprite))n.geometry.dispose()
      n.material.map?.dispose();n.material.dispose()
    }
  })
 }
 return {frame,dispose,
  get phase(){return time<7?0:time<14?1:2},
  get reveal(){return smooth(time,0,2)}}
}
