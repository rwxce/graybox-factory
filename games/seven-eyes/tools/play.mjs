// A real browser plays the game with a mouse and with fingers.   node tools/play.mjs [night1|night2|night3|night4|menus|phone|save]
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
const only = process.argv[2], bad = [], ok = [], server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'silent', cacheDir: `node_modules/.vite-play${only ? '-' + only : ''}` }); await server.listen()
const URL_ = process.env.GAME_URL ?? `http://localhost:${server.httpServer.address().port}/`
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader'])] })
const check = (yes, what) => { (yes ? ok : bad).push(what); if (!yes) console.log('  FAILS:', what) }
async function page(o = {}, qs = '?lang=ca') {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(+(process.env.WAIT ?? 45000))
  await p.addInitScript(() => { window.WebSocket = class { addEventListener() {} removeEventListener() {} send() {} close() {} } })
  // The developer's panel is not in the game people get; here it would cover the buttons.
  await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#control-panel{display:none!important}'; document.head.append(s) }))
  p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message)); await p.goto(URL_ + qs); await p.waitForFunction(() => window.__game?.state.ready); return p
}
const st = (p) => p.evaluate(() => { const { closed, ...s } = __game.state; return s }), until = (p, f, a) => p.waitForFunction(f, a)
/** Shows every proof with the real mouse on the real screen, then holds the lever. */
async function solve(p, wrong = false) {
  await until(p, () => __game.state.mode === 'look')
  const n = (await st(p)).rungs
  for (let i = 0; i < n; i++) {
    const q = await p.evaluate((i) => { const t = __game.table, c = t.def, r = c.rungs[i].proofs[0], at = (k, s) => { if (!Array.isArray(k)) return k; let v = k[0][1]; for (const [x, y] of k) if (x <= s) v = y; return v }, th = c.things.find((x) => x.id === r.thing.split(':')[0]); let s = (r.from + r.to) / 2; if (!r.room) for (let u = r.from; u <= r.to; u += 0.1) if (at(th.room, u)) { s = Math.max(s, u); break } return { t: s, room: r.room ?? at(th.room, s), thing: r.thing, id: c.id, rooms: c.rooms.map((x) => x.id) } }, i)
    if (q.rooms.length > 1) await p.locator('#views button').nth(q.rooms.indexOf(q.room)).click()
    await until(p, (r) => __game.state.eye === r, q.room); await p.evaluate((t) => __game.table.seek(t), q.t); await p.waitForTimeout(420)
    const at = await p.evaluate((id) => { const r = document.querySelector('#stage').getBoundingClientRect(), st = __game.table.stage, k = st.boxes().find((x) => x.id === id); if (!k) return null; for (const [u, v] of [[0.5, 0.5], [0.5, 0.25], [0.5, 0.75], [0.25, 0.5], [0.75, 0.5]]) { const x = k.x + k.w * u, y = k.y + k.h * v; const hit = st.pick(x, y, 0.01, 0.01); if (hit === id || hit?.split(':')[0] === id) return { x: r.left + x * r.width, y: r.top + y * r.height, w: k.w * r.width, h: k.h * r.height } } return { missed: true } }, q.thing)
    if (!at || at.missed) { check(false, `${q.id}: ${q.thing} can be pointed at (${at ? 'something is in front' : 'not on screen'})`); await p.evaluate((x) => __game.table.choose(x), q.thing) } else { await p.mouse.click(at.x, at.y) }
    const good = (id) => id === q.thing || id?.split(':')[0] === q.thing, got = await st(p); if (at && !at.missed) check(good(got.pointed), `${q.id}: the click lands on ${q.thing}${good(got.pointed) ? '' : ', not on ' + got.pointed}`)
    if (!good(got.pointed)) await p.evaluate((x) => { __game.table.choose(null); __game.table.choose(x) }, q.thing)
    await p.click('#show'); await until(p, ([i, n]) => __game.state.mode === 'look' && __game.state.rung === i + 1, [i, n])
  }
  const right = await p.evaluate(() => __game.table.def.right), v = wrong ? (right === 'coal' ? 'present' : 'coal') : right, k = await p.locator('#' + v).boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.waitForTimeout(720); await p.mouse.up()
}
const RUN = {}
for (const n of [1, 2, 3, 4]) RUN['night' + n] = async () => {
  const p = await page(); await p.evaluate((n) => { __game.table.speed = 40; const r = __game.road; r.fresh(); const g = r.game; for (let i = 1; i < n; i++) g.seals[i] = 'gold'; }, n)
  if (n > 1) await p.evaluate((n) => { const g = __game.road.game; g.night = n - 1; g.over = 'won'; __game.road.resume(g) }, n)
  await until(p, () => __game.state.screen === 'orders'); await p.waitForTimeout(260); await p.locator('.orders .main').click()
  const count = await p.evaluate(() => __game.road.game.queue.length)
  for (let i = 0; i < count; i++) { await solve(p); if (!(n === 4 && i === count - 1)) { await until(p, () => __game.state.screen === 'result'); const s = await st(p); check(s.eyesOpen === 7, `night ${n}, case ${i + 1}: the right road costs nothing (${s.eyesOpen} eyes)`); await p.waitForTimeout(260); await p.locator('.result .main').click() } }
  await until(p, () => __game.state.screen === 'sealed'); const s = await st(p); check(s.seals[n] === 'gold', `night ${n} closes with a gold seal`)
  if (n === 4) { await p.evaluate(() => { for (const id of ['canelons', 'gat', 'joguines']) __game.road.game.closed[id] = { verdict: 'coal', right: false, variant: 0, rungs: 0, of: 1, night: 1 } }); await p.waitForTimeout(260); await p.locator('.sealed .main').click(); await until(p, () => __game.state.phase === 'end'); check(true, 'the morning of the Kings reaches the end') }
  check(!p.errors.length && !(await st(p)).errors.length, `night ${n} without errors ${p.errors.concat((await st(p)).errors).join('; ')}`); await p.context().close()
}
RUN.menus = async () => {
  const p = await page(); const lit = () => p.evaluate(() => { const a = document.activeElement; return a?.matches('button,input') ? a.textContent : null })
  check(await lit() === null, 'title: nothing chosen'); await p.waitForTimeout(260)
  await p.keyboard.press('ArrowDown'); check((await lit()) === 'Comença', 'the first arrow lights Play')
  await p.locator('.choices button', { hasText: 'Opcions' }).click(); check(await lit() === null, 'settings: nothing chosen'); await p.waitForTimeout(260); await p.keyboard.press('Escape'); check((await st(p)).screen === 'title', 'Escape goes back one screen')
  // Pressed before the screen opened, let go over a button: nothing happens.
  const k = await p.locator('.choices .main').boundingBox(); await p.mouse.move(k.x + 20, k.y - 12); await p.mouse.down(); await p.mouse.move(k.x + 60, k.y + 20); await p.mouse.up(); check((await st(p)).phase === 'title', 'half a click chooses nothing')
  await p.locator('.choices .main').click(); await p.evaluate(() => { __game.table.speed = 40 }); await until(p, () => __game.state.screen === 'orders'); check(await lit() === null, 'orders: nothing chosen'); await p.waitForTimeout(260); await p.locator('.orders .main').click(); await until(p, () => __game.state.mode === 'look')
  await p.keyboard.press('Escape'); check((await st(p)).screen === 'pause', 'Escape pauses'); const t = (await st(p)).t; await p.waitForTimeout(400); check((await st(p)).t === t, 'time stands still in the pause'); await p.waitForTimeout(100); await p.locator('.paper button', { hasText: 'Torna-hi' }).click(); await p.waitForTimeout(400); check((await st(p)).screen === null, 'and goes on')
  // Without a mouse: a whole excuse and the verdict.
  await p.evaluate(() => __game.table.seek(3)); await p.keyboard.press('ArrowRight'); check(Math.abs((await st(p)).t - 3.25) < 0.02, 'arrows move time'); await p.keyboard.press('2'); await until(p, () => __game.state.eye === 'kitchen'); await p.keyboard.press('ArrowDown'); check(!!(await st(p)).pointed, 'arrows point at things'); await p.keyboard.press('Escape'); check(!(await st(p)).pointed && (await st(p)).screen === null, 'Escape lets go first')
  await p.keyboard.down('c'); await p.waitForTimeout(200); await p.keyboard.up('c'); check((await st(p)).mode === 'look', 'a short press does not pull the lever'); await p.keyboard.down('c'); await p.waitForTimeout(700); await p.keyboard.up('c'); check((await st(p)).mode !== 'look', 'a long one does'); await until(p, () => __game.state.screen === 'result'); check((await st(p)).eyesOpen === 6, 'right without proof costs one eye')
  // Lose a night: the bucket, and only the wrong ones come back.
  await p.evaluate(() => { const g = __game.road.game; g.closed.canelons.right = false; __game.table.game.eyes.fill(false); __game.table.game.over = 'lost'; }); await p.waitForTimeout(260); await p.locator('.result .main').click(); await p.evaluate(() => { __game.road.bucket() }); await until(p, () => __game.state.screen === 'splash'); await until(p, () => __game.state.mode === 'look'); const s = await st(p); check(s.eyesOpen === 7 && s.caseId === 'canelons', 'after the bucket seven eyes open and the wrong one is back')
  check(!p.errors.length, 'menus without errors ' + p.errors.join('; ')); const silent = await p.evaluate(() => __game.silent?.() ?? []); check(!silent.length, 'every event is heard ' + silent.join(' ')); await p.context().close()
}
RUN.save = async () => {
  const p = await page(); await p.evaluate(() => { __game.table.speed = 40 }); await p.waitForTimeout(260); await p.locator('.choices .main').click(); await until(p, () => __game.state.screen === 'orders'); await p.waitForTimeout(260); await p.locator('.orders .main').click(); await solve(p); await until(p, () => __game.state.screen === 'result')
  await p.reload(); await p.waitForFunction(() => window.__game?.state.ready); await p.waitForTimeout(260); check(await p.locator('.choices .main').textContent() === 'Continua', 'Continue after closing the tab'); await p.evaluate(() => { __game.table.speed = 40 }); await p.locator('.choices .main').click(); await until(p, () => __game.state.mode === 'look'); let s = await st(p); check(s.caseId === 'gat', `goes on with the next case (${s.caseId})`)
  await p.evaluate(() => { __game.table.game.run.rung = 1; __game.table.game.eyes[6] = false }); await p.reload(); await p.waitForFunction(() => window.__game?.state.ready); await p.waitForTimeout(260); await p.evaluate(() => { __game.table.speed = 40 }); await p.locator('.choices .main').click(); await until(p, () => __game.state.mode === 'look'); s = await st(p); check(s.rung === 1 && s.eyesOpen === 6, 'in the middle of a case nothing is lost')
  await p.evaluate(() => __game.road.title()); await p.waitForTimeout(300); for (const l of ['EN', 'ES', 'CA']) { await p.locator('.title .lang', { hasText: l }).last().click(); await p.waitForTimeout(320) } check((await p.locator('.choices .main').last().textContent()) === 'Continua', 'three languages from the title'); check(!p.errors.length, 'saving without errors ' + p.errors.join('; ')); await p.context().close()
}
// The magnifying glass: wheel, keys, button and two fingers, and that none of them points, judges or moves time by accident.
RUN.zoom = async () => {
  const at = (p) => p.evaluate(() => { const g = __game.table.glass; return { k: g.k, x: g.x, y: g.y, t: __game.table.t, pointed: __game.state.pointed, eye: __game.state.eye, mode: __game.state.mode } }), rest = (p) => p.waitForTimeout(650)
  { const p = await page({}, '?lang=ca&case=canelons&fast'); await until(p, () => __game.state.mode === 'look'); await p.evaluate(async () => { __game.table.go('kitchen'); await new Promise((k) => setTimeout(k, 300)); __game.table.seek(8.2) }); await rest(p)
    const r = await p.locator('#eye').boundingBox(), box = (id) => p.evaluate((id) => __game.table.stage.boxes().find((b) => b.id === id), id), b = await box('martina'), X = r.x + (b.x + b.w * 0.5) * r.width, Y = r.y + (b.y + b.h * 0.35) * r.height
    await p.mouse.move(X, Y); await rest(p); const under = await p.evaluate(([x, y]) => __game.table.glass.base(x, y), [(X - r.x) / r.width, (Y - r.y) / r.height]); const t0 = (await at(p)).t; for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(40) } await rest(p); let s = await at(p)
    const now = await p.evaluate(([x, y]) => __game.table.glass.base(x, y), [(X - r.x) / r.width, (Y - r.y) / r.height]); check(s.k > 1.8 && s.t === t0, `the wheel comes closer (${s.k.toFixed(2)}x) and leaves time alone`); check(Math.hypot(now.x - under.x, now.y - under.y) < 0.02, 'what is under the cursor stays under it')
    await p.mouse.down(); await p.mouse.move(X + 90, Y + 30, { steps: 6 }); await p.mouse.up(); let q = await at(p); check(q.x < s.x - 0.02 && q.t === t0 && !q.pointed, 'dragging under the glass moves the picture, not time, and points at nothing')
    const c = await box('martina'); await p.mouse.click(r.x + (c.x + c.w * 0.5) * r.width, r.y + Math.min(0.9, Math.max(0.1, c.y + c.h * 0.3)) * r.height); await rest(p); q = await at(p); check(q.pointed === 'martina' && Math.abs(q.k - s.k) < 0.05, `pointing works under the glass (${q.pointed})`); await p.evaluate(() => __game.table.choose(null)); await rest(p)
    const rail = await p.locator('#rail').boundingBox(); await p.mouse.move(rail.x + rail.width * 0.5, rail.y + 20); await p.mouse.down(); await p.mouse.move(rail.x + rail.width * 0.7, rail.y + 20, { steps: 5 }); await p.mouse.up(); s = await at(p); check(s.t !== t0 && s.k > 1.8, 'the strip moves time and the glass stays')
    const fine = await p.evaluate(async () => { const st = __game.table.stage; for (let i = 0; i < 60; i++) { await new Promise((k) => setTimeout(k, 50)); let n = 0; st.scene.traverse((o) => { if (o.userData.done) n++ }); if (n > 6) return n } return 0 }); check(fine > 6, `what is seen close is painted finer (${fine} pieces)`)
    await p.locator('#views button').first().click(); await until(p, () => __game.state.eye !== 'kitchen'); await rest(p); check((await at(p)).k === 1, 'another eye starts with the whole room')
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.keyboard.press('+'); await p.keyboard.press('+'); await rest(p); check((await at(p)).k > 1.5, 'the + key comes closer'); await p.keyboard.press('Escape'); await rest(p); s = await at(p); check(s.k === 1 && (await st(p)).screen === null, 'Escape goes back to the whole room first')
    await p.keyboard.press('+'); await p.keyboard.press('-'); await rest(p); check((await at(p)).k < 1.05, 'the - key goes back'); check(!p.errors.length, 'zoom without errors ' + p.errors.join('; ')); await p.context().close() }
  const p = await page({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, '?lang=ca&case=canelons&fast'); await until(p, () => __game.state.mode === 'look'); await p.evaluate(() => __game.table.seek(5)); const scale = await p.evaluate(() => visualViewport.scale)
  for (const [a, b] of [[4, -1258183405], [0, -1]]) {
    const got = await p.evaluate(([a, b]) => { const t = __game.table, eye = document.querySelector('#eye'), r = eye.getBoundingClientRect(); eye.setPointerCapture = () => {}; t.glass.off(true); t.choose(null); const f = (n, id, x, y) => eye.dispatchEvent(new PointerEvent(n, { pointerId: id, pointerType: 'touch', clientX: r.left + r.width * x, clientY: r.top + r.height * y, bubbles: true })), t0 = t.t
      f('pointerdown', a, 0.45, 0.5); f('pointerdown', b, 0.55, 0.5); for (let i = 1; i <= 8; i++) { f('pointermove', a, 0.45 - i * 0.015, 0.5); f('pointermove', b, 0.55 + i * 0.015, 0.5) } const k = t.glass.k; f('pointerup', b, 0.67, 0.5); f('pointermove', a, 0.2, 0.5); f('pointerup', a, 0.2, 0.5); const after = { k: t.glass.k, x: t.glass.x, t: t.t, chosen: t.chosen, mode: t.mode }
      f('pointerdown', b, 0.5, 0.5); f('pointermove', b, 0.4, 0.5); f('pointermove', b, 0.3, 0.5); f('pointerup', b, 0.3, 0.5); return { k, after, t0, panned: t.glass.x > after.x + 0.02, t: t.t, chosen: t.chosen } }, [a, b])
    check(got.k > 2 && got.after.k === got.k && got.after.t === got.t0 && !got.after.chosen && got.after.mode === 'look', `fingers ${a} and ${b} pinch to ${got.k.toFixed(2)}x, and letting go one by one does nothing else`); check(got.panned && got.t === got.t0 && !got.chosen, `then finger ${b} moves the picture`)
  }
  await p.evaluate(() => __game.table.unzoom()); await rest(p); await p.locator('#lens').tap(); await rest(p); let s = await at(p); check(s.k > 2 && await p.locator('#lens').getAttribute('aria-pressed') === 'true', 'the button brings the glass'); await p.locator('#lens').tap(); await rest(p); check((await at(p)).k === 1, 'and takes it away')
  check(await p.evaluate(() => visualViewport.scale) === scale, 'the page itself never zooms')
  await p.locator('#lens').tap(); await p.evaluate(() => __game.table.toggle()); const fps = await p.evaluate(() => new Promise((ok) => { let n = 0, a = performance.now(), worst = 0, last = a; const f = (now) => { worst = Math.max(worst, now - last); last = now; n++; if (now - a > 2500) ok({ fps: n / (now - a) * 1000, worst }); else requestAnimationFrame(f) }; requestAnimationFrame(f) })); console.log(`  zoomed, phone size: ${fps.fps.toFixed(0)} frames a second, the longest wait ${fps.worst.toFixed(0)} ms`); check(fps.fps > 40, `smooth under the glass (${fps.fps.toFixed(0)})`)
  check(!p.errors.length, 'zoom on a phone without errors ' + p.errors.join('; ')); await p.context().close()
}
RUN.phone = async () => {
  for (const [w, h] of [[360, 640], [375, 667], [390, 780], [667, 375], [844, 390]]) {
    const p = await page({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }, '?lang=es&case=nassos&fast'); await until(p, () => __game.state.mode === 'look')
    const r = await p.evaluate(() => { const vis = [...document.querySelectorAll('#present,#show,#coal,#playpause,#rail,#lens,#views button,#menu,#orders')].filter((e) => e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || 'eye ' + e.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom } }), out = []; for (const [i, a] of vis.entries()) { if (a.l < -0.5 || a.t < -0.5 || a.r > innerWidth + 0.5 || a.b > innerHeight + 0.5) out.push(`${a.id} off screen`); if (a.r - a.l < 40 || a.b - a.t < 36) out.push(`${a.id} is small: ${Math.round(a.r - a.l)}x${Math.round(a.b - a.t)}`); for (const b of vis.slice(i + 1)) if (a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) out.push(`${a.id} on ${b.id}`) } const e = document.querySelector('#eyebox').getBoundingClientRect(); if (e.width < innerWidth * 0.36) out.push('the eye is small: ' + Math.round(e.width)); return out })
    check(!r.length, `${w}x${h}: controls apart and on screen ${r.join(', ')}`)
    // Any finger number will do, below zero too.
    for (const id of [1, 0, -1, -1258183405]) {
      const got = await p.evaluate((id) => { const t = __game.table, eye = document.querySelector('#eye'), r = eye.getBoundingClientRect(); eye.setPointerCapture = () => {}; const f = (type, x) => eye.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: r.top + r.height / 2, bubbles: true })); t.seek(3); const a = r.left + r.width * 0.3; f('pointerdown', a); f('pointermove', a + r.width * 0.2); f('pointermove', a + r.width * 0.25); const moved = t.t; f('pointerup', a + r.width * 0.25); const s = t.t; f('pointermove', a + r.width * 0.6); return moved > 4 && t.t === s }, id)
      if (!got) check(false, `${w}x${h}: finger ${id} drags time and lets go`)
    }
    const s = await p.evaluate(async () => { const t = __game.table; t.seek(t.def.rungs[0].proofs[0].from + 0.8); const c = document.querySelector('#coal'), b = c.getBoundingClientRect(); c.setPointerCapture = () => {}; const f = (n) => c.dispatchEvent(new PointerEvent(n, { pointerId: -7, pointerType: 'touch', clientX: b.left + 9, clientY: b.top + 9, bubbles: true })); f('pointerdown'); await new Promise((k) => setTimeout(k, 180)); f('pointerup'); await new Promise((k) => setTimeout(k, 600)); return __game.state.mode }); check(s === 'look', `${w}x${h}: a tap does not pull a lever`)
    check(!p.errors.length, `${w}x${h} without errors ${p.errors.join('; ')}`); await p.context().close()
  }
}
const t0 = Date.now(), todo = Object.entries(RUN).filter(([n]) => !only || n === only)
// Three at a time: together they would fight for the graphics card.
await Promise.all([0, 1, 2].map(async () => { while (todo.length) { const [n, f] = todo.shift(), a = Date.now(); try { await f() } catch (e) { check(false, `${n}: ${String(e.message).split('\n').slice(0, process.env.LONG ? 14 : 1).join(' | ')}`) } console.log(`${n} ${((Date.now() - a) / 1000).toFixed(0)} s`) } }))
await b.close(); await server.close(); console.log(`${ok.length} checks pass, ${bad.length} fail, ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad.length ? 1 : 0)
