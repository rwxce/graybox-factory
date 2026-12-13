const chapterKey='brisa-active-ship'
// A completed campaign always resumes at the orbital epilogue.
const film=typeof location==='undefined'?null:new URL(location.href).searchParams.get('film')
export const endingPreview=film==='seal'||film==='send'
export const preview=film==='vesper'||endingPreview
export const decision=(()=>{
 if(endingPreview)return film==='send'?1:0
 try{
  const save=JSON.parse(localStorage.getItem('vesper-watch-v1')??'[]')
  if(save[0]===5)return save[11]===1?1:0
 }catch{}
 return null
})()
// Show the first deck for shared guide links without touching either save.
export const guidePreview=(()=>{
 try{
  return new URL(location.href).searchParams.has('guide')&&
   !!(localStorage.getItem('brisa-pulse-v2')||localStorage.getItem('vesper-watch-v1'))
 }catch{return false}
})()
const finished=decision!==null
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
export const debrief=endingPreview||!guidePreview&&!preview&&(finished||!vesper&&typeof location!=='undefined'&&new URL(location.href).searchParams.has('debrief'))
export function transfer(report=false){
 const url=new URL(typeof location==='undefined'?'https://localhost/':location.href)
 url.searchParams.delete('debrief')
 if(report)url.searchParams.set('debrief','1')
 url.searchParams.set('chapter',vesper?'1':'2')
 location.replace(url)
}
