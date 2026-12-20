import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// A single wide rear camera supplies three different fields of view.
export function mirrors(car:T.Group,driverDoor:T.Group,live:boolean) {
  const view=live?new T.WebGLRenderTarget(640,216,{colorSpace:T.SRGBColorSpace}):null
  const camera=new T.PerspectiveCamera(42,640/216,.1,95)
  const rim=new T.MeshPhongMaterial({color:0x151920,specular:0x5c6669,shininess:24})
  const glass=view?new T.MeshBasicMaterial({map:view.texture,color:0xe4f2ff,fog:false}):new T.MeshPhongMaterial({color:0x617585})
  glass.color.multiplyScalar(live?1.86:1)
  for(const s of [-1,0,1]){
    const group=new T.Group(),w=s?.215:.313,h=s?.135:.088
    const parent=s<0?driverDoor:car
    group.position.set(s*1.014,s?1.095:1.442,s?-.79:-.59)
    if(s<0)group.position.sub(driverDoor.position)
    group.rotation.y=s?-.31*s:-.19
    group.rotation.x=s?.08:.135
    parent.add(group)
    const housing=new T.Mesh(new RoundedBoxGeometry(w+.021,h+.021,s?.09:.042,5,s?.041:.019),rim)
    housing.position.z=s?-.041:-.018;group.add(housing)
    const stalk=new T.Mesh(new T.CapsuleGeometry(.014,s?.147:.087,5,12),rim)
    stalk.position.set(-s*.114,s?-.058:.081,-.035);stalk.rotation.z=s*1.25;group.add(stalk)
    const shape=new T.Shape()
    const x=w/2,y=h/2,r=s?.038:.017
    shape.moveTo(-x+r,-y);shape.lineTo(x-r,-y);shape.quadraticCurveTo(x,-y,x,-y+r)
    shape.lineTo(x,y-r);shape.quadraticCurveTo(x,y,x-r,y);shape.lineTo(-x+r,y)
    shape.quadraticCurveTo(-x,y,-x,y-r);shape.lineTo(-x,-y+r);shape.quadraticCurveTo(-x,-y,-x+r,-y)
    const pane=new T.ShapeGeometry(shape),pos=pane.attributes.position
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i)/w,v=pos.getY(i)/h
      pane.attributes.uv.setXY(i,.5-s*.302-u*(s?.351:.48),.43+v*(s?.68:.41))
    }
    const mirror=new T.Mesh(pane,glass);mirror.position.z=.006;group.add(mirror)
  }
  let last=-1
  return (renderer:T.WebGLRenderer,scene:T.Scene,t:number)=>{
    if(!view||t-last<1/18)return
    last=t
    camera.position.copy(car.localToWorld(new T.Vector3(0,1.31,2.24)))
    camera.quaternion.copy(car.quaternion);camera.rotateY(Math.PI);camera.rotateX(-.115)
    car.visible=false
    renderer.setRenderTarget(view)
    try {renderer.render(scene,camera)} finally {renderer.setRenderTarget(null); car.visible=true}
  }
}
