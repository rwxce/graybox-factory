// One killing blow of every weapon and skill, frame by frame, on a clock of our own.
//   node dev/hit/kills.mjs <dev server url> <out folder> <today|new|both> [scene:kill|pile] [tools, with commas] [monster]
// Writes <tool>-<today|new>.png: the frames of FRAMES in a row, cut round the one who dies.
import { chromium } from '@playwright/test'
import { quiet } from '../../../../skills/make-game/template/dev/quiet.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const [url, out, hit = 'new', scene = 'kill', tools = '', who = ''] = process.argv.slice(2)
export const FRAMES = [-1, 0, 2, 4, 6, 8, 10, 13, 16, 20, 25, 32, 45, 75]
const WEAPONS = 'sword greatsword axes hammer firestaff frostwand stormorb tome longbow crossbow daggers traplauncher scythe lantern bell blooddagger'.split(' ')
const SKILLS = 'whirl leap warcry charge groundsplit bulwark meteor blizzard lightning blink rift ward volley trapfield shadowstep mark piercer hawk raise detonate command boneprison drain plague'.split(' ')
const list = tools === 'skills' ? SKILLS : tools ? tools.split(',') : WEAPONS, jobs = list.flatMap((t) => (hit === 'both' ? ['today', 'new'] : [hit]).map((h) => [t, h]))
mkdirSync(out, { recursive: true })
const b = await quiet(chromium).launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] })
async function one([tool, hit]) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => console.error(tool, 'page error', e.message))
  await p.addInitScript(() => { let now = 0, todo = []; performance.now = () => now; window.requestAnimationFrame = (f) => todo.push(f); window.__tick = (ms) => { now += ms; const l = todo; todo = []; for (const f of l) f(now) }; let s = 12345; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647 })
  await p.goto(`${url}?hit=${hit}`); await p.waitForFunction(() => window.__game); await p.waitForTimeout(1200)
  const r = await p.evaluate(({ scene, tool, who, FRAMES, skill }) => {
    const g = window.__game, c = document.getElementById('game'), tick = () => window.__tick(1000 / 60); for (let i = 0; i < 5; i++) tick()
    g.hit.scene(`${scene}@${tool}${who ? ':' + who : ''}`); const w = g.world, h = w.hero
    if (skill === 'raise' || skill === 'detonate') w.corpses.push({ id: 999, kind: 'ghoul', x: h.x + 62, y: h.y + 4, t: 2 })
    for (const f of w.foes) { f.stun = 99; f.vx = f.vy = 0 }
    for (let i = 0; i < 70; i++) { h.fuel = h.maxFuel; tick() } // the light of dawn goes, and the camera arrives
    const shots = []; const WAIT = 4; let at = -1, dead = null, tapped = false; const seen = [], v = w.foes.filter((f) => f.hp === 1 && f.team === 'foe')
    for (let i = 0; i < 420 && (at < 0 || i <= at + FRAMES.at(-1)); i++) {
      if (skill) { if (!tapped) { g.setInput({ skill: 0, aim: 0 }); tapped = true } } else g.setInput({ attack: at < 0 && i >= WAIT, aim: 0 })
      g.hit.events.splice(0); tick(); const t = c.getContext('2d'), copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height; copy.getContext('2d').drawImage(c, 0, 0); shots.push(copy)
      const blow = v.find((f) => f.hp <= 0); if (at < 0 && blow) { at = i; dead = { x: v.reduce((a, f) => a + f.x, 0) / v.length - g.hit.cam.x, y: v.reduce((a, f) => a + f.y, 0) / v.length - g.hit.cam.y } }
      for (const e of g.hit.events) if (/hit|heavy|crit|burn/.test(e.type)) seen.push([i, e.type, e.by, e.way, e.kind])
    }
    if (at < 0) return { fail: JSON.stringify(seen.slice(0, 5)) }
    const CW = 124, CH = 96, s = document.createElement('canvas'); s.width = CW * FRAMES.length; s.height = CH; const k = s.getContext('2d')
    FRAMES.forEach((f, i) => { const pic = shots[at + f]; if (pic) k.drawImage(pic, Math.round(dead.x - CW / 2), Math.round(dead.y - CH + 24), CW, CH, i * CW, 0, CW, CH) })
    return { png: s.toDataURL('image/png').split(',')[1], seen: seen.filter(([i]) => i >= at - 2).slice(0, 8), at, white: g.hit.flashes.at.length, stop: g.hit.clock.total }
  }, { scene, tool, who, FRAMES, skill: SKILLS.includes(tool) ? tool : '' })
  if (r.fail !== undefined) console.log('NO KILL', tool, hit, r.fail); else { writeFileSync(join(out, `${tool}-${hit}.png`), Buffer.from(r.png, 'base64')); delete r.png; if (hit === 'new') console.log(tool.padEnd(13), JSON.stringify(r)) }
  await p.close()
}
const queue = [...jobs]; await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) { const j = queue.shift(); try { await one(j) } catch (e) { console.log('FAILED', j.join(' '), e.message.split('\n')[0]) } } }))
await b.close()
