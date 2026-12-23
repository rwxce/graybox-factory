// Scratch page for the workshop alone: /dev/bench.html?table=3&lang=ca&jobs=2&offer=ice,cat,egg&nailed&bag=2&again&pause
import '../src/style.css'
import { audio } from '../src/audio.ts'
import { settings, type Lang } from '../src/settings.ts'
import { plain, PARTS, rng, threeSixes, type PartId } from '../src/sim/dice.ts'
import { newRun, strange } from '../src/sim/run.ts'
import { Bench } from '../src/ui/bench.ts'
import { renderer, resize } from '../src/view/stage.ts'

const q = new URLSearchParams(location.search), table = Number(q.get('table') ?? 1), r = newRun(Number(q.get('seed') ?? 3)), rnd = rng(9)
settings.lang = (q.get('lang') ?? 'en') as Lang
r.table = table; r.stage = 'bench'; r.duel = null; r.tries = r.tries.map((_, i) => (i < table || (i === table && q.has('again')) ? 1 : 0)); r.jobs = Number(q.get('jobs') ?? [0, 1, 2, 3, 3, 3, 3][table])
if (table >= 2) r.sleeve = threeSixes(9)
r.offer = q.has('offer') ? (q.get('offer')!.split(',').filter(Boolean) as PartId[]) : strange(table) ? [...PARTS].sort(() => rnd() - 0.5).slice(0, 3) : []
if (q.has('worn')) { r.dice[1] = { ...plain(2), pips: [0, 2, 2, 3, 4, 5, 6], paint: [1], file: [6, 5] }; r.dice[2] = { ...plain(3), lead: 1 }; r.dice[3] = { ...plain(4), part: 'cat' }; r.dice[4] = { ...plain(5), part: 'seven', pips: [0, 1, 2, 3, 4, 5, 7] } }
for (let i = 0; i < Number(q.get('bag') ?? 0); i++) r.bag.push({ ...threeSixes(20 + i), gold: i % 2 === 0 })
if (q.has('nailed')) r.nailed = { ...plain(8), lead: 1 }
resize(); const bench = new Bench(document.querySelector('#ui')!), log: string[] = []; if (q.has('pause')) bench.onPause = () => log.push('pause')
bench.resize(innerWidth, innerHeight); addEventListener('resize', () => { resize(); bench.resize(innerWidth, innerHeight) }); addEventListener('pointerdown', () => audio.unlock(), true)
const open = () => bench.open(r, () => { log.push('done'); bench.close() }, () => log.push('saved')); open()
let before = performance.now(), time = 0; const ms: number[] = []
renderer.info.autoReset = false; const seen = { triangles: 0, calls: 0 }
requestAnimationFrame(function frame(now) { const real = now - before, dt = Math.min(0.05, real / 1000); before = now; time += dt; ms.push(real); if (ms.length > 240) ms.shift(); renderer.info.reset(); if (bench.isOpen) { bench.update(dt, time); renderer.render(bench.scene, bench.camera) } seen.triangles = renderer.info.render.triangles; seen.calls = renderer.info.render.calls; requestAnimationFrame(frame) })
Object.assign(window, { __bench: { run: r, bench, log, seen, ms, open, sounds: audio.counts } })
