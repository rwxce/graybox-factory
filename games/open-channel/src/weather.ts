import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { finish } from './surfaces'
import { M } from './looks'
import { langIndex } from './strings'

export function weatherPanel(parent:T.Group,y:number) {
  const panel=new T.Group();panel.position.set(-10,y+1.25,16);parent.add(panel)
  const shell=finish('rusty_painted_metal',1,1,.32,0x657973)
  const steel=new T.MeshStandardMaterial({color:0x606966,roughness:.48,metalness:.4})
  const gasket=new T.MeshStandardMaterial({color:0x141b1c,roughness:.58})
  const cap=finish('snow_02',1,1,.56,0x88939d)
  const status=new T.MeshBasicMaterial({color:0xffae42})
  function plate(w:number,h:number,d:number,mat:T.Material,x:number,dy:number,z:number,r=.008){
    const part=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,r),mat)
    part.position.set(x,dy,z);panel.add(part);return part
  }
  function pipe(r:number,h:number,mat:T.Material,x:number,dy:number,z:number){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,h,18),mat)
    mesh.position.set(x,dy,z);panel.add(mesh);return mesh
  }
  // Galvanised stand with a foot in the snow and a cable loop below the gland.
  pipe(.052,1.35,steel,0,-.66,.08)
  pipe(.132,.17,shell,0,-1.2,.08)
  for(const dy of [-1.12,-.78,-.31])pipe(.061,.036,gasket,0,dy,.08)
  const loop=new T.CatmullRomCurve3([[-.21,-.23,-.04],[-.21,-.48,-.04],[-.11,-.58,.015],[-.054,-.67,.04],[-.054,-1.15,.04]].map(([x,y,z])=>new T.Vector3(x,y,z)))
  panel.add(new T.Mesh(new T.TubeGeometry(loop,36,.012,8,false),gasket))
  pipe(.028,.075,steel,-.21,-.264,-.04)
  plate(.628,.508,.352,shell,0,0,-.025,.028)
  plate(.616,.489,.024,gasket,0,0,-.202)
  plate(.61,.48,.036,steel,0,0,-.224)
  plate(.506,.289,.036,gasket,0,.019,-.25,.016)
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)plate(.066,.017,.24,steel,s*.317,.156-i*.04,-.015).rotation.z=s*.48
    for(const dy of [-.202,.202]){
      pipe(.013,.012,gasket,s*.269,dy,-.244).rotation.x=Math.PI/2
      pipe(.009,.013,steel,s*.269,dy,-.246).rotation.x=Math.PI/2
      plate(.014,.002,.003,gasket,s*.269,dy,-.253).rotation.z=s*.72
    }
    plate(.033,.087,.047,gasket,s*.301,-.083,-.215)
  }
  for(let i=0;i<5;i++){
    const x=-.205+i*.065
    plate(.055,.037,.019,gasket,x,-.175,-.25)
    plate(.044,.026,.016,i===0?M.marker:steel,x,-.175,-.26)
    plate(.019,.003,.002,gasket,x,-.175,-.269)
  }
  pipe(.023,.018,gasket,.198,-.175,-.25).rotation.x=Math.PI/2
  pipe(.014,.018,status,.198,-.175,-.259).rotation.x=Math.PI/2
  plate(.726,.036,.574,shell,0,.267,-.086).rotation.x=.06
  plate(.746,.062,.589,cap,0,.307,-.084,.03).rotation.x=.06
  plate(.22,.015,.018,status,0,.241,-.338)
  const canvas=document.createElement('canvas');canvas.width=1152;canvas.height=624
  const ink=canvas.getContext('2d')!
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const screen=new T.Mesh(new T.PlaneGeometry(.465,.252),new T.MeshBasicMaterial({map}))
  screen.rotation.y=Math.PI;screen.position.set(0,.019,-.269);panel.add(screen)
  const readings:Record<string,[number,number]>={
    c1_station:[8,30],c2_station:[9,38],c2_station2:[11,0],c4_station:[14,0],c5_station:[15,0],c6_station:[16,0]
  }
  function display(line:string){
    const [degrees,wind]=readings[line]
    const bg=ink.createLinearGradient(0,0,300,624)
    bg.addColorStop(0,'#2a4845');bg.addColorStop(.58,'#142d2d');bg.addColorStop(1,'#0e2122')
    ink.fillStyle=bg;ink.fillRect(0,0,1152,624)
    ink.fillStyle='#ffcb84';ink.font='bold 54px monospace';ink.fillText('COLL   /   METEO   01',60,87)
    for(let n=0;n<5;n++)ink.fillRect(927+32*n,83-n*12,19,12+n*12)
    ink.fillStyle='#65867b';ink.fillRect(60,125,1032,3);ink.fillRect(60,433,1032,3)
    ink.fillStyle='#b8f4ce';ink.font='bold 245px monospace';ink.fillText('−'+degrees+'°C',52,373)
    ink.font='bold 94px monospace';ink.fillText(wind+' km/h',60,557)
    ink.fillText(wind?(langIndex===2?'NW':'NO'):'—',936,557)
    if(wind){
      ink.strokeStyle='#ffcb84';ink.lineWidth=13;ink.beginPath()
      ink.moveTo(871,556);ink.lineTo(803,488);ink.lineTo(803,542);ink.moveTo(803,488);ink.lineTo(857,488);ink.stroke()
    }
    map.needsUpdate=true
  }
  display('c1_station')
  return display
}
