// Design helper: arm a list of traps instantly, then try firing them as a chain starting at every half second of
// one patrol cycle, and print what happens. node dev/chain-probe.mjs room "g1,g2" trap1,trap2,... [single]
import { readFileSync } from 'node:fs'
import { create, step, view, noInput } from '../src/sim.ts'
import { LEVELS } from '../src/levels.ts'
import '../tools/bot.mjs'
const list = JSON.parse(readFileSync(new URL('../src/tuning.json', import.meta.url), 'utf8'))
const tune = Object.fromEntries(Object.entries(list).map(([k, e]) => [k, e.value]))
const [roomId, guardList, trapList, single] = process.argv.slice(2)
const room = LEVELS.findIndex((l) => l.id === roomId)
const targets = guardList.split(','), traps = trapList.split(',')
const policy = globalThis.SpookBot.chainPolicy(targets, !!single, traps)
const base = create(room)
base.monster.floor = 0; base.monster.x = -5; base.monster.inside = 'probe'; base.monster.hidden = true
let ok = 0
for (let start = 0; start < 60; start += 0.5) {
  const s = structuredClone(base)
  while (s.time < start) { step(s, noInput(), tune); s.monster.inside = 'probe' }
  for (const id of traps) { const t = s.traps.find((q) => q.id === id); t.armed = true; if (t.lampId) s.lampsOn[t.lampId] = false; if (!t.passive) s.queue.push(id) }
  const log = []
  for (let k = 0; k < 60 * 40; k++) {
    const v = view(s)
    step(s, { ...noInput(), ...(policy(v) ?? {}) }, tune)
    s.monster.inside = 'probe'
    for (const e of s.events) if (e.type === "fire" || e.type === "scare" || e.type === "flee") log.push(`${s.time.toFixed(1)} ${e.type} ${e.id}${e.n ? " " + e.n : ""}${e.type === "fire" ? " [" + s.guards.map((g) => g.id + ":" + g.floor + "@" + g.x.toFixed(1) + "/" + g.dir + g.state).join(" ") + "]" : ""}`)
    if (targets.every((id) => ['gone', 'flee'].includes(s.guards.find((g) => g.id === id).state))) break
  }
  const fled = targets.filter((id) => ['gone', 'flee'].includes(s.guards.find((g) => g.id === id).state))
  const good = fled.length === targets.length && (!single || s.chain.count === 1)
  if (good) ok++
  if (good || process.argv.includes('-v')) console.log(`start ${start}: fled ${fled.join(',') || '-'} chains ${s.chain.count} ${good ? 'OK' : ''}${process.argv.includes('-v') ? '\n   ' + log.join(' | ') : ''}`)
}
console.log(`${ok} good starts of 120`)
