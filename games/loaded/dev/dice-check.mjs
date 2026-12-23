// Proves the throws by numbers: 300 of them, yours and the rival's, with one to five dice, lead and kept dice.   node dev/dice-check.mjs
import { checkThrow, initPhysics, planThrow } from '../src/view/throw.ts'
import { lie, rng } from '../src/sim/dice.ts'

await initPhysics()
const COUNT = Number(process.argv[2] ?? 300), rnd = rng(5), ms = [], tries = [], worst = { sink: 0, jump: 0, meet: 0 }, meets = []
let bad = 0, drawn = 0, lurch = 0
const sample = (k, forced) => {
  const his = k % 3 === 2, n = 1 + (k % 5), size = his ? 0.7 : 1
  const spots = [-2.6, -1.3, 0, 1.3, 2.6].sort(() => rnd() - 0.5)
  return {
    lies: Array.from({ length: n }, () => lie(1 + Math.floor(rnd() * 6), rnd)), heavy: Array.from({ length: n }, () => rnd() < 0.2), size, seconds: his ? 1.1 : 1.6, seed: Math.floor(rnd() * 2 ** 31),
    from: his ? [rnd() * 2 - 1, 2, -4.6] : [rnd() * 3 - 1, 2.4, 4.6], box: his ? { x: 2.6, z0: -3.4, z1: -1.4 } : { x: 3.1, z0: -0.6, z1: 3.2 },
    keep: his || k % 2 ? [] : spots.slice(0, 5 - n).map((x) => [x, 2.2]), ...(forced ? { tries: 0 } : {}),
  }
}
for (let k = 0; k < 5; k++) planThrow(sample(k)) // warm up
for (let k = 0; k < COUNT; k++) {
  const o = sample(k); let plan, best = 1e9
  for (let i = 0; i < 3; i++) { const t = performance.now(); plan = planThrow(o); best = Math.min(best, performance.now() - t) } // the best of three: other programs also use this computer
  ms.push(best); tries.push(plan.tries); if (!plan.tries) drawn++
  const c = checkThrow(o, plan); for (const x in worst) worst[x] = Math.max(worst[x], c[x]); meets.push(c.meet)
  if (!c.ok) { bad++; console.log('bad', k, JSON.stringify(c)) }
  const again = planThrow(o); if (JSON.stringify(again.hits) !== JSON.stringify(plan.hits)) { bad++; console.log('not the same twice', k) }
}
let badDrawn = 0; for (let k = 0; k < 60; k++) { const o = sample(k, true), c = checkThrow(o, planThrow(o)); if (!c.ok) { badDrawn++; console.log('bad drawn', k, JSON.stringify(c)) } }
ms.sort((a, b) => a - b); const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length
console.log(`${COUNT} throws, ${bad} bad, ${drawn} drawn by hand. Drawn on purpose: 60, ${badDrawn} bad`)
console.log(`planning ms: mean ${mean(ms).toFixed(1)}, p95 ${ms[Math.floor(COUNT * 0.95)].toFixed(1)}, worst ${ms.at(-1).toFixed(1)}. Tries: mean ${mean(tries).toFixed(1)}, most ${Math.max(...tries)}`)
console.log(`worst: ${Object.entries(worst).map(([k, x]) => `${k} ${x.toFixed(3)}`).join(', ')}; dice touching deeper than 0.03 in ${meets.filter((m) => m > 0.03).length}`)
process.exit(bad || badDrawn ? 1 : 0)
