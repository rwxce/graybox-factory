// Plays the road with scripted players, without a browser, and prints one line of JSON for dev/tune.mjs.
//   node dev/measure.mjs [roads] [--table] [--try awayScale=1.2,seen=40]
import { step } from '../src/sim/duel.ts'
import { Bot } from '../src/sim/bot.ts'
import { rng } from '../src/sim/dice.ts'
import { leave, newRun, sit } from '../src/sim/run.ts'
import { RIVALS } from '../src/sim/rivals.ts'
import { tune } from '../src/tuning.ts'
const args = process.argv.slice(2), t = args.indexOf('--try')
if (t >= 0) for (const x of args.splice(t, 2)[1].split(',')) { const [k, v] = x.split('='); if (!(k in tune)) throw new Error(k + ' is not in tuning.json'); tune[k] = Number(v) }
const only = args.indexOf('--only') >= 0 ? args.splice(args.indexOf('--only'), 2)[1] : null
const roads = Number(args.find((a) => !a.startsWith('--')) ?? 150), DT = 1 / 20, out = {}, KINDS = ['honest', 'careful', 'clean', 'reckless'] // clean: careful, tips dice, never touches the workshop. If it does as well as careful, the workshop is a trap
if (!only) { // each kind of player in its own process
  const { execFile } = await import('node:child_process'), all = await Promise.all(KINDS.map((k) => new Promise((ok, no) => execFile(process.execPath, [import.meta.filename, ...process.argv.slice(2), '--only', k], (e, o) => (e ? no(e) : ok(o.trim().split('\n')))))))
  for (const lines of all) { const o = JSON.parse(lines.pop()); if (lines.length) console.log(lines.join('\n')); out.stuck = (out.stuck ?? 0) + o.stuck; out.maxIdle = Math.max(out.maxIdle ?? 0, o.maxIdle); for (const k in o) if (!(k in { stuck: 1, maxIdle: 1 })) out[k] = o[k] }
  out.benchPays = out.careful - out.clean
  console.log(JSON.stringify(out)); process.exit(0)
}
for (const kind of [only]) {
  const T = RIVALS.map(() => ({ first: 0, tables: 0, wins: 0, secs: [], caught: 0, hands: 0, tricks: 0, seen: 0, waits: [], idle: 0, hs: 0 })), mins = []; let stuck = 0
  for (let k = 0; k < roads; k++) {
    const r = newRun(k * 7919 + 1), bot = new Bot(kind === 'clean' ? 'careful' : kind, rng(k + 5)); let total = 0, guard = 0
    while (r.stage !== 'end' && guard++ < 60) {
      if (r.stage === 'bench') { if (kind !== 'clean') bot.bench(r); total += 45; sit(r) }
      const d = r.duel, m = T[r.table], first = r.tries[r.table] === 1; bot.waits = []; bot.pause = 0
      while (d.phase !== 'won' && d.phase !== 'lost' && d.t < 1500) { bot.drive(d, DT); step(d, DT); for (const e of d.events) { if (e.type === 'tip' || e.type === 'sleeve') m.tricks++; if (e.type === 'seen') m.seen++; if (e.type === 'handsUp') m.hs++; if (e.type === 'keep' || e.type === 'free') m.baits = (m.baits ?? 0) + 1 } d.events.length = 0 }
      if (d.t >= 1500) { stuck++; break }
      m.tables++; m.wins += d.phase === 'won'; if (first) m.first += d.phase === 'won'; m.secs.push(d.t); m.caught += d.caught; m.hands += d.hand + 1; m.waits.push(...bot.waits); m.idle = Math.max(m.idle, d.maxIdle); total += d.t; leave(r)
    }
    mins.push(total / 60)
  }
  const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? 0, mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)
  if (args.includes('--table')) { console.log(`\n${kind}: road ${mid(mins).toFixed(0)} min, stuck ${stuck}`); console.log('table    first%  all%  min/table  hands  trick/hand  seen/hand  wait s  idle s  caught%  handsUp/table'); T.forEach((m, i) => console.log(RIVALS[i].id.padEnd(9), [100 * m.first / roads, 100 * m.wins / m.tables, mid(m.secs) / 60, m.hands / m.tables, m.tricks / m.hands, m.seen / m.hands, mean(m.waits), m.idle, 100 * m.caught / m.tables, m.hs / m.tables].map((x, j) => x.toFixed(j < 2 ? 0 : 2).padStart(8)).join(''))) }
  out[kind] = Math.round(mean(T.map((m) => 100 * m.first / roads))); out[kind + 'Min'] = Math.round(Math.min(...T.map((m) => 100 * m.first / roads))); out[kind + 'Max'] = Math.round(Math.max(...T.map((m) => 100 * m.first / roads))); out.minutes = kind === 'careful' ? Math.round(mid(mins)) : out.minutes; out.stuck = (out.stuck ?? 0) + stuck; out.maxIdle = Math.max(out.maxIdle ?? 0, ...T.map((m) => Math.round(m.idle)))
}
console.log(JSON.stringify(out))
