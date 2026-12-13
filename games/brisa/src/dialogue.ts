import {copy} from './language'

export function dialogue(done:()=>void){
 const bar=document.querySelector<HTMLButtonElement>('#dialogue')!
 const line=bar.querySelector('span')!
 const cue=bar.querySelector('i')!
 let words:string[]=[],first=0,next=0
 function layout(){
  if(bar.hidden)return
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
  line.textContent=words.slice(first,next).join(' ')
  cue.textContent=next<words.length?'▸':'◆'
  bar.title=next<words.length?copy.next:copy.close
 }
 function advance(){
  if(next<words.length){first=next;layout();return}
  bar.hidden=true
  done()
 }
 bar.onclick=advance
 new ResizeObserver(layout).observe(line)
 document.fonts.ready.then(layout)
 addEventListener('keydown',e=>{
  if(bar.hidden)return
  if(['KeyE','Enter','Space','ArrowRight','Escape'].includes(e.code)){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)advance()
  }
 },true)
 return (text:string)=>{
  words=text.split(/\s+/);first=0
  bar.hidden=false
  layout()
  bar.focus({preventScroll:true})
 }
}
