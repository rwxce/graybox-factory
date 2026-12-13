import {vesper} from './chapter'
import chapters from './vesper.json'
import strings from './strings.json'

type Language = keyof typeof strings
function language():Language {
  const route = location.pathname.match(/\/(en|es|ca)\/brisa\/(?:index\.html)?$/)?.[1]
  if(route==='en'||route==='es'||route==='ca')return route
  let saved = ''
  try { saved = localStorage.getItem('make-games-ai:lang') ?? '' } catch {}
  for(const candidate of [saved, ...(navigator.languages ?? []), navigator.language]){
    const code = candidate?.toLowerCase().split('-')[0]
    if(code === 'ca' || code === 'en' || code === 'es') return code
  }
  return 'en'
}
const selected = language()
export const story=chapters[selected]
export const copy = {...strings[selected]}
if(vesper){
 copy.rooms=[...copy.rooms]
 story.rooms.forEach((name,i)=>copy.rooms[i===4?18:i]=name)
 Object.assign(copy,{title:story.title,notes:story.notes,thoughts:story.thoughts,tasks:story.tasks,signals:story.signals,helpKit:story.guide,solved:story.tasks.map(()=> '✓')})
}

export function setupHUD(){
  document.documentElement.lang = selected
  if(vesper){
    document.body.classList.add('vesper')
    document.querySelector('#brand')!.textContent='VESPER'
    document.querySelector('#map svg')!.setAttribute('viewBox','-17 -17 34 34')
  }
  document.title = 'BRISA · ' + copy.title
  const get = (id:string) => document.getElementById(id)!
  get('pause').setAttribute('aria-label',copy.pause)
  get('sound').setAttribute('aria-label',copy.sound)
  get('map').setAttribute('aria-label',copy.mapLabel)
  get('keys').innerHTML = `<kbd>WASD</kbd> ${copy.move} <kbd>${copy.shift}</kbd> ${copy.run} <kbd>E</kbd> ${copy.interact} <kbd>M</kbd> ${copy.map}`
  get('room').textContent = copy.rooms[4]
  get('act').textContent = copy.interact
}
