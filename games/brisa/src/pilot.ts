import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export async function createPilot() {
  const {scene:model} = await new GLTFLoader().loadAsync('./pilot.glb')
  const root = new THREE.Group()
  const rig = new THREE.Group()
  root.add(rig)
  model.traverse(obj => {
    if(obj instanceof THREE.Mesh) obj.castShadow = true
  })
  rig.add(model)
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
  const pose = joints(model)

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
  return { root, model, update }
}
