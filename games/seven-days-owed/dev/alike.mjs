// How alike are the roads? The scripted player plays whole weeks, and every place it walks is written down as a player lives it:
// who came, the shape of the ground, what was offered, what the hands and feet did, how the fight rose and fell, how long it took.
// Two places are then compared in those six things, 0 (nothing in common) to 100 (the same).
//   node dev/alike.mjs [seeds] [novice|decent] [today|new] [--json file]
// Nothing here reads the name of a place or of its rule: only what happened. The scenery is reported apart.
// "Cannot be told apart": as alike as the same place is to itself in another week (the lowest quarter of those).
import { writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { STEP, dist, newInput } from '../src/sim/core.ts'
import { CLASSES, createWorld, step } from '../src/sim/sim.ts'
import { Bot } from '../src/sim/autopilot.ts'

const given = process.argv.slice(2), out = given.includes('--json') ? given.splice(given.indexOf('--json'), 2)[1] : ''
const seeds = Number(given[0] ?? 4), skill = given[1] ?? 'decent', week = given[2] ?? 'today'
const BINS = 12, W = 52, H = 27 // fixed: slices of a visit, and the grid two maps are laid over each other on (two tiles a cell)
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN), clamp = (v) => Math.max(0, Math.min(1, v))

function play(cls, seed) {
  const w = createWorld(cls, seed, ...(week === 'new' ? [true] : [])), bot = new Bot(skill, seed), inp = newInput(), visits = []
  let v = null, n = 0, choice = null
  while (w.phase === 'play' && n++ < 1e6) {
    const h = w.hero, was = { x: h.x, y: h.y }, time = w.time, falls = w.stats.deaths
    bot.drive(w, inp); step(w, inp); w.events.length = 0
    if (w.choice && w.choice !== choice) { choice = w.choice; if (v && w.level === v.level && !['levelup', 'map.title'].includes(choice.title) && choice.kind !== 'talk') v.offers.add(choice.title); if (v && w.level === v.level && choice.title === 'captive.title') v.offers.add(choice.title) }
    if (w.mode !== 'place' || w.time === time) continue
    if (v?.level !== w.level) { v = { cls, seed, day: w.day, step: w.step, place: w.level.place, biome: w.level.biome, level: w.level, met: new Map(), offers: new Set(), track: [], t: 0 }; visits.push(v) }
    v.t += STEP; if (w.stats.deaths > falls) v.fell = true
    let near = 0, awake = 0, sum = 0
    for (const f of w.foes) if (f.team === 'foe' && f.hp > 0) { if (!v.met.has(f.id)) v.met.set(f.id, { kind: f.kind + (f.elite ? '*' : ''), woke: false, dead: false }); if (f.awake) { awake++; v.met.get(f.id).woke = true; if (dist(f, h) < 130) near++ } }
    for (const [id, m] of v.met) if (m.woke && !m.dead && !w.foes.some((f) => f.id === id && f.hp > 0)) m.dead = true
    v.track.push([h.x, h.y, near, awake, Math.hypot(h.x - was.x, h.y - was.y)])
  }
  return visits.filter((x) => !x.fell && x.t > 3).map(portrait) // the try that was finished
}

// One visit, as six things a player would talk about.
function portrait(v) {
  const l = v.level, T = v.track, met = {}; let total = 0
  for (const m of v.met.values()) if (m.woke) { met[m.kind] = (met[m.kind] ?? 0) + 1; total++ }
  for (const k in met) met[k] /= total || 1
  const shape = new Float32Array(W * H), ox = (W * 2 - l.w) >> 1, oy = (H * 2 - l.h) >> 1 // laid in the middle, a cell is the share of it you can walk on
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) if (!l.solid[y * l.w + x]) { const i = Math.floor((y + oy) / 2) * W + Math.floor((x + ox) / 2); if (i >= 0 && i < shape.length) shape[i] += 0.25 }
  const part = (f) => T.filter(f).length / T.length, every = Math.round(1 / STEP) // once a second
  const spots = T.filter((_, i) => i % every === 0), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const still = spots.filter((p, i) => i >= 4 && far(p, spots[i - 4]) < 45).length / spots.length // stands its ground
  const seen = new Map(); for (const p of spots) { const k = Math.floor(p[0] / 48) + ',' + Math.floor(p[1] / 48); seen.set(k, (seen.get(k) ?? 0) + 1) }
  const back = (() => { let n = 0, last = ''; const was = new Set(); for (const p of spots) { const k = Math.floor(p[0] / 96) + ',' + Math.floor(p[1] / 96); if (k !== last) { if (was.has(k)) n++; was.add(k); last = k } } return n / Math.max(1, was.size) })() // comes back over its own steps
  const end = spots.at(-1), togo = spots.map((p) => far(p, end)), onward = togo.filter((d, i) => i > 3 && d < togo[i - 4] - 25).length / spots.length // on towards the way out
  const curve = Array.from({ length: BINS }, (_, i) => mean(T.slice(Math.floor((i * T.length) / BINS), Math.max(Math.floor((i * T.length) / BINS) + 1, Math.floor(((i + 1) * T.length) / BINS))).map((p) => p[2])))
  return {
    cls: v.cls, seed: v.seed, day: v.day, step: v.step, place: v.place, biome: v.biome, seconds: v.t, met, shape, offers: [...v.offers].sort(), curve,
    doing: { // shares, 0 to 1
      fighting: part((p) => p[2] > 0), alone: part((p) => p[3] === 0), still, hottest: Math.max(...seen.values()) / spots.length, back: clamp(back), onward,
      hunted: part((p) => p[3] > 0 && p[2] === 0), killed: total ? [...v.met.values()].filter((m) => m.dead).length / v.met.size : 1, crowd: clamp(mean(T.map((p) => p[2])) / 10),
    },
  }
}

// ---------- two visits side by side ----------
const flips = [(x, y) => y * W + x, (x, y) => y * W + W - 1 - x, (x, y) => (H - 1 - y) * W + x, (x, y) => (H - 1 - y) * W + W - 1 - x]
export const SAME = {
  'who comes': (a, b) => [...new Set([...Object.keys(a.met), ...Object.keys(b.met)])].reduce((n, k) => n + Math.min(a.met[k] ?? 0, b.met[k] ?? 0), 0),
  'the ground': (a, b) => { let best = 0; for (const f of flips) { let both = 0, any = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = a.shape[y * W + x], q = b.shape[f(x, y)]; both += Math.min(p, q); any += Math.max(p, q) } best = Math.max(best, both / any) } return best }, // the same plan turned over is the same plan
  'what is offered': (a, b) => { const all = new Set([...a.offers, ...b.offers]); return all.size ? a.offers.filter((o) => b.offers.includes(o)).length / all.size : 1 },
  'what you do': (a, b) => 1 - clamp(2 * mean(Object.keys(a.doing).map((k) => Math.abs(a.doing[k] - b.doing[k])))), // shares seldom differ by more than half
  'the fight': (a, b) => { const top = Math.max(4, ...a.curve, ...b.curve); return 1 - clamp(2 * mean(a.curve.map((v, i) => Math.abs(v - b.curve[i]) / top))) },
  'how long': (a, b) => Math.min(a.seconds, b.seconds) / Math.max(a.seconds, b.seconds),
}
const parts = Object.keys(SAME), compare = (a, b) => parts.map((k) => SAME[k](a, b)), alike = (a, b) => mean(compare(a, b))

// The four classes play at the same time, one thread each.
if (!isMainThread) { parentPort.postMessage(Array.from({ length: seeds }, (_, i) => play(workerData, i + 1))); process.exit(0) }
const runs = (await Promise.all(Object.keys(CLASSES).map((cls) => new Promise((ok, no) => { const t = new Worker(import.meta.filename, { workerData: cls, argv: given }); t.once('message', ok); t.once('error', no) })))).flat()
const rooms = [...new Map(runs.flat().sort((a, b) => a.day - b.day || a.step - b.step).map((v) => [v.day + '.' + (v.step + 1), v])).keys()], at = (run, r) => run.find((v) => v.day + '.' + (v.step + 1) === r)
const other = (i) => runs.map((_, j) => j).filter((j) => j !== i && runs[j][0].cls === runs[i][0].cls) // the same class in another week

// The same place in another week: as alike as two things called the same can be.
const again = runs.flatMap((run, i) => run.flatMap((v) => other(i).map((j) => at(runs[j], v.day + '.' + (v.step + 1))).filter(Boolean).map((u) => alike(v, u)))).sort((a, b) => a - b), line = again[Math.floor(again.length / 4)]
const pair = {}; for (const [i, a] of rooms.entries()) for (const b of rooms.slice(i + 1)) { const l = runs.map((r) => [at(r, a), at(r, b)]).filter(([x, y]) => x && y); pair[a + ' ' + b] = { all: mean(l.map(([x, y]) => alike(x, y))), parts: parts.map((_, k) => mean(l.map(([x, y]) => compare(x, y)[k]))) } }
const roadOf = (r) => r.split('.')[0], roads = {}; for (let a = 1; a <= 7; a++) for (let b = a + 1; b <= 7; b++) roads[a + ' ' + b] = mean([1, 2, 3].map((s) => pair[`${a}.${s} ${b}.${s}`]?.all).filter((n) => n !== undefined)) // step beside step
const twins = Object.entries(pair).filter(([, p]) => p.all >= line)
// Shown a place of one week with its scenery hidden, does it lead you to the right road of another week?
let right = 0, asked = 0; runs.forEach((run, i) => { for (const v of run) for (const j of other(i)) { asked++; const best = runs[j].map((u) => [alike(v, u), u.day]).sort((a, b) => b[0] - a[0])[0]; if (best[1] === v.day) right++ } })

const pc = (n) => (100 * n).toFixed(0), inside = Object.entries(pair).filter(([k]) => { const [a, b] = k.split(' '); return roadOf(a) === roadOf(b) }), across = Object.entries(pair).filter(([k]) => { const [a, b] = k.split(' '); return roadOf(a) !== roadOf(b) })
const result = {
  week, skill, weeks: runs.length, roadsAlike: +pc(mean(Object.values(roads))), roomsAlike: +pc(mean(Object.values(pair).map((p) => p.all))), insideARoad: +pc(mean(inside.map(([, p]) => p.all))), sameRoomAnotherWeek: +pc(mean(again)), line: +pc(line),
  twins: twins.length, pairs: Object.keys(pair).length, twinsAcrossRoads: twins.filter(([k]) => { const [a, b] = k.split(' '); return roadOf(a) !== roadOf(b) }).length, guessTheRoad: +pc(right / asked), byPart: Object.fromEntries(parts.map((k, i) => [k, +pc(mean(across.map(([, p]) => p.parts[i])))])),
}
console.log(`${runs.length} weeks, ${skill} player, ${week}\n`)
console.log('road beside road, 0 to 100     ' + [2, 3, 4, 5, 6, 7].map((n) => String(n).padStart(4)).join(''))
for (let a = 1; a < 7; a++) console.log(`  road ${a}`.padEnd(31) + [2, 3, 4, 5, 6, 7].map((b) => (b > a ? pc(roads[a + ' ' + b]) : '').padStart(4)).join(''))
console.log('\nplaces a player could not tell apart (as alike as the same place in another week)')
for (const [k, p] of twins.sort((a, b) => b[1].all - a[1].all)) { const [a, b] = k.split(' '), name = (r) => r + ' ' + at(runs.find((x) => at(x, r)), r).place; console.log(`  ${pc(p.all)}  ${name(a)}  =  ${name(b)}`) }
console.log('\nwhat each place is like, middle of all weeks')
for (const r of rooms) { const l = runs.map((x) => at(x, r)).filter(Boolean); console.log(`  ${r} ${l[0].place}`.padEnd(14) + `${mean(l.map((v) => v.seconds)).toFixed(0)} s`.padStart(6) + '   ' + Object.keys(l[0].doing).map((k) => `${k} ${pc(mean(l.map((v) => v.doing[k])))}`).join('  ')) }
console.log('\n' + JSON.stringify(result))
if (out) writeFileSync(out, JSON.stringify({ ...result, rooms: rooms.map((r) => ({ r, place: at(runs.find((x) => at(x, r)), r).place, seconds: mean(runs.map((x) => at(x, r)?.seconds).filter(Boolean)) })), roads, pair: Object.fromEntries(Object.entries(pair).map(([k, p]) => [k, +pc(p.all)])) }, null, 1))
