const chapterKey='brisa-active-ship'
export const vesper=(()=>{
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
export const debrief=!vesper&&typeof location!=='undefined'&&new URL(location.href).searchParams.has('debrief')
export function transfer(report=false){
 const url=new URL(typeof location==='undefined'?'https://localhost/':location.href)
 url.searchParams.delete('debrief')
 if(report)url.searchParams.set('debrief','1')
 url.searchParams.set('chapter',vesper?'1':'2')
 location.replace(url)
}
