// Plays whole weeks with the scripted player in Node and prints one line of JSON, for dev/tune.mjs.
//   node dev/measure.mjs [class|all] [seeds] [novice|decent] [--table]
//        --try foeHealth=2,dayGrowth=0.4      with other numbers from tuning.json, without changing the file
//        --varied    the week where every road has a rule of its own
//   node dev/measure.mjs weapons [seeds] [novice|decent]      each weapon alone against one great monster and one cave
// Minutes include the seconds a person spends reading the panels; the world's own clock stands still meanwhile.
import { STEP, newInput } from '../src/sim/core.ts'
import { CLASSES, createWorld, enter, newWeapon, recalc, step } from '../src/sim/sim.ts'
import { makeLevel } from '../src/sim/levels.ts'
import { FOES } from '../src/sim/content.ts'
import { Bot } from '../src/sim/autopilot.ts'
import { BOSSES } from '../src/sim/days.ts'
import { tune } from '../src/tuning.ts'

const given = process.argv.slice(2), changes = given.includes('--try') ? given.splice(given.indexOf('--try'), 2)[1] ?? '' : ''
for (const [name, value] of changes.split(',').filter(Boolean).map((x) => x.split('='))) { if (!(name in tune) || Number.isNaN(Number(value))) { console.error(`--try: ${name}=${value} is not a value of tuning.json`); process.exit(1) } tune[name] = Number(value) }
const args = given.filter((a) => !a.startsWith('--')), table = given.includes('--table')
const who = args[0] ?? 'all', seeds = Number(args[1] ?? 3), skill = args[2] ?? 'decent'
if (!['all', 'weapons', ...Object.keys(CLASSES)].includes(who) || !(seeds > 0) || !['novice', 'decent'].includes(skill)) { console.error('node dev/measure.mjs [class|all|weapons] [seeds] [novice|decent] [--table]'); process.exit(1) }
const LONGEST = 3 * 3600 // seconds of play after which a week counts as stuck
const mid = (l) => { const s = l.filter((x) => x !== undefined && !Number.isNaN(x)).sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN }
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN)

function week(cls, seed) {
  const w = createWorld(cls, seed, given.includes('--varied')), bot = new Bot(skill, seed), inp = newInput(), days = [], bosses = {}, wounds = new Map(), levels = [], stay = {}, falls = {}
  let played = 0, lairAt = null, error = '', fight = 0
  const day = () => (days[w.day - 1] ??= { played: 0, clock: 0, deaths: 0, dealt: 0, fight: 0, level: 0, common: [], elite: [], boss: 0 })
  try {
    while (w.phase === 'play' && played < LONGEST) {
      const d = day(), before = w.time, dealt = w.stats.damage, deaths = w.stats.deaths, level = w.hero.level, at = w.level, mode = w.mode
      bot.drive(w, inp); step(w, inp); played += STEP; d.played += STEP
      d.clock += w.time - before; d.dealt += w.stats.damage - dealt; d.deaths += w.stats.deaths - deaths; d.level = level
      if (w.time > before && w.foes.some((f) => f.team === 'foe' && f.awake)) { d.fight += STEP; fight += STEP }
      if (w.mode === 'lair' && lairAt?.place !== w.level.place + w.stats.deaths) lairAt = { place: w.level.place + w.stats.deaths, t: w.time }
      if (w.time > before) for (const f of w.foes) if (f.team === 'foe' && !f.boss && !f.summoned) { // blows, not burns
        const o = wounds.get(f) ?? { hp: f.maxHp, n: 0 }; if (f.hp < o.hp && f.hurtT > 0.1) o.n++; o.hp = f.hp; wounds.set(f, o)
      }
      for (const [f, o] of wounds) if (f.hp <= 0) { d[f.elite ? 'elite' : 'common'].push(Math.max(1, o.n)); wounds.delete(f) } else if (!w.foes.includes(f)) wounds.delete(f)
      for (const e of w.events) {
        if (e.type === 'bossdie') { bosses[e.kind] = w.time - lairAt.t; d.boss = w.stats.damage }
        if (e.type === 'levelup' && !e.kind) levels.push(w.time)
      }
      if (mode === 'place' && w.time > before) (stay[at.place] ??= new Map()).set(at, (stay[at.place].get(at) ?? 0) + STEP)
      if (w.stats.deaths > deaths) { const k = mode === 'lair' ? at.place.slice(5) : at.place; falls[k] = (falls[k] ?? 0) + 1 }
      w.events.length = 0
    }
    if (w.phase === 'play') error = `stuck on day ${w.day} in ${w.level.place}`
  } catch (e) { error = e.stack }
  if (error) console.error(`${cls} seed ${seed}: ${error}`)
  const arms = [...w.hero.weapons, ...w.hero.stash]
  return { levels, stay, falls, plus3: arms.filter((x) => x.forge === 3).length, great: arms.filter((x) => x.great).length, purse: [w.hero.gold, w.hero.ore], cls, seed, error, won: w.phase === 'won', ending: w.ending || 'none', minutes: played / 60, clock: w.time / 60, days, bosses, deaths: w.stats.deaths, maxIdle: Math.max(w.stats.maxIdle, w.time - w.stats.lastDecision), taken: w.stats.taken, dps: w.stats.damage / Math.max(1, fight) }
}

const pad = (s, n) => String(s).padStart(n), f1 = (n) => (Number.isNaN(n) || n === undefined ? '-' : n.toFixed(1)), f0 = (n) => (Number.isNaN(n) || n === undefined ? '-' : n.toFixed(0))
const line = (name, cells, n = 11) => console.log(name.padEnd(24) + cells.map((c) => pad(c, n)).join(''))

if (who === 'weapons') { // day four, level eight, the same cards for all: only the weapon and its class differ
  line('weapon', ['class', 'moth s', 'cave s', 'lost hp %'], 12)
  for (const [cls, c] of Object.entries(CLASSES)) for (const id of c.weapons) {
    const out = { boss: [], cave: [], lost: [] }
    for (let seed = 1; seed <= seeds; seed++) for (const place of ['lair:moth', 'cave']) {
      const w = createWorld(cls, seed), h = w.hero, bot = new Bot(skill, seed, id), inp = newInput()
      w.day = 4; w.choice = null; w.queue = []; h.level = 8; h.cards = { might: 1, vigour: 2, swift: 2, keen: 1 }; h.weapons = [{ ...newWeapon(id), forge: 1 }]; recalc(w); h.hp = h.maxHp
      w.level = makeLevel(place, 4, w.rnd); w.mode = 'lair'; enter(w)
      for (let t = 0; t < 400 && !w.cleared; t += STEP) { if (w.choice) { w.choice = null; w.queue = [] } bot.drive(w, inp); step(w, inp); w.events.length = 0; h.hp = Math.max(h.hp, h.maxHp / 2) } // never falls: every weapon is timed to the end
      out[place === 'cave' ? 'cave' : 'boss'].push(w.time)
      out.lost.push((100 * w.stats.taken) / h.maxHp)
    }
    line(id, [cls, f0(mean(out.boss)), f0(mean(out.cave)), f0(mean(out.lost))], 12)
  }
  process.exit(0)
}

const classes = who === 'all' ? Object.keys(CLASSES) : [who], runs = classes.flatMap((cls) => Array.from({ length: seeds }, (_, i) => week(cls, i + 1)))
if (table) {
  const cols = [...classes, ...(classes.length > 1 ? ['all'] : [])], of = (c) => (c === 'all' ? runs : runs.filter((r) => r.cls === c))
  const row = (name, f) => line(name, cols.map((c) => f(of(c))))
  console.log(`${seeds} week(s) per class, ${skill} player`)
  line('', cols)
  row('weeks won', (r) => `${r.filter((x) => x.won).length}/${r.length}`)
  row('minutes, with reading', (r) => f1(mid(r.map((x) => x.minutes))))
  row('minutes of action', (r) => f1(mid(r.map((x) => x.clock))))
  row('deaths per week', (r) => f1(mean(r.map((x) => x.deaths))))
  row('damage taken', (r) => f0(mean(r.map((x) => x.taken))))
  row('longest without decision', (r) => f0(Math.max(...r.map((x) => x.maxIdle))) + ' s')
  const perDay = (title, f) => { console.log(`\n${title}`); for (let i = 0; i < 7; i++) row(`  day ${i + 1}`, (r) => f(r.map((x) => x.days[i]).filter(Boolean))) }
  perDay('minutes, with reading (of action)', (d) => `${f1(mid(d.map((x) => x.played / 60)))} (${f1(mid(d.map((x) => x.clock / 60)))})`)
  perDay('deaths', (d) => f1(mean(d.map((x) => x.deaths))))
  perDay('level at the end', (d) => f1(mean(d.map((x) => x.level))))
  perDay('damage per second of fight', (d) => f0(mean(d.map((x) => x.dealt / Math.max(1, x.fight)))))
  perDay('blows to kill: common, elite', (d) => `${f1(mean(d.flatMap((x) => x.common)))}, ${f1(mean(d.flatMap((x) => x.elite)))}`)
  console.log('\nseconds in each place')
  for (const k of ['wilds', 'cave', 'smith', 'rescue', 'shrine']) row('  ' + k, (r) => f0(mean(r.flatMap((x) => [...(x.stay[k]?.values() ?? [])]))))
  console.log('\nseconds to beat, the try that won')
  for (const b of BOSSES) row('  ' + b, (r) => f0(mid(r.map((x) => x.bosses[b]))))
  console.log('\ngrowth')
  row('  first level, s', (r) => f0(mean(r.map((x) => x.levels[0]))))
  row('  minutes for each level', (r) => f1(mean(r.map((x) => x.clock / Math.max(1, x.levels.length)))))
  row('  weapons at +3 / great', (r) => `${f1(mean(r.map((x) => x.plus3)))} / ${f1(mean(r.map((x) => x.great)))}`)
  row('  gold / ore not spent', (r) => `${f0(mean(r.map((x) => x.purse[0])))} / ${f0(mean(r.map((x) => x.purse[1])))}`)
  const falls = {}; for (const r of runs) for (const [k, n] of Object.entries(r.falls)) falls[k] = (falls[k] ?? 0) + n
  console.log('\nfalls  ' + (Object.entries(falls).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'))
  const ends = {}; for (const r of runs) ends[r.ending] = (ends[r.ending] ?? 0) + 1
  console.log('endings  ' + Object.entries(ends).map(([k, n]) => `${k} ${n}`).join(', ') + '\n')
}
// How much harder a hero hits at the last great monster than at the first, and the slowest class against the quickest at the worst of the seven.
const HP = (b, day) => FOES[b].hp * (1 + tune.dayGrowth * (day - 1)) * tune.bossHealth
function growth(rs) { const rate = (b) => mid(rs.filter((r) => r.bosses[b]).map((r) => HP(b, BOSSES.indexOf(b) + 1) / r.bosses[b])); return rate('stag') / rate('miller') }
function spread(rs) { const list = Object.keys(CLASSES).filter((c) => rs.some((r) => r.cls === c)); return Math.max(...BOSSES.map((b) => { const t = list.map((c) => mid(rs.filter((r) => r.cls === c).map((r) => r.bosses[b]))).filter((x) => x > 0); return Math.max(...t) / Math.min(...t) })) }
const round = (n) => +n.toFixed(2)
console.log(JSON.stringify({
  dayOne: round(mid(runs.map((r) => r.days[0].played / 60))), minutes: round(mid(runs.map((r) => r.minutes))), won: round(mean(runs.map((r) => (r.won ? 1 : 0)))), deaths: round(mean(runs.map((r) => r.deaths))),
  others: round(mid(runs.flatMap((r) => r.days.slice(1).map((d) => d.played / 60)))), growth: round(growth(runs)), spread: round(spread(runs)),
  maxIdle: round(Math.max(...runs.map((r) => r.maxIdle))), errors: runs.filter((r) => r.error).length,
}))
