import strings from './strings.json'

type Language = keyof typeof strings
function language():Language {
  let saved = ''
  try { saved = localStorage.getItem('make-games-ai:lang') ?? '' } catch {}
  for(const candidate of [saved, ...(navigator.languages ?? []), navigator.language]){
    const code = candidate?.toLowerCase().split('-')[0]
    if(code === 'ca' || code === 'en' || code === 'es') return code
  }
  return 'en'
}
const selected = language()
export const copy = strings[selected]

export function setupHUD(){
  document.documentElement.lang = selected
  document.title = 'BRISA · ' + copy.title
  const get = (id:string) => document.getElementById(id)!
  get('pause').setAttribute('aria-label',copy.pause)
  get('sound').setAttribute('aria-label',copy.sound)
  get('map').setAttribute('aria-label',copy.mapLabel)
  get('keys').innerHTML = `<kbd>WASD</kbd> ${copy.move} <kbd>${copy.shift}</kbd> ${copy.run} <kbd>E</kbd> ${copy.interact} <kbd>M</kbd> ${copy.map}`
  get('room').textContent = copy.rooms[4]
  get('act').textContent = copy.interact
  get('pulse').textContent = copy.pulse+' ✦'
}
