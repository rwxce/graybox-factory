import * as T from 'three'
import { M } from './looks'

const V = T.Vector3
type Point = (u:number,v:number)=>T.Vector3
const { sin, cos, PI, sqrt } = Math
const mix=T.MathUtils.lerp

// Section-built estate car. Longitudinal stations run from the nose (-Z) to the tail.
export function coachwork(car:T.Group, door:T.Group, paint:T.Material, trim:T.Material, alloy:T.Material) {
  function surface(parent:T.Object3D, material:T.Material, n:number,m:number, sample:Point) {
    const xyz:number[]=[], indices:number[]=[]
    for(let i=0;i<=n;i++) for(let j=0;j<=m;j++){
      xyz.push(...sample(i/n,j/m).toArray())
      const a=i*(m+1)+j,b=a+m+1
      if(i<n && j<m) indices.push(a,b,a+1,b,b+1,a+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setIndex(indices); geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    parent.add(mesh)
    return mesh
  }
  function piping(parent:T.Object3D,mat:T.Material,r:number,points:T.Vector3[]) {
    const curve=new T.CatmullRomCurve3(points)
    parent.add(new T.Mesh(new T.TubeGeometry(curve,Math.max(10,points.length*2),r,7,false),mat))
  }
  const both=(m:T.Material)=>{const copy=m.clone();copy.side=T.DoubleSide;return copy}
  const enamel=both(paint), black=both(trim), chrome=both(alloy), windows=both(M.glass)
  const width=(z:number)=>.894-.124*Math.pow(z/2.09,8)+.035*Math.exp(-((Math.abs(z)-1.33)**2)/.08)
  const belt=(z:number)=>.956+.024*z-.16*Math.pow(Math.max(0,-z/2.09),6)-.087*Math.pow(Math.max(0,z/2.09),12)
  const arch=(z:number)=>.31+sqrt(Math.max(0,.419**2-(Math.abs(z)-1.33)**2))
  const flank=(s:number,z:number,v:number)=>new V(s*(width(z)+.014*sin(v*PI)-.044*(1-v)**6-.04*v**8),mix(arch(z),belt(z),v),z)
  for(const s of [-1,1]){
    for(const [a,b] of [[-2.09,-.90],[-.90,.32],[.32,2.09]]){
      const onDoor=s<0 && a===-.90
      const parent=onDoor?door:car
      const offset=onDoor?door.position:new V()
      surface(parent,enamel,64,12,(u,v)=>flank(s,mix(a,b,u),v).sub(offset))
      piping(parent,chrome,.009,Array.from({length:22},(_,i)=>flank(s,mix(a,b,i/21),.98).sub(offset)))
      if(a!==-2.09) piping(parent,black,.004,[0,.25,.5,.75,1].map(v=>flank(s,a,v).sub(offset)))
    }
    for(const z of [-1.33,1.33]){
      const arc=Array.from({length:31},(_,i)=>flank(s,z+.418*cos(PI*i/30),.08))
      piping(car,black,.031,arc)
      surface(car,black,32,3,(u,v)=>new V(s*(.90-.28*v),.31+.413*sin(PI*u),z+.413*cos(PI*u)))
      for(let i=0;i<8;i++){
        const a=i*PI/4
        piping(car,chrome,.017,[.056,.176].map(r=>new V(s*.969,.35+r*cos(a),z+r*sin(a))))
      }
    }
    piping(car,black,.047,[-.93,0,.92].map(z=>new V(s*.855,.316,z)))
    // Raked A pillar, tapered side glass and curved rear quarter.
    for(const [a,b,c,d] of [[-1.10,.32,-.64,.32],[.32,1.10,.32,1.08],[1.10,1.89,1.08,1.52]]){
      const moving=a<0 && s<0
      const parent=moving?door:car
      const pane=(u:number,v:number)=>{
        const z=mix(mix(a,b,u),mix(c,d,u),v)
        return new V(s*(mix(width(z)-.045,.698,v)+.021*sin(PI*v)),mix(belt(z),1.518-.04*v*u*(d>1.5?1:0),v),z).sub(moving?door.position:new V())
      }
      surface(parent,windows,12,8,pane)
      piping(parent,black,.022,[0,.33,.66,1].map(v=>pane(1,v)))
      piping(parent,black,.018,[0,.33,.66,1].map(u=>pane(u,1)))
    }
    for(const [z1,z2] of [[-1.10,-.64],[1.89,1.52]]){
      piping(car,enamel,z1<0?.044:.076,[new V(s*(width(z1)-.04),belt(z1),z1),new V(s*.793,1.23,(z1+z2)/2),new V(s*.69,1.51,z2)])
    }
    piping(car,black,.021,[-.44,-.33,1.22,1.36].map((z,i)=>new V(s*.57,i===0||i===3?1.57:1.64,z)))
    for(const z of [.16,1.00]){
      const front=s<0&&z<.32
      piping(front?door:car,chrome,.013,[-.09,-.06,.06,.09].map(d=>new V(s*(width(z)+(.09-Math.abs(d))*.42),.818,z+d).sub(front?door.position:new V())))
    }
  }
  surface(car,enamel,32,16,(u,v)=>{
    const x=2*u-1,z=mix(-2.09,-1.1,v)
    return new V(x*(width(z)-.04),belt(z)+.064*(1-x*x)+.016*sin(PI*v),z)
  })
  surface(car,enamel,28,30,(u,v)=>{
    const x=2*u-1
    return new V(x*(.728-.034*(2*v-1)**6),1.522+.073*(1-x*x)+.037*sin(PI*v)-.04*v**5,mix(-.69,1.59,v))
  })
  for(const s of [-1,1]){
    const z=s*2.09
    surface(car,windows,30,12,(u,v)=>{
      const x=u*2-1,base=s<0?-1.10:1.89
      return new V(x*mix(width(base)-.04,.69,v),mix(belt(base)+.035*(1-x*x),s<0?1.536:1.493,v),mix(base,s<0?-.64:1.52,v)+s*.057*(1-x*x)*sin(v*PI))
    })
    surface(car,enamel,32,10,(u,v)=>{
      const x=2*u-1
      return new V(x*(width(z)-.04*v**8),mix(.3,belt(z)+.064*(1-x*x),v),z+s*.05*(1-x*x)*sin(PI*v))
    })
    piping(car,black,.083,Array.from({length:33},(_,i)=>{
      const x=i/16-1
      return new V(.82*x,.405,s*(2.12-.29*x**8))
    }))
    if(s>0) surface(car,enamel,24,8,(u,v)=>{
      const x=2*u-1,p=mix(1.89,2.09,v)
      return new V(x*(width(p)-.04),belt(p)+.064*(1-x*x),p)
    })
  }
  const lens=new T.MeshPhongMaterial({color:0xbfc9c5,shininess:85,emissive:0x28251c})
  for(const s of [-1,1]){
    for(const x of [.50,.704]){
      const rim=new T.Mesh(new T.TorusGeometry(.098,.014,10,40),chrome)
      rim.position.set(s*x,.649,-2.131);car.add(rim)
      const lamp=new T.Mesh(new T.SphereGeometry(.096,30,15),lens.clone())
      lamp.position.copy(rim.position);lamp.scale.z=.41;lamp.name='lamp';car.add(lamp)
    }
    const rear=new T.Mesh(new T.CapsuleGeometry(.082,.148,8,24),new T.MeshPhongMaterial({color:0x971c17,emissive:0x490303}))
    rear.position.set(s*.663,.685,2.118);rear.scale.z=.55;car.add(rear)
  }
  for(let i=0;i<6;i++) piping(car,i===0||i===5?chrome:black,.016,[-.377,0,.377].map(x=>new V(x,.55+i*.036,-2.153+.055*x*x)))
  // Padded dash cowl and a recessed binnacle.
  surface(car,black,40,12,(u,v)=>{
    const x=1.68*u-.84
    return new V(x,.925+.065*sin(v*PI)+.158*Math.exp(-(((x+.32)/.27)**4))*v,mix(-1.11,-.48,v))
  })
  piping(car,black,.029,Array.from({length:33},(_,i)=>new V(-.32+.30*cos(i*PI/32),.956+.158*sin(i*PI/32),-.463)))
}
