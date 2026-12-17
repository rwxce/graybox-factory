import {vesper} from './chapter'
import {copy} from './language'
import {isStair} from './decks'
import {cell,cells,doors,lockers,fronts,caches,colors,directions,records,stations} from './decks'
import {bakeLight,dress,lamp} from './looks'
import * as T from 'three'

// All fittings are authored in metres. Batch repeated geometry by compartment
// so off-camera cabins disappear with one bounding-sphere test per shape.
export function buildShip(scene: T.Scene) {
  const ink = '#17243a', shadow = '#0c182b', alloy = '#425776', rim = '#7993b4'
  const pearl = '#cadae9', ice = '#e0ffff', glass = '#184459'
  const plain = new T.MeshStandardMaterial({roughness:.6, metalness:.2})
  const shell = dress(plain.clone(),'round'), boxes = dress(plain.clone(),'box')
  // Brighter than white, so the glow pass picks lamps out from pale paint.
  const lit = new T.MeshBasicMaterial({color:new T.Color(2.1,2.1,2.1)})
  const tint = new T.Color(), at = new T.Vector3(), big = new T.Vector3(), turn = new T.Quaternion()
  const cube = new T.BoxGeometry()
  const drum = new T.CylinderGeometry(1,1,1,24)
  const orb = new T.SphereGeometry(1,14,9)
  const hoop = new T.TorusGeometry(1,.03,6,40).rotateX(-Math.PI/2)
  const plate = new T.CylinderGeometry(1,1,1,8).rotateY(Math.PI/8)
  const batches = new Map<T.BufferGeometry, [T.Matrix4,string][]>()
  let base=0
  const frame = new T.Matrix4()
  const pose = (x=0,z=0,a=0,h=base) => frame.makeRotationY(a).setPosition(x,h,z)
  function put(shape:T.BufferGeometry,c:string,x:number,y:number,z:number,w:number,h:number,d:number,a=0,b=0,r=0) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(b,a,r,'YXZ'))
    m.scale(new T.Vector3(w,h,d)).setPosition(x,y,z).premultiply(frame)
    if (!batches.has(shape)) batches.set(shape,[])
    batches.get(shape)!.push([m,c])
  }
  function flush() {
    for(const [geo,items] of batches) for (const glow of [false,true]) {
      const group = items.filter(([,c])=>c.startsWith('+')===glow)
      if(!group.length) continue
      const mesh = new T.InstancedMesh(geo,glow?lit:geo===cube?boxes:shell,group.length)
      group.forEach(([m,c],i)=>{
        mesh.setMatrixAt(i,m)
        mesh.setColorAt(i,tint.set(glow?c.slice(1):c))
        if(glow){
          m.decompose(at,turn,big)
          const sides=[big.x,big.y,big.z].sort((a,b)=>b-a)
          lamp(tint,at.x,at.y,at.z,Math.min(1.5,sides[0]*Math.max(.1,sides[1])*4))
        }
      })
      mesh.castShadow = mesh.receiveShadow = !glow
      scene.add(mesh)
    }
    batches.clear()
  }
  const box=(c:string,x:number,y:number,z:number,w:number,h:number,d:number,a=0,b=0,r=0)=>put(cube,c,x,y,z,w,h,d,a,b,r)
  const disk=(c:string,x:number,y:number,z:number,s:number,h:number,g:T.BufferGeometry=drum)=>put(g,c,x,y,z,s,h,s)
  const ring=(c:string,y:number,s:number)=>put(hoop,c,0,y,0,s,.24,s)
  const signs = [-1,1]
  function mark(text:string,x:number,y:number,z:number,w:number,color:string,vertical=false){
    const c=document.createElement('canvas')
    c.width=512;c.height=100
    const ctx=c.getContext('2d')!
    ctx.fillStyle=color;ctx.font='bold 70px monospace';ctx.textAlign='center'
    ctx.fillText(text,256,76,495)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const sign=new T.Mesh(new T.PlaneGeometry(w,w/5),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    sign.position.set(x,y,z)
    if(!vertical)sign.rotation.x=-Math.PI/2
    scene.add(sign)
  }
  const red='#ff483c',cold='#8dd4d8'
  function tube(x:number,y:number,z:number,radius:number,tall:number,color:string,opacity:number,lying=false){
    const shape=lying?new T.CapsuleGeometry(radius,tall,6,20):new T.CylinderGeometry(radius,radius,tall,24,1,true)
    const glassy=new T.Mesh<T.BufferGeometry>(shape,dress(new T.MeshStandardMaterial({color,transparent:true,opacity,roughness:.08,depthWrite:false})))
    glassy.position.set(x,y,z)
    if(lying)glassy.rotation.z=Math.PI/2
    scene.add(glassy)
    return glassy
  }
  // The strip along a wall is out of reach for boots, so it can hold things. Which thing depends only on the place.
  function clutter(x:number,z:number,color:string,high:number){
    const pick=Math.abs(Math.sin(x*12.99+z*78.23)*43758.5)%1
    const lean=(pick*97)%1
    if(pick<.16){
      const tone=['#8a5a35','#56685c','#7d3a33'][Math.floor(lean*3)]
      box(tone,-.35,.19,.28,.56,.38,.3,.04)
      box(ink,-.35,.2,.435,.5,.05,.02,.04)
      box('#59636a',.3,.14,.27,.42,.28,.28,-.06)
      if(lean>.4)box(tone,-.3,.5,.27,.4,.24,.26,-.09)
    }else if(pick<.3){
      for(let j=0;j<3;j++){
        const u=-.5+j*.26
        put(drum,['#a5402f','#c2c9c4','#3f6f78'][(j+Math.floor(lean*3))%3],u,.36,.27,.1,.62,.1)
        put(orb,alloy,u,.67,.27,.1,.07,.1)
        put(drum,ink,u,.76,.27,.028,.1,.028)
      }
      box(ink,-.24,.5,.2,.9,.05,.1)
    }else if(pick<.42){
      for(let j=0;j<3;j++)put(hoop,'#15191f',.2,.04+j*.045,.26,.2-.01*j,.9,.15)
      for(let j=0;j<5;j++)box('#15191f',-.2-j*.17,.025,.27+.05*Math.sin(j*1.7+lean*6),.2,.035,.035,.4*Math.sin(j*2))
    }else if(pick<.58){
      for(const [h,r,c] of [[.24,.05,'#8c4a33'],[.38,.035,alloy]] as [number,number,string][]){
        put(drum,c,0,h,.22,r,2,r,0,0,Math.PI/2)
        for(const s of signs)put(drum,ink,s*.7,h,.22,r+.02,.09,r+.02,0,0,Math.PI/2)
      }
      if(lean>.5)put(hoop,red,.2,.38,.31,.11,.6,.11,0,Math.PI/2)
    }else if(pick<.7&&high>1){
      box(ink,0,high*.5,.17,.7,.5,.1)
      for(let j=0;j<5;j++)box(alloy,0,high*.5-.18+j*.09,.225,.6,.03,.05,0,.5)
    }else if(pick<.8&&high>1){
      box('#8d2f28',.1,.62,.23,.34,.48,.18)
      box('#d9d4c4',.1,.7,.325,.2,.1,.01)
      box('+'+color,.1,.5,.325,.1,.04,.02)
    }
  }
  // Loose cables on the floor, thin enough to step over.
  function cable(x:number,z:number,y:number,angle:number,length:number){
    pose(x,z,angle,y)
    let u=0,v=0
    for(let j=0;j<length;j++){
      const a=.55*Math.sin(j*.7+x)
      box('#11151b',u+.11*Math.cos(a),.032,v-.11*Math.sin(a),.25,.035,.04,a)
      u+=.22*Math.cos(a);v-=.22*Math.sin(a)
    }
  }
  const gates:{g:T.Group,gate:typeof doors[number],side:number}[]=[]
  const halos:T.Sprite[]=[]
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')!,grad=ctx.createRadialGradient(32,32,0,32,32,32)
  grad.addColorStop(0,'white');grad.addColorStop(.28,'#ffffff50');grad.addColorStop(1,'#ffffff00')
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
  const sprite=new T.CanvasTexture(canvas)
  function halo(x:number,y:number,z:number,color:string,size:number){
    const h=new T.Sprite(new T.SpriteMaterial({map:sprite,color,blending:T.AdditiveBlending,depthWrite:false,opacity:.58}))
    h.position.set(x,y,z);h.scale.set(size,size*.7,1);scene.add(h);halos.push(h)
  }
  if(vesper){
    // Torn structural ribs and the unpressurised void beyond the ring.
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16
      pose(0,0,a,-2.8)
      box('#392e27',0,0,12,2.4,1.1,4.6)
      box('#80664b',0,.63,14,2.31,.2,.26)
      if(i%4===0)box('+#ff8124',0,.81,14,1.3,.05,.18)
      for(let j=0;j<3;j++)box(ink,0,-1.2+j*.4,16,3.8,.26,.61)
    }
    for(const s of signs)for(const t of signs){
      pose(s*6,t*6)
      disk(ink,0,-2,0,1.9,3.6)
      for(let i=0;i<3;i++)ring(i===1?'+#bb633e':alloy,-.32+i*.15,1.7-i*.23)
      for(let i=0;i<7;i++)box('#634b3d',0,.12,0,.24,.14,3.1,i*.45)
    }
    flush()
  }else{
  // Deck plating only. The flight scene owns the four fixed engines.
  for(let i=-25;i<=22;i++){
    const width=Math.min(14,1.3+(i+25)*.85,10+(22-i)*.54)
    pose(0,i*2)
    box('#101621',0,-4.75,0,width*2,1.3,1.99)
    for(const s of signs){
      box('#253140',s*(width-.55),-4.1,0,1.1,.35,1.96)
      box(ink,s*(width-.5),-3.89,0,.7,.08,1.44)
      if(i%3===0)box('+'+red,s*width,-3.78,0,.13,.06,.64)
    }
  }
  flush()
  // Radiator fins, keel and a recessed array between the two bow passages.
  for(const s of signs){
    pose(0,0)
    box(alloy,s*1.05,-3.88,-43,.32,.5,14)
    box('+'+cold,s*1.05,-3.62,-45,.1,.03,8)
    for(let i=0;i<16;i++){
      pose(s*11,14-i*1.55)
      box(ink,0,-3.94,0,4,.46,1.3,.12*s)
      for(let j=0;j<5;j++)box(alloy,0,-3.65,j*.21-.45,3.8,.13,.09,.12*s)
    }
  }
  for(const z of [-32,-24]){
    pose(-1,z)
    disk(ink,0,1,0,1.85,2)
    for(let j=0;j<4;j++)ring('+#428493',2+j*.15,1.75-j*.28)
    disk(glass,0,2.12,0,1.1,.24)
    for(let j=0;j<8;j++)box(alloy,0,2.25,0,.12,.12,2,j*.39)
  }
  flush()
  // Insulated conduits flank the exposed stairwells.
  for(const [x,z,y] of [[8,12,-1.5],[-10,14,-1.5],[2,-4,1.5]]){
    pose(x,z,0,y)
    for(const s of signs){
      for(let j=0;j<3;j++){
        const r=j===1?.15:.095
        put(drum,j===1?'#94483a':rim,(1.27+.32*j)*s,-.44,0,r,6.78,r,0,-1.107)
        for(let k=-2;k<=2;k++)put(drum,ink,(1.27+.32*j)*s,-.44-k*.55,k*1.1,r+.035,.12,r+.035,0,-1.107)
      }
      for(let k=-1;k<=1;k++){
        box(ink,1.5*s,-.6-k,2*k,1.18,.6,.23)
        box('+#ff5534',1.8*s,-.264-k,2*k,.42,.04,.085)
      }
    }
  }
  for(const [x,z,a,n] of [[-3,11.4,.5,9],[3,33,2.6,11],[1.4,35.4,.2,14],[-9,-5,1.1,10],[7.2,-10.6,-.4,12],[-2.8,-39.4,.3,12],[6,17.2,.2,13],[-2,-21,.8,9],[1.2,-47.3,.4,7],[-9,19,2,9]])cable(x,z,cell(x,z)!.y,a,n)
  flush()
  // Instrument panels alongside the berths.
  for(const z of [8,10,12]){
    pose(2.55,z)
    box(ink,0,1.12,0,.42,2.24,1.75)
    for(const s of signs){
      box('#727b7a',-.235,1.08,s*.398,.06,1.98,.73)
      box(ink,-.284,1.48,s*.398,.065,.37,.52)
      for(let i=0;i<3;i++)box(alloy,-.31,1.39+i*.09,s*.398,.055,.044,.47)
      box(red,-.31,.84,s*.398,.08,.28,.05)
    }
    box('+'+cold,-.16,2.26,0,.15,.035,.87)
  }
  }
  // A low-power reader with a scanning reflection and spill onto the berth.
  const readers=records.map(({x,z},i)=>{
    if(vesper){
      pose(x,z);box(ink,0,.64,0,1.55,1.28,1.32)
      box('#7f6a52',0,1.31,0,1.63,.085,1.42)
      for(let j=0;j<4;j++)box(alloy,-.52,.23+.24*j,.69,.36,.065,.05)
    }
    const y=cell(x,z)!.y+(z===20?2.45:z===0?1.24:1.62)
    const group=new T.Group()
    group.position.set(x+(vesper?-.39*Math.sign(x):.55),y,z+.12);group.rotation.set(-.65,.08,-.13)
    scene.add(group)
    const body=new T.Mesh(cube,dress(plain.clone()))
    body.material.color.set('#322819');body.scale.set(.64,.83,.09);group.add(body)
    const display=document.createElement('canvas');display.width=128;display.height=168
    const pen=display.getContext('2d')!
    pen.fillStyle='#ffdc96';pen.fillRect(0,0,128,168)
    pen.fillStyle='#431f13';pen.fillRect(0,0,128,38)
    pen.font='bold 22px monospace';pen.fillStyle='#ffe0b4';pen.fillText('LOG / 0'+(i+1),9,27)
    pen.fillStyle='#724323'
    for(let n=0;n<7;n++)pen.fillRect(12,53+n*11,n===3?52:104-(7*n%19),4)
    pen.fillRect(12,142,36,9);pen.fillRect(95,142,20,9)
    const map=new T.CanvasTexture(display);map.colorSpace=T.SRGBColorSpace
    const screen=new T.Mesh(new T.PlaneGeometry(.56,.74),new T.MeshBasicMaterial({map}))
    screen.position.z=.051;group.add(screen)
    const shine=new T.Sprite(new T.SpriteMaterial({map:sprite,color:'#ffd698',blending:T.AdditiveBlending,depthWrite:false}))
    shine.position.set(0,.1,.18);shine.scale.set(2.2,1.8,1);group.add(shine)
    const glint=shine.clone();glint.material=shine.material.clone();glint.material.color.set('#fff9dc')
    glint.scale.set(1.47,.085,1);group.add(glint)
    const spill=new T.Mesh(new T.PlaneGeometry(3,2.4),new T.MeshBasicMaterial({map:sprite,color:'#ff9946',transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
    spill.rotation.x=-Math.PI/2;spill.position.set(x+.68,cell(x,z)!.y+.048,z+.65);scene.add(spill)
    const stamp=document.createElement('canvas');stamp.width=128;stamp.height=168
    const saved=stamp.getContext('2d')!
    saved.fillStyle='#13211f';saved.fillRect(0,0,128,168)
    saved.strokeStyle='#7bad98';saved.lineWidth=12;saved.beginPath()
    saved.moveTo(24,84);saved.lineTo(54,116);saved.lineTo(106,45);saved.stroke()
    const checked=new T.CanvasTexture(stamp);checked.colorSpace=T.SRGBColorSpace
    return {screen,shine,glint,spill,map,checked}
  })
  const beacon=new T.Sprite(new T.SpriteMaterial({map:sprite,color:'#fff5da',depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(beacon)
  const reflection=beacon.clone();reflection.material=beacon.material.clone();scene.add(reflection)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  if(!vesper){
  // Damp prints lead away from the closed medical berth.
  for(let i=0;i<18;i++){
    pose(-10+.29*Math.sin(i*.65)+.16*(i%2?1:-1),10.4-i*.43,.21*Math.cos(i*.65))
    box('#192730',0,.042,0,.138,.008,.215)
    box('#192730',0,.042,.18,.13,.008,.082)
  }
  for(const [x,z,y] of [[-10,6,0],[4,0,0],[-8,18,-3],[8,-14,3]]){
    pose(x,z,0,y)
    box(ink,0,1.36,-.69,1.53,.85,.155)
    box(glass,0,1.36,-.59,1.39,.68,.054)
    for(let i=0;i<32;i++){
      const p=i%13
      const k=p===5?.21:p===6?-.15:.021*Math.sin(i*1.65)
      box('+#86ded0',i*.039-.61,1.36+k,-.55,.041,.035+Math.abs(k),.02)
    }
  }
  flush()
  }
  const gateGeo=new T.BoxGeometry(1,1.95,.16)
  const doorMat=dress(new T.MeshStandardMaterial({color:'#7c8790',roughness:.45,metalness:.3}))
  let count=0
  for(const {x,z,y,id,blocked} of cells.values()){
    if(vesper&&id===14)continue
    const color=vesper?['#ea8039','#49bab1','#6986c9','#ad3239'][id]??'#b66739':id===4?cold:isStair(id)?'#ffb251':colors[id]??red
    pose(x,z,0,y)
    if(isStair(id)){
      for(let j=0;j<5;j++){
        box(ink,0,.3-j*.2,-.8+j*.4,2,.26,.4)
        box(alloy,0,.44-j*.2,-.8+j*.4,1.95,.028,.38)
        box('+#ffb357',0,.46-j*.2,-.64+j*.4,1.55,.02,.036)
      }
      for(const s of signs){
        box(alloy,.89*s,.14,0,.1,1.2,2.24,0,.464)
        box('+#ffc178',.89*s,.77,0,.08,.05,2.24,0,.464)
      }
      continue
    }
    box('#101720',0,-.55,0,2,1.04,2)
    box(vesper?'#554438':'#455363',0,-.04,0,1.964,.08,1.964)
    box(vesper?'#42332e':'#374453',0,.007,0,1.78,.015,1.78)
    for(const s of signs){
      for(const t of signs)box('#151f27',s*.81,.017,t*.81,.075,.016,.075)
      box(ink,.71*s,.018,0,.032,.012,1.28)
    }
    if(id===8||id===0||id===7||id===14||id===12){
      for(let i=0;i<12;i++)box('#14212b',0,.02,i*.13-.72,1.07,.01,.067)
      for(const s of signs)box(alloy,.28*s,.028,0,.055,.014,1.6)
    }
    const cabinet=lockers.findIndex(([u,v])=>x===u&&z===v)
    if(cabinet>=0){
      const [a,b]=fronts[cabinet]
      pose(x,z,Math.atan2(a,b),y)
      box(ink,0,1.08,0,1.43,2.16,1.04)
      for(const s of signs){
        box(alloy,.336*s,1.06,.53,.648,2,.07)
        box('#627669',.335*s,1.12,.58,.551,1.76,.04)
        box(ink,.117*s,.99,.63,.079,.32,.073)
        for(let i=0;i<5;i++)box(shadow,.33*s,1.53+i*.073,.612,.405,.044,.036)
        box('+#8ad7b2',.335*s,1.38,.615,.39,.044,.03)
        box('+#8ad7b2',.51*s,2.18,0,.043,.04,.69)
      }
      pose(x,z,0,y)
      mark('III',x,y+2.19,z,1.94,'#79ffd8')
    }else if(caches.some(([u,v])=>x===u&&z===v)){
      box(ink,0,.46,0,1.43,.92,1.22)
      box(alloy,0,.94,0,1.52,.11,1.25)
      box(glass,0,1.22,-.24,1.31,.61,.12,0,-.42)
      for(let j=0;j<7;j++)box('+#ffae49',j*.138-.42,1.15+.04*(j%3),-.135,.08,.08+.08*(j%3),.065,0,-.42)
      for(let j=0;j<4;j++)box(j===0?'+#ffb156':rim,j*.25-.38,1.04,.35,.19,.076,.19)
      box('+#ffc762',0,.66,.63,1.17,.048,.045)
      halo(x,y+1.4,z,'#ffb94e',1.8)
    }else if(vesper){
      if(id===14||id===8){
       for(const s of signs)for(let k=0;k<4;k++)box('#967141',s*.81,.025,k*.47-.71,.13,.025,.23,.49)
      }
      if(id===1&&x===14&&z!==0&&z!==-4){
       box(ink,.7,1,0,.36,2,1.7)
       for(let j=0;j<3;j++)box('#748677',.48,.5+j*.55,0,.18,.4,1.55)
      }
    }else if(id===12&&blocked){
      disk(ink,0,.62,0,.92,1.24)
      disk(alloy,0,1.27,0,.88,.12)
      disk(shadow,0,1.34,0,.75,.05)
      for(let j=0;j<10;j++){
        pose(x,z,j*Math.PI/5,y)
        box(rim,.12,1.38,.41,.19,.052,.53,.27)
        box('+#ec5531',0,.56,.91,.08,.75,.038)
      }
      disk(ink,0,1.42,0,.22,.21)
      ring('+#ffb879',1.38,.75)
    }else if(id===13&&blocked){
      disk(alloy,0,.46,0,.88,.92)
      disk(ink,0,.95,0,.81,.11)
      put(orb,'+#529acc',0,1.62,0,.48,.48,.48)
      for(let j=0;j<3;j++)put(hoop,'+#9fe6ff',0,1.62,0,.67+j*.12,.17,.67+j*.12,.7*j,.36+j*.12)
    }else if(id===4&&x===-4||id===6&&x===-12){
      box(ink,0,.43,0,1.9,.86,1.44)
      box(pearl,0,.86,0,1.8,.22,1.41)
      box('#24404c',0,1,0,1.55,.1,1.14)
      if(id===4){
        // A sleeper under frost: head, chest, legs.
        put(orb,'#b9c9c9',-.5,1.13,0,.13,.13,.12)
        put(orb,'#8fa9ad',-.12,1.1,0,.33,.13,.24)
        for(const s of signs)put(orb,'#7d979d',.4,1.08,s*.1,.36,.09,.09)
        for(const s of signs)box('+#8fe9ff',0,1.07,s*.53,1.4,.025,.03)
      }else{
        box('#a9b3ac',.06,1.07,0,1.3,.07,.86)
        box('#d5dad2',-.52,1.13,0,.3,.09,.6,.07)
        box('#71443d',.3,1.12,.04,.62,.04,.9,.04)
      }
      for(const s of signs)box(alloy,s*.8,1.06,0,.12,.28,1.21)
      if(id===4){const lid=tube(x,y+1.04,z,.5,.6,'#a8ecff',.2,true);lid.scale.set(.75,1,1.05)}
      box('+'+cold,0,.76,.73,1.33,.048,.03)
      if(z!==10)box(ink,0,1.29,0,.11,.29,1.14)
    }else if(id===1&&x===-12){
      disk(ink,0,.2,0,.84,.4,plate)
      disk(alloy,0,.44,0,.76,.12)
      ring('+#74e8a8',.52,.7)
      for(let j=0;j<9;j++){
        const a=j*2.4,rise=.62+j*.125
        put(drum,'#2f5d3d',.09*Math.cos(a),rise,.09*Math.sin(a),.025,.3,.025,0,.3*Math.cos(a),.3*Math.sin(a))
        put(orb,['#4fae55','#8ccf4e','#2f8f6a'][j%3],.27*Math.cos(a),rise+.1,.27*Math.sin(a),.24,.045,.1,-a,0,.4)
      }
      for(let j=0;j<7;j++)put(orb,'+#a9ffd0',.45*Math.cos(j*1.9),.75+(j*.37)%1.05,.45*Math.sin(j*1.9),.022,.022,.022)
      tube(x,y+1.2,z,.66,1.4,'#63e6a4',.17)
      disk(alloy,0,1.95,0,.74,.14)
      disk(ink,0,2.05,0,.6,.12)
      for(let j=0;j<4;j++){pose(x,z,j*Math.PI/2+.5,y);box(alloy,0,1.2,.7,.07,1.4,.07)}
      pose(x,z,0,y)
      put(drum,'#8c4436',.2,2.28,0,.05,.4,.05)
    }else if(id===5&&blocked){
      box(ink,0,.4,0,.55,.8,.55)
      box(pearl,0,.85,0,1.7,.1,1.36)
      disk(red,.32,1,0,.12,.23)
      box('#bdb89a',-.25,.92,.16,.38,.015,.53,.2)
      for(const s of signs)box(alloy,0,.31,.8*s,.9,.62,.34)
    }else if(id===7&&blocked){
      for(let j=0;j<2;j++){
        box('#927052',0,.49+j,0,1.62,.96,1.49)
        for(const s of signs)box(ink,s*.56,.49+j,0,.13,1,1.52)
      }
    }
    for(const [a,b] of directions){
      const other=cell(x+a,z+b)
      if(other)continue
      const angle=Math.atan2(-a,-b)
      pose(x+a*.5,z+b*.5,angle,y)
      const high=b<0?2.54:b>0?.48:1.35
      box(ink,0,high*.5-.4,0,2.06,high+.8,.21)
      box('#536372',0,high*.48,.105,1.81,high*.79,.085)
      box(alloy,0,high,.035,2,.1,.33)
      for(const s of signs)box('#263443',s*.87,high*.5,.14,.18,high,.16)
      box('+'+color,0,.13,.18,1.33,.03,.025)
      clutter(x*a+z,z*b+x,color,high)
      if(b<0){
        box(ink,0,1.39,.17,1.58,1.07,.08)
        box(glass,0,1.4,.225,1.39,.82,.055)
        box('+'+color,0,2.19,.25,1.31,.064,.11)
        box(ink,0,2.3,.26,1.5,.05,.22)
        put(drum,'#7d4636',0,2.45,.24,.05,2,.05,0,0,Math.PI/2)
        put(drum,alloy,0,2.45,.36,.032,2,.032,0,0,Math.PI/2)
        for(const s of signs)box(ink,s*.72,2.43,.28,.07,.17,.27)
        if((x+z)%4===0)halo(x,y+2.17,z-.65,color,2.9)
        for(let i=0;i<5;i++)box('+'+(i===2?red:color),-.6+i*.14,.71,.24,.078,.046,.035)
        if(id===0||id===7||id===8){
          for(let j=0;j<3;j++)put(drum,j===1?'#a23f32':alloy,0,1.17+j*.24,.31,.095,2,.095,0,0,Math.PI/2)
        }else if(id!==3){
          for(let j=0;j<4;j++)box('#213847',0,1.14+j*.16,.28,1.14,.083,.05)
        }
      }
    }
    if(++count%20===0)flush()
  }
  flush()
  if(vesper){
    // Continuous catwalks, with short sleeves at the pressure doors.
    for(const sx of signs)for(const sz of signs){
     pose(9*sx,9*sz,Math.atan2(sx,-sz),0)
     box('#433932',0,-.17,0,2.58,.34,8.52)
     for(let i=-20;i<=20;i++)box('#26232a',0,.012,i*.2,1.52,.022,.09)
     for(const side of signs){
      box(ink,side*1.25,.12,0,.13,.52,8.5)
      box('+#df8c4a',side*1.24,.395,0,.05,.024,8.5)
      for(let j=-3;j<=3;j++)box(alloy,side*1.25,.28,j*1.15,.16,.68,.1)
     }
     for(const [x,z] of [[6,12],[12,6]]){
      pose(sx*x,sz*z,0,0)
      box('#4d433b',0,-.22,0,2,.42,2)
     }
    }
    flush()
    for(const [x,z,id] of [[0,10,0],[10,0,1],[0,-10,2],[-10,0,3],[0,2,4]]){
     mark(['V / 23','02','03','04','V / 00'][id],x,.052,z,2.2,'#ead2a0')
    }
    for(let i=0;i<22;i++){
     pose(-8+i*.49,.3*Math.sin(i*1.52))
     box('#391818',0,.05,0,.23,.01,.4,.32*i)
    }
  }else{
  // The pilot's station is flanked by wraparound flight displays.
  for(const side of signs){
    pose(2+side*2,-50,-side*.28,3)
    box(ink,0,.54,0,1.76,1.08,1.24)
    box(alloy,0,1.14,.24,1.73,.14,.94,0,.16)
    box(shadow,0,1.6,-.1,1.7,.91,.14,0,-.17)
    for(let i=0;i<10;i++){
      const n=.09+.46*Math.abs(Math.sin(i*3.76))
      box(i%3?'+#4db3b5':'+#bbf5d2',i*.14-.62,1.32+n*.5,.02,.08,n,.04)
      box(i%4?rim:'+#ffbc65',i*.14-.62,1.22,.47,.1,.036,.14)
    }
  }
  mark('LUMEN',2,3.045,-46,3.1,'#a9ffda')
  flush()
  }
  for(const gate of doors){
    const {x,z,rot}=gate
    const y=cell(x,z)!.y
    pose(x,z,rot*Math.PI/2,y)
    for(const s of signs){
      const jambHeight=rot&&s<0?.44:1.96
      box(alloy,s*1.07,jambHeight/2,0,.14,jambHeight,.29)
      box('+'+red,s*1.07,jambHeight,0,.14,.13,.33)
      const g=new T.Group()
      const door=new T.Mesh(gateGeo,doorMat)
      g.add(door)
      const stripe=new T.Mesh(new T.BoxGeometry(.86,.06,.18),new T.MeshBasicMaterial({color:red}))
      g.add(stripe)
      // All trim and chevrons retract with the shutter, including both faces.
      for(const up of signs){
        const slash=new T.Mesh(new T.BoxGeometry(.28,.044,.19),new T.MeshBasicMaterial({color:'#f9ce87'}))
        slash.position.set(.13*s,.37+up*.08,0)
        slash.rotation.z=-s*up*.65;g.add(slash)
      }
      g.rotation.y=rot*Math.PI/2;g.position.set(x,y+1,z)
      scene.add(g);gates.push({g,gate,side:s})
    }
  }
  flush()
  if(!vesper)for(const [i,[x,z]] of [[0,12],[6,4],[-8,10],[2,0],[-8,-6],[0,-36],[6,16],[4,30],[0,-20]].entries()){
    mark(copy.signs[i],x,cell(x,z)!.y+.044,z,3.3,'#c8d1c9')
  }

  // Distinct silhouettes: ion coil, terrarium, dish and navigation globe.
  const movers:T.Group[]=[]
  const status:T.MeshBasicMaterial[]=[]
  const glowCanvas=document.createElement('canvas')
  glowCanvas.width=glowCanvas.height=128
  const g=glowCanvas.getContext('2d')!
  const gradient=g.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#ffffffff')
  gradient.addColorStop(1,'#ffffff00')
  g.fillStyle=gradient
  g.fillRect(0,0,128,128)
  const falloff=new T.CanvasTexture(glowCanvas)
  colors.forEach((c,i)=>{
    const [x,z]=stations[i]
    base=cell(x,z)!.y
    pose(x,z)
    const emitter=new T.MeshBasicMaterial({color:c})
    const mover=new T.Group()
    mover.position.set(x,base+1.52,z)
    movers.push(mover)
    status.push(emitter)
    scene.add(mover)
    const pool=new T.Mesh(new T.PlaneGeometry(5,5),new T.MeshBasicMaterial({map:falloff,color:c,transparent:true,opacity:.36,blending:T.AdditiveBlending,depthWrite:false}))
    pool.position.set(x,base+.04,z)
    pool.rotation.x=-Math.PI/2
    scene.add(pool)
    disk(ink,0,.026,0,1.73,.02)
    ring('+'+c,.054,1.57)
    disk(shadow,0,.16,0,1.18,.32,plate)
    disk(rim,0,.33,0,1.07,.15,plate)
    disk(ink,0,.47,0,.95,.18)
    disk('+'+c,0,.58,0,.94,.045)
    disk(pearl,0,.69,0,1.04,.17)
    disk(ink,0,.79,0,.85,.07)
    for(let j=0;j<12;j++) {
      pose(x,z,j*Math.PI/6)
      box(c,0,.063,-1.34,.19,.015,.11)
      box(alloy,0,.49,-.93,.11,.21,.08)
    }
    pose(x,z)
    const signal=new T.Mesh(hoop,emitter)
    signal.position.set(x,base+.825,z)
    signal.scale.setScalar(.79)
    scene.add(signal)
    if(i===0) {
      disk('+'+c,0,1.52,0,.47,1.41)
      disk(pearl,0,2.24,0,.88,.18)
      disk(ink,0,2.37,0,.71,.12)
      disk('+'+c,0,2.45,0,.43,.04)
      for(let j=0;j<6;j++) {
        pose(x,z,j*Math.PI/3)
        box(alloy,0,1.5,-.72,.15,1.42,.16)
        box(pearl,0,1.5,-.81,.07,1.04,.03)
        const coil=new T.Mesh(hoop,new T.MeshBasicMaterial({color:ice}))
        coil.position.y=(j-2.5)*.19
        coil.scale.set(.6,1,.6)
        mover.add(coil)
      }
    } else if(i===1) {
      disk('#534540',0,.85,0,.73,.11)
      for(let j=0;j<13;j++) {
        pose(x,z,j*2.4)
        const s=j/13
        put(orb,['#b7fd57','#36cc84','#46ebbf'][j%3],0,1.16+.42*s,-.39+.29*s,.18,.55,.095,0,-1.15+s)
      }
      put(orb,'+#ffe189',0,1.97,0,.16,.17,.16)
      const dome=new T.Mesh(new T.CapsuleGeometry(.8,.72,8,24),new T.MeshPhongMaterial({color:c,transparent:true,opacity:.17,depthWrite:false}))
      dome.position.set(x,base+1.25,z)
      scene.add(dome)
      for(let j=0;j<5;j++) {
        const node=new T.Mesh(orb,emitter)
        node.scale.setScalar(.045)
        node.position.set(Math.sin(j*1.25)*.66,Math.cos(j*2)*.24,Math.cos(j*1.25)*.66)
        mover.add(node)
      }
    } else if(i===2) {
      disk(rim,0,1.14,0,.21,.67)
      const dish=new T.Group()
      dish.rotation.x=.58
      mover.add(dish)
      const bowl=new T.Mesh(new T.SphereGeometry(.93,32,12,0,Math.PI*2,Math.PI*.56,Math.PI*.44),dress(new T.MeshStandardMaterial({color:pearl,side:T.DoubleSide})))
      bowl.scale.y=.57
      bowl.position.y=.35
      dish.add(bowl)
      const lip=new T.Mesh(hoop,emitter)
      lip.position.y=.25
      lip.scale.setScalar(.92)
      dish.add(lip)
      const rod=new T.Mesh(drum,dress(new T.MeshStandardMaterial({color:alloy})))
      rod.scale.set(.06,.73,.06)
      rod.position.y=.22
      dish.add(rod)
      const tip=new T.Mesh(orb,emitter)
      tip.position.y=.62
      tip.scale.setScalar(.13)
      dish.add(tip)
    } else {
      const globe=new T.Mesh(new T.IcosahedronGeometry(.66,1),new T.MeshBasicMaterial({color:c,wireframe:true}))
      mover.add(globe)
      const core=new T.Mesh(new T.IcosahedronGeometry(.61,1),dress(new T.MeshStandardMaterial({color:'#197bae',flatShading:true})))
      mover.add(core)
      const orbit=new T.Mesh(hoop,emitter)
      orbit.rotation.z=.51
      mover.add(orbit)
      if(!vesper&&i===3){
        box(ink,-3,.64,-2.36,2.65,1.22,.84)
        box(rim,-3,1.21,-2.36,2.76,.14,.94)
        box(glass,-3,1.6,-2.69,2.27,.85,.09,0,-.25)
        for(let j=0;j<6;j++) box('+'+c,-3+j*.29-.73,1.29,-2.14,.18,.035,.15)
      }
    }
    lamp(new T.Color(c),x,base+1.7,z,5)
    flush()
  })
  bakeLight()
  return (t:number,done:Set<number>,found:Set<number>,goal?:number[],hiding=false)=>{
    const phase=reduced?.42:(t*.38)%1
    readers.forEach(({screen,shine,glint,spill,map,checked},i)=>{
      const read=found.has(i)
      const glow=read?.09:.52+.21*Math.sin(phase*Math.PI*2+i)
      screen.material.map=read?checked:map
      shine.visible=spill.visible=glint.visible=!read
      shine.material.opacity=glow*.62;spill.material.opacity=glow*.62
      glint.material.opacity=read?0:Math.pow(Math.sin(phase*Math.PI),6)
      glint.position.set(.13,.41-phase*.76,.095)
    })
    beacon.visible=reflection.visible=!!goal&&!hiding&&(stations.includes(goal)||caches.includes(goal))
    if(goal&&beacon.visible){
      const [x,z]=goal
      const part=caches.includes(goal)
      const level=part?1.4:[2.5,2.23,2.4,2.3,2.3][stations.indexOf(goal)]
      beacon.position.set(x,cell(x,z)!.y+level,z+.33)
      beacon.scale.set(1.85,1.4,1);beacon.material.opacity=.39+.18*Math.sin(phase*Math.PI*2)
      reflection.position.copy(beacon.position);reflection.scale.set(1.9,.073,1)
      reflection.material.opacity=.15+.82*Math.pow(Math.sin(phase*Math.PI),6)
    }
    for(const {g,gate,side} of gates){
      const {x,z,open}=gate
      g.visible=open<.999
      g.scale.x=Math.max(.001,1-open)
      const offset=side*.5*(1+open)
      g.position.x=x+offset*Math.cos(g.rotation.y);g.position.z=z-offset*Math.sin(g.rotation.y)
    }
    halos.forEach((h,i)=>h.material.opacity=.52+.09*Math.sin(t*5+i))

    movers.forEach((m,i)=>{
      const active=done.has(i)
      status[i].color.set(active?'#7bffc2':colors[i])
      m.rotation.y=i===2?Math.sin(t*.69)*.78:t*(active?1.26:.62)
      if(i!==2) m.position.y=cell(...stations[i] as [number,number])!.y+1.53+Math.sin(t*2+i)*.095
      if(i===3) m.position.y+=.21
    })
  }
}
