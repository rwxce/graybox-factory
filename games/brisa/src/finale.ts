import * as T from 'three'
import {ping} from './echo'
import {nebula,plate} from './looks'

// A continuous cutaway-to-hull transition in the same scene and coordinates.
export function jump(scene:T.Scene,camera:T.PerspectiveCamera,from:T.Vector3,mode:'encounter'|'home'|'board'|'return'='encounter'){
 const home=mode==='home',crossingShips=mode==='board'||mode==='return'
 const far=camera.far
 camera.far=5200;camera.updateProjectionMatrix()
 const orientation=camera.quaternion.clone(),start=camera.position.clone(),aim=from.clone()
 aim.y+=.74
 const interior=scene.children.filter(n=>n.visible)
 const exterior=new T.Group()
 const panels=new T.Group()
 const sky=new T.Group()
 exterior.add(panels,sky)
 scene.add(exterior)
 const paint=(color:string,windows=false)=>plate(new T.MeshStandardMaterial({color,roughness:.5,metalness:.27,side:T.DoubleSide}),windows)
 const ivory=paint('#cbd1c7'),grey=paint('#667589'),dark=paint('#1c2839'),lived=paint('#536073',true),scarlet=paint('#de4929')
 const lit=new T.MeshBasicMaterial({color:new T.Color('#96f8ff').multiplyScalar(2)}),amber=new T.MeshBasicMaterial({color:new T.Color('#ff9c52').multiplyScalar(2)})
 const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2)
 function mesh(parent:T.Group,geometry:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,w=1,h=1,d=1){
  const piece=new T.Mesh(geometry,m)
  piece.position.set(x,y,z);piece.scale.set(w,h,d);parent.add(piece);return piece
 }
 const bells:T.MeshBasicMaterial[]=[]
 const halves:T.Group[]=[],jets:T.Sprite[]=[]
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')!,gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 gradient.addColorStop(0,'white');gradient.addColorStop(.15,'#71e6ffcb');gradient.addColorStop(.46,'#239eff59');gradient.addColorStop(1,'#276dff00')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const glow=new T.SpriteMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 // Each section describes longitudinal position, beam and roof height.
 const sections=[[-63,.42,2],[-59,6,6],[-54,9,7],[-44,9,7],[-34,10,7],[-24,11,7],[-16,13,7],[-8,14,7],[0,15,5],[14,15,4],[25,14,4],[40,12,3],[46,9,2]]
 for(const side of [-1,1]){
  const half=new T.Group();panels.add(half);halves.push(half)
  let mount=half
  const box=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>mesh(mount,cube,m,side*x,y,z,w,h,d)
  const tube=(m:T.Material,x:number,y:number,z:number,r:number,d:number)=>mesh(mount,cylinder,m,side*x,y,z,r,r,d)
  function ring([z,w,h]:number[]){
    return [[0,h+.5,z],[side*w*.67,h,z],[side*w,h-2.8,z],[side*w,-4,z],[side*w*.64,-6.8,z],[0,-7,z]]
  }
  for(let i=1;i<sections.length;i++){
    const a=ring(sections[i-1]),b=ring(sections[i])
    for(let j=0;j<5;j++){
      const vertices=[a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]].flat()
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals()
      const m=j>=2?dark:i===5||i===10?scarlet:j===0?ivory:lived
      mesh(half,geo,m,0,0,0)
    }
  }
  box(dark,4.6,-2,46,9.3,8.5,.4)
  box(grey,2.1,7.44,-36,3.8,.56,32)
  box(dark,2.05,7.86,-49,3.7,.45,6)
  for(let i=0;i<5;i++)box(lit,.42+i*.73,8.1,-50,.52,.06,2.4)
  for(let i=0;i<7;i++){
    box(dark,5.1,7.16,-29+i*2,2.1,.43,1.35)
    box(grey,5.1,7.46,-29+i*2,1.7,.23,.55)
  }
  for(let i=0;i<9;i++){
    box(dark,8.5,4.35,i*3.9+1,2.3,.77,3.55)
    box(i===1?scarlet:grey,8.5,4.8,i*3.9+1,1.99,.23,3.18)
    box(amber,8.4,4.96,i*3.9+.3,1,.04,.22)
  }
  // Engines stay on the keel as the two roof panels slide into place.
  mount=panels
  box(dark,5,-3.6,39,10,2.1,14)
  box(grey,7,-2.5,35,5,1.8,13)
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
    const bell=tube(lit.clone(),x,y,z+.95,r*.57,.21)
    bells.push(bell.material as T.MeshBasicMaterial)
    const jet=new T.Sprite(glow);jet.position.set(side*x,y,z+1.4);mount.add(jet);jets.push(jet)
  }
  mount=half
  if(side<0){
   box(grey,15,0,0,1,5,7)
   box(dark,15.55,0,0,.2,4,6)
   for(const border of [-1,1])box(amber,15.68,0,border*2.7,.1,3.8,.2)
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
   const v=new T.Vector3().randomDirection().multiplyScalar(4800)
   samples.push(v.x,v.y,v.z)
 }
 stars.setAttribute('position',new T.Float32BufferAttribute(samples,3))
 sky.add(nebula())
 sky.add(new T.Points(stars,new T.PointsMaterial({color:0xc2d7ff,size:9})))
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
 const planet=home?mesh(sky,new T.SphereGeometry(76,80,54),planetMaterial,0,0,0):null
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 // Vesper is a broken rotating habitat with a missing section and cold pods.
 const wreck=new T.Group()
 sky.add(wreck)
 const rust=paint('#774035'),ash=paint('#6b6a66'),char=paint('#22212c')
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
 const trafficLight=lit.clone()
 const outbound=new T.Group()
 sky.add(outbound)
 // A single transport crosses between the two docking ports. Distant
 // evacuation traffic uses the same silhouette at a much smaller scale.
 const plume=new T.ConeGeometry(.38,6,8).rotateX(Math.PI/2)
 const blue=new T.MeshBasicMaterial({color:0x9fe5ff,transparent:true,opacity:.8,depthWrite:false})
 for(let i=0;i<(crossingShips?1:home?15:0);i++){
  const shuttle=new T.Group()
  outbound.add(shuttle)
  mesh(shuttle,cube,ivory,0,0,0,1.4,1,5)
  mesh(shuttle,cube,dark,0,.49,-1.2,1.25,.25,1.3)
  for(const side of [-1,1]){
   mesh(shuttle,cube,grey,side*1.14,0,.45,1.9,.26,1.35).rotation.y=-side*.46
   mesh(shuttle,cylinder,trafficLight,side*.54,0,2.52,.32,.32,.2)
  }
  if(crossingShips){
   mesh(shuttle,cube,grey,0,-.45,.06,1.58,.36,4.6)
   mesh(shuttle,cube,scarlet,0,0,.24,1.46,1.04,.42)
   mesh(shuttle,cube,dark,0,.23,-2.36,1.45,.46,.54).rotation.x=.32
   mesh(shuttle,cube,lit,0,.31,-2.65,1.08,.08,.04)
   for(const side of [-1,1]){
    mesh(shuttle,cylinder,grey,side*.89,0,1.45,.39,.39,2.1)
    mesh(shuttle,cylinder,scarlet,side*.89,0,1.98,.41,.41,.3)
    mesh(shuttle,cylinder,dark,side*.89,0,2.49,.37,.37,.39)
    mesh(shuttle,cylinder,lit,side*.89,0,2.7,.26,.26,.05)
    mesh(shuttle,cube,amber,side*1.93,.02,.86,.12,.29,.28)
    mesh(shuttle,cube,grey,side*.86,.52,1.8,.14,.98,.78).rotation.z=-side*.33
   }
  }
  mesh(shuttle,plume,blue,0,0,5.5)
  const flare=new T.Sprite(glow);flare.position.z=3;flare.scale.setScalar(6);shuttle.add(flare)
 }
 // Nearby ice gives the tracking shot parallax against the fixed star field.
 const ice=new T.BufferGeometry(),grains=[]
 for(let i=0;i<1650;i++){
  const a=i*2.4,r=32+Math.random()*240
  grains.push(Math.cos(a)*r,Math.sin(a)*r,120-Math.random()*2450)
 }
 ice.setAttribute('position',new T.Float32BufferAttribute(grains,3))
 const dust=new T.Points(ice,new T.PointsMaterial({color:0xb1cbef,size:.42,transparent:true,opacity:.46,depthWrite:false}))
 exterior.add(dust)
 // Three escorts join BRISA only after the radio exchange.
 const convoy=new T.Group()
 if(home){
  for(let i=0;i<3;i++)convoy.add(outbound.children[i].clone())
  exterior.add(convoy)
  convoy.visible=false
 }
 let resolution:number|undefined,quarantine=false
 function resolve(sent:boolean){
  if(!home||resolution!==undefined)return
  resolution=time
  quarantine=sent
  ping(sent?130:66,3,.07,sent?28:180)
 }
 let time=reduced?(home?20:18):0
 let alarmed=false
 const smooth=T.MathUtils.smoothstep
 let fired=false
 function frame(dt:number){
  time+=dt
  const t=crossingShips?16:home?4.6+time*.76:time
  const pull=smooth(t,0,4.2),seal=smooth(t,1.9,4.6)
  const width=Math.min(1,camera.aspect)
  const narrow=T.MathUtils.clamp((1.1-camera.aspect)/.65,0,1)
  const travel=smooth(t,4.6,home?19:16),brake=smooth(t,12,16)
  // Track the real stern along -Z. Maintain clearance above the roof while
  // pulling out from the bridge, then let the ship outrun the camera.
  const follow=50+Math.max(78,70/width)
  const distance=follow*(1+.29*travel)
  const eye=new T.Vector3((.018*travel)*distance,distance*.225,distance)
  camera.position.lerpVectors(start,eye,pull)
  camera.position.y+=Math.sin(Math.PI*pull)*19
  camera.lookAt(aim.clone().lerp(new T.Vector3(0,.122*distance,-4),pull))
  camera.updateMatrixWorld()
  dust.visible=t>4.6
  dust.position.z=travel*(home?1950:1320)
  dust.material.opacity=.46*smooth(t,4.6,6.6)*(1-smooth(travel,.85,1))
  const power=smooth(t,2,4.7)
  key.intensity=3.3*power;fill.intensity=2.6*power;rim.intensity=.65*power
  panels.visible=t>2
  halves[0].position.x=-30*(1-seal);halves[1].position.x=30*(1-seal)
  label.visible=seal===1
  if(seal>=.99)for(const obj of interior)obj.visible=false
  sky.position.copy(camera.position)
  sky.visible=t>1.6
  if(sky.visible)for(const obj of interior)if(obj instanceof T.Points)obj.visible=false
  if(planet){
   const range=Math.max(805,455/width)+1950*(1-travel)
   planet.position.set(0,0,-range)
   planet.rotation.set(.05,.24+.27*travel+(reduced?0:.027*Math.sin(time*.12)),.18)
   rim.intensity+=travel*.86
   const r=76
   planetMaterial.uniforms.ruin.value=smooth(time,7,13)
   if(!fired&&time>4.8){ping(72,3,.09,149);fired=true}
   if(!alarmed&&time>14){alarmed=true;ping(236,.56,.05,129);ping(180,.88,.04,66,.66)}
   jets.forEach((s,i)=>s.scale.setScalar((10+11*smooth(t,4.6,7))*(1-.45*brake)*(reduced?1:1+.045*Math.sin(time*8+i))))
   // Two lanes emerge from behind the limb. The sphere occludes each
   // departure until it clears the horizon, with no fade or scale trick.
   outbound.position.copy(planet.position)
   outbound.children.forEach((v,i)=>{
    const lane=i%2,side=lane?1:-1
    const age=(reduced?21:time)-8-i*1.38
    const u=Math.max(0,age%20.7)/20.7
    const x=.36+.14*lane+.035*Math.sin(i*17)+.29*(1-narrow)
    const h=Math.sqrt(1-x*x)-.09
    v.visible=age>0
    const dx=side*(1.12-.64*narrow),dy=.56+.56*narrow
    v.position.set(r*(side*x+dx*u),r*(h+dy*u),r*(.08+.48*u))
    v.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),new T.Vector3(dx,dy,.48).normalize())
    v.scale.setScalar(r*.007*(1-smooth(u,.8,1)))
   })
   if(resolution!==undefined){
    const elapsed=time-resolution
    const u=reduced?1:smooth(elapsed,0,5)
    if(quarantine){
     // The four bells die in sequence. Leave the hull silhouetted in orbit.
     jets.forEach((jet,i)=>{
      const power=reduced?0:1-smooth(elapsed,i*.52,i*.52+1)
      jet.scale.multiplyScalar(power)
      bells[i].color.set(0x96f8ff).multiplyScalar(power)
     })
     lit.color.set(0x96f8ff).multiplyScalar(1-u)
     amber.color.set(0xff9c52).multiplyScalar(1-u)
     key.intensity*=1-.94*u
     fill.intensity*=1-.85*u
     rim.intensity*=1-.8*u
    }else{
     // Recede along a safe heading below the planet, with the three survivors.
     const run=distance*.64*u
     panels.position.set(-run*.12,-run*.085,-run)
     convoy.visible=true
     convoy.position.copy(panels.position)
     convoy.children.forEach((escort,i)=>{
      const side=i===0?-1:1
      const x=side*(i===0?38:i===2?44:31)*(1+.9*(1-u))
      escort.position.set(x,-5-i*3,-36+i*12+82*(1-u))
      escort.scale.setScalar(i===0?1.9:1.2)
      escort.rotation.y=.12
     })
    }
   }
   wreck.visible=false
   return time>=21
  }
  // Vesper crosses from starboard and settles off the port bow for transfer.
  const crossing=smooth(t,5,15.8)
  const depth=Math.max(330,226/width)+1320*(1-travel)
  const halfView=depth*camera.aspect*Math.tan(T.MathUtils.degToRad(camera.fov/2))
  const lateral=T.MathUtils.lerp(halfView+74,-Math.min(halfView*.24,64),crossing)
  const dock=new T.Vector3(lateral,22+26*(1-crossing),-depth)
  wreck.position.copy(dock)
  wreck.rotation.set(.16,.51,-.24+.21*travel)
  if(crossingShips){
   // Track a single flight path in world coordinates, in either direction.
   sky.position.set(0,0,0)
   wreck.position.set(-195,12,-110)
   wreck.rotation.set(.05,1.05,-.16)
   const berth=new T.Vector3(0,0,31).applyQuaternion(wreck.quaternion).add(wreck.position)
   const u=smooth(time,.35,6.65),sign=mode==='board'?1:-1
   const progress=sign>0?u:1-u
   const boat=outbound.children[0]
   const port=new T.Vector3(-18,1,0)
   const axis=berth.clone().sub(port).normalize()
   const side=new T.Vector3(axis.z,0,-axis.x)
   boat.position.lerpVectors(port,berth,progress)
   boat.position.y+=Math.sin(Math.PI*progress)*7
   const tangent=axis.clone()
   tangent.y+=.125*Math.cos(Math.PI*progress)
   boat.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),tangent.normalize().multiplyScalar(sign))
   boat.rotateZ(.12*Math.sin(2*Math.PI*progress))
   boat.scale.setScalar(1.35)
   const arc=Math.sin(Math.PI*u)
   const reach=(1+.85*arc)/Math.max(.5,width)
   camera.position.copy(boat.position).addScaledVector(side,(34-28*arc)*reach)
   camera.position.addScaledVector(axis,-sign*reach*32*arc)
   camera.position.y+=12+9*u+9*arc
   camera.lookAt(boat.position.clone().addScaledVector(axis,sign*(4+17*arc)))
   camera.updateMatrixWorld()
   jets.forEach(s=>s.scale.setScalar(5))
   return time>=7
  }
  alarm.color.setScalar(.1);alarm.color.r=reduced?.7:.45+.4*Math.sin(time*4)
  if(!alarmed&&time>11){alarmed=true;ping(320,.7,.07,170);ping(320,.7,.07,170,.94)}
  if(!fired&&time>4.8){ping(72,2.6,.096,149);fired=true}
  jets.forEach((s,i)=>s.scale.setScalar((8+10*smooth(time,4.5,6))*(1-.58*brake)*(reduced?1:1+.05*Math.sin(time*8+i))))
  return time>16
 }
 function dispose(){
  camera.far=far;camera.updateProjectionMatrix()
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
 return {frame,dispose,resolve,
  get phase(){return time<7?0:time<14?1:2},
  get reveal(){return mode!=='encounter'?1:smooth(time,0,2)}}
}
