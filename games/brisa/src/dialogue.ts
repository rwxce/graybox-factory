import {dialogueTick,radioOpen} from './echo'
import {copy} from './language'

export function dialogue(done:()=>void){
 const bar=document.querySelector<HTMLButtonElement>('#dialogue')!
 const speaker=bar.querySelector('b')!
 const wave=document.createElement('div')
 wave.className='wave'
 wave.setAttribute('aria-hidden','true')
 for(let i=0;i<21;i++){
  const band=document.createElement('div')
  band.style.height=(9+Math.abs(Math.sin(i*2.7))*54*Math.sin(i*Math.PI/21))+'%'
  band.style.animationDelay=-i*.066+'s'
  wave.append(band)
 }
 bar.prepend(wave)
 const line=bar.querySelector('span')!
 const cue=bar.querySelector('i')!
 let words:string[]=[],first=0,next=0
 let page='',shown=0,timer=0,lastTick=0
 function paint(){
  line.textContent=page.slice(0,shown)
  // Reserve the remaining words so a half-typed word never jumps a line.
  line.dataset.rest=page.slice(shown)
  const typing=shown<page.length
  bar.dataset.typing=String(typing)
  cue.textContent=typing?'':next<words.length?'▸':'◆'
  bar.title=typing||next<words.length?copy.next:copy.close
 }
 function type(){
  const letter=page[shown++]
  paint()
  const now=performance.now()
  if(/[\p{L}\p{N}]/u.test(letter)&&now-lastTick>76){
   dialogueTick();lastTick=now
  }
  if(shown<page.length){
   const delay=/[.!?…]/.test(letter)?255:/[,—]/.test(letter)?130:29+Math.random()*14
   timer=window.setTimeout(type,delay)
  }
 }
 function layout(){
  if(bar.hidden)return
  clearTimeout(timer)
  line.dataset.rest=''
  // Measure the actual typeface and prefer a sentence break to a split clause.
  let stop=first
  next=first
  while(next<words.length){
   line.textContent=words.slice(first,next+1).join(' ')
   if(line.scrollHeight>line.clientHeight+1&&next>first){
    if(stop>first)next=stop
    break
   }
   if(/[.?!…]$/.test(words[next]))stop=next+1
   next++
  }
  page=words.slice(first,next).join(' ')
  bar.setAttribute('aria-label',speaker.textContent+'. '+page)
  shown=Math.min(shown,page.length)
  paint()
  if(shown<page.length)timer=window.setTimeout(type,36)
 }
 function advance(){
  clearTimeout(timer)
  if(shown<page.length){shown=page.length;paint();return}
  if(next<words.length){first=next;shown=0;layout();return}
  bar.hidden=true
  done()
 }
 // Capture before the HUD returns so dismissing never triggers a game action.
 addEventListener('click',e=>{
  if(bar.hidden)return
  e.preventDefault();e.stopImmediatePropagation()
  advance()
 },true)
 new ResizeObserver(layout).observe(line)
 document.fonts.ready.then(layout)
 addEventListener('keydown',e=>{
  if(bar.hidden)return
  if(['KeyE','Enter','Space','ArrowRight','Escape'].includes(e.code)){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)advance()
  }
 },true)
 return (text:string,remote=false)=>{
  speaker.textContent=remote?'Kestrel 09':'Evan Ward'
  bar.classList.toggle('incoming',remote)
  if(remote)radioOpen()
  words=text.split(/\s+/);first=0;shown=0
  bar.hidden=false
  layout()
  bar.focus({preventScroll:true})
 }
}
