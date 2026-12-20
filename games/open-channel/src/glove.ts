import * as T from 'three'
import { finish } from './surfaces'

const V=T.Vector3
const leather=finish('brown_leather',1,1,.48)
leather.roughness=.54
const suede=leather.clone();suede.color.multiplyScalar(.47)
const shell=finish('denim_fabric_03',1.5,2,.76,0xb6aea1)
const binding=new T.MeshStandardMaterial({color:0x252326,roughness:.86})
const thread=new T.MeshStandardMaterial({color:0xbe9461})
type XYZ=[number,number,number]

// Continuous elliptical sections through the knuckles. Each finger has its own bend plane.
function sweep(parent:T.Group, mat:T.Material, radii:number[], sides=14){
  const count=radii.length,geo=new T.BufferGeometry(),verts=new Float32Array(count*(sides+1)*3)
  const uv:number[]=[],tri:number[]=[]
  for(let i=0;i<count;i++) for(let j=0;j<=sides;j++){
    uv.push(j/sides,i/(count-1))
    const a=i*(sides+1)+j,b=a+sides+1
    if(i<count-1&&j<sides)tri.push(a,a+1,b,b,a+1,b+1)
  }
  geo.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(tri)
  const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;parent.add(mesh)
  const normal=new V(), binormal=new V(), tangent=new V(),sample=new V()
  return (path:T.Vector3[],axis=new V(0,1,0),flat=1)=>{
    normal.copy(axis)
    for(let i=0;i<count;i++){
      tangent.subVectors(path[Math.min(i+1,count-1)],path[Math.max(0,i-1)]).normalize()
      binormal.crossVectors(tangent,normal).normalize()
      normal.crossVectors(binormal,tangent)
      for(let j=0;j<=sides;j++){
        const a=j*2*Math.PI/sides,r=radii[i]
        sample.copy(path[i]).addScaledVector(normal,r*Math.cos(a)).addScaledVector(binormal,r*flat*Math.sin(a))
        sample.toArray(verts,3*(i*(sides+1)+j))
      }
    }
    geo.attributes.position.needsUpdate=true;geo.computeVertexNormals()
  }
}
function pts(...p:XYZ[]){return p.map(v=>new V(...v))}
function seam(parent:T.Object3D,points:T.Vector3[],r:number,m:T.Material){
  parent.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),20,r,6,false),m))
}

const FOREARM=.285,UPPER=.326,Z=new V(0,0,1)
export type Grip='round'|'mug'|'pinch'|'phone'|'radio'|'point'
export class Glove {
  root=new T.Group()
  private upper=new T.Group()
  private lastGrip:Grip
  private forearm=new T.Group()
  private fingers=Array.from({length:4},(_,i)=>{
    const r=[.012,.0122,.0116,.0102][i]
    return sweep(this.root,leather,[1.15,1.02,1.04,.94,.98,.89,.92,.79,.53,.04].map(k=>k*r))
  })
  private thumb=sweep(this.root,leather,[.021,.02,.017,.015,.014,.014,.012,.008,.001])
  private bend=-1
  constructor(parent:T.Scene,private side:number){
    parent.add(this.root,this.forearm,this.upper)
    this.root.scale.x=side
    const palm=pts([.055,-.045,.066],[.051,-.032,.048],[.047,-.017,.026],[.045,-.004,.008],[.041,.001,-.012],[.035,.001,-.025])
    sweep(this.root,leather,[.028,.036,.044,.048,.045,.031],24)(palm,new V(0,1,0),.56)
    for(const y of [-.018,-.003,.012]){
      seam(this.root,pts([.069,y-.018,.042],[.071,y-.007,.022],[.070,y,.002],[.066,y,-.012]),.00125,suede)
    }
    const cuff=[.032,.034,.034,.035,.034,.036,.035,.039,.041,.046,.048,.045,.052,.054,.049,.054,.058,.055,.061,.064,.067,.068,.071,.07,.068]
    const path=cuff.map((_,i)=>new V(0,0,i<10?i*.005:.05+(i-10)*(FOREARM-.05)/14))
    sweep(this.forearm,binding,cuff.slice(0,10),24)(path.slice(0,10))
    sweep(this.forearm,shell,cuff.slice(9),24)(path.slice(9))
    const elbow=new T.Mesh(new T.SphereGeometry(.069,18,14),shell)
    this.upper.add(elbow)
    sweep(this.upper,shell,[.068,.071,.068,.074,.072,.077,.081,.083,.086],20)(
      Array.from({length:9},(_,i)=>new V(0,0,i*UPPER/8)))
    for(const [z,r,m] of [[.012,.035,suede],[.039,.042,thread],[.052,.048,binding],[.056,.048,thread]] as const){
      const edge=new T.Mesh(new T.TorusGeometry(r,m===thread?.00085:.0025,6,36),m)
      edge.position.z=z;this.forearm.add(edge)
    }
  }
  hide(){this.root.visible=this.forearm.visible=this.upper.visible=false}

  // The socket is at the centre of the grasp. Fingers wrap around local Y.
  private close(curl:number,grip:Grip){
    if(this.bend===curl && grip===this.lastGrip)return
    this.bend=curl;this.lastGrip=grip
    const radius=grip==='pinch'?.009:grip==='mug'?.012:grip==='radio'?.035:grip==='phone'?.043:.019
    this.fingers.forEach((shape,i)=>{
      const y=.033-i*.022, length=[.95,1,.94,.79][i]
      const k=grip==='point'&&i===0?0:T.MathUtils.smoothstep(curl+.045*(i-1),0,1)
      const r=radius+.0095
      const flat=grip==='phone'||grip==='radio'
      const depth=grip==='phone'?.016:.036
      const knuckle=new V(.042,y,-.008)
      // First two fingers enter the cup handle. Ring and little finger brace below.
      const offset=grip==='mug'&&i>1?.022:0
      const end=flat?pts([.044,y,-depth],[0,y,-depth],[-r,y,-depth*.85],[-r,y,.004],[-r+.006,y,.012]):
        pts([r+.002,y,-.012],[r*.5,y,-r],[offset-r*.54,y,-r*.91],[offset-r,y,-.004],[offset-r*.86,y,.012*length])
      if(grip==='pinch'&&i>0)for(const p of end)p.x+=.016
      const curve=new T.CatmullRomCurve3([knuckle,...end])
      const path=curve.getSpacedPoints(9)
      for(let j=1;j<=9;j++){
        const f=j/9
        path[j].lerp(new V(.042-.016*f,y+(1.5-i)*.009*f,-.008-.09*length*f),1-k)
      }
      shape(path)
    })
    const front=grip==='radio'?.038:radius+.012
    const closed=grip==='phone'?pts([.053,0,.024],[.054,.015,.016],[.053,.032,.009],[.046,.048,.007],[.038,.052,.01]):
      pts([.05,.001,.04],[.043,.023,.041],[.023,.033,front+.004],[0,.034,front],[-.016,.028,front-.005])
    const opened=pts([.05,.001,.04],[.042,.024,.044],[.025,.046,.048],[.006,.058,.047],[-.019,.061,.035])
    closed.forEach((p,i)=>p.lerp(opened[i],1-curl))
    this.thumb(new T.CatmullRomCurve3(closed).getPoints(8))
  }

  pose(position:T.Vector3,rotation:T.Quaternion,curl:number,grip:Grip='round'){
    this.root.visible=this.forearm.visible=this.upper.visible=true
    this.root.quaternion.copy(rotation)
    this.close(curl,grip)
    const offset=new V(this.side*.054,-.043,.06).applyQuaternion(rotation)
    const shoulder=new V(this.side*.196,-.205,.044)
    const wrist=position.clone().add(offset)
    const axis=wrist.clone().sub(shoulder)
    const d=T.MathUtils.clamp(axis.length(),.055,UPPER+FOREARM-.003)
    if(axis.lengthSq()<1e-10)axis.set(0,0,-1)
    axis.normalize()
    wrist.copy(shoulder).addScaledVector(axis,d)
    this.root.position.copy(wrist).sub(offset)
    // Elbow lies on the intersection circle of two spheres of fixed radius.
    const along=(UPPER*UPPER-FOREARM*FOREARM+d*d)/(2*d)
    const pole=new V(this.side*.49,-1,.28)
    pole.addScaledVector(axis,-pole.dot(axis))
    if(pole.lengthSq()<1e-7)pole.crossVectors(axis,new V(1,0,0))
    const elbow=shoulder.clone().addScaledVector(axis,along)
      .addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,UPPER*UPPER-along*along)))
    this.forearm.position.copy(wrist)
    this.upper.position.copy(elbow)
    this.forearm.quaternion.setFromUnitVectors(Z,elbow.clone().sub(wrist).normalize())
    this.upper.quaternion.setFromUnitVectors(Z,shoulder.sub(elbow).normalize())
  }
}
