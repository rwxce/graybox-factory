// Plays OPEN CHANNEL from the first frame to an ending with the scripted player (src/autopilot.ts), fast-forwarded.
// node tools/play.mjs [drive|hold|door|all]     Builds and serves dist/ itself unless GAME_URL is set.
// Prints one JSON line per run: game minutes, ending, the five fears, errors. Fails on any error or missed fear.
import { chromium } from 'playwright'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { execSync } from 'node:child_process'
import { preview } from 'vite'
const which = process.argv[2] || 'all'
const PLANS = {
  // stay in, answer channel 7 by name: the door ending. Also gets caught once and tries to switch the radio off.
  door: { choices: { bruno: 0, plough: 0, pau: 0, other: 1, seven: 2, ona: 1 }, caughtOnce: true, offOnce: true },
  // go out to the hiker: the drive ending
  drive: { choices: { bruno: 1, plough: 1, pau: 1, other: 0, seven: 0, ona: 0 } },
  // stay in and call rescue: the patrol, hold out
  hold: { choices: { bruno: 0, plough: 0, pau: 0, other: 0, seven: 1, ona: 1 } },
}
let url = process.env.GAME_URL, server
if (!url) {
  if (!process.env.NO_BUILD) execSync('npm run build', { stdio: 'inherit' })
  server = await preview({ preview: { port: 0 }, logLevel: 'error' })
  url = server.resolvedUrls.local[0]
}
const b = await quiet(chromium).launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const results = []
for (const name of which === 'all' ? Object.keys(PLANS) : [which]) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 }, locale: process.env.LOCALE || 'ca-ES' })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await p.goto(url)
  await p.waitForFunction(() => window.__game?.state.ready)
  await p.evaluate(() => localStorage.clear())
  const began = Date.now()
  const r = await p.evaluate(([plan, turbo, limit]) => new Promise((done) => {
    const g = window.__game
    g.autopilot(plan); g.turbo(turbo); g.start(0)
    const log = []; let ch = -1
    const check = () => {
      const s = g.state
      if (s.chapter !== ch) { ch = s.chapter; log.push(`ch${ch} at ${(s.played / 60).toFixed(1)} min`) }
      if (s.finished || s.played > limit || s.errors) return done({ ...s, log, goal: g.G.goal })
      setTimeout(check, 250)
    }
    check()
  }), [PLANS[name], Number(process.env.TURBO || 40), Number(process.env.LIMIT || 4200)])
  await p.screenshot({ path: `shots/play-${name}.png` })
  const fears = {
    lookOrListen: r.anomalies.made > 0 && r.anomalies.reported > 0,
    logbook: r.logbookPage >= 5,
    ownVoice: r.ownVoiceHeard && r.ownLinesSpoken >= 2,
    rules: r.rulesBroken === 3,
    figure: r.figureSeen > 0,
  }
  const out = { run: name, ending: r.ending, minutes: +(r.played / 60).toFixed(1), fears: Object.values(fears).filter(Boolean).length, fearDetail: fears, rooms: r.anomalies, deaths: r.deaths, figureSeen: r.figureSeen, figureBehind: r.figureBehind, caught: r.caught, rules: r.rules, phoneEarly: r.phoneEarly, transitions: r.transitions.join(' '), errors: r.errors + errors.length, realSeconds: Math.round((Date.now() - began) / 1000), log: r.log.join(', ') }
  if (!r.finished) out.stuck = { chapter: r.chapter, objective: r.objective, goal: r.goal, mode: r.mode, clock: r.clock }
  if (errors.length) out.errorText = [...new Set(errors)].slice(0, 5)
  console.log(JSON.stringify(out))
  results.push(out)
  await p.close()
}
await b.close(); await server?.close()
const mins = results.map((r) => r.minutes).sort((a, b) => a - b)
console.log(JSON.stringify({ minutes: mins[Math.floor(mins.length / 2)], shortest: mins[0], longest: mins.at(-1), fears: Math.min(...results.map((r) => r.fears)), errors: results.reduce((n, r) => n + r.errors, 0), ended: results.filter((r) => r.ending === (which === 'all' ? r.run : which)).length }))
const bad = results.filter((r) => !r.ending || r.errors || r.fears < 5 || r.ending !== (which === 'all' ? r.run : which))
if (bad.length) { console.log('FAILED: ' + bad.map((r) => r.run).join(', ')); process.exit(1) }
console.log('all runs reached their ending with every fear and no errors')
