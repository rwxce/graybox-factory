// Listens for those who cannot: renders every sound offline in headless Chromium, measures it and writes WAVs to shots/audio/.
//   node tools/hear.mjs           everything, and fails if something is silent, clipped, clicks or is out of balance
//   node tools/hear.mjs flick     only what matches, with no verdict
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { quiet } from '../../../skills/make-game/template/dev/quiet.mjs'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = resolve(root, 'shots/audio'), only = process.argv[2]
const RATE = 48000 // fixed: the rate of the offline renders
const SIZES = { tiny: [-44, -31], small: [-36, -24], mid: [-30, -20], big: [-24, -14] } // fixed: loudest 0.4 s in LUFS at the default sliders, agreed by measuring
mkdirSync(out, { recursive: true })

const db = (x) => 20 * Math.log10(Math.max(x, 1e-9)), pad = (s, n) => String(s).padEnd(n), num = (x) => (x < -150 ? '-inf' : x.toFixed(1)).padStart(7)
const peak = (chs) => { let p = 0; for (const c of chs) for (const x of c) { const a = Math.abs(x); if (a > p) p = a } return p }
// Loudness as broadcasters measure it (ITU-R BS.1770, K weighting). `most`: the loudest 0.4 s; otherwise the gated mean.
function lufs(chs, most = false) {
  const biquad = (x, [b0, b1, b2, a1, a2]) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v } return y }
  const k = chs.map((c) => biquad(biquad(c, [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585]), [1, -2, 1, -1.99004745483398, 0.99007225036621]))
  const size = 0.4 * RATE, blocks = []; for (let i = 0; i + size <= k[0].length; i += size / 4) { let e = 0; for (const c of k) for (let j = i; j < i + size; j++) e += c[j] * c[j]; blocks.push(e / size) }
  const l = (e) => -0.691 + 10 * Math.log10(Math.max(e, 1e-15)), mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
  if (most) return l(Math.max(...blocks)); const heard = blocks.filter((e) => l(e) > -70), gate = l(mean(heard)) - 10; return l(mean(heard.filter((e) => l(e) > gate)))
}
// Energy per band, as a share: where a sound lives.
function bands(c) { const cut = [150, 400, 1500, 5000], low = cut.map((f) => { const a = 1 - Math.exp((-2 * Math.PI * f) / RATE), y = new Float32Array(c.length); let s = 0, t = 0; for (let i = 0; i < c.length; i++) { s += a * (c[i] - s); t += a * (s - t); y[i] = t } return y }), e = [0, 0, 0, 0, 0]; for (let i = 0; i < c.length; i++) { const p = [0, ...low.map((l) => l[i]), c[i]]; for (let k = 0; k < 5; k++) e[k] += (p[k + 1] - p[k]) ** 2 } const sum = e.reduce((a, b) => a + b, 0) || 1; return e.map((x) => Math.round((100 * x) / sum)) }
function wav(name, [l, r]) {
  const b = Buffer.alloc(44 + l.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + l.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(l.length * 4, 40)
  for (let i = 0; i < l.length; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i])) * 32767), 46 + i * 4) }
  writeFileSync(resolve(out, `${name}.wav`), b)
}

// Its own server with nothing but the source: no pre-bundling, no reload while somebody else edits.
const server = await createServer({ root, configFile: false, logLevel: 'error', cacheDir: 'shots/.hear', optimizeDeps: { noDiscovery: true, include: [] }, server: { port: 0, hmr: false, watch: null } }); await server.listen()
const base = server.resolvedUrls.local[0], browser = await quiet(chromium).launch(), page = await browser.newPage(), errors = [], bad = []
page.on('pageerror', (e) => errors.push(e.message)); await page.route('**/hear', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>hear</title>' }))
const say = (ok, text) => { console.log(`${ok ? '  ok ' : ' BAD '} ${text}`); if (!ok) bad.push(text) }
try {
  await page.goto(`${base}hear`)
  const render = async (job) => {
    const b64 = await page.evaluate(async (job) => {
      const { render } = await import('/src/audio/offline.ts'), chs = await render(job), all = new Float32Array(chs.length * chs[0].length); chs.forEach((c, i) => all.set(c, i * c.length))
      const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([all])) }); return url.slice(url.indexOf(',') + 1)
    }, job)
    const raw = Buffer.from(b64, 'base64'), f = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), n = f.length / 10, ch = (i) => [f.subarray(i * 2 * n, (i * 2 + 1) * n), f.subarray((i * 2 + 1) * n, (i * 2 + 2) * n)]
    return { mix: ch(0), music: ch(1), fx: ch(2), air: ch(3), sum: ch(4) }
  }
  const want = (name) => !only || name.includes(only)
  const { events, uis } = await page.evaluate(async () => { const { SFX, UI } = await import('/src/audio/sfx.ts'), pick = (o) => Object.entries(o).map(([k, p]) => [k, p.size]); return { events: pick(SFX), uis: pick(UI) } })

  // ---------- every sound alone ----------
  console.log(`${pad('sound', 16)}   peak   LUFS  size   % of energy under 150, 400, 1500, 5000 Hz and over`)
  const alone = async (name, size, cues, seconds = 3.2) => {
    if (!want(name)) return; const r = await render({ seconds, cues }), p = db(peak(r.mix)), l = lufs(r.mix, true), [lo, hi] = SIZES[size]; wav(name.replace(':', '-'), r.mix)
    console.log(`${pad(name, 16)}${num(p)}${num(l)}  ${pad(size, 6)} ${bands(r.mix[0]).join(' ')}${l < lo || l > hi ? `   <-- wants ${lo} to ${hi}` : ''}`)
    if (l < lo || l > hi) bad.push(`${name} at ${l.toFixed(1)} LUFS, wants ${lo} to ${hi}`); if (p > -1) bad.push(`${name} peaks at ${p.toFixed(1)} dBFS`)
  }
  const like = { who: 'me', i: 2, n: 45, dice: [0, 1, 2, 3, 4] }
  for (const [type, size] of events) if (type !== 'cheat') await alone(type, size, [{ at: 0.1, e: { ...like, type, n: type === 'match' ? 1 : 45 } }], type === 'handsUp' ? 6 : 3.2)
  await alone('match:him', 'mid', [{ at: 0.1, e: { type: 'match', who: 'him', n: 1 } }])
  for (const kind of ['thump', 'mouth', 'evidence', 'sum', 'fourth']) await alone(`cheat:${kind}`, 'small', [{ at: 0.1, e: { type: 'cheat', kind } }])
  for (const [kind, size] of uis) await alone(`ui:${kind}`, size, [{ at: 0.1, ui: kind }])
  for (const id of ['pim', 'odile', 'anselm', 'dolores', 'quill', 'bray', 'nana']) await alone(`voice:${id}`, 'small', [['Ha!', 'en'], ['Vamos a jugar.', 'es'], ['Aquests daus són meus, i els teus també.', 'ca']].map((s, i) => ({ at: 0.1 + i * 1.7, voice: [id, ...s] })), 7)

  // ---------- the dice ----------
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const single = []
  for (const [name, f, on, heavy] of [['hit-hard', 0.9, 'table', false], ['hit-soft', 0.25, 'table', false], ['hit-wobble', 0.05, 'table', false], ['hit-die', 0.7, 'die', false], ['hit-lead', 0.9, 'table', true], ['hit-lead-soft', 0.2, 'table', true]]) if (want(name)) {
    const r = await render({ seconds: 4, cues: Array.from({ length: 8 }, (_, i) => ({ at: 0.1 + i * 0.45, hit: [f, on, heavy] })) }); wav(name, r.mix); const each = Array.from({ length: 8 }, (_, i) => db(peak(r.mix.map((c) => c.subarray((0.09 + i * 0.45) * RATE, (0.5 + i * 0.45) * RATE)))))
    single.push([name, each]); console.log(`${pad(name, 16)}${num(Math.max(...each))}${num(lufs(r.mix, true))}  spread ${(Math.max(...each) - Math.min(...each)).toFixed(1)} dB  ${bands(r.mix[0]).join(' ')}`)
  }
  if (want('hit-hard')) { // the pitch of eight equal knocks: crossings of zero in the first 15 ms
    const r = await render({ seconds: 4, cues: Array.from({ length: 8 }, (_, i) => ({ at: 0.1 + i * 0.45, hit: [0.6, 'die', false] })) }), tones = Array.from({ length: 8 }, (_, i) => { const c = r.mix[0].subarray((0.1 + i * 0.45) * RATE, (0.4 + i * 0.45) * RATE); let s = c.findIndex((x) => Math.abs(x) > 0.02), n = 0; for (let j = s; j < s + 0.015 * RATE; j++) if (c[j] * c[j + 1] < 0) n++; return Math.round(n / 0.03) })
    say(new Set(tones).size > 4, `eight equal knocks, bone on bone, pitches ${tones.join(' ')} Hz`)
  }
  const pile = Array.from({ length: 30 }, (_, i) => { const t = (i / 30) ** 1.25 * 1.5; return { at: 0.1 + t, hit: [Math.max(0.04, (1 - t / 1.6) ** 1.3 * (0.6 + rnd() * 0.4)), rnd() < 0.3 ? 'die' : 'table', i % 5 === 0] } })
  const throwOf = (at, scale = 1) => pile.map((c) => ({ at: c.at + at - 0.1, hit: [c.hit[0] * scale, c.hit[1], c.hit[2]] }))
  if (want('pile')) {
    const r = await render({ seconds: 3, cues: pile }), worst = await render({ seconds: 3, cues: Array.from({ length: 30 }, (_, i) => ({ at: 0.1 + i * 0.05, hit: [1, i % 3 ? 'table' : 'die', i % 2 === 0] })) }); wav('hit-pile', r.mix); wav('hit-pile-worst', worst.mix)
    const p = db(peak(r.mix)), over = db(peak(worst.sum)), low = bands(r.mix[0]); console.log(`${pad('30 hits in 1.5 s', 16)}${num(p)}${num(lufs(r.mix, true))}  ${low.join(' ')}`)
    say(p < -1 && db(peak(r.sum)) < -1, `30 hits do not reach the ceiling: ${p.toFixed(1)} dBFS`); say(db(peak(worst.mix)) < -1, `30 hits at full force: ${over.toFixed(1)} dBFS before the ceiling, ${db(peak(worst.mix)).toFixed(1)} after`)
    say(low[0] < 45, `no mud: ${low[0]}% of the pile is under 150 Hz`)
    // A click is a jump the sound itself does not have: the end of each knock must fade to nothing.
    const tail = r.mix[0].subarray(2.4 * RATE); let jump = 0; for (let i = 1; i < tail.length; i++) jump = Math.max(jump, Math.abs(tail[i] - tail[i - 1])); say(db(jump) < -60, `no click when they end: largest step ${db(jump).toFixed(0)} dB`)
  }

  // ---------- music and the whole table ----------
  const levels = {}
  const score = async (name, job) => { if (!want(name)) return; const r = await render(job); wav(name, r.mix); levels[name] = lufs(r.mix); console.log(`${pad(name, 16)}${num(db(peak(r.mix)))}${num(levels[name])}  ${bands(r.mix[0]).join(' ')}`) }
  for (const mode of ['title', 'bench', 'end']) await score(`music-${mode}`, { seconds: 44, mode })
  for (let table = 0; table < 7; table++) await score(`music-table-${table + 1}`, { seconds: 36, mode: 'duel', table })
  await score('music-nervous', { seconds: 60, mode: 'duel', table: 2, suspicion: [0, 100] }); if (want('music-nervous')) { const cost = await page.evaluate(async () => (await import('/src/audio/offline.ts')).render.cost); say(cost < 0.1, `the busiest music takes ${(cost * 100).toFixed(1)}% of one core`) }; await score('air', { seconds: 20, air: 'duel', table: 3 })
  if (want('table')) {
    const e = (at, type, more = {}) => ({ at, e: { ...like, type, ...more } })
    const cues = [e(1, 'hand', { n: 1 }), e(2, 'throw'), ...throwOf(2.3), e(3.9, 'land'), e(3.9, 'rat', { n: 1 }), { at: 4.6, voice: ['dolores', 'You again?', 'en'] }, e(5.4, 'keep'), e(5.7, 'keep'), e(6.1, 'away'), e(6.4, 'push'), e(7.1, 'tip'), e(7.6, 'flick'), e(8, 'look'), e(8.6, 'throw'), ...throwOf(8.9, 0.8), e(10.4, 'land'), e(11, 'stop'),
      e(11.6, 'throw', { who: 'him' }), e(11.6, 'hisThrow'), ...throwOf(11.8, 0.6), e(13.2, 'hisLand'), e(13.8, 'cheat', { kind: 'thump' }), e(13.8, 'hisStop'), e(13.8, 'count', { n: 72 }), e(16, 'winHand'), e(16, 'smell', { n: 9 }), e(16, 'match', { who: 'him', n: 1 }), e(16, 'hand', { n: 2 }), e(18, 'away'), e(18.4, 'push'), e(18.9, 'seen'), e(20.4, 'flick'), e(21, 'handsUp'), e(23.4, 'swallow'), e(25.6, 'sorry'), e(25.6, 'match', { who: 'him', n: 1 }), e(25.6, 'win')]
    const r = await render({ seconds: 31, mode: 'duel', table: 3, suspicion: [10, 70], air: 'duel', cues }), over = peak(r.mix), fx = lufs(r.fx), mu = lufs(r.music); wav('table', r.mix)
    const roll = (c) => c.map((x) => x.subarray(2.2 * RATE, 3.8 * RATE)), gap = lufs(roll(r.fx), true) - lufs(roll(r.music), true)
    console.log(`${pad('a hand played', 16)}${num(db(over))}${num(lufs(r.mix))}  effects ${fx.toFixed(1)}, music ${mu.toFixed(1)}, air ${lufs(r.air).toFixed(1)}`)
    say(db(over) < -1, `the full table peaks at ${db(over).toFixed(1)} dBFS (${db(peak(r.sum)).toFixed(1)} before the ceiling)`); say(fx - mu > 3, `effects ${(fx - mu).toFixed(1)} LU above the music`); say(gap > 5, `the dice ${gap.toFixed(1)} LU above the music while they roll`)
    const at = (t) => r.fx.map((c) => c.subarray(t * RATE, (t + 0.4) * RATE)), under = r.music.map((c) => c.subarray(7.6 * RATE, 8 * RATE)); say(lufs(at(7.6), true) > lufs(under, true) - 3, `the warning flick ${(lufs(at(7.6), true) - lufs(under, true)).toFixed(1)} LU against the music`)
  }
  if (!only) {
    const tables = Object.entries(levels).filter(([k]) => /table-/.test(k)).map(([, l]) => l); say(Math.max(...tables) - Math.min(...tables) < 4, `tables within ${(Math.max(...tables) - Math.min(...tables)).toFixed(1)} LU of each other`)
    // ---------- the live one: nothing before the first gesture ----------
    const live = await page.evaluate(async () => {
      const Real = AudioContext, made = []; window.AudioContext = class extends Real { constructor(o) { super(o); made.push(this) } }
      const { audio } = await import('/src/audio.ts'), { settings } = await import('/src/settings.ts'), { EVENTS } = await import('/src/events.ts'), at = { table: 0, suspicion: 0 }, wait = (ms) => new Promise((r) => setTimeout(r, ms))
      audio.scene('title'); audio.tick(0); audio.levels(); audio.hit(1, 'table', true); audio.ui('press'); audio.voice('pim', 'Hello'); for (const type of EVENTS) audio.event({ type }, at)
      const before = made.length, early = Object.keys(audio.counts).length
      window.__go = async () => {
        const t = performance.now(); audio.unlock(); const cost = performance.now() - t; for (let i = 0; i < 5; i++) audio.unlock(); await wait(400); const c = made[0], state = c.state
        for (const type of EVENTS) audio.event({ type, who: 'me', i: 0, n: 1 }, at); for (let i = 0; i < 7; i++) audio.scene('duel', i); settings.muted = true; audio.levels(); settings.muted = false; audio.levels(); await wait(300)
        const hide = (v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }; hide(true); await wait(200); const hidden = c.state; hide(false); await wait(200)
        audio.scene('none'); return { cost, made: made.length, state, hidden, back: c.state, silent: EVENTS.filter((e) => !audio.counts[e]) }
      }
      return { before, early }
    })
    await page.evaluate(() => { document.addEventListener('click', () => { window.__done = window.__go() }) }); await page.mouse.click(50, 50); const after = await page.evaluate(() => window.__done)
    say(live.before === 0 && live.early === 0, 'silent before unlock(): no AudioContext exists'); say(after.made === 1 && after.state === 'running', `unlock() six times: ${after.made} context, ${after.state}, ready in ${after.cost.toFixed(0)} ms`)
    say(after.hidden === 'suspended' && after.back === 'running', `tab hidden: ${after.hidden}, and back: ${after.back}`); say(!after.silent.length, `every event counted ${after.silent.join(' ')}`)
  }
  say(!errors.length, `no errors ${errors.join(' | ')}`)
} finally { await browser.close(); await server.close() }
if (bad.length && !only) { console.log(`\n${bad.length} wrong:\n${bad.map((b) => `- ${b}`).join('\n')}`); process.exit(1) }
