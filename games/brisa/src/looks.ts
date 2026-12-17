import * as T from 'three'
import {cell,cells,directions} from './decks'

// Light and surface for both ships. Lamps never move, so their light is worked out once, at load, into a
// small map of the deck seen from above: colour in one texture, main direction in the other. Sampling it
// costs the same with three lamps or three hundred, which is what lets a phone light every room.
const RES=5,POWER=.34
const lamps=new Map<string,{x:number,y:number,z:number,r:number,g:number,b:number}>()
export function lamp(color:T.Color,x:number,y:number,z:number,power:number){
 // Neighbouring glows act as one source.
 // Lamps glow in their colour but light a little whiter, or a red room would leave nothing but red.
 const pale=(color.r+color.g+color.b)/3*.3
 color=new T.Color(color.r*.7+pale,color.g*.7+pale,color.b*.7+pale)
 const key=[x,y,z].map(v=>Math.round(v*1.4)).join()
 const old=lamps.get(key)
 if(old){old.r+=color.r*power;old.g+=color.g*power;old.b+=color.b*power}
 else lamps.set(key,{x,y,z,r:color.r*power,g:color.g*power,b:color.b*power})
}

const uniforms={
 deckLight:{value:null as T.Texture|null},deckFrom:{value:null as T.Texture|null},
 deckArea:{value:new T.Vector4()},wear:{value:null as T.Texture|null}
}

export function bakeLight(){
 const all=[...cells.values()]
 const x0=Math.min(...all.map(c=>c.x))-4,z0=Math.min(...all.map(c=>c.z))-4
 const w=(Math.max(...all.map(c=>c.x))+4-x0)*RES,h=(Math.max(...all.map(c=>c.z))+4-z0)*RES
 // Deck height per texel, or NaN where there is no floor and light stops.
 const deck=new Float32Array(w*h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)deck[i+j*w]=cell(x0+(i+.5)/RES,z0+(j+.5)/RES)?.y??NaN
 const light=new Float32Array(w*h*4),from=new Float32Array(w*h*4)
 const reach=6.5
 for(const l of lamps.values()){
  const li=(l.x-x0)*RES,lj=(l.z-z0)*RES,span=reach*RES
  // A lamp on a wall shines from the tile in front of it.
  let home=NaN,ci=Math.floor(li),cj=Math.floor(lj)
  for(let r=0;r<6&&Number.isNaN(home);r++)for(const [a,b] of [[0,0],...directions]){
   const u=ci+a*r/2,v=cj+b*r/2
   if(!Number.isNaN(deck[u+v*w]??NaN)){home=deck[u+v*w];ci=u;cj=v;break}
  }
  if(Number.isNaN(home))continue
  const bright=l.r*.3+l.g*.6+l.b*.1
  for(let j=Math.max(0,Math.ceil(lj-span));j<Math.min(h,lj+span);j++)for(let i=Math.max(0,Math.ceil(li-span));i<Math.min(w,li+span);i++){
   const y=deck[i+j*w]
   if(!(Math.abs(y-home)<1.6))continue
   const dx=(li-i)/RES,dz=(lj-j)/RES,up=Math.max(.25,l.y-y),d2=dx*dx+dz*dz
   if(d2>reach*reach)continue
   const steps=Math.ceil(Math.sqrt(d2)*RES/2)
   let clear=1
   for(let s=1;s<steps;s++){
    const u=Math.round(i+(ci-i)*s/steps),v=Math.round(j+(cj-j)*s/steps)
    if(Number.isNaN(deck[u+v*w])){clear=0;break}
   }
   if(!clear)continue
   const fade=(1-d2/(reach*reach))**2/(d2+up*up*.5+.5)
   const k=4*(i+j*w)
   light[k]+=l.r*fade*POWER;light[k+1]+=l.g*fade*POWER;light[k+2]+=l.b*fade*POWER
   const len=Math.sqrt(d2+up*up),m=bright*fade/len
   from[k]+=dx*m;from[k+1]+=up*m;from[k+2]+=dz*m;from[k+3]+=bright*fade
  }
 }
 // Walls stand just outside the floor: carry the light of the nearest tile out to them.
 const filled=Uint8Array.from(deck,y=>Number.isNaN(y)?0:1)
 for(let pass=0;pass<4;pass++){
  const before=filled.slice()
  for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
   const n=i+j*w
   if(before[n])continue
   const near=[n-1,n+1,n-w,n+w].filter(m=>before[m])
   if(!near.length)continue
   for(let c=0;c<4;c++)for(const map of [light,from])map[n*4+c]=near.reduce((s,m)=>s+map[m*4+c],0)/near.length
   filled[n]=1
  }
 }
 const texture=(data:Float32Array)=>{
  const t=new T.DataTexture(Uint16Array.from(data,v=>T.DataUtils.toHalfFloat(Math.min(v,900))),w,h,T.RGBAFormat,T.HalfFloatType)
  t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
 }
 uniforms.deckLight.value=texture(light);uniforms.deckFrom.value=texture(from)
 uniforms.deckArea.value.set(x0,z0,RES/w,RES/h)
}

// Tileable wear: red is grime, green is fine scratches, blue is slow damp patches.
function wear(){
 const n=256,data=new Uint8Array(n*n*4)
 let seed=7
 const random=()=>(seed=(seed*16807)%2147483647)/2147483647
 const noise=(size:number)=>{
  const grid=Float32Array.from({length:size*size},random)
  return (x:number,y:number)=>{
   const u=x/n*size,v=y/n*size,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j
   const a=s*s*(3-2*s),b=t*t*(3-2*t),at=(p:number,q:number)=>grid[p%size+q%size*size]
   return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b
  }
 }
 const octaves=[5,11,23,47,96].map(noise),slow=[3,7,15].map(noise)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=4*(x+y*n)
  data[k]=255*octaves.reduce((s,f,i)=>s+f(x,y)*[.3,.25,.2,.15,.1][i],0)
  data[k+1]=110+random()*50
  data[k+2]=255*slow.reduce((s,f,i)=>s+f(x,y)*[.55,.3,.15][i],0)
  data[k+3]=255
 }
 for(let i=0;i<130;i++){
  let x=random()*n,y=random()*n
  const a=random()*6.28,length=8+random()*60,shade=random()>.5?235:40
  for(let s=0;s<length;s++){x+=Math.cos(a);y+=Math.sin(a);data[4*((Math.floor(x)+n*4)%n+(Math.floor(y)+n*4)%n*n)+1]=shade}
 }
 const t=new T.DataTexture(data,n,n)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
 return t
}

// `surface` adds the ship's metal on top of the light: 'box' also rounds and wears every edge, in the
// shader, so thousands of plain boxes stay one cheap mesh.
export function dress<M extends T.MeshStandardMaterial>(material:M,surface?:'box'|'round'):M{
 if(material.userData.dressed)return material
 material.userData.dressed=true
 if(surface)uniforms.wear.value??=wear()
 material.defines={...material.defines,...(surface?{SURFACE:1}:{}),...(surface==='box'?{EDGES:1}:{})}
 material.customProgramCacheKey=()=>'deck'+(surface??'')
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader=`varying vec3 deckPos;
  #ifdef SURFACE
  varying vec3 local,size,face;varying mat3 axes;
  #endif
  `+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  vec4 spot=vec4(transformed,1.);
  #ifdef USE_INSTANCING
  spot=instanceMatrix*spot;
  #endif
  deckPos=(modelMatrix*spot).xyz;
  #if defined(SURFACE)&&defined(USE_INSTANCING)
  size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  local=position*size;face=normal;
  axes=normalMatrix*mat3(instanceMatrix[0].xyz/size.x,instanceMatrix[1].xyz/size.y,instanceMatrix[2].xyz/size.z);
  #endif`)
  shader.fragmentShader=`varying vec3 deckPos;
  uniform sampler2D deckLight,deckFrom,wear;uniform vec4 deckArea;
  #ifdef SURFACE
  varying vec3 local,size,face;varying mat3 axes;
  #endif
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  float damp=0.;
  #ifdef SURFACE
  {
   vec3 flat_=abs(face);
   vec2 uv=flat_.y>.6?local.xz:flat_.x>.6?local.zy:local.xy;
   // Every piece starts somewhere else in the texture.
   vec3 ground=flat_.y>.6?vec3(deckPos.xz,0.):vec3(uv,0.);
   vec3 dirt=texture2D(wear,ground.xy*.43+floor(deckPos.y)*.31).rgb;
   float fine=texture2D(wear,ground.xy*1.1).g;
   float slow=texture2D(wear,deckPos.xz*.071).b;
   float grime=smoothstep(.38,.72,dirt.r);
   float edge=0.;
   #ifdef EDGES
   vec3 gap=size*.5-abs(local);
   vec3 around=1.-flat_;
   float round_=min(.045,.3*min(size.x,min(size.y,size.z)));
   vec3 bend=around*clamp(1.-gap/round_,0.,1.)*step(abs(face),vec3(.5));
   normal=normalize(normal+axes*(sign(local)*bend*bend)*.95);
   edge=max(bend.x,max(bend.y,bend.z));
   float reach=1.-min(1.,min(gap.x+flat_.x*9.,min(gap.y+flat_.y*9.,gap.z+flat_.z*9.))/.16);
   grime=max(grime*.8,reach*reach*.7*dirt.r*1.6);
   #endif
   float bare=smoothstep(.35,.75,edge*(.55+dirt.r))*.8;
   diffuseColor.rgb*=mix(1.12,.5,grime)*(.86+.28*fine);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.045,bare);
   roughnessFactor=clamp(mix(.42,.8,grime)+(fine-.5)*.3-bare*.18,.2,1.);
   metalnessFactor=mix(.25,.6,bare);
   if(flat_.y>.6&&face.y>0.&&size.y<.35){
    damp=smoothstep(.5,.66,slow+dirt.r*.12);
    diffuseColor.rgb*=1.-.45*damp;roughnessFactor=mix(roughnessFactor,.27,damp);
   }
  }
  #endif`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
  {
   vec3 n=inverseTransformDirection(normal,viewMatrix);
   vec3 view=normalize(cameraPosition-deckPos);
   vec2 here=(deckPos.xz+n.xz*.5-deckArea.xy)*deckArea.zw;
   vec3 glow=texture2D(deckLight,here).rgb;
   vec4 from=texture2D(deckFrom,here);
   vec3 toward=from.xyz/max(from.w,.0001);
   float focus=min(1.,length(toward));
   vec3 l=normalize(toward+vec3(0.,.02,0.));
   float facing=mix(.6,clamp(dot(n,l)*.75+.25,0.,1.)*1.25,focus);
   reflectedLight.indirectDiffuse+=glow*facing*BRDF_Lambert(material.diffuseColor)*3.14;
   // A slanted look at the floor shows the light of whatever stands behind it.
   vec3 bounce=reflect(-view,n);
   vec3 mirror=texture2D(deckLight,(deckPos.xz+bounce.xz*(1.2+damp)-deckArea.xy)*deckArea.zw).rgb;
   float gloss=1.-roughnessFactor;
   float rim=.05+.95*pow(1.-clamp(dot(n,view),0.,1.),5.);
   vec3 half_=normalize(l+view);
   float spark=pow(max(dot(n,half_),0.),mix(6.,160.,gloss*gloss))*gloss*focus;
   reflectedLight.indirectSpecular+=glow*spark*.7+mirror*gloss*gloss*(rim+.10*damp+.08*metalnessFactor);
  }`)
 }
 return material
}

// Hull plating for the exterior shots: staggered panels, soot and a few lit portholes, drawn from the
// piece's own metres so large and small parts share one scale.
export function plate(material:T.MeshStandardMaterial,windows=false){
 uniforms.wear.value??=wear()
 material.defines={...material.defines,...(windows?{WINDOWS:1}:{})}
 material.customProgramCacheKey=()=>'hull'+windows
 material.onBeforeCompile=shader=>{
  shader.uniforms.wear=uniforms.wear
  shader.vertexShader='varying vec3 hull;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  hull=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));`)
  shader.fragmentShader='varying vec3 hull;uniform sampler2D wear;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {
   vec3 f=abs(cross(dFdx(hull),dFdy(hull)));
   vec2 p=f.x>f.y&&f.x>f.z?hull.zy:f.y>f.z?hull.zx:hull.xy;
   vec2 q=p/vec2(3.1,1.45);q.x+=.5*mod(floor(q.y),2.);
   vec2 id=floor(q),c=fract(q);
   float tone=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5);
   vec2 d=min(c,1.-c)*vec2(3.1,1.45);
   float far=clamp(length(fwidth(p))*2.,.0,1.);
   float seam=1.-smoothstep(.02,.05+length(fwidth(p)),min(d.x,d.y));
   vec3 dirt=texture2D(wear,p*.06).rgb;
   diffuseColor.rgb*=(.74+.36*tone)*(1.-.45*smoothstep(.45,.75,dirt.r))*(1.-.7*seam*(1.-.6*far));
   roughnessFactor=clamp(.3+.45*dirt.r+.2*(tone-.5),.1,1.);
   #ifdef WINDOWS
   vec2 w=abs(fract(c*vec2(5.,1.))-.5)*vec2(.62,1.45);
   if(tone>.8)totalEmissiveRadiance+=vec3(1.5,1.05,.55)*(1.-smoothstep(.1,.13+length(fwidth(p)),max(w.x,w.y)))*step(.25,fract(tone*91.+floor(c.x*5.)*.37));
   #endif
  }`)
 }
 return material
}

export function nebula(){
 const sky=new T.Mesh(new T.SphereGeometry(4900,24,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;
  float hash(vec3 p){return fract(sin(dot(p,vec3(23.41,67.17,41.3)))*4129.134);}
  float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+1.),f.x),f.y),f.z);}
  float cloud(vec3 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.1+7.;a*=.5;}return v;}
  void main(){
   vec3 p=normalize(d)*2.3;
   float warp=cloud(p*1.4+3.),mass=smoothstep(.42,.8,cloud(p+warp*1.5)),lane=smoothstep(.45,.62,cloud(p*2.2+11.+warp));
   vec3 c=vec3(.0025,.0035,.009)+mass*mix(vec3(.012,.05,.075),vec3(.10,.025,.035),smoothstep(.35,.65,warp))*(1.-.75*lane);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`
 }))
 sky.renderOrder=-10
 return sky
}
