import '@fontsource/grandstander/latin-500.css'; import '@fontsource/grandstander/latin-600.css'; import '@fontsource/grandstander/latin-700.css'; import '@fontsource/londrina-solid/latin-900.css'
import './style.css'
import './art/props.ts'
import { FILES, NIGHTS } from './cases/index.ts'
import { newGame, variantOf } from './sim.ts'
import { Table } from './table.ts'
import { counts } from './events.ts'

const table = new Table(), $ = (q: string) => document.querySelector<HTMLElement>(q)!
$('#finger').style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M14 10Q26 4 36 18L92 84Q118 74 134 92L198 160V200H120Q74 176 82 118L12 30Q6 18 14 10Z" fill="#2b2530" stroke="#f4e6c8" stroke-width="5"/><path d="M84 118Q100 104 116 112M92 140Q108 126 122 134M104 160Q118 148 132 154" fill="none" stroke="#5d525c" stroke-width="5"/></svg>')}")`
async function begin(i = 0, seed = 0) { const g = newGame(seed, NIGHTS[0]), f = FILES[g.queue[i]], v = variantOf(g, f); await table.enter(g, f.make(v), v) }
let last = 0
const frame = (now: number) => { requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; table.update(dt) }
addEventListener('resize', () => { table.resize(); table.draw(1) }); addEventListener('keydown', (e) => { if (table.key(e, true)) e.preventDefault() }); addEventListener('keyup', (e) => { table.key(e, false) })
table.onVerdict = () => { void start() }
// ?case=gat&v=1 opens one case on its own; &fast makes people talk quickly. For whoever is building it.
const q = new URLSearchParams(location.search), only = q.get('case')
async function one(id: string, v: 0 | 1) { const g = newGame(0, { n: 1, cases: [id] }); await table.enter(g, FILES[id].make(v), v) }
if (q.has('fast')) table.speed = 6
const start = () => only && FILES[only] ? one(only, q.get('v') === '1' ? 1 : 0) : begin()
table.resize(); requestAnimationFrame(frame); void start()
;(window as any).__game = { table, begin, counts, get state() { return { ready: true, mode: table.mode, t: table.t, eye: table.room, rung: table.game?.run.rung, caseId: table.def?.id, eyesOpen: table.game?.eyes.filter(Boolean).length } } }
