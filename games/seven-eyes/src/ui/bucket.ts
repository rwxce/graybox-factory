// A night lost, seen from outside: the seven eyes give up one by one, somebody empties a bucket over him, and he wakes up clean and furious.
import { emit } from '../events.ts'
import { settings } from '../settings.ts'
import { fumera } from './fumera.ts'
import { h } from './screens.ts'

// fixed: the score of a little film, in seconds. Sounds, water and face are timed against each other.
const FALL = [0, 3, 6, 1, 4, 2], FIRST = 0.55, EACH = 0.2, LAST = 2.0, FIGHT = 2.3, OUT = 2.7, COME = 2.9, TIP = 3.65, POUR = 3.85, HIT = 4.05, DRY = 4.85, WAKE = 5.0, SHAKE = 5.45, STILL = 6.25, END = 6.9
interface Drop { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number; soot: boolean }
const clamp = (x: number) => Math.min(1, Math.max(0, x)), ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }, rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** The pail, painted once: staves, two hoops, a rope. Its mouth is up; the middle of the picture is where it turns. */
function pail(s: number) {
  const c = document.createElement('canvas'), w = s * 1.3, H = s * 1.5; c.width = Math.ceil(w); c.height = Math.ceil(H); const g = c.getContext('2d')!; g.translate(w / 2, H / 2)
  const T = s * 0.5, B = s * 0.37, top = -s * 0.36, bot = s * 0.46, ry = s * 0.12
  const body = new Path2D(); body.moveTo(-T, top); body.lineTo(-B, bot); body.quadraticCurveTo(0, bot + ry * 1.3, B, bot); body.lineTo(T, top); body.closePath()
  g.lineCap = 'round'; g.strokeStyle = '#8a6a44'; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(-T, top); g.quadraticCurveTo(0, top - s * 0.62, T, top); g.stroke()
  g.lineJoin = 'round'; g.strokeStyle = '#f1dfba'; g.lineWidth = s * 0.07; g.stroke(body); g.fillStyle = '#7a4f2c'; g.fill(body); g.save(); g.clip(body)
  for (let i = 0; i < 9; i++) { const a = -1 + i * 2 / 9, b = a + 2 / 9; g.fillStyle = ['#8a5b33', '#734826', '#95673c', '#7d5230'][i % 4]; g.beginPath(); g.moveTo(a * T, top); g.lineTo(b * T, top); g.lineTo(b * B, bot + ry); g.lineTo(a * B, bot + ry); g.fill(); g.strokeStyle = '#3a2316'; g.lineWidth = s * 0.012; g.beginPath(); g.moveTo(a * T, top); g.lineTo(a * B, bot + ry); g.stroke() }
  g.lineWidth = s * 0.006; for (let i = 0; i < 130; i++) { const a = rnd(-1, 1), y = rnd(top, bot); g.strokeStyle = i % 2 ? '#c08a5250' : '#2c1a1050'; g.beginPath(); g.moveTo(a * T, y); g.lineTo(a * T * 0.96, y + s * rnd(0.05, 0.16)); g.stroke() }
  for (const [y, k] of [[-0.16, 0.93], [0.26, 0.8]]) { g.strokeStyle = '#4b4a55'; g.lineWidth = s * 0.075; g.beginPath(); g.moveTo(-T * k * 1.1, y * s); g.quadraticCurveTo(0, y * s + ry * 1.5, T * k * 1.1, y * s); g.stroke(); g.strokeStyle = '#8b8a98'; g.lineWidth = s * 0.012; g.stroke() }
  const shade = g.createLinearGradient(-T, 0, T, 0); shade.addColorStop(0, '#ffb64838'); shade.addColorStop(0.35, '#0000'); shade.addColorStop(1, '#120a0899'); g.fillStyle = shade; g.fillRect(-T, top, T * 2, s * 1.2); g.restore()
  g.fillStyle = '#24140c'; g.strokeStyle = '#a8763f'; g.lineWidth = s * 0.045; g.beginPath(); g.ellipse(0, top, T, ry, 0, 0, 7); g.fill(); g.stroke()
  return c
}

/** Plays it over the whole screen. It answers when it is over, or as soon as somebody taps. */
export function bucket(screen: (el: HTMLElement) => void, speed = 1): Promise<void> {
  const calm = settings.reduced, f = fumera('wet', 7), c = h('canvas', 'water'), el = h('div', 'splash', f, c), eyes = [...f.querySelectorAll<HTMLElement>('.eyeball')], g = c.getContext('2d')!
  // Only the head moves: the hands and the wall stay where they are.
  const head = h('div', 'head'), face = f.querySelector('img')!; head.append(face.cloneNode(), ...[...f.children].filter((x) => x !== face)); f.append(head)
  screen(el); for (const e of eyes) e.classList.add('tired')
  const d = Math.min(2, devicePixelRatio || 1); let W = 0, Ht = 0, r = { left: 0, top: 0, width: 1, height: 1 }, pot: HTMLCanvasElement | null = null
  const size = () => { W = el.clientWidth; Ht = el.clientHeight; c.width = W * d; c.height = Ht * d; const k = f.offsetWidth; r = { left: f.offsetLeft - k / 2, top: f.offsetTop, width: k, height: f.offsetHeight }; pot = pail(k * 0.36 * d) }
  size(); addEventListener('resize', size)
  const drops: Drop[] = [], splash = (n: number, x: number, y: number, o: { w?: number; up?: number; side?: number; soot?: boolean; r?: number; life?: number }) => { for (let i = 0; i < (calm ? n / 5 : n) && drops.length < 320; i++) { const a = rnd(-1, 1); drops.push({ x: x + a * (o.w ?? 0), y, vx: a * (o.side ?? 0) + rnd(-20, 20), vy: -rnd(0.25, 1) * (o.up ?? 0), r: r.width * rnd(0.004, o.r ?? 0.012), born: t, life: o.life ?? 1.3, soot: !!o.soot }) } }
  const shut = (i: number) => { const e = eyes[i]; e.classList.remove('tired', 'awake'); e.classList.add('shut', 'fell'); emit('shut'); splash(9, r.left + r.width * parseFloat(e.style.left) / 100, r.top + r.height * parseFloat(e.style.top) / 100 - r.height * 0.05, { w: r.width * 0.05, up: 30, side: 40, soot: true, r: 0.014, life: 0.8 }) }
  let t = 0, last = 0
  const score: [number, () => void][] = [
    ...FALL.map((n, i): [number, () => void] => [FIRST + i * EACH, () => shut(n)]),
    // The big one in the middle will not have it.
    [LAST, () => shut(5)], [FIGHT, () => { eyes[5].classList.remove('shut', 'fell'); eyes[5].classList.add('awake') }], [OUT, () => { shut(5); f.classList.add('asleep') }],
    [TIP, () => emit('bucket')], [HIT, () => { f.classList.remove('asleep'); f.classList.add('hit', 'clean'); splash(46, r.left + r.width / 2, r.top + r.height * 0.08, { w: r.width * 0.3, up: 420, side: 330 }) }],
    ...[5, 1, 2, 0, 3, 4, 6].map((n, i): [number, () => void] => [WAKE + i * 0.045, () => { eyes[n].classList.remove('shut', 'fell', 'tired'); eyes[n].classList.add('awake', 'pop') }]),
    [SHAKE, () => { f.classList.remove('hit'); f.classList.add('shake') }], [STILL, () => f.classList.remove('shake')] ]
  score.sort((a, b) => a[0] - b[0])

  /** Water with a body: a sheet between two heights, wider where it lands, with light running down it. */
  const sheet = (x0: number, y0: number, w0: number, x1: number, y1: number, w1: number, alpha: number) => {
    if (y1 - y0 < 2) return
    const n = 12, L: [number, number][] = [], R: [number, number][] = []
    for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * Math.sqrt(k), y = y0 + (y1 - y0) * k, w = w0 + (w1 - w0) * k * k, q = r.width * 0.012; L.push([x - w + Math.sin(k * 9 - t * 26) * q, y]); R.push([x + w + Math.sin(k * 8 - t * 23 + 2) * q, y]) }
    const p = new Path2D(); p.moveTo(...L[0]); for (const q of L) p.lineTo(...q); const [ax, ay] = L[n], [bx] = R[n], lobes = 7
    for (let i = 0; i < lobes; i++) { const a = ax + (bx - ax) * i / lobes, b = ax + (bx - ax) * (i + 1) / lobes, u = (i + 0.5) / lobes * 2 - 1, v = (i + 1) / lobes * 2 - 1, over = r.width * 0.13; p.quadraticCurveTo((a + b) / 2, ay + over * (u * u - 1) + r.width * (0.13 + 0.05 * Math.sin(i * 2.4 + t * 15)), b, ay + over * (v * v - 1) + (i < lobes - 1 ? r.width * 0.05 : over * 0)) }
    for (const q of [...R].reverse()) p.lineTo(...q); p.closePath()
    const s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, '#5f9ab4'); s.addColorStop(0.6, '#86bdd2'); s.addColorStop(1, '#d3edf4'); g.globalAlpha = alpha; g.fillStyle = s; g.fill(p); g.save(); g.clip(p); g.lineCap = 'round'
    for (let i = 0; i < 26; i++) { const a = (i * 0.618) % 1 * 2 - 1, k = (i * 0.37 + t * (2.2 + i % 3 * 0.5)) % 1, y = y0 + (y1 - y0) * k, x = x0 + (x1 - x0) * Math.sqrt(k) + a * (w0 + (w1 - w0) * k * k); g.globalAlpha = Math.min(0.75, alpha * 0.6 + 0.3); g.strokeStyle = i % 3 ? '#f2fbfd' : '#3f7f9d'; g.lineWidth = r.width * (0.004 + i % 4 * 0.0025); g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * r.width * 0.01, y + (y1 - y0) * 0.16); g.stroke() }
    g.restore(); g.globalAlpha = 1 }
  const draw = (dt: number) => {
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, Ht)
    const s = r.width * 0.36, crown = r.top + r.height * 0.09, cx = r.left + r.width / 2, bx = cx + r.width * 0.2, by = Math.max(s * 0.42, r.top - r.height * 0.13)
    // Down the face while it pours, and a little after.
    if (!calm && t > HIT && t < DRY + 0.35) { const a = clamp((t - HIT) / 0.32), end = clamp((t - DRY + 0.15) / 0.5); sheet(cx, crown + r.height * 0.8 * end, r.width * 0.3, cx, crown + r.height * 0.8 * Math.max(a, end), r.width * 0.37, 0.17 * (1 - end * 0.6)) }
    if (t > COME && t < WAKE + 0.8) {
      const come = ease((t - COME) / 0.5), go = ease((t - DRY - 0.1) / 0.45), tip = ease((t - TIP) / 0.24) * (1 - go * 0.5), wait = t < TIP ? Math.sin(t * 13) * 0.05 * come : 0
      const x = bx + (1 - come + go) * r.width * 0.8, y = by - (1 - come + go) * r.height * 0.5, a = -tip * 2.15 + wait + (calm ? 0 : Math.sin(t * 40) * 0.025 * tip * (1 - go))
      if (!calm && t > POUR && t < DRY + 0.25) { const mx = x + Math.sin(a) * s * 0.4, my = y - Math.cos(a) * s * 0.4, k = clamp((t - POUR) / (HIT - POUR)), off = clamp((t - DRY + 0.05) / 0.25); const y0 = my + (crown - my) * off * off, y1 = my + (crown + r.height * 0.04 - my) * k * k; sheet(off ? mx + (cx - mx) * Math.sqrt(off) : mx, y0, s * (0.3 + 0.3 * off), mx + (cx - mx) * Math.sqrt(k), y1, s * (0.3 + 0.62 * k), 0.93) }
      if (pot) { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(pot, -pot.width / d / 2, -pot.height / d / 2, pot.width / d, pot.height / d); g.restore() }
    }
    if (t > HIT && t < DRY + 0.1) splash(dt * 190, cx, crown + r.height * 0.03, { w: r.width * 0.34, up: 330, side: 300 })
    if (t > HIT + 0.3 && t < DRY + 0.4) splash(dt * 90, cx, r.top + r.height * 0.9, { w: r.width * 0.5, up: 170, side: 120, r: 0.008 })
    if (t > SHAKE && t < STILL) splash(dt * 170, cx, r.top + r.height * rnd(0.12, 0.6), { w: r.width * 0.36, up: 260, side: 620, r: 0.01, life: 0.9 })
    if (t > DRY && t < END) splash(dt * 16, cx, r.top + r.height * rnd(0.5, 0.62), { w: r.width * 0.34, r: 0.009, life: 0.8 })
    for (let i = drops.length - 1; i >= 0; i--) {
      const q = drops[i], age = t - q.born; if (age > q.life || q.y > Ht + 30) { drops.splice(i, 1); continue } q.vy += (q.soot ? 260 : 1150) * dt; q.x += q.vx * dt; q.y += q.vy * dt; g.globalAlpha = Math.min(1, (1 - age / q.life) * 2.5)
      if (q.soot) { g.fillStyle = '#0f0d12'; g.beginPath(); g.arc(q.x, q.y, q.r * (1 + age), 0, 7); g.fill(); continue }
      // Long when it flies fast, round when it hangs; a glint on each.
      const v = Math.hypot(q.vx, q.vy), long = q.r * (1 + Math.min(2.6, v / 260)); g.save(); g.translate(q.x, q.y); g.rotate(Math.atan2(q.vy, q.vx)); g.fillStyle = '#8cc3d7'; g.beginPath(); g.moveTo(-long * 1.5, 0); g.quadraticCurveTo(0, -q.r * 1.1, q.r, -q.r * 0.6); g.arc(q.r * 0.5, 0, q.r * 0.8, -0.9, 0.9); g.quadraticCurveTo(0, q.r * 1.1, -long * 1.5, 0); g.fill(); g.fillStyle = '#f4fcff'; g.beginPath(); g.arc(q.r * 0.45, -q.r * 0.25, q.r * 0.3, 0, 7); g.fill(); g.restore()
    }
    g.globalAlpha = 1
  }
  return new Promise((ok) => {
    let over = false; const done = () => { if (over) return; over = true; removeEventListener('resize', size); removeEventListener('keydown', key); ok() }, key = (e: KeyboardEvent) => { if (!e.repeat && [' ', 'Enter', 'Escape'].includes(e.key) && t > 1.2) done() }
    el.addEventListener('click', () => { if (t > 1.2) done() }); addEventListener('keydown', key)
    const tick = (now: number) => {
      if (!el.isConnected) { done(); return } const dt = last ? Math.min(0.05, (now - last) / 1000) * speed : 0; last = now; t += dt
      while (score.length && score[0][0] <= t) score.shift()![1]()
      draw(Math.min(0.05, dt)); if (t >= END) done(); requestAnimationFrame(over ? () => {} : tick)
    }
    requestAnimationFrame(tick)
  })
}
