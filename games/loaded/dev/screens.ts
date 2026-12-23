// The menus and the road without the game. ?lang=ca|es|en &save=1 &s=title|pause|settings|credits|intro|win|lose|barrel|caught|gift|end &lost=0..5
import '../src/style.css'
import { settings } from '../src/settings.ts'
import { newRun } from '../src/sim/run.ts'
import { CLOTHES, RIVALS } from '../src/sim/rivals.ts'
import { setLang } from '../src/strings.ts'
import { Menus } from '../src/ui/menus.ts'
import { Road } from '../src/ui/road.ts'
const q = new URLSearchParams(location.search), ui = document.querySelector('#ui')!, calls: string[] = [], call = (n: string) => () => { calls.push(n) }
setLang((q.get('lang') ?? 'en') as 'en'); if (q.has('calm')) settings.reduced = true; else settings.reduced = false
const menus = new Menus(ui, { play: call('play'), continue: call('continue'), hasSave: () => q.has('save'), resume: call('resume'), restart: call('restart'), quit: call('quit'), changed: call('changed') }), road = new Road(ui)
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menus.current && !menus.back() && menus.current === 'pause') { menus.close(); calls.push('resume') } }) // as the lead does it
const lost = Number(q.get('lost') ?? 0), table = Number(q.get('table') ?? 1), run = newRun(3); run.lost = lost; run.stats = { hands: 87, tricks: 64, seen: 12, swallowed: 3, best: 180, seconds: 2917 }
const SHOW: Record<string, () => unknown> = {
  intro: () => road.intro(), gift: () => road.gift(), end: () => road.end(run),
  win: () => road.stairs(table, { won: RIVALS[table - 1].prize, back: lost ? CLOTHES[lost - 1] : undefined }), lose: () => road.stairs(table, { lost: CLOTHES[lost], caught: q.has('caught') }),
}
const s = q.get('s') ?? 'title'
if (SHOW[s]) void Promise.resolve(SHOW[s]()).then(call('done')); else menus.open(s as 'title')
Object.assign(window, { __s: { menus, road, calls, settings, setLang } })
