// Plays the built game in a real browser with real touches: node tools/play.mjs [part ...] [--url http://...]
// The parts do not depend on each other and run at the same time, as tabs of one browser. Pictures in shots/play/.
import { mkdirSync } from 'node:fs'
import { chromium, webkit } from '@playwright/test'
import { build, preview } from 'vite'
import { EVENTS } from '../src/events.ts'
const args = process.argv.slice(2), at = args.indexOf('--url'), given = at >= 0 ? args.splice(at, 2)[1] : null, safari = args.includes('--webkit'), only = args.filter((a) => !a.startsWith('--')), OUT = 'shots/play/'; mkdirSync(OUT, { recursive: true })
let server = null, url = given; if (!url) { await build({ logLevel: 'error' }); server = await preview({ logLevel: 'error', preview: { port: 0 } }); url = server.resolvedUrls.local[0] }
const browser = safari ? await webkit.launch() : await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] })
let bad = 0; const lines = []
const say = (part, name, yes, extra = '') => { if (!yes) bad++; lines.push(`${yes ? 'ok  ' : 'FAIL'} ${part.padEnd(8)} ${name}${extra !== '' ? '  ' + extra : ''}`); if (!yes) console.log(lines.at(-1)) }

async function open(part, w = 390, h = 844, { touch = true, lang = 'en', store = {} } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch && !safari }), p = await c.newPage(), errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(url); await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 30000 }); void lang; void store
  const cdp = safari ? null : await c.newCDPSession(p), G = (f, a) => p.evaluate(f, a), S = () => G(() => window.__game.state)
  const tap = async (x, y) => (touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y))
  const mid = async (sel) => { const b = await p.locator(sel).first().boundingBox({ timeout: 6000 }); return [b.x + b.width / 2, b.y + b.height / 2] }
  const press = async (sel) => { await p.waitForFunction((s) => { const e = document.querySelector(s); if (!e || e.disabled) return false; const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width > 0 && e.contains(x) }, sel, { timeout: 8000 }); await tap(...(await mid(sel))) }
  const until = (f, ms = 20000, a = null) => p.waitForFunction(f, a, { timeout: ms })
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y, id: 0 }] })
  const table = async (n) => { await G((n) => { window.__game.start(n, true) }, n); await until(() => window.__game.duel?.phase !== 'deal'); await G(() => { const d = window.__game.duel; if (d.phase !== 'mine') { d.phase = 'mine'; d.wait = 0; d.first = 'me' } d.cheat = null }) }
  const blind = (on = null) => G((on) => { const e = window.__game.duel.eyes; Object.assign(e, { on: on !== null, at: on ?? 0, to: on ?? 0, left: 60, warned: false }) }, on)
  /** Presses whatever goes on, until something is true: the story, the stairs, the gift, the workshop. */
  const past = async (f, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await G(f)) return true; await G(() => { for (const s of ['.rd-skip', '.rd-next', '.rd-home']) { const b = document.querySelector(s); if (b && b.getBoundingClientRect().width) { b.click(); return } } }); await p.waitForTimeout(120) } return false }
  return { part, c, p, cdp, errors, G, S, tap, mid, press, until, finger, table, blind, past, ok: (...a) => say(part, ...a), shot: (n) => p.screenshot({ path: OUT + n + '.png' }), close: async () => { say(part, 'no errors on the page', !errors.length, errors.slice(0, 3).join(' | ')); await c.close() } }
}
// Any key instead of its words, wherever it is written.
const KEY_ON_PAGE = () => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const re = /(^|\s)(title|btn|hud|teach|bench|road|rival|gift|end|credits|pause|set|settings|part|face|tool|line|story|intro|clothes|prize)\.[a-z0-9]+/i; while (w.nextNode()) { const e = w.currentNode.parentElement; if (!['SCRIPT', 'STYLE'].includes(e.tagName) && re.test(w.currentNode.data)) out.push(w.currentNode.data.trim()) } for (const e of document.querySelectorAll('[aria-label]')) if (re.test(e.getAttribute('aria-label'))) out.push('aria ' + e.getAttribute('aria-label')); for (const e of document.querySelectorAll('.bubble')) if (/^[a-z]+$/i.test(e.textContent)) out.push('bubble ' + e.textContent); return out }
// What can be pressed: big enough, inside the page, nothing over anything.
const BUTTONS = () => { const L = [...document.querySelectorAll('button, input')].filter((b) => { const r = b.getBoundingClientRect(), s = getComputedStyle(b); return r.width && s.visibility !== 'hidden' && !b.closest('[inert]') && !b.closest('[hidden]') && s.pointerEvents !== 'none' }).map((b) => ({ n: b.className + ' ' + b.textContent.slice(0, 14), r: b.getBoundingClientRect() })), bad = []
  const box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join(','); for (const a of L) { if (a.r.width < 40 || a.r.height < 40) bad.push(`small ${a.n} ${Math.round(a.r.width)}x${Math.round(a.r.height)}`); if (a.r.left < -1 || a.r.top < -1 || a.r.right > innerWidth + 1 || a.r.bottom > innerHeight + 1) bad.push(`outside ${a.n} ${box(a.r)}`); for (const b of L) if (a !== b && a.n < b.n && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1) bad.push(`touching ${a.n} / ${b.n}`) } if (document.documentElement.scrollWidth > innerWidth) bad.push('the page scrolls sideways'); return bad }

const PARTS = {
  // The first minutes, with a finger: title, settings, a whole press, throw, keep, tip, pause, leave, continue.
  async touch() {
    const g = await open('touch'), { p, ok, G, S, press, until, mid, finger, tap } = g
    ok('starts on the title', (await S()).menu === 'title'); ok('nothing is chosen for you', await G(() => !document.activeElement?.matches?.('button') && !document.querySelector('button.on')))
    { const [x, y] = await mid('.mn-play'); await finger('touchStart', x, y); await finger('touchMove', x, y - 260); await finger('touchEnd'); await p.waitForTimeout(150); ok('a press let go elsewhere does nothing', (await S()).menu === 'title') }
    await p.waitForTimeout(1200); await g.shot('title'); await press('.mn-play'); await until(() => window.__game.state.talking, 5000); ok('Play begins the story', true); await p.waitForTimeout(900); await g.shot('story')
    ok('the story can be passed', await g.past(() => window.__game.state.screen === 'play' && !window.__game.state.talking)); await until(() => window.__game.duel.phase === 'mine')
    await press('.throw'); await until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); ok('the big button throws', (await S()).throwsLeft === 2)
    await G(() => { const d = window.__game.duel; d.me.lies = [2, 3, 4, 5, 6].map((top) => ({ top, front: 1 })); d.me.lies[4] = { top: 3, front: 6 } }); await p.waitForTimeout(250); const die = (i) => G((i) => { const q = window.__game.where(i); return [q.x, q.y] }, i)
    await tap(...(await die(2))); await p.waitForTimeout(80); ok('a tap keeps a die', await G(() => window.__game.duel.me.kept[2])); await tap(...(await die(2))); await p.waitForTimeout(80); ok('and lets it go again', await G(() => !window.__game.duel.me.kept[2]))
    await g.blind(); let [x, y] = await die(4); await finger('touchStart', x, y); for (let i = 1; i <= 5; i++) await finger('touchMove', x, y - i * 8); await until(() => window.__game.duel.push?.p > 0.4, 3000); await g.shot('tip'); await until(() => window.__game.duel.me.lies[4].top === 6, 3000); await finger('touchEnd'); ok('slide and hold tips it: the face you saw is on top', true)
    await G(() => { window.__game.duel.tricks = 1 }); await g.blind(1);[x, y] = await die(1); await finger('touchStart', x, y); for (let i = 1; i <= 4; i++) await finger('touchMove', x, y - i * 8); await until(() => window.__game.log.some((e) => e.type === 'seen'), 3000); await finger('touchEnd'); await p.waitForTimeout(150); await g.shot('seen'); ok('in front of their eyes: seen', true)
    await press('.pause'); ok('pause', (await S()).menu === 'pause'); await p.waitForTimeout(450); await g.shot('pause'); const before = await G(() => window.__game.duel.t); await p.waitForTimeout(400); ok('and nothing moves behind it', (await G(() => window.__game.duel.t)) === before)
    for (const [l, word] of [['ca', 'Configuraci'], ['es', 'Ajustes'], ['en', 'Settings']]) void l, void word
    await press('.mn-list button:nth-child(3)'); await p.waitForTimeout(450); await g.shot('settings'); ok('settings have sound, music and three languages', await G(() => document.querySelectorAll('.mn-settings input[type=range]').length >= 2 && ['Català', 'Español', 'English'].every((x) => document.querySelector('.mn-settings').textContent.includes(x))))
    await G(() => { [...document.querySelectorAll('.mn-settings button')].find((b) => b.textContent.includes('Català')).click() }); await p.waitForTimeout(200); ok('Catalan at once', await G(() => window.__game.t('title.settings') !== 'Settings' && document.documentElement.lang === 'ca')); await g.shot('settings-ca')
    await G(() => { [...document.querySelectorAll('.mn-settings button')].find((b) => b.textContent.includes('English')).click() }); await p.waitForTimeout(100); await p.keyboard.press('Escape'); await p.waitForTimeout(450); await press('.mn-list button:nth-child(1)'); await until(() => window.__game.state.screen === 'play' && !window.__game.state.menu); ok('and back to the table', true)
    // leave in the middle of a table and come back
    await G(() => { window.__game.setBot('careful'); window.__game.speed(12) }); await until(() => { const g = window.__game; if (g.duel?.hand !== 1 || g.duel.phase !== 'mine') return false; g.setBot(null); g.speed(1); return true }, 25000); const was = await S(); await p.reload(); await until(() => window.__game?.state.ready); await p.waitForTimeout(500); ok('Continue is offered', await G(() => document.querySelectorAll('.mn-rest button').length === 3)); await g.shot('continue')
    await press('.mn-rest button:nth-child(1)'); await until(() => window.__game.state.screen === 'play', 10000); const now = await S(); ok('Continue gives back the same hand', now.table === was.table && now.hand === was.hand && now.matches === was.matches, `${was.table}/${was.hand}/${was.matches} ${now.table}/${now.hand}/${now.matches}`)
    await g.close()
  },
  // Safari numbers fingers with 0, with negatives, with anything. No finger is null.
  async fingers() {
    const g = await open('fingers'), { ok, G, p } = g; await g.table(0); await G(() => window.__game.act({ do: 'throw' })); await g.until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown)
    for (const id of [1, 0, -1, -1258183405]) {
      await G(() => { const d = window.__game.duel; d.me.lies = [2, 3, 4, 5, 6].map((top) => ({ top, front: 1 })); d.me.lies[4] = { top: 3, front: 6 }; d.tricks = 1; d.push = null; d.me.kept = [false, false, false, false, false] }); await g.blind()
      const kept = await G((id) => { const c = document.querySelector('canvas'), q = window.__game.where(0), e = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true })); e('pointerdown', q.x, q.y); e('pointerup', q.x, q.y); const k = window.__game.duel.me.kept[0]; const r = window.__game.where(4); e('pointerdown', r.x, r.y); e('pointermove', r.x, r.y - 30); return k }, id)
      const tipped = await g.until(() => window.__game.duel.me.lies[4].top === 6, 3000).then(() => true, () => false); await G((id) => { document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerup', { pointerId: id, bubbles: true })) }, id); ok(`finger ${id} keeps and tips`, kept && tipped, `${kept} ${tipped}`)
    }
    await G(() => { document.querySelector('.pause').dispatchEvent(new PointerEvent('pointerdown', { pointerId: -7, bubbles: true })) }); await p.waitForTimeout(50); await G(() => { const b = document.querySelector('.pause'), r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerup', { pointerId: -7, clientX: r.x + 9, clientY: r.y + 9, bubbles: true })) }); ok('buttons too', (await g.S()).menu === 'pause'); await g.close()
  },
  // Every size, every rival: hat, brows and eyes in the picture, buttons apart, dice in the picture, no key in place of words.
  async sizes() {
    const list = [[360, 640], [375, 667], [390, 844], [430, 932], [667, 375], [844, 390], [768, 1024], [1024, 768], [1280, 720], [1920, 1080]]
    const g = await open('sizes'), { p, G, ok } = g, bad = { face: [], dice: [], button: [], key: [], bubble: [], panel: [] }
    for (let n = 0; n < 7; n++) {
      await g.table(n); await G(() => window.__game.act({ do: 'throw' })); await g.until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); await g.blind(2)
      for (const [w, h] of list) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(60); await G(async () => { let was = ''; for (let i = 0, same = 0; i < 90 && same < 6; i++) { await new Promise((ok) => requestAnimationFrame(ok)); const f = window.__game.face(), b = document.querySelector('.bubble').getBoundingClientRect(), now = [innerWidth, f.eyes.x, f.chin.y, b.left, b.right, b.top].map(Math.round).join(); same = now === was ? same + 1 : 0; was = now } }); const where = `${n + 1}@${w}x${h}`
        const f = await G(() => { const f = window.__game.face(), b = document.querySelector('.bubble').getBoundingClientRect(), d = [0, 1, 2, 3, 4].map((i) => window.__game.where(i)), m = document.querySelector('.buttons'), low = [...m.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect()); const beside = document.querySelector('.bubble').classList.contains('side'); return { top: f.top, eyes: f.eyes, chin: f.chin, bubble: !b.height ? null : beside ? (b.left > f.eyes.x + (f.chin.y - f.top.y) * 0.3 && b.right < innerWidth ? null : -1) : b.top, dice: d, low: low.map((r) => [r.left, r.top, r.right, r.bottom]) } })
        if (f.top.y < 0 || f.eyes.y < h * 0.05 || f.eyes.x < w * 0.1 || f.eyes.x > w * 0.9 || f.chin.y > h) bad.face.push(`${where} hat ${Math.round(f.top.y)} eyes ${Math.round(f.eyes.y)}`); if (f.bubble !== null && f.bubble < f.eyes.y + 4) bad.bubble.push(where)
        for (const d of f.dice) { if (d.x < 12 || d.x > w - 12 || d.y > h - 10) bad.dice.push(`${where} outside`); if (f.low.some(([l, t, r, b]) => d.x > l - 6 && d.x < r + 6 && d.y > t - 6 && d.y < b + 6)) bad.dice.push(`${where} under a button`) }
        bad.button.push(...(await G(BUTTONS)).map((x) => `${where} ${x}`)); bad.key.push(...(await G(KEY_ON_PAGE)).map((x) => `${where} ${x}`))
      }
    }
    // Hands on the table: the dice they are asking about stay in sight, and so does the mark on the crooked one.
    for (const n of [1, 6]) { await p.setViewportSize({ width: 390, height: 844 }); await g.table(n); await G(() => window.__game.act({ do: 'throw' })); await g.until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); await G(() => { const d = window.__game.duel; d.me.dice[3].paint = [1]; d.me.dice[3].pips[1] = 6; d.suspicion = 100 }); await g.until(() => window.__game.duel.phase === 'hands')
      for (const [w, h] of list) { await p.setViewportSize({ width: w, height: h }); await G(() => { window.__game.duel.wait = 4 }); await p.waitForTimeout(800); const r = await G(() => { const b = document.querySelector('.panel').getBoundingClientRect(), a = window.__game.where(0), c = window.__game.where(1), half = (c.x - a.x) * 0.42; return { hit: [0, 1, 2, 3, 4].filter((i) => { const q = window.__game.where(i); return q.x + half > b.left && q.x - half < b.right && q.y + half * 0.9 > b.top && q.y - half < b.bottom }), marks: [...document.querySelectorAll('.tell')].filter((m) => !m.hidden).length } }); if (r.hit.length || r.marks !== 1) bad.panel.push(`${n + 1}@${w}x${h} dice ${r.hit.map((i) => i + 1)} marks ${r.marks}`); if (n === 1 && (w === 390 || w === 1280 || w === 667)) await g.shot('hands-' + w) } }
    ok('the panel never lies on the dice, and the crooked one is marked', !bad.panel.length, bad.panel.join(' ; '))
    ok('hat and eyes inside the picture, every rival and size', !bad.face.length, bad.face.slice(0, 6).join(' ; ')); ok('nobody talks over their own eyes', !bad.bubble.length, bad.bubble.slice(0, 8).join(' ')); ok('all five dice in reach', !bad.dice.length, [...new Set(bad.dice)].slice(0, 6).join(' ; ')); ok('buttons apart and big enough', !bad.button.length, [...new Set(bad.button)].slice(0, 6).join(' ; ')); ok('no key in place of words', !bad.key.length, [...new Set(bad.key)].slice(0, 6).join(' ; '))
    await g.close()
  },
  // Menus, story, stairs, gift, ending and workshop at the sizes that break things, in three languages.
  async screens() {
    const g = await open('screens'), { p, G, ok } = g, bad = [], sizes = [[360, 640], [667, 375], [390, 844], [1280, 720]]
    const look = async (name) => { for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(90); bad.push(...(await G(BUTTONS)).map((x) => `${name}@${w}x${h} ${x}`), ...(await G(KEY_ON_PAGE)).map((x) => `${name} KEY ${x}`)) } }
    for (const lang of ['ca', 'es', 'en']) {
      await G(() => { [...document.querySelectorAll('.mn-rest button')].find((b, i, a) => i === a.length - 2).click() }); await p.waitForTimeout(420); await G((l) => { [...document.querySelectorAll('.mn-settings button')].find((b) => b.textContent.includes({ ca: 'Català', es: 'Español', en: 'English' }[l])).click() }, lang); await p.waitForTimeout(80); await look('settings ' + lang); await p.keyboard.press('Escape'); await p.waitForTimeout(420); await look('title ' + lang)
      await G(() => { const a = document.querySelectorAll('.mn-rest button'); a[a.length - 1].click() }); await p.waitForTimeout(420); await look('credits ' + lang); await p.keyboard.press('Escape'); await p.waitForTimeout(420)
      await G(async () => { const r = structuredClone(window.__game.run); r.table = 4; r.stage = 'bench'; r.duel = null; r.jobs = 3; r.offer = ['ice', 'cat', 'egg']; void window.__game.sit(r) }); await g.until(() => window.__game.state.screen === 'bench', 8000); await p.waitForTimeout(700); await look('bench ' + lang); if (lang === 'ca') await g.shot('bench')
      await p.setViewportSize({ width: 390, height: 844 }); await p.keyboard.press('Escape'); await p.waitForTimeout(450); ok('pause in the workshop ' + lang, (await g.S()).menu === 'pause'); await G(() => { window.__game.run.table = 6; document.querySelector('.mn-list button:nth-child(4)').click() }); await p.waitForTimeout(420); ok('the rules have a page, in the middle and over a veil ' + lang, (await g.S()).menu === 'rules' && await G(() => { const r = document.querySelector('.mn-rules .mn-board').getBoundingClientRect(); return Math.abs(r.x + r.width / 2 - innerWidth / 2) < 3 && Math.abs(r.y + r.height / 2 - innerHeight / 2) < 12 && getComputedStyle(document.querySelector('.mn-rules')).backgroundColor !== 'rgba(0, 0, 0, 0)' })); await look('rules ' + lang); bad.push(...await G((l) => { const b = document.querySelector('.mn-board'); return b.scrollWidth > b.clientWidth + 1 ? ['rules too wide ' + l] : [] }, lang)); await p.setViewportSize({ width: 360, height: 640 }); await p.waitForTimeout(100); await g.shot('rules-' + lang); await p.setViewportSize({ width: 390, height: 844 }); await p.keyboard.press('Escape'); await p.waitForTimeout(450); await G(() => { [...document.querySelectorAll('.mn-list button')].at(-1).click() }); await g.until(() => window.__game.state.menu === 'title', 8000); await p.waitForTimeout(500)
    }
    ok('every button in its place, every word a word', !bad.length, `${bad.length}: ` + [...new Set(bad)].slice(0, 10).join(' ; ')); await g.close()
  },
  // The whole road by scripted players at high speed, through the real screens, to the end.
  async road() {
    const g = await open('road', 844, 390), { p, G, ok } = g; await g.press('.mn-play'); await G(() => { window.__game.setBot('careful'); window.__game.speed(40) })
    const seen = new Set(), end = Date.now() + 100000; let benches = 0, lostOnce = false, keys = []
    while (Date.now() < end) {
      const s = await g.S(); seen.add(s.table); if (s.screen === 'end' || (s.menu === 'title' && seen.size > 6)) break; keys.push(...(await G(KEY_ON_PAGE))); if (s.lost > 0) lostOnce = true
      if (s.screen === 'bench' && s.menu === '') { benches++; await G(() => { window.__game.workshop('careful') }); await p.waitForTimeout(150); await G(() => { const b = document.querySelector('.bn-foot .main'); b?.click() }); await p.waitForTimeout(250); await G(() => { const a = document.querySelector('.bn-ask'); if (a && a.getBoundingClientRect().width) a.querySelector('button').click() }); await p.waitForTimeout(500) }
      await G(() => { for (const q of ['.rd-skip', '.rd-next']) { const b = document.querySelector(q); if (b && b.getBoundingClientRect().width) { b.click(); return } } document.querySelector('.rd')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 3 })); document.querySelector('.rd')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 3 })) }); await p.waitForTimeout(100)
    }
    const s = await g.S(); ok('all seven tables, to the end', seen.size === 7 && s.won, `tables ${[...seen].map((x) => x + 1).join()} now ${s.screen} ${s.table + 1}, workshops ${benches}, ${lostOnce ? 'with' : 'without'} losses`); await p.waitForTimeout(600); await g.shot('end')
    ok('the end goes back to the title', await g.past(() => window.__game.state.menu === 'title', 40000)); ok('and the road is not offered again', await G(() => document.querySelectorAll('.mn-rest button').length === 2)); ok('no key in place of words on the way', !keys.length, [...new Set(keys)].slice(0, 5).join(' ; ')); await g.close()
  },
  // Losing: a garment, the same table, five matches, no game over. Caught: the die on the wall.
  async lose() {
    const g = await open('lose'), { G, ok, p } = g; await g.table(1); await G(() => { const d = window.__game.duel; d.matches = [0, 5]; d.phase = 'lost'; d.wait = 0 }); await g.until(() => window.__game.state.talking, 9000); await p.waitForTimeout(1500); await g.shot('stairs'); await g.past(() => window.__game.state.screen !== 'road'); let s = await g.S(); ok('lost: same table, one garment less', s.table === 1 && s.lost === 1, JSON.stringify([s.table, s.lost, s.screen]))
    if (s.screen === 'bench') { await G(() => document.querySelector('.bn-foot .main').click()); await p.waitForTimeout(300); await G(() => { const a = document.querySelector('.bn-ask'); if (a && a.getBoundingClientRect().width) a.querySelector('button').click() }) } await g.until(() => window.__game.state.screen === 'play', 9000); s = await g.S(); ok('five matches again', s.matches === 5 && s.rivalMatches === 5)
    await G(() => { const d = window.__game.duel; d.me.dice[0] = { id: 77, pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5], lead: 0, file: [], part: null, hands: 0, gold: false }; d.phase = 'mine'; d.wait = 0; d.suspicion = 100 }); await g.until(() => window.__game.duel?.phase === 'hands', 6000); await p.waitForTimeout(500); await g.shot('hands'); ok('swallow the crooked one or show them: two choices', (await G(() => document.querySelectorAll('.panel button').length)) === 2); await g.close()
  },
  // Saying they cheat, with a finger: the button, then the thing that is wrong. Each of the three can be touched, on a phone held both ways.
  async accuse() {
    const g = await open('accuse'), { G, ok, p, press, until } = g
    // A pressed target must not slip from under the finger: a transform for "pressed" once replaced the one that centres it, and WebKit gave the release to somebody else.
    { await g.table(3); await G(() => window.__game.act({ do: 'throw' })); await until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); await g.blind(); await G(() => { const d = window.__game.duel; d.him.thrown = d.him.done = true; d.told = 40; window.__game.act({ do: 'accuse' }) }); await p.waitForTimeout(150)
      const far = await G(() => Math.max(...[...document.querySelectorAll('.point button, .buttons button')].map((b) => { const a = b.getBoundingClientRect(); b.classList.add('down'); const c = b.getBoundingClientRect(); b.classList.remove('down'); return Math.hypot(a.x - c.x, a.y - c.y) }))); ok('no button jumps when it is pressed', far < 6, far.toFixed(1) + ' px') }
    for (const [w, h] of [[390, 844], [667, 375]]) { await p.setViewportSize({ width: w, height: h })
      for (const [kind, sel] of [['thump', '.mark.die:nth-of-type(3)'], ['sum', '.mark.sum'], ['sleeve', '.mark.hands']]) {
        await g.table(3); await G(() => window.__game.act({ do: 'throw' })); await until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); await g.blind()
        await G((kind) => { const d = window.__game.duel; d.him.thrown = d.him.done = true; d.told = 40; d.cheat = { kind, done: true, i: 2, was: 0 }; window.__game.log.length = 0 }, kind)
        try { await press('.accuse'); await until(() => window.__game.duel.pointing, 4000); await p.waitForTimeout(150); if (kind === 'thump') await g.shot('accuse' + w); await press(sel); await until(() => !window.__game.duel.pointing, 4000) } catch (e) { ok(`${kind} at ${w}x${h}`, false, e.message.split('\n')[0]); continue }
        ok(`${kind} at ${w}x${h}`, await until(() => window.__game.log.some((e) => e.type === 'right' || e.type === 'wrong'), 3000).then(() => true, () => false), (await G(() => window.__game.log.map((e) => e.type).join())))
      } }
    await g.close()
  },
  // What two strangers stumbled on: each refusal says why, nothing just won is lost to a tap, the first search can be read, two dice fit in the mouth.
  async strangers() {
    const g = await open('strangers'), { G, ok, p, press, until, mid, tap, finger } = g, says = (key) => until((k) => { const e = document.querySelector('.teach'); return e.getBoundingClientRect().width > 0 && e.textContent === window.__game.t(k) }, 3000, key).then(() => true, () => false), die = (i) => G((i) => { const q = window.__game.where(i); return [q.x, q.y] }, i)
    const mine = async (n) => { await g.table(n); await G(() => window.__game.act({ do: 'throw' })); await until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); await g.blind(); await G(() => { const d = window.__game.duel; d.me.lies = [2, 3, 4, 5, 6].map((top) => ({ top, front: 1 })); d.me.lies[4] = { top: 3, front: 6 }; d.me.kept = [false, false, false, false, false] }); await p.waitForTimeout(200) }
    await mine(2); await G(() => { const d = window.__game.duel; d.sleeve = { ...d.me.dice[0], id: 60, pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5] } }); await p.waitForTimeout(80); await tap(...(await mid('.trick'))); ok('a tap on the sleeve says to hold it', await says('teach.sleeve'))
    await mine(0); await G(() => { window.__game.duel.me.lies[1] = { top: 1, front: 2 } }); await tap(...(await die(1))); ok('a tap on a rat says why it stays', await says('teach.rat'))
    await mine(0); await G(() => { const d = window.__game.duel; d.hand = 1; d.me.left = 1; window.__game.act({ do: 'keep', i: 0 }); d.me.kept[0] = false }); await g.blind(0); await p.waitForTimeout(2600); await G(() => { window.__game.duel.eyes.left = 60 })
    ok('the first trick points at a die they cannot see', await says('teach.tip') && await G(() => { const a = document.querySelector('.aim').getBoundingClientRect(), x = [0, 1, 2, 3, 4].map((i) => Math.abs(window.__game.where(i).x - a.x)), i = x.indexOf(Math.min(...x)); return !document.querySelector('.aim').hidden && i !== 0 })); await g.shot('aim')
    await mine(5); await G(() => { const d = window.__game.duel; d.eyes.on = true; d.eyes.left = 60; d.sleeve = { ...d.me.dice[0], id: 61 } }); await p.waitForTimeout(100); { const a = await mid('.trick'), b = await mid('.distract'), at = (type, l) => g.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) }); await at('touchStart', [a]); await p.waitForTimeout(60); await at('touchStart', [a, b]); await p.waitForTimeout(40); await at('touchEnd', []); await p.waitForTimeout(80); ok('Behind you! works with another finger on the sleeve', await G(() => window.__game.duel.distractions === 2), JSON.stringify(await G(() => { const d = window.__game.duel; return [d.distractions, d.phase, d.eyes.on, d.table, !!d.pull] }))) }
    await G(() => { const d = window.__game.duel; d.phase = 'mine'; d.him.done = true; d.him.thrown = true; d.told = -1 }); await p.waitForTimeout(120); ok('a sum not yet said is never shown as -1', await G(() => !document.querySelector('.plate.his').textContent.includes('-')))
    const slide = async (i) => { const [x, y] = await die(i); await finger('touchStart', x, y); for (let k = 1; k <= 5; k++) await finger('touchMove', x, y - k * 8) }
    await mine(0); await slide(4); await until(() => window.__game.duel.me.lies[4].top === 6, 4000); await finger('touchEnd'); await p.waitForTimeout(150); await tap(...(await die(4))); ok('a die just tipped is not let go by a tap', await G(() => window.__game.duel.me.kept[4]) && await says('teach.tipped'))
    await p.waitForTimeout(2400); await slide(1); await finger('touchEnd'); ok('a second trick in the hand says why not', await says('teach.once')); await g.shot('why')
    await mine(1); await G(() => { const d = window.__game.duel; for (const i of [0, 2, 3]) d.me.dice[i] = { ...d.me.dice[i], pips: [0, 6, 2, 3, 4, 6, 6], paint: [1, 5] }; d.suspicion = 100 }); await until(() => window.__game.duel.phase === 'hands', 6000)
    ok('the first search can be read', await G(() => window.__game.duel.wait) > 7); const eat = '.panel button:first-of-type', eaten = () => G(() => window.__game.duel.swallowed.length); await press(eat); await until(() => window.__game.duel.swallowed.length === 1, 3000); await p.waitForTimeout(150); await press(eat); await until(() => window.__game.duel.swallowed.length === 2, 3000).catch(() => {}); await p.waitForTimeout(200)
    ok('two dice fit in the mouth, and no more', (await eaten()) === 2 && await G(() => !window.__game.can('swallow') && document.querySelector('.panel').textContent.includes(window.__game.t('hud.fullMouth')))); await g.shot('mouthful'); await g.close()
  },
  // The words in the workshop name the face that gains and the number it will have, and holding the button gives exactly that.
  async bench() {
    const g = await open('bench'), { G, ok, p, until, mid, finger, press } = g, chip = () => G(() => { const b = document.querySelector('.bn-face.bn-now'); return +b.querySelector('b').textContent.replace('%', '') }), nums = () => G(() => [...document.querySelector('.bn-hint').textContent.matchAll(/(\d+)%/g)].map((x) => +x[1]))
    await G(() => { const r = structuredClone(window.__game.run); r.table = 4; r.stage = 'bench'; r.duel = null; r.jobs = 3; r.offer = []; void window.__game.sit(r) }); await until(() => window.__game.state.screen === 'bench', 8000); await p.waitForTimeout(900)
    ok('no veil is left over the workshop', await G(() => +getComputedStyle(document.querySelector('.veil')).opacity < 0.01))
    for (const [k, tool, face] of [['lead', 1, 5], ['file', 2, 6]]) {
      const sel = '.bn-tool >> nth=' + tool; { const b = await p.locator(sel).boundingBox(); await g.tap(b.x + b.width / 2, b.y + b.height / 2) } await p.waitForTimeout(200)
      { const b = await p.locator('.bn-face >> nth=' + (face - 1)).boundingBox(); await g.tap(b.x + b.width / 2, b.y + b.height / 2) } await p.waitForTimeout(700)
      const said = await nums(), was = await chip(); ok(`${k}: the words start from the number of the chosen face`, said.length === 2 && said[0] === was, `${said} ${was}`)
      const [x, y] = await mid('.bn-do'); await finger('touchStart', x, y); await until((n) => window.__game.run.jobs === n, 8000, k === 'lead' ? 2 : 1); await finger('touchEnd'); await p.waitForTimeout(1500)
      ok(`${k}: and the face ends where they said`, (await chip()) === said[1], `${said} ${await chip()}`); await g.shot('bench-' + k)
    }
    void press; await g.close()
  },
  // Everything that can happen has a sound and something to see.
  async events() {
    const g = await open('events'), { G, ok, p } = g; await p.touchscreen.tap(200, 20); await g.table(3); await G(() => window.__game.act({ do: 'throw' })); await g.until(() => window.__game.duel.phase === 'mine' && window.__game.duel.me.thrown); const mute = [], plain = []
    for (const type of EVENTS) { if (type === 'gift') continue; const r = await G(async (type) => { const G = window.__game, s = G.sounds[type] ?? 0, v = G.shown[type] ?? 0; const d = G.duel; d.events.push({ type, who: 'me', i: 2, n: 60, dice: [], kind: 'thump' }); for (let i = 0; i < 60 && !G.log.slice(-40).some((e) => e.type === type && e.t === d.t); i++) await new Promise((ok) => requestAnimationFrame(ok)); await new Promise((ok) => setTimeout(ok, 40)); return [(G.sounds[type] ?? 0) > s, (G.shown[type] ?? 0) > v] }, type); if (!r[0]) mute.push(type); if (!r[1]) plain.push(type) }
    ok('every event sounds', !mute.length, mute.join()); ok('every event shows', !plain.length, plain.join()); await g.close()
  },
}
const names = only.length ? only : Object.keys(PARTS), t0 = Date.now()
await Promise.all(names.map((n) => Promise.race([PARTS[n](), new Promise((_, no) => setTimeout(() => no(new Error('no end after 150 s')), 150000))]).catch((e) => say(n, 'broke off', false, e.message.split('\n').slice(0, 3).join(' '))))); await browser.close(); await server?.close()
console.log(lines.sort((a, b) => a.slice(5, 13).localeCompare(b.slice(5, 13))).join('\n')); console.log(`\n${bad ? bad + ' FAILED' : 'all good'}, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(bad ? 1 : 0)
