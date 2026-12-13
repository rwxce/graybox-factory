import {copy} from './language'
import {vesper} from './chapter'
import './brief.css'

// Inline the short silent captures so the portable HTML also works offline.
const media=import.meta.glob<string>('./brief/*',{eager:true,query:'?inline',import:'default'})
export function briefing(panel:HTMLDialogElement,reopen:boolean,x:number,z:number){
 const steps=['move','map','guide','note','hide',...(vesper?[]:['part'])]
 const titles=[copy.move,copy.mapLabel,copy.mission,copy.interact,copy.hide,'NOVA']
 const text=[copy.walkDemo,copy.mapDemo,copy.guide,copy.act,copy.safety,copy.helpKit]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let index=0
 panel.innerHTML=`<div class="brief">
  <div class="demo" aria-hidden="true"></div>
  <div class="training">
   <small>${vesper?'VESPER':'BRISA'} &nbsp; / &nbsp; ${copy.manual}</small>
   <div aria-live="polite"><h1></h1><p></p></div>
   <div class="progress"></div>
   <div class="actions"><button id="prevStep" aria-label="${copy.previous}">‹</button><button id="nextStep"></button></div>
   <button id="resume">${reopen?copy.back:copy.skip}</button>
  </div></div>`
 const demo=panel.querySelector<HTMLElement>('.demo')!
 const previous=panel.querySelector<HTMLButtonElement>('#prevStep')!
 const next=panel.querySelector<HTMLButtonElement>('#nextStep')!
 const skip=panel.querySelector<HTMLButtonElement>('#resume')!
 const map=document.querySelector<SVGSVGElement>('#map svg')!.cloneNode(true) as SVGSVGElement
 const me=map.querySelector('#me')!
 me.setAttribute('cx',String(x));me.setAttribute('cy',String(z))
 map.querySelector('#destination')!.classList.add('targetRoom')
 map.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'))
 function draw(){
  const id=steps[index],last=index===steps.length-1
  panel.querySelector('h1')!.textContent=titles[index]
  panel.querySelector('p')!.textContent=text[index]
  panel.querySelector('.progress')!.innerHTML=steps.map((_,n)=>`<i class="${n<=index?'lit':''}"></i>`).join('')+`<b>0${index+1} / 0${steps.length}</b>`
  previous.disabled=index===0
  next.textContent=last?(reopen?copy.back:copy.start):copy.next+'  →'
  skip.hidden=last
  demo.dataset.step=id
  demo.replaceChildren()
  const video=document.createElement('video')
  video.muted=true;video.loop=true;video.playsInline=true
  video.poster=media['./brief/'+(id==='map'?'move':id)+'.jpg']
  demo.append(video)
  if(id==='map'){
   const radar=document.createElement('div')
   radar.className='demoMap'
   radar.innerHTML=`<strong>● ${copy.here}</strong><strong>■ ${copy.mission}</strong>`
   radar.append(map)
   demo.append(radar)
  }else if(!reduced){
   video.src=media['./brief/'+id+'.mp4']
   video.autoplay=true
   void video.play().catch(()=>{
    video.removeAttribute('src')
    video.load()
   })
  }
  const cue=document.createElement('div')
  cue.className='cue'
  cue.textContent=[copy.move,'⤢',copy.mission+' 01 / 05',copy.read,copy.hide,'◇ NOVA  0/3'][index]
  demo.append(cue)
  panel.scrollTop=0
 }
 const advance=()=>{if(index===steps.length-1){panel.close();return}index++;draw()}
 previous.onclick=()=>{if(index){index--;draw()}}
 next.onclick=advance
 skip.onclick=()=>panel.close()
 panel.onkeydown=e=>{
  if(e.repeat)return
  if(e.key==='ArrowRight'){e.preventDefault();advance()}
  if(e.key==='ArrowLeft'){e.preventDefault();previous.click()}
 }
 panel.onclose=()=>{
  if(panel.open)return
  demo.replaceChildren()
  panel.onkeydown=null
  panel.onclose=null
 }
 draw()
 panel.showModal()
 next.focus({preventScroll:true})
}
