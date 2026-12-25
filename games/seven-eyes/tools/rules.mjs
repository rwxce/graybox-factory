// Plays every case and every night without a screen: is it fair, can it be solved, is it complete in three languages?   node tools/rules.mjs [case]
import { FILES, NIGHTS } from '../src/cases/index.ts'
import * as sim from '../src/sim.ts'
import { HELD } from '../src/art/names.ts'
import { num, step } from '../src/track.ts'
const only = process.argv[2], bad = [], LANG = ['ca', 'es', 'en'], words = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
const all = NIGHTS.flatMap((n) => n.cases), list = only ? [only] : all
const lines = (c) => [...c.opening, ...c.rungs.flatMap((r) => [...r.answer, ...r.proofs.flatMap((p) => p.answer ?? [])]), ...(c.decoys ?? []).flatMap((d) => d.answer), ...(c.so ?? []), ...c.coal, ...c.present, ...(c.blind ?? []), ...c.reprimand, ...(c.bribe ? [...c.bribe.offer, ...c.bribe.taken] : [])]
let cases = 0, total = 0
for (const id of list) for (const v of FILES[id].variants === 2 ? [0, 1] : [0]) {
  const c = FILES[id].make(v), tag = v ? `${id}'` : id, say = (m) => bad.push(`${tag}: ${m}`); cases++
  const three = (t, what, max) => { if (!t || t.length !== 3) return say(`${what}: not three languages`); t.forEach((s, i) => { if (!s?.trim()) say(`${what}: no ${LANG[i]}`); else if (words(s) > max) say(`${what} ${LANG[i]}: ${words(s)} words, at most ${max}: ${s}`); if (/['"]/.test(s)) say(`${what} ${LANG[i]}: straight quote: ${s}`) }) }
  three(c.title, 'title', 6); for (const l of lines(c)) { total++; three(l.text, 'line', 15) } for (const g of ['present', 'coal']) three(c.ending[g], 'ending ' + g, 26)
  if (new Set(c.things.map((t) => t.id)).size !== c.things.length) say('two things with one id')
  for (const t of c.things) if (t.tap !== false) three(t.name, 'name of ' + t.id, 6)
  if (!c.free && !(c.blind?.length)) say('no way of wriggling out (blind)'); if (!c.free && (c.so?.length ?? 0) < 3) say('fewer than three "so what"')
  if (c.seconds < 10 || c.seconds > 18) say(`lasts ${c.seconds} s`)
  const spots = (p) => { const th = c.things.find((x) => x.id === p.thing.split(':')[0]); if (!th) return say(`no such thing: ${p.thing}`), []; const part = p.thing.split(':')[1], out = []; for (let t = p.from; t <= p.to + 1e-6; t += 0.1) { const room = step(th.room, t, null), x = num(th.x, t), held = part ? step(th[part], t, null) : true; out.push({ t, ok: room && (!p.room || p.room === room) && x > 0.9 && x < 15.1 && held, room, held }) } return out }
  const middle = (p) => { const s = spots(p).filter((q) => q.ok); return s[s.length >> 1] ?? { room: null, t: 0 } }
  c.rungs.forEach((r, i) => {
    three(r.claim, `claim ${i + 1}`, 10); if (!r.proofs.length) say(`rung ${i + 1} has no proof`); if (!r.picture.length) say(`rung ${i + 1} has no picture`)
    // What the player is told to tap is a proof, said in few words; tapped too soon it costs nothing.
    if (!r.ask) say(`rung ${i + 1} does not say what to tap`); else { three(r.ask.text, `ask ${i + 1}`, 12); if (!r.proofs.some((p) => p.thing === r.ask.thing)) say(`rung ${i + 1}: told to tap ${r.ask.thing}, which proves nothing`)
      for (let t = 0; t < c.seconds; t += 0.25) for (const room of c.rooms) { const q = sim.newGame(0, { n: 1, cases: [id] }); q.run.rung = i; const got = sim.point(q, c, r.ask.thing, room.id, t).kind; if (got === 'nothing') { say(`rung ${i + 1}: ${r.ask.thing} at ${t} costs an eye although it was asked for`); break } } }
    for (const p of r.proofs) {
      const s = spots(p), seen = s.filter((q) => q.ok).length / 10, need = p === r.proofs[0] ? 1.45 : 0.45; if (seen < need) say(`rung ${i + 1}: ${p.thing} is in view and proof for only ${seen.toFixed(1)} s`); if (p.to > c.seconds) say(`rung ${i + 1}: ends after the scene`)
      const part = p.thing.split(':')[1]; if (part && !HELD[String(s.find((q) => q.held)?.held).split(':')[0]]) say(`no name for what ${p.thing} is`)
      // Every excuse falls to something of its own.
      if (p === r.proofs[0]) c.rungs.slice(0, i).forEach((q, j) => { for (const o of [q.proofs[0]]) if (o.thing === p.thing && (!o.room || !p.room || o.room === p.room) && o.from < p.to && p.from < o.to) say(`rungs ${j + 1} and ${i + 1} fall to the same ${p.thing}`) })
    }
  })
  // The straight road: every first proof, then the right verdict. No eye may be lost.
  const g = sim.newGame(0, { n: 1, cases: [id] })
  for (const [i, r] of c.rungs.entries()) { const p = r.proofs[0], at = middle(p), a = sim.point(g, c, p.thing, at.room, at.t); if (a.kind !== (r.backs ? 'backs' : 'breaks')) say(`rung ${i + 1}: its proof answers "${a.kind}"`) }
  const j = sim.judge(g, c, c.right, v); if (!j.right || sim.open(g) !== 7) say('the straight road costs an eye'); if (!c.free && !j.full) say('not every excuse fell')
  // Every proof of every rung works, not only the first.
  c.rungs.forEach((r, i) => r.proofs.forEach((p) => { const q = sim.newGame(0, { n: 1, cases: [id] }); q.run.rung = i; const at = middle(p); if (!['breaks', 'backs'].includes(sim.point(q, c, p.thing, at.room, at.t).kind)) say(`rung ${i + 1}: ${p.thing} is not accepted`) }))
  for (const d of c.decoys ?? []) { const s = spots(d); if (!s.some((q) => q.ok)) say(`false lead ${d.thing} is never in view`) }
}
// Twins: the same first words, the opposite verdict.
for (const id of list) if (FILES[id].variants === 2) { const [a, b] = [FILES[id].make(0), FILES[id].make(1)]; if (a.right === b.right) bad.push(`${id}: both versions end the same`) }
// Nights: who never looks must not get through them all; who looks loses nothing.
const RUNS = 400, out = {} // fixed: enough for a steady percentage
if (!only) for (const [name, judge] of [['coal for everybody', () => 'coal'], ['presents for everybody', () => 'present'], ['tosses a coin', (r) => r() < 0.5 ? 'coal' : 'present']]) {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, won = [0, 0, 0, 0]
  for (let k = 0; k < RUNS; k++) for (const [i, n] of NIGHTS.entries()) { const g = sim.newGame(k + 1, n); while (!g.over) { const f = FILES[g.queue[0]], v = sim.variantOf(g, f); sim.judge(g, f.make(v), judge(r), v); sim.next(g) } if (g.over === 'won') won[i]++ }
  out[name] = won.map((w) => Math.round((w / RUNS) * 100))
}
if (!only) {
  console.log('nights got through without looking, % of 400:', JSON.stringify(out))
  // The bucket: what was right stays closed, what was wrong comes back.
  const g = sim.newGame(0, NIGHTS[1]), f = FILES[g.queue[0]]; sim.judge(g, f.make(0), f.make(0).right, 0); sim.next(g); const h = FILES[g.queue[0]]; sim.judge(g, h.make(0), h.make(0).right === 'coal' ? 'present' : 'coal', 0); sim.shut(g, 7); sim.next(g)
  if (g.over !== 'lost') bad.push('seven shut eyes do not lose the night'); sim.washAndRepeat(g, NIGHTS[1]); if (g.queue.includes(NIGHTS[1].cases[0]) || g.queue[0] !== NIGHTS[1].cases[1] || sim.open(g) !== 7) bad.push('the bucket does not bring back only the wrong ones')
}
console.log(`${cases} cases, ${total} lines${bad.length ? '' : ': all fair, solvable and complete'}`)
if (bad.length) { console.log(bad.join('\n')); process.exit(1) }
