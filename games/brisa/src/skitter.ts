import * as T from 'three'

// A low, six-legged collector. Opposite tripods lift in turn around a hanging sac.
export function skitter(){
 const root=new T.Group(),thorax=new T.Group()
 root.add(thorax)
 const shell=new T.MeshStandardMaterial({color:0x38494d,roughness:.27,metalness:.34})
 const ivory=new T.MeshStandardMaterial({color:0xbaa582,roughness:.64})
 const joint=new T.MeshStandardMaterial({color:0x301b28})
 const eye=new T.MeshBasicMaterial({color:0x91ffe2})
 const round=new T.SphereGeometry(1,12,8)
 function node(parent:T.Group,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number){
  const n=new T.Mesh(round,m);n.scale.set(a,b,c);n.position.set(x,y,z);parent.add(n);return n
 }
 function spur(parent:T.Group,a:number[],b:number[],r:number,end:number,m:T.Material){
  const from=new T.Vector3(...a),to=new T.Vector3(...b),v=to.clone().sub(from)
  const n=new T.Mesh(new T.CylinderGeometry(end,r,v.length(),7),m)
  n.position.copy(from.lerp(to,.5));n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
  parent.add(n)
 }
 const legs:T.Group[]=[]
 node(thorax,joint,0,.68,-.08,.38,.42,.71)
 for(let i=0;i<5;i++){
  node(thorax,shell,0,.83+i*.032,-.55+i*.21,.33+i*.021,.32,.19).rotation.x=.4
 }
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){
   const leg=new T.Group();thorax.add(leg);legs.push(leg)
   leg.position.set(side*.28,.69,(i-1)*.34)
   const knee=[side*.51,.69+(i%2)*.24,(i-1)*.23]
   spur(leg,[0,0,0],knee,.13,.07,shell)
   spur(leg,knee,[side*.67,-.45,(i-1)*.46],.088,.03,ivory)
   spur(leg,[side*.67,-.45,(i-1)*.46],[side*.54,-.69,(i-1)*.46],.044,.002,joint)
   node(leg,joint,knee[0],knee[1],knee[2],.1,.1,.1)
  }
  for(let i=0;i<4;i++){
   node(thorax,eye,side*(.08+i*.058),.94-i*i*.014,.63-i*.028,.033,.066,.049)
   spur(thorax,[side*(.1+i*.054),.78,.53],[side*.065,.39+i*.06,.89],.053,.003,ivory)
  }
 }
 node(thorax,shell,0,.9,.42,.35,.32,.22)
 const glow=new T.PointLight(0x49ffda,1.4,2.4)
 glow.position.set(0,.95,.96);thorax.add(glow)
 function animate(t:number,running:boolean,_dazed:boolean){
  thorax.position.y=.024*Math.sin(t*5)
  thorax.rotation.x=.07*Math.sin(t*3)
  legs.forEach((leg,i)=>{
   const phase=t*11+i*Math.PI
   leg.rotation.x=running?.32*Math.sin(phase):0
   leg.position.y=.69+(running?.24*Math.max(0,Math.cos(phase)):0)
  })
 }
 return {root,glow,animate}
}
