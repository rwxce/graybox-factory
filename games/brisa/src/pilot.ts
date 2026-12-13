import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

// Use the same joints during loading and in the full model.
function placeholder() {
  const model = new THREE.Group()
  const ball = new THREE.SphereGeometry(1, 16, 10)
  const part = (name: string, x: number, y: number) => {
    const node = new THREE.Group()
    node.name = name
    node.position.set(x, y, 0)
    model.add(node)
    return node
  }
  function shape(parent: THREE.Group, color: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color }))
    mesh.scale.set(w,h,d)
    mesh.position.set(0,y,z)
    parent.add(mesh)
  }
  const helmet = part('Helmet',0,1.694)
  shape(helmet,0xfffbee,0,0,.182,.198,.192)
  shape(helmet,0x0e2943,.05,.18,.16,.107,.099)
  shape(part('Suit',0,.88),0xb84625,.28,0,.195,.34,.15)
  for(const s of [-1,1]) {
    const suffix = s === -1 ? 'Left' : 'Right'
    shape(part('Arm'+suffix,s*.263,1.416),0xcac9bb,-.15,0,.07,.2,.08)
    shape(part('Elbow'+suffix,s*.263,1.105),0xb84625,-.17,0,.06,.2,.08)
    shape(part('Leg'+suffix,s*.103,.882),0x293144,-.203,.02,.08,.23,.1)
    shape(part('Knee'+suffix,s*.103,.467),0xb84625,-.225,.02,.08,.23,.1)
  }
  return model
}

export function createPilot(onLoad:(model:THREE.Group)=>void) {
  const root = new THREE.Group()
  const rig = new THREE.Group()
  root.add(rig)
  const preview = placeholder()
  rig.add(preview)
  function joints(model: THREE.Group) {
    const get = (name: string) => model.getObjectByName(name)!
    for(const side of ['Left','Right']){
      get('Arm'+side).attach(get('Elbow'+side))
      get('Leg'+side).attach(get('Knee'+side))
    }
    return {
      knees:[get('KneeLeft'),get('KneeRight')],
      elbows:[get('ElbowLeft'),get('ElbowRight')],
      helmet: get('Helmet'), suit: get('Suit'),
      arms: [get('ArmLeft'), get('ArmRight')],
      legs: [get('LegLeft'), get('LegRight')],
    }
  }
  let pose = joints(preview)
  new GLTFLoader().load('./pilot.glb', ({scene}) => {
    scene.traverse(obj => {
      if(obj instanceof THREE.Mesh) obj.castShadow = true
    })
    pose = joints(scene)
    rig.remove(preview)
    preview.traverse(obj => {
      if(obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
    })
    rig.add(scene);onLoad(scene)
  }, undefined, error => console.warn('Using lightweight pilot',error))

  // Contact shadow remains visible on devices without shadow maps.
  for(let i=0;i<3;i++) {
    const disk = new THREE.Mesh(
      new THREE.CircleGeometry(.19+i*.069, 24),
      new THREE.MeshBasicMaterial({color:0x061126, transparent:true, opacity:.21-i*.054, depthWrite:false})
    )
    disk.rotation.x = -Math.PI/2
    disk.position.y = .022
    root.add(disk)
  }

  let previous = 0, stride = 0, motion = 0
  function update(t:number, speed:number,armed=false) {
    const dt = THREE.MathUtils.clamp(t-previous,0,.08)
    previous = t
    motion = THREE.MathUtils.damp(motion,THREE.MathUtils.clamp(speed,0,1),19,dt)
    stride += dt * (6 + motion*7)
    const swing = Math.sin(stride)*motion
    const bounce = .042 * motion * Math.sin(stride)**2
    const breath = Math.sin(t*2.7)*(1-motion)
    rig.position.y = bounce
    pose.helmet.rotation.set(-.29 + .09*motion + .022*breath,.13*Math.sin(t*1.65)*(1-motion),swing*.045)
    pose.helmet.position.y = 1.694 + .013*breath
    pose.helmet.position.z = .076*motion
    pose.suit.rotation.set(.095*motion,-.145*swing+.09*(1-motion),0)
    pose.suit.position.y = .88 + .008*breath
    for(let i=0;i<2;i++) {
      const side = i===0 ? -1 : 1
      pose.arms[i].rotation.set((i?-.22:.07)+side*swing*.56,0,side*(.054+motion*.06+.02*breath))
      const bend=motion*Math.max(0,side*Math.cos(stride))
      pose.elbows[i].rotation.x=(i?-.87:-.32)-.28*motion-.23*side*swing
      if(armed){
        pose.arms[i].rotation.set(i?-.79:-.95,i?0:.74,0)
        pose.elbows[i].rotation.x=i?-.79:-.66
      }
      pose.legs[i].rotation.x=-side*swing*.55-.38*bend-.056
      pose.knees[i].rotation.x=.12+.92*bend
      pose.legs[i].rotation.z=side*.056
      pose.legs[i].position.y=.882
    }
  }
  return { root, update }
}
