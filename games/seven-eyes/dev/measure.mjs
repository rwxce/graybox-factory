// The goal in numbers, played by the real rules with the real reading times, no screen: a careful player, and one who never looks.
//   node dev/measure.mjs            the last line is what dev/tune.mjs reads      node dev/measure.mjs all   every night
import { FILES, NIGHTS } from '../src/cases/index.ts'
import * as sim from '../src/sim.ts'
import { tune } from '../src/tuning.ts'
const THINK = 5 // fixed: seconds to find and point at a proof already seen, from the grey-box players
const PAPER = 9 // fixed: seconds reading the order of the night, or the result of a case
const line = (l) => { const n = l.text[0].length; return (l.wait ?? 0) + (n * tune.typeMs + tune.readBase + n * tune.readMs - n * tune.typeMs * 0.5) / 1000 }, say = (ls) => ls.reduce((s, l) => s + line(l), 0)
const nights = NIGHTS.map((night) => {
  // Watches every eye once, tries one false lead every other case, then shows each proof.
  const g = sim.newGame(0, night); let s = PAPER, wait = 0, i = 0; const passive = (x) => { s += x; wait = Math.max(wait, x) }
  while (!g.over) {
    const c = FILES[g.queue[0]].make(0); passive(0.9 + say(c.opening)); s += c.seconds * c.rooms.length
    const d = c.decoys?.find((x) => !c.rungs.some((r) => r.proofs.some((p) => p.thing === x.thing)))
    if (i++ % 2 && d) { const at = (d.from + d.to) / 2, a = sim.point(g, c, d.thing, d.room ?? c.rooms[0].id, at); s += THINK; if (a.answer) passive(say(a.answer)) }
    for (const r of c.rungs) { const p = r.proofs[0], th = c.things.find((t) => t.id === p.thing.split(':')[0]), at = (p.from + p.to) / 2, room = p.room ?? (Array.isArray(th.room) ? th.room.filter((k) => k[0] <= at).at(-1)[1] : th.room), a = sim.point(g, c, p.thing, room, at); s += THINK; passive(say(a.answer ?? [])) }
    sim.judge(g, c, c.right, 0); passive(1.05 + tune.holdMs / 1000 + say(c.right === 'coal' ? c.coal : c.present) + 0.7); s += PAPER * 0.6; sim.next(g)
  }
  let lost = 0; const N = 2000; let q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < N; k++) { const b = sim.newGame(k + 1, night); while (!b.over) { const f = FILES[b.queue[0]], v = sim.variantOf(b, f); sim.judge(b, f.make(v), r() < 0.5 ? 'coal' : 'present', v); sim.next(b) } if (b.over === 'lost') lost++ }
  return { minutes: +(s / 60).toFixed(2), eyes: sim.open(g), wait: +wait.toFixed(1), gutLoses: +(lost / N * 100).toFixed(0) }
})
if (process.argv[2] === 'all') console.table(nights)
console.log(JSON.stringify({ minutes: nights[0].minutes, eyes: nights[0].eyes, gutLoses: nights[1].gutLoses, wait: Math.max(...nights.map((n) => n.wait)) }))
