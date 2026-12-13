// Small shaded globes for the cockpit chart. Latitude bands, ice, rifts and
// impact basins are sampled on a sphere so features compress at the limb.
export const worlds=['Cinder','Veyra','Nix','Orison','Lumen','Thalos','Morrow','Iris','Hush']
const palettes=[
 ['#211c25','#826456','#cec3b3'],['#573627','#d4824b','#ffefc0'],['#183554','#86d3e6','#efffff'],
 ['#56283c','#bd5576','#ffbaa0'],['#125280','#55b296','#fffcdb'],['#3b1b19','#bc4625','#ffdd67'],
 ['#28224e','#957bc9','#ffe7db'],['#185264','#41bbb3','#c1fff4'],['#21232c','#767b84','#c2d1df']
]
export function globe(canvas:HTMLCanvasElement,i:number){
 const ctx=canvas.getContext('2d')!
 canvas.width=canvas.height=144
 const colors=palettes[i].map(hex=>[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)))
 const {sin,cos,sqrt,abs,max,min}=Math
 const pixels=ctx.createImageData(144,144)
 const tilt=i*1.63
 for(let row=0;row<144;row++)for(let col=0;col<144;col++){
  const x=(col-71.5)/72,y=(row-71.5)/72
  if(x*x+y*y>=1)continue
  const z=sqrt(1-x*x-y*y)
  const u=x*cos(tilt)-y*sin(tilt),v=x*sin(tilt)+y*cos(tilt)
  const field=(k:number)=>sin(k*u+sin(k*v+z*4))*cos(k*v*.73+z*2+sin(k*u*1.7))
  const f=field(6)+field(15)*.45+field(38)*.23+field(99)*.11
  let value=.46+.32*f
  if(i===1||i===3||i===6)value=.51+.22*sin(16*v+f)+.17*sin(44*v+f)+.1*field(54)
  if(i===2)value=.82-abs(f)*.38
  if(i===4)value=f>.11?.53+.14*f:.13+.12*f
  if(i===4||i===7)value+=max(0,field(12)+field(31)*.6-.41)*.8
  if(i===5)value=.1+.84*Math.exp(-abs(f)*6)
  if(i===8||i===0)for(const [a,b,r] of [[.33,.1,.25],[-.3,-.4,.15],[.1,.64,.09]]){
   const d=Math.hypot(u-a,v-b)/r
   if(d<1.1)value+=d<.87?-.28:.18
  }
  const light=.13+max(0,-x*.69-y*.41+z*.55)*.98
  const rim=(1-z)**3
  const t=min(2,max(0,value*2)),k=t>=1?1:0
  const offset=(row*144+col)*4
  for(let c=0;c<3;c++){
   const pigment=colors[k][c]+(colors[k+1][c]-colors[k][c])*(t-k)
   pixels.data[offset+c]=pigment*(i===5?max(light,value):light)+rim*colors[2][c]*.4
  }
  pixels.data[offset+3]=255
 }
 ctx.putImageData(pixels,0,0)
}
