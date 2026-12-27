// The short film for the site: eleven seconds that open on play. node tools/clip.mjs [ca|es|en] [out folder]  (needs ffmpeg; serves dist/, or GAME_URL)
// She looks away, a finger tips the last die onto its six, the sum jumps; she sees it: "Hands on the table!"; the evidence is swallowed; she apologises.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { preview } from 'vite'
import { scratch } from '../../../skills/make-game/template/dev/scratch.mjs'
const lang = process.argv[2] ?? 'en', out = process.argv[3] ?? 'shots/clip', dir = scratch('loaded-clip'), W = 1080, H = 720, LONG = 11; mkdirSync(out, { recursive: true })
let url = process.env.GAME_URL, server; if (!url) { server = await preview({ preview: { port: 0 }, logLevel: 'error' }); url = server.resolvedUrls.local[0] }
const b = await quiet(chromium).launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } }); await c.addInitScript((lang) => localStorage.setItem('loaded.settings', JSON.stringify({ lang })), lang)
const p = await c.newPage(), t0 = Date.now(); await p.goto(url); const G = (f, a) => p.evaluate(f, a), until = (f) => p.waitForFunction(f, null, { timeout: 15000 }); await until(() => window.__game?.state.ready)
await G(() => window.__game.start(1, true)); await until(() => window.__game.duel?.phase !== 'deal'); await G(() => { const d = window.__game.duel; d.phase = 'mine'; d.wait = 0 }); await G(() => window.__game.act({ do: 'throw' })); await until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown)
await G(() => { const d = window.__game.duel, lie = (top, front) => ({ top, front }); d.me.dice[1] = { ...d.me.dice[1], pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5] }; d.me.lies = [lie(6, 3), lie(6, 3), lie(6, 3), lie(6, 3), lie(4, 6)]; d.me.left = 1; d.suspicion = 62; d.him.thrown = d.him.done = true; d.him.lies = [6, 6, 6, 5, 5].map((x) => lie(x, x === 5 ? 1 : 2)); d.told = 84; Object.assign(d.eyes, { on: false, warned: false, left: 9 }) })
await p.waitForTimeout(2200); const from = (Date.now() - t0) / 1000
// the trick, by hand: press, slide up, hold until it falls
await p.waitForTimeout(500); const at = await G(() => window.__game.where(4)); await p.mouse.move(at.x, at.y); await p.mouse.down(); await p.mouse.move(at.x, at.y - 46, { steps: 10 }); await until(() => !window.__game.duel.push); await p.mouse.up(); await p.waitForTimeout(1500)
await G(() => { const d = window.__game.duel; d.suspicion = 100 }); await until(() => window.__game.duel.phase === 'hands'); await p.waitForTimeout(2100)
const eat = await p.locator('.panel .trick').boundingBox(); await p.mouse.move(eat.x + eat.width / 2, eat.y + eat.height / 2, { steps: 12 }); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(Math.max(500, from * 1000 + LONG * 1000 - (Date.now() - t0) + 300)); const end = await G(() => window.__game.log.slice(-8).map((e) => e.type).join())
await c.close(); await b.close(); await server?.close(); const raw = join(dir, readdirSync(dir)[0]), film = join(out, `loaded-${lang}.mp4`)
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-t', String(LONG), '-i', raw, '-an', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', film]); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', film, '-vf', 'fps=1,scale=360:-1,tile=4x3', '-frames:v', '1', join(out, 'strip.png')])
console.log(film, 'events:', end)
