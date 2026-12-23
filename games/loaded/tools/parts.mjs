// Is one crooked part so good that nobody would take another? node tools/parts.mjs [tables]
// A careful player sits at the fifth table with four honest dice and one of each kind, always with the same luck.
import { execFile } from 'node:child_process'
import { Bot } from '../src/sim/bot.ts'
import { plain, PARTS, rng, threeSixes } from '../src/sim/dice.ts'
import { createDuel, step } from '../src/sim/duel.ts'
import { fit, newRun } from '../src/sim/run.ts'
const N = Number(process.argv[2]) || 300, only = process.argv[3], KINDS = ['honest', 'three sixes', 'leaded six', ...PARTS]
if (!only) {
  const all = await Promise.all(KINDS.map((k) => new Promise((ok, no) => execFile(process.execPath, [import.meta.filename, N, k], (e, o) => (e ? no(e) : ok(JSON.parse(o)))))))
  for (const r of all.sort((a, b) => b.win - a.win)) console.log(`${r.kind.padEnd(12)} wins ${String(r.win).padStart(3)}%  caught ${r.caught}%`)
  const p = all.filter((r) => PARTS.includes(r.kind)).map((r) => r.win), edge = p[0] - p[1]; console.log(`best strange part is ${edge} points over the next (limit 12); weakest ${p.at(-1)}%, honest ${all.find((r) => r.kind === 'honest').win}%`); process.exit(edge > 12 ? 1 : 0)
}
let win = 0, caught = 0
for (let n = 0; n < N; n++) {
  const r = newRun(n + 1); r.stage = 'bench'; r.table = 4; r.jobs = 9; const id = r.dice[0].id; if (PARTS.includes(only)) { r.offer = [only]; fit(r, only, id) } else if (only === 'three sixes') r.dice[0] = threeSixes(id); else if (only === 'leaded six') r.dice[0] = { ...plain(id), lead: 1 }
  const d = createDuel(4, r.dice, null, n * 7919 + 3), bot = new Bot('careful', rng(n + 5)); while (d.phase !== 'won' && d.phase !== 'lost' && d.t < 1500) { bot.drive(d, 0.05); step(d, 0.05); d.events.length = 0 } win += d.phase === 'won'; caught += d.caught
}
console.log(JSON.stringify({ kind: only, win: Math.round((100 * win) / N), caught: Math.round((100 * caught) / N) }))
