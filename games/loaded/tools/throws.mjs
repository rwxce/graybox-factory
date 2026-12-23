// Every throw the table can ask for: each set of dice kept, his row and yours, light and leaded. node tools/throws.mjs [seeds]
// A throw that cannot be planned stops the game, so this looks for that first, then for dice inside dice or a wrong face up.
globalThis.document ??= { querySelector: () => null, createElement: () => ({ getContext: () => null }) }
const { initPhysics, planThrow, checkThrow } = await import('../src/view/throw.ts')
await initPhysics()
const seeds = Number(process.argv[2]) || 6, front = [0, 2, 1, 1, 1, 1, 2]
// The same numbers as spot() and tray() in src/view/tabledice.ts, read from there: that file opens a canvas and cannot be loaded here.
const { readFileSync } = await import('node:fs'), src = readFileSync(new URL('../src/view/tabledice.ts', import.meta.url), 'utf8')
const tray = (0, eval)(/export const tray = \(his[^)]*\)[^=]*=> (.*)/.exec(src)[1].replace(/^/, '(his) => ')), at = [...src.matchAll(/Vector3\(\(i - 2\) \* ([\d.]+), [\d.]+, (-?[\d.]+)\)/g)].map((m) => [+m[1], +m[2]])
let n = 0, bad = 0, drawn = 0, slow = 0
for (const his of [false, true]) {
  const [gap, z] = at[his ? 0 : 1]; let worst = ''
  for (let set = 1; set < 32; set++) for (let s = 0; s < seeds; s++) {
    const go = [0, 1, 2, 3, 4].filter((i) => set & (1 << i)), keep = [0, 1, 2, 3, 4].filter((i) => !go.includes(i)).map((i) => [(i - 2) * gap, z + (his ? 0 : 0.5)])
    const lies = go.map((i) => { const top = ((i * 5 + s * 7 + set) % 6) + 1; return { top, front: front[top] } }), o = { lies, heavy: go.map((i) => (i + s) % 4 === 0), ...tray(his), seconds: his ? 0.9 : 1.1, seed: set * 1009 + s * 77, keep }
    n++; const t = performance.now()
    try { const plan = planThrow(o); slow = Math.max(slow, performance.now() - t); if (!plan.tries) drawn++; const c = checkThrow(o, plan); if (!c.ok) { bad++; worst ||= `kept ${keep.length}: ${Object.entries(c).filter(([k, v]) => v === false && k !== 'ok').map(([k]) => k)}` } } catch (e) { bad++; worst = e.message }
  }
  console.log(`${worst ? 'FAIL' : 'ok  '} ${his ? 'his' : 'your'} throws end flat, apart, inside and on their face  ${worst}`)
}
console.log(`${n} throws, ${bad} bad, ${drawn} drawn by hand, slowest ${slow.toFixed(0)} ms`); if (bad) process.exit(1)
