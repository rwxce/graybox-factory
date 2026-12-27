// Dev helper: start a chapter with the scripted player and print where it is every few game seconds.
// node tools/trace.mjs chapter seconds [plan-json]
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
const [chapter = '0', seconds = '60', plan = '{"choices":{}}'] = process.argv.slice(2)
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 640, height: 360 } })
p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)) })
await p.goto(process.env.GAME_URL || 'http://localhost:5205/?panel=0')
await p.waitForFunction(() => window.__game?.state.ready)
await p.evaluate(() => localStorage.clear())
const out = await p.evaluate(([c, secs, plan, turbo, every]) => new Promise((done) => {
  const g = window.__game, log = []
  g.autopilot(JSON.parse(plan)); g.turbo(turbo); g.start(Number(c))
  const t0 = g.G.t
  let last = -99
  const tick = () => {
    const G = g.G, s = g.state
    if (G.t - last > every) { last = G.t; log.push(`${(G.t - t0).toFixed(0)}s ch${s.chapter} ${s.clock} ${G.mode} pos ${G.pos.x.toFixed(1)},${G.pos.z.toFixed(1)} yaw ${G.yaw.toFixed(2)} goal ${JSON.stringify(G.goal)} target ${G.target} obj ${s.objective} sub ${G.sub ? G.sub.text.slice(0, 30) : ''} sig ${s.tuning.signal} next ${G.flags.apNext} path ${G.flags.apPath}`) }
    if (G.t - t0 > secs || s.finished) return done(log)
    setTimeout(tick, 50)
  }
  tick()
}), [chapter, Number(seconds), plan, Number(process.env.TURBO || 10), Number(process.env.EVERY || 5)])
console.log(out.join('\n'))
await p.screenshot({ path: 'shots/trace.png' })
await b.close()
