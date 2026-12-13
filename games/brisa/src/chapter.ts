const chapterKey='brisa-active-ship'
// A completed campaign always resumes at the orbital epilogue.
function completed(){
 try{return JSON.parse(localStorage.getItem('vesper-watch-v1')??'[]')[0]===5}catch{return false}
}
export const preview=typeof location!=='undefined'&&new URL(location.href).searchParams.get('film')==='vesper'
// Show the first deck for shared guide links without touching either save.
export const guidePreview=(()=>{
 try{
  return new URL(location.href).searchParams.has('guide')&&
   !!(localStorage.getItem('brisa-pulse-v2')||localStorage.getItem('vesper-watch-v1'))
 }catch{return false}
})()
const finished=completed()
export const vesper=(()=>{
 if(guidePreview||preview||finished)return false
 const url=new URL(typeof location==='undefined'?'https://localhost/':location.href)
 const requested=url.searchParams.get('chapter')
 if(requested==='1'||requested==='2'){
  try{
   localStorage.setItem(chapterKey,requested==='2'?'vesper':'brisa')
   url.searchParams.delete('chapter')
   history.replaceState(null,'',url)
  }catch{}
  return requested==='2'
 }
 try{return localStorage.getItem(chapterKey)==='vesper'}catch{return false}
})()
export const debrief=!guidePreview&&!preview&&(finished||!vesper&&typeof location!=='undefined'&&new URL(location.href).searchParams.has('debrief'))
export function transfer(report=false){
 const url=new URL(typeof location==='undefined'?'https://localhost/':location.href)
 url.searchParams.delete('debrief')
 if(report)url.searchParams.set('debrief','1')
 url.searchParams.set('chapter',vesper?'1':'2')
 location.replace(url)
}
