// The dice. Worn bone with inked pips, and whatever you did to it: a filed corner, a lead plug, green paint, a strange part.
// The body is a rounded box that is really cut where it was filed; pips, cracks and stains are drawn once on canvases and shared.
import * as THREE from 'three'
import { AXIS, rightOf, rng, type Die, type Face, type Lie } from '../sim/dice.ts'

type V3 = [number, number, number]
const FACES: Face[] = [1, 2, 3, 4, 5, 6]
const vec = (a: V3) => new THREE.Vector3(...a)

/** The turn that shows a die lying like this. */
export function quatFor(lie: Lie): THREE.Quaternion {
  // The columns are the die's own axes; transposed, they land on the world's right, up and towards you.
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(vec(AXIS[rightOf(lie)]), vec(AXIS[lie.top]), vec(AXIS[lie.front])).transpose())
}

// ---------- where things go ----------
/** Right and up on each face, seen from outside. right x up = out. */
const SIDE: Record<Face, { u: V3; v: V3 }> = {
  1: { u: [1, 0, 0], v: [0, 0, -1] }, 6: { u: [1, 0, 0], v: [0, 0, 1] }, 2: { u: [1, 0, 0], v: [0, 1, 0] }, 5: { u: [-1, 0, 0], v: [0, 1, 0] }, 3: { u: [0, 0, -1], v: [0, 1, 0] }, 4: { u: [0, 0, 1], v: [0, 1, 0] },
}
const PIP = 0.088, GAP = 0.235 // fixed: the pips of the style picture
const SPOTS: [number, number][][] = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, 1], [1, 1], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]], [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, 0.42]]]
type Pip = { x: number; y: number; r: number; green: boolean }
/** The pips on a face. The bone came with as many as the face's number: those are black, the rest is your work. */
function pipsOf(die: Die, f: Face): Pip[] {
  const n = clampInt(die.pips[f], 0, 7), spots = SPOTS[n].map(([x, y]) => ({ x: x * GAP, y: y * GAP })), mine = die.paint.includes(f) || (n === 7 && die.part === 'seven') ? Math.max(0, n - f) : 0
  if (!mine) return spots.map((s) => ({ ...s, r: PIP, green: false }))
  // The old ones are those nearest to where that face always had them.
  const old = new Set<number>(); for (const [x, y] of SPOTS[f]) { let b = -1, d = 9; spots.forEach((s, i) => { const k = Math.hypot(s.x - x * GAP, s.y - y * GAP); if (!old.has(i) && k < d) { d = k; b = i } }); if (b >= 0) old.add(b) }
  const rnd = rng(die.id * 31 + f)
  return spots.map((s, i) => (old.has(i) ? { ...s, r: PIP, green: false } : { x: s.x + (rnd() - 0.5) * 0.05, y: s.y + (rnd() - 0.5) * 0.05, r: PIP * (n === 7 ? 0.98 : 1.06 + rnd() * 0.14), green: true }))
}
const clampInt = (x: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(x)))

/** Each filed face loses a corner of its own, so two jobs are two cuts. */
const CORNER: Record<Face, V3> = { 1: [1, 1, 1], 2: [-1, -1, 1], 3: [1, -1, -1], 4: [-1, 1, -1], 5: [1, 1, -1], 6: [1, -1, 1] }
const FREE: V3 = [-1, 1, 1], FREE2: V3 = [-1, -1, -1] // no file ever comes here: gold, springs and fur do

// ---------- drawing the bone ----------
type Skin = { key: string; base: string; stain: string; crack: string; ink: string; stains: number; cracks: number; grain: number; gloss: number }
const BONE: Skin = { key: 'bone', base: '#efe3c8', stain: '#7a4f24', crack: '#5b3a1c', ink: '#120d0c', stains: 1, cracks: 8, grain: 1, gloss: 0.42 }
const SKINS: Record<string, Skin> = {
  bone: BONE,
  his: { ...BONE, key: 'his', base: '#8f7355', stain: '#3d210f', crack: '#2c170b', stains: 1.5, gloss: 0.5 },
  gold: { ...BONE, key: 'gold', base: '#ecd08a', stain: '#94601a', crack: '#7a4a18', cracks: 3, grain: 0.5, gloss: 0.24 },
  soap: { ...BONE, key: 'soap', base: '#f7e3e6', stain: '#d79bb0', crack: '#e9b9c8', ink: '#4b2f3a', stains: 0.35, cracks: 0, grain: 0, gloss: 0.16 },
  ice: { ...BONE, key: 'ice', base: '#8fd0f5', stain: '#3f93cf', crack: '#ffffff', ink: '#0c1a2a', stains: 0.4, cracks: 7, grain: 0, gloss: 0.08 },
  egg: { ...BONE, key: 'egg', base: '#e2b98c', stain: '#a9713f', crack: '#6b4426', stains: 0.25, cracks: 0, grain: 0, gloss: 0.55 },
}
const skinOf = (die: Die, his: boolean) => (die.part === 'soap' || die.part === 'ice' || die.part === 'egg' ? SKINS[die.part] : die.gold ? SKINS.gold : his ? SKINS.his : BONE)

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const alpha = (hex: string, a: number) => hex + Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0')
type Maps = { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }

/** Six faces, three by two, on one sheet: colour, height (made into a normal map) and roughness. */
function paintMaps(die: Die, skin: Skin, look: number, cell: number): Maps {
  const W = cell * 3, H = cell * 2, col = canvas(W, H), hei = canvas(W, H), rou = canvas(W, H), c = col.getContext('2d')!, h = hei.getContext('2d', { willReadFrequently: true })!, g = rou.getContext('2d')!, rnd = rng(look * 977 + 13)
  const grey = (v: number, a = 1) => { const x = Math.round(v * 255); return `rgba(${x},${x},${x},${a})` }
  FACES.forEach((f, k) => {
    const ox = (k % 3) * cell, oy = Math.floor(k / 3) * cell, all = [c, h, g]
    all.forEach((x) => { x.save(); x.beginPath(); x.rect(ox, oy, cell, cell); x.clip(); x.translate(ox + cell / 2, oy + cell / 2); x.scale(cell, -cell) }) // from here on: one die is 1 wide, y up
    c.fillStyle = skin.base; c.fillRect(-1, -1, 2, 2); h.fillStyle = grey(0.6); h.fillRect(-1, -1, 2, 2); g.fillStyle = grey(skin.gloss); g.fillRect(-1, -1, 2, 2)
    const blot = (x: number, y: number, r: number, colour: string, a: number, ctx = c) => { const q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, alpha(colour, a)); q.addColorStop(1, alpha(colour, 0)); ctx.fillStyle = q; ctx.fillRect(x - r, y - r, 2 * r, 2 * r) }
    // Clouds in the bone, and dirt that hands left along the edges.
    for (let i = 0; i < 9; i++) blot(rnd() - 0.5, rnd() - 0.5, 0.12 + rnd() * 0.3, i % 3 ? skin.stain : '#fffaf0', (i % 3 ? 0.1 : 0.3) * skin.stains)
    for (let i = 0; i < 26 * skin.stains; i++) { const a = rnd() - 0.5, e = 0.5 - rnd() * rnd() * 0.12, [x, y] = [[a, e], [a, -e], [e, a], [-e, a]][i % 4], r = 0.05 + rnd() * 0.11; blot(x, y, r, skin.stain, 0.12 + rnd() * 0.26); blot(x, y, r, '#ffffff', 0.14, g) }
    // Grain runs one way, a little bent.
    const lean = (rnd() - 0.5) * 0.7
    for (let i = 0; i < 110 * skin.grain; i++) {
      const x = rnd() * 1.4 - 0.7, y = rnd() * 1.2 - 0.6, l = 0.05 + rnd() * 0.22, b = (rnd() - 0.5) * 0.03
      for (const [ctx, s] of [[c, alpha(rnd() < 0.7 ? skin.stain : '#fff8e8', 0.1 + rnd() * 0.2)], [h, grey(0.5, 0.25)]] as const) { ctx.strokeStyle = s; ctx.lineWidth = 0.003 + rnd() * 0.004; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l * 0.5 * lean + b, y + l * 0.5, x + l * lean, y + l); ctx.stroke() }
    }
    // Pores.
    for (let i = 0; i < 26 * skin.grain; i++) { const x = rnd() - 0.5, y = rnd() - 0.5, r = 0.002 + rnd() * 0.005; c.fillStyle = alpha(skin.crack, 0.45); h.fillStyle = grey(0.3, 0.6); for (const ctx of [c, h]) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 2, 0, 0, 7); ctx.fill() } }
    // Hairline cracks: most start at an edge.
    for (let i = 0; i < skin.cracks; i++) {
      const s = Math.floor(rnd() * 4), e = rnd() - 0.5; let [x, y] = [[e, 0.5], [e, -0.5], [0.5, e], [-0.5, e]][s], a = [-Math.PI / 2, Math.PI / 2, Math.PI, 0][s] + (rnd() - 0.5) * 1.2
      const pts = [[x, y]]; for (let j = 0, n = 4 + rnd() * 8; j < n; j++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 0.045; y += Math.sin(a) * 0.045; pts.push([x, y]) }
      const draw = (ctx: CanvasRenderingContext2D, style: string, width: number, dx = 0) => { ctx.strokeStyle = style; pts.slice(1).forEach((p, j) => { ctx.lineWidth = width * (1 - (j / pts.length) * 0.75); ctx.beginPath(); ctx.moveTo(pts[j][0] + dx, pts[j][1] - dx); ctx.lineTo(p[0] + dx, p[1] - dx); ctx.stroke() }) }
      draw(c, alpha(skin.crack, 0.16), 0.03); draw(c, alpha('#fffaf0', 0.5), 0.006, 0.006); draw(c, alpha(skin.crack, 0.85), 0.008); draw(h, grey(0.12, 0.9), 0.011)
    }
    if (skin.key === 'egg') for (let i = 0; i < 70; i++) { const x = rnd() - 0.5, y = rnd() - 0.5, r = 0.005 + rnd() * rnd() * 0.026; c.fillStyle = alpha(rnd() < 0.6 ? '#6b3d1e' : '#93613a', 0.75); c.beginPath(); c.ellipse(x, y, r, r * (0.7 + rnd() * 0.6), rnd() * 3, 0, 7); c.fill() }
    if (skin.key === 'soap') {
      // A film of colours, and bubbles caught inside.
      for (let i = 0; i < 6; i++) blot(rnd() - 0.5, rnd() - 0.5, 0.2 + rnd() * 0.2, ['#9fd8e8', '#f3b6d2', '#f7e6a4'][i % 3], 0.3)
      for (let i = 0; i < 34; i++) { const x = rnd() - 0.5, y = rnd() - 0.5, r = 0.012 + rnd() * rnd() * 0.06; c.strokeStyle = alpha('#ffffff', 0.85); c.lineWidth = 0.007; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = alpha('#b77f95', 0.4); c.lineWidth = 0.004; c.beginPath(); c.arc(x, y, r * 0.86, 0, 7); c.stroke(); blot(x - r * 0.3, y + r * 0.3, r * 0.5, '#ffffff', 0.9); const q = h.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, grey(0.8, 0.8)); q.addColorStop(1, grey(0.6, 0)); h.fillStyle = q; h.fillRect(x - r, y - r, r * 2, r * 2) }
    }
    if (skin.key === 'ice') for (let i = 0; i < 12; i++) { blot(rnd() - 0.5, rnd() - 0.5, 0.05 + rnd() * 0.16, '#ffffff', 0.4); const x = rnd() - 0.5, y = rnd() - 0.5; c.fillStyle = alpha('#ffffff', 0.7); c.beginPath(); c.arc(x, y, 0.006 + rnd() * 0.012, 0, 7); c.fill() }
    for (const p of pipsOf(die, f)) {
      if (p.green) {
        // Wet paint: a lumpy blob that ran a little, thicker than the bone.
        const a0 = rnd() * 7, blob = (ctx: CanvasRenderingContext2D, k: number) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, r = p.r * k * (1 + 0.08 * Math.sin(a * 2 + a0) + 0.05 * Math.sin(a * 3 + a0 * 2)), down = Math.sin(a) < 0 ? 1 + 0.32 * Math.pow(-Math.sin(a), 6) : 1; ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * down) } ctx.closePath() }
        c.fillStyle = alpha('#3c5210', 0.6); blob(c, 1.13); c.fill(); c.fillStyle = '#86b524'; blob(c, 1); c.fill(); c.save(); blob(c, 1); c.clip(); blot(p.x - p.r * 0.2, p.y + p.r * 0.25, p.r * 1.1, '#b4e04a', 1); c.restore(); blot(p.x - p.r * 0.35, p.y + p.r * 0.4, p.r * 0.32, '#f4ffd8', 0.95)
        for (let i = 6; i > 0; i--) { h.fillStyle = grey(0.6 + 0.06 * (7 - i)); blob(h, 0.7 + i * 0.05); h.fill() }
        g.fillStyle = grey(0.08); blob(g, 1.05); g.fill()
      } else {
        // A drilled dent: worn rim, dark ink at the bottom.
        const q = c.createRadialGradient(p.x, p.y, p.r * 0.2, p.x, p.y, p.r * 1.3); q.addColorStop(0, skin.ink); q.addColorStop(0.66, skin.ink); q.addColorStop(0.77, alpha(skin.crack, 0.85)); q.addColorStop(1, alpha(skin.crack, 0)); c.fillStyle = q; c.fillRect(p.x - 0.2, p.y - 0.2, 0.4, 0.4)
        const d = h.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 1.12); for (let i = 0; i <= 8; i++) { const k = i / 8; d.addColorStop(k, grey(0.6 - 0.6 * Math.sqrt(1 - k * k * 0.999), 1)) } h.fillStyle = d; h.beginPath(); h.arc(p.x, p.y, p.r * 1.12, 0, 7); h.fill()
        g.fillStyle = grey(0.7); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill()
      }
    }
    all.forEach((x) => x.restore())
  })
  const src = h.getImageData(0, 0, W, H).data, out = h.createImageData(W, H), d = out.data, deep = cell * 0.062
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, l = x ? i - 4 : i, r = x < W - 1 ? i + 4 : i, t = y ? i - W * 4 : i, b = y < H - 1 ? i + W * 4 : i
    const nx = ((src[l] - src[r]) / 510) * deep, ny = ((src[b] - src[t]) / 510) * deep, s = 127 / Math.sqrt(nx * nx + ny * ny + 1)
    d[i] = 128 + nx * s; d[i + 1] = 128 + ny * s; d[i + 2] = 128 + s; d[i + 3] = 255
  }
  h.putImageData(out, 0, 0)
  const tex = (x: HTMLCanvasElement, colour = false) => { const t = new THREE.CanvasTexture(x); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  return { map: tex(col, true), normalMap: tex(hei), roughnessMap: tex(rou) }
}

// ---------- the body ----------
/** A loose heap of triangles. Each vertex: position 3, normal 3, uv 2, colour 3. */
type Mesh = { v: number[][]; t: number[][] }
const cells = (() => { const out: Record<number, [number, number]> = {}; FACES.forEach((f, k) => { out[f] = [k % 3, 1 - Math.floor(k / 3)] }); return out })()
const N = 17, RIM = 5 // fixed: 17 x 17 squares a face and 5 of them on the bend: 3468 triangles

function body(round: (y: number) => number, wear: number, look: number): Mesh {
  const rnd = rng(look * 131 + 7), v: number[][] = [], t: number[][] = []
  // Chips: a flat bite out of an edge, never where a file goes for the corner.
  const chips = wear ? Array.from({ length: 6 }, () => {
    const k = Math.floor(rnd() * 3), a = rnd() < 0.5 ? -1 : 1, b = rnd() < 0.5 ? -1 : 1, along = rnd() * 0.8 - 0.4, n = new THREE.Vector3(), c = new THREE.Vector3()
    n.setComponent(k, (rnd() - 0.5) * 0.9).setComponent((k + 1) % 3, a * (0.6 + rnd() * 0.6)).setComponent((k + 2) % 3, b * (0.6 + rnd() * 0.6)).normalize()
    c.setComponent(k, along).setComponent((k + 1) % 3, a * 0.5).setComponent((k + 2) % 3, b * 0.5)
    return { n, c, d: 0, r: 0.05 + rnd() * 0.1, deep: 0.055 + rnd() * 0.03 }
  }) : []
  chips.forEach((c) => { c.d = c.n.dot(c.c) - c.deep })
  const p = new THREE.Vector3(), core = new THREE.Vector3(), n = new THREE.Vector3()
  for (const f of FACES) {
    const o = vec(AXIS[f]), u = vec(SIDE[f].u), w = vec(SIDE[f].v), first = v.length
    // More vertices where it bends.
    const line = (i: number, r: number) => { const m = N - RIM; if (i <= RIM) return -0.5 + r - r * Math.tan(((RIM - i) / RIM) * (Math.PI / 4)); if (i >= m) return 0.5 - r + r * Math.tan(((i - m) / RIM) * (Math.PI / 4)); return (0.5 - r) * ((2 * (i - RIM)) / (m - RIM) - 1) }
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const r0 = round(0), a = line(i, r0), b = line(j, r0)
      p.copy(o).multiplyScalar(0.5).addScaledVector(u, a).addScaledVector(w, b)
      const r = round(p.y); core.set(...(p.toArray().map((x) => Math.min(0.5 - r, Math.max(r - 0.5, x))) as V3)); n.copy(p).sub(core).normalize(); p.copy(core).addScaledVector(n, r)
      let tone = 1
      if (wear) {
        const edge = 1 - Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)), s = Math.sin(p.x * 13 + look) * Math.sin(p.y * 11 + look * 2) * Math.sin(p.z * 12 + look * 3) + 0.5 * Math.sin(p.x * 31 + p.y * 27 + p.z * 29)
        p.addScaledVector(n, -wear * edge * (0.03 + 0.03 * s)); tone -= edge * 0.35
        for (const c of chips) { const over = p.dot(c.n) - c.d; if (over > 0 && p.distanceTo(c.c) < c.r + 0.08) { p.addScaledVector(c.n, -over * (1 + 0.12 * Math.sin(p.x * 60 + p.y * 70 + p.z * 50))); tone = Math.min(tone, 0.62 + 1.6 * over) } }
      }
      const [cx, cy] = cells[f]
      v.push([p.x, p.y, p.z, n.x, n.y, n.z, (cx + 0.5 + a * 0.985) / 3, (cy + 0.5 + b * 0.985) / 2, tone, tone * (0.97 + 0.03 * tone), tone * (0.9 + 0.1 * tone)])
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = first + j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ((i < N / 2) === (j < N / 2)) t.push([a, b, d], [a, d, c]); else t.push([a, b, c], [b, d, c]) }
  }
  if (wear) smoothNormals({ v, t })
  return { v, t }
}
const spot = (a: number[]) => `${Math.round(a[0] * 1e4)},${Math.round(a[1] * 1e4)},${Math.round(a[2] * 1e4)}`
/** Normals from the real shape, shared across the seams between faces. */
function smoothNormals({ v, t }: Mesh) {
  const sum = new Map<string, number[]>(), names = v.map(spot)
  for (const [a, b, c] of t) {
    const [A, B, C] = [v[a], v[b], v[c]], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
    for (const i of [a, b, c]) { const s = sum.get(names[i]) ?? [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; sum.set(names[i], s) }
  }
  v.forEach((x, i) => { const s = sum.get(names[i])!, l = Math.hypot(s[0], s[1], s[2]) || 1; x[3] = s[0] / l; x[4] = s[1] / l; x[5] = s[2] / l })
}

/** Cuts the shape with a plane: what stays, what comes off, and the fresh flat face between them. */
function saw(m: Mesh, n: THREE.Vector3, d: number, pit: (a: number[]) => number = () => 0): { keep: Mesh; off: Mesh; cap: Mesh } {
  const side = m.v.map((a) => a[0] * n.x + a[1] * n.y + a[2] * n.z - d), keep: Mesh = { v: [...m.v], t: [] }, off: Mesh = { v: [...m.v], t: [] }, rim: number[][] = []
  const between = (a: number, b: number) => { const k = side[a] / (side[a] - side[b]); return m.v[a].map((x, i) => x + (m.v[b][i] - x) * k) }
  for (const tri of m.t) {
    const out = tri.filter((i) => side[i] > 0).length
    if (!out) { keep.t.push(tri); continue } if (out === 3) { off.t.push(tri); continue }
    // Turn the triangle until its odd corner comes first.
    const odd = tri.findIndex((i) => (side[i] > 0) === (out === 1)), [a, b, c] = [tri[odd], tri[(odd + 1) % 3], tri[(odd + 2) % 3]], x = between(a, b), y = between(a, c), one = out === 1 ? off : keep, two = out === 1 ? keep : off
    const i = one.v.push(x, y) - 2, j = two.v.push(x, y) - 2; one.t.push([a, i, i + 1]); two.t.push([j, b, c], [j, c, j + 1]); rim.push(x, y)
  }
  const cap: Mesh = { v: [], t: [] }
  if (rim.length) {
    const u = new THREE.Vector3(n.y, n.z, n.x).cross(n).normalize(), w = new THREE.Vector3().crossVectors(n, u), mid = rim.reduce((s, a) => [s[0] + a[0], s[1] + a[1], s[2] + a[2]], [0, 0, 0]).map((x) => x / rim.length)
    const at = (a: number[]) => { const q = [a[0] - mid[0], a[1] - mid[1], a[2] - mid[2]]; return [q[0] * u.x + q[1] * u.y + q[2] * u.z, q[0] * w.x + q[1] * w.y + q[2] * w.z] }
    const few = rim.map((a) => ({ a, k: at(a) })).sort((p, q) => Math.atan2(p.k[1], p.k[0]) - Math.atan2(q.k[1], q.k[0]))
    // The flat of the die has few points: add some between, or a round hollow comes out as a wedge.
    const ring = few.flatMap((p, i) => { const q = few[(i + 1) % few.length], same = Math.hypot(p.a[6] - q.a[6], p.a[7] - q.a[7]) < 0.12; return same && Math.hypot(p.k[0] - q.k[0], p.k[1] - q.k[1]) > 0.02 ? [0, 1, 2, 3, 4, 5].map((n) => { const a = p.a.map((x, m) => x + (q.a[m] - x) * n / 6); return { a, k: at(a) } }) : [p] })
    // Flat and crisp to the edge, so that it reads as bone taken away and not as something stuck on. A pip on the edge shows its hollow, cut in half.
    const push = (a: number[], k: number[], part: number, tone: number, lean: number) => { const p = [0, 1, 2].map((i) => mid[i] + (a[i] - mid[i]) * part), l = Math.hypot(k[0], k[1]) || 1, o = u.clone().multiplyScalar(k[0] / l).addScaledVector(w, k[1] / l).multiplyScalar(lean).add(n).normalize(); return cap.v.push([p[0], p[1], p[2], o.x, o.y, o.z, k[0] * part * 1.6 + 0.5, k[1] * part * 1.6 + 0.5, tone, tone * 0.91, tone * 0.74]) - 1 }
    // The same bone, a little deeper in colour, darker towards the floor, with a thin worn edge.
    const slope = (a: number[], part: number) => 0.8 + Math.max(-0.2, Math.min(0.2, (a[1] - mid[1]) * part)) // fixed: a slope lit from above
    const c = push(mid, [0, 0], 0, 0.8, 0), at4 = ring.map((x) => { const j = Math.sin(x.k[0] * 61 + x.k[1] * 43) * 0.5 + Math.sin(x.k[0] * 137 - x.k[1] * 111) * 0.5, q = pit(x.a), deep = 0.93 + j * 0.012 - 0.27 * q; return [push(x.a, x.k, deep * 0.6, slope(x.a, deep * 0.6), 0), push(x.a, x.k, deep, slope(x.a, deep) * 0.88, -0.15), push(x.a, x.k, deep + 0.03, q ? 0.05 : 1.12, q ? 0 : 0.12), push(x.a, x.k, 1, q ? 0.03 : 0.95, 0.12)] })
    at4.forEach((p, j) => { const q = at4[(j + 1) % at4.length]; cap.t.push([c, p[0], q[0]]); for (const k of [0, 1, 2]) cap.t.push([p[k], p[k + 1], q[k]], [q[k], p[k + 1], q[k + 1]]) })
  }
  return { keep, off, cap }
}
function toGeometry(parts: Mesh[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], g = new THREE.BufferGeometry()
  parts.forEach((m, k) => {
    const first = idx.length, seen = new Map<number, number>()
    for (const t of m.t) for (const i of t) { let j = seen.get(i); if (j === undefined) { const a = m.v[i]; j = pos.length / 3; seen.set(i, j); pos.push(a[0], a[1], a[2]); nor.push(a[3], a[4], a[5]); uv.push(a[6], a[7]); col.push(a[8], a[9], a[10]) } idx.push(j) }
    if (idx.length > first) g.addGroup(first, idx.length - first, k) // an empty group would still cost a draw call
  })
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
  return g
}
const cornerPlane = (c: V3, leg: number, tilt = 0) => { const n = new THREE.Vector3(c[0] * (1 + tilt), c[1], c[2] * (1 - tilt)).normalize(); return { n, d: n.dot(new THREE.Vector3(c[0] * (0.5 - leg / 3), c[1] * (0.5 - leg / 3), c[2] * (0.5 - leg / 3))) } }

/** 0 bone, 1 a fresh cut, 2 gold, 3 the hole a spring sits in. */
/** How far inside a pip a point of the skin is: 0 out of it, 1 in its middle. Read back from where the point falls on the drawn sheet. */
function pitOf(die: Die) {
  return (a: number[]) => {
    const cx = Math.floor(a[6] * 3), cy = Math.floor(a[7] * 2), f = FACES.find((x) => cells[x][0] === cx && cells[x][1] === cy); if (!f) return 0
    const x = (a[6] * 3 - cx - 0.5) / 0.985, y = (a[7] * 2 - cy - 0.5) / 0.985
    return Math.max(0, ...pipsOf(die, f).filter((p) => !p.green).map((p) => { const k = Math.hypot(x - p.x, y - p.y) / p.r; return k < 1 ? Math.sqrt(1 - k * k) : 0 }))
  }
}
function makeBody(die: Die, look: number): THREE.BufferGeometry {
  const soft = die.part === 'soap', egg = die.part === 'egg', ice = die.part === 'ice'
  let m = body(egg ? () => 0.37 : soft ? () => 0.25 : ice ? () => 0.17 : () => 0.115, soft || egg || ice ? 0 : 1, look)
  const cut: Mesh = { v: [], t: [] }, gold: Mesh = { v: [], t: [] }, hole: Mesh = { v: [], t: [] }, add = (to: Mesh, x: Mesh) => { const k = to.v.length; to.v.push(...x.v); to.t.push(...x.t.map((t) => t.map((i) => i + k))) }
  die.file.forEach((f, k) => {
    const again = die.file.slice(0, k).filter((x) => x === f).length, { n, d } = cornerPlane(CORNER[f], (egg ? 0.95 : soft ? 0.66 : 0.45) + again * 0.08, 0.06), s = saw(m, n, d, pitOf(die)); m = s.keep; add(cut, s.cap)
  })
  if (die.gold) { const { n, d } = cornerPlane(FREE, 0.46, -0.06), s = saw(m, n, d); m = s.keep; add(gold, { v: s.off.v.map((a) => a.map((x, i) => (i < 3 ? x + [n.x, n.y, n.z][i] * 0.012 : i > 7 ? 1 : x))), t: s.off.t }) }
  if (die.part === 'hiccup') for (const c of [FREE, FREE2]) { const { n, d } = cornerPlane(c, 0.47), s = saw(m, n, d); m = s.keep; add(hole, s.cap) }
  return toGeometry([m, cut, gold, hole])
}

// ---------- the bits that are stuck on ----------
/** A tube along points, with a colour for each ring. */
function tube(points: THREE.Vector3[], radius: (k: number) => number, sides: number, closed: boolean, colour: (k: number, a: number) => THREE.Color): Mesh {
  const m: Mesh = { v: [], t: [] }, n = points.length, up = new THREE.Vector3(), side = new THREE.Vector3(), dir = new THREE.Vector3(); let old = new THREE.Vector3(0.31, 0.82, 0.47)
  points.forEach((p, i) => {
    const a = points[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]
    dir.copy(b).sub(a).normalize(); side.crossVectors(dir, old).normalize(); up.crossVectors(side, dir); old = up.clone()
    for (let j = 0; j < sides; j++) { const t = (j / sides) * Math.PI * 2, q = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t)), c = colour(i / n, t), r = radius(i / Math.max(1, n - 1)); m.v.push([p.x + q.x * r, p.y + q.y * r, p.z + q.z * r, q.x, q.y, q.z, 0, 0, c.r, c.g, c.b]) }
  })
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = ((i + 1) % n) * sides + j, d = ((i + 1) % n) * sides + ((j + 1) % sides); m.t.push([a, c, b], [b, c, d]) }
  return m
}
const joined = (parts: Mesh[]): Mesh => { const m: Mesh = { v: [], t: [] }; for (const p of parts) { const k = m.v.length; m.v.push(...p.v); m.t.push(...p.t.map((t) => t.map((i) => i + k))) } return m }
/** A round lump: lead plugs, bubbles and drops. `flat`: the lower, the flatter its top. */
function lump(at: THREE.Vector3, out: THREE.Vector3, r: number, tall: number, colour: THREE.Color, rings = 5, sides = 14, dent = 0, flat = 0.6): Mesh {
  const m: Mesh = { v: [], t: [] }, u = new THREE.Vector3(out.y, out.z, out.x).cross(out).normalize(), w = new THREE.Vector3().crossVectors(out, u)
  for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) {
    const a = (i / rings) * (Math.PI / 2), t = (j / sides) * Math.PI * 2, k = r * Math.sin(a) * (1 + dent * Math.sin(t * 3 + 1)), h = tall * Math.pow(Math.max(0, Math.cos(a)), flat) * (1 + dent * 2 * Math.sin(t * 2 + i)), p = at.clone().addScaledVector(u, Math.cos(t) * k).addScaledVector(w, Math.sin(t) * k).addScaledVector(out, h)
    const n = out.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(u, Math.cos(t) * Math.sin(a) * tall * 2).addScaledVector(w, Math.sin(t) * Math.sin(a) * tall * 2).addScaledVector(u, r * dent * 3 * Math.sin(p.x * 61 + p.y * 47 + p.z * 53)).addScaledVector(w, r * dent * 3 * Math.sin(p.x * 43 - p.y * 67 + p.z * 59 + 2)).normalize(); m.v.push([p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, colour.r, colour.g, colour.b])
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; m.t.push([a, c, b], [b, c, d]) }
  return m
}
const onFace = (f: Face, x: number, y: number, z = 0.5) => vec(AXIS[f]).multiplyScalar(z).addScaledVector(vec(SIDE[f].u), x).addScaledVector(vec(SIDE[f].v), y)

/** The plug goes where it covers no pip, and it is square: a round one was taken for a pip. */
function leadPlug(die: Die): Mesh {
  const f = die.lead as Face, pips = pipsOf(die, f); let bx = 0, by = 0, best = -1
  for (let x = -0.26; x <= 0.27; x += 0.02) for (let y = -0.26; y <= 0.27; y += 0.02) { const d = Math.min(0.19, ...pips.map((p) => Math.hypot(p.x - x, p.y - y) - p.r)) - Math.hypot(x, y) * 0.05; if (d > best) { best = d; bx = x; by = y } }
  const r = Math.min(0.15, Math.max(0.085, best - 0.012)), out = vec(AXIS[f]), dark = new THREE.Color('#2c2a2c'), grey = new THREE.Color('#aab6c8')
  return joined([lump(onFace(f, bx, by, 0.4975), out, r * 1.42, 0.006, dark, 2, 4, 0), lump(onFace(f, bx, by), out, r * 1.18, 0.03, grey, 7, 4, 0, 0.22)])
}
function string(): Mesh {
  // Twice round and a knot with two loose ends, on the edge between two faces so that it shows from most sides.
  const dark = new THREE.Color('#4a2a14'), light = new THREE.Color('#c08a4a'), loops = [0, 1].map((k) => {
    const pts: THREE.Vector3[] = [], h = 0.513, r = 0.115, off = 0.352 + k * 0.052
    for (let c = 0; c < 4; c++) { const [sx, sy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][c]; for (let i = 0; i <= 5; i++) { const a = (c + i / 5) * (Math.PI / 2); pts.push(new THREE.Vector3(0, sy * (h - r) + Math.sin(a) * r, sx * (h - r) + Math.cos(a) * r)) } const [nx, ny] = [[-1, 1], [-1, -1], [1, -1], [1, 1]][c]; for (let i = 1; i < 6; i++) { const from = pts[pts.length - i], to = new THREE.Vector3(0, c % 2 ? ny * (h - r) : from.y, c % 2 ? from.z : nx * (h - r)); pts.push(pts[pts.length - i].clone().lerp(to, i / 6)) } }
    pts.forEach((p, i) => { p.x = off + Math.sin(i * 0.5 + k * 2) * 0.006 }); return tube(pts, () => 0.031, 6, true, (q, a) => (Math.sin(q * 190 + a * 2) > 0.1 ? light : dark))
  })
  const knot = new THREE.Vector3(0.378, 0.478, 0.478), ends = [-1, 1].map((s) => tube(Array.from({ length: 7 }, (_, i) => new THREE.Vector3(knot.x + s * i * 0.022 - 0.01, knot.y + 0.012 - (s < 0 ? i * i * 0.006 : i * 0.012), knot.z + 0.03 + (s < 0 ? 0.012 : -i * 0.003))), (k) => 0.021 + k * 0.012, 5, false, (q, a) => (Math.sin(q * 30 + a * 2) > 0 ? light : dark)))
  const out = new THREE.Vector3(0, 1, 1).normalize(); return joined([...loops, lump(knot, out, 0.062, 0.05, light, 4, 10, 0.12), ...ends])
}
function springs(): Mesh {
  const steel = new THREE.Color('#e6b04c'), dark = new THREE.Color('#8a5a1c')
  return joined([FREE, FREE2].map((c) => {
    const out = vec(c).normalize(), u = new THREE.Vector3(out.y, out.z, out.x).cross(out).normalize(), w = new THREE.Vector3().crossVectors(out, u), pts: THREE.Vector3[] = [], turns = 3.6
    for (let i = 0; i <= 54; i++) { const k = i / 54, a = k * turns * Math.PI * 2, r = 0.135 - k * 0.035; pts.push(out.clone().multiplyScalar(0.46 + k * 0.31).addScaledVector(u, Math.cos(a) * r + k * k * 0.05).addScaledVector(w, Math.sin(a) * r)) }
    return tube(pts, () => 0.02, 6, false, (_, a) => (Math.cos(a) > 0.2 ? steel : dark))
  }))
}
const ratFace = (die: Die) => FACES.find((f) => die.pips[f] === 1) ?? 1
function fang(die: Die): Mesh {
  const f = ratFace(die), out = vec(AXIS[f]), u = vec(SIDE[f].u), w = vec(SIDE[f].v), white = new THREE.Color('#fffdf4'), root = new THREE.Color('#d8a860'), gum = new THREE.Color('#5c1f22')
  const pts = Array.from({ length: 12 }, (_, i) => { const k = i / 11; return onFace(f, 0, 0).addScaledVector(u, 0.17 + 0.09 * Math.sin(k * 2.6)).addScaledVector(w, 0.24 - k * 0.46).addScaledVector(out, 0.012 + 0.05 * Math.sin(k * Math.PI)) })
  return joined([lump(onFace(f, 0.17, 0.24, 0.498), out, 0.105, 0.016, gum, 3, 16, 0.08), tube(pts, (k) => 0.075 * Math.pow(1 - k, 0.62) + 0.002, 9, false, (k) => root.clone().lerp(white, Math.min(1, k * 3.2)))])
}
function fur(): Mesh {
  const rnd = rng(9), out = vec(FREE).normalize(), m: Mesh = { v: [], t: [] }, tip = new THREE.Color('#c97a3c'), base = new THREE.Color('#7d431d')
  for (let i = 0; i < 260; i++) {
    const at = out.clone().multiplyScalar(0.7).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.34)); for (const k of ['x', 'y', 'z'] as const) at[k] = Math.max(-0.49, Math.min(0.49, at[k]))
    const dir = out.clone().multiplyScalar(0.5).add(new THREE.Vector3(rnd() * 0.8 - 0.1, -rnd() * 0.9, rnd() * 0.8 - 0.4)).normalize(), l = 0.07 + rnd() * 0.09, s = new THREE.Vector3().crossVectors(dir, out).normalize().multiplyScalar(0.01), bend = new THREE.Vector3(0.02, -0.07, 0.01), mid = at.clone().addScaledVector(dir, l * 0.55), end = at.clone().addScaledVector(dir, l).add(bend), k = m.v.length
    for (const [p, c] of [[at.clone().sub(s), base], [at.clone().add(s), base], [mid.clone().sub(s), tip], [mid.clone().add(s), tip], [end, tip]] as const) m.v.push([p.x, p.y, p.z, out.x, out.y, out.z, 0, 0, c.r, c.g, c.b])
    m.t.push([k, k + 1, k + 2], [k + 1, k + 3, k + 2], [k + 2, k + 3, k + 4])
  }
  return m
}
/** Suds on two corners, or drops of melting ice. */
function bubbles(ice: boolean): Mesh {
  const rnd = rng(ice ? 4 : 3), white = new THREE.Color(ice ? '#e8f8ff' : '#ffffff'), parts: Mesh[] = []
  if (ice) for (let i = 0; i < 16; i++) { const f = FACES[i % 6], out = vec(AXIS[f]); parts.push(lump(onFace(f, (rnd() - 0.5) * 0.74, (rnd() - 0.5) * 0.74, 0.496), out, 0.022 + rnd() * 0.034, 0.024, white, 4, 10)) }
  else for (const c of [FREE, CORNER[3]]) for (let i = 0; i < 11; i++) { const at = vec(c).multiplyScalar(0.385).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.36)), out = at.clone().normalize(), r = 0.03 + rnd() * 0.055; at.setLength(Math.min(at.length(), 0.66)); parts.push(lump(at, out, r, r, white, 5, 10)) }
  return joined(parts)
}
/** A polished plate let into the face, beaten a little out of true. */
function mirrorPlate(f: Face): Mesh {
  const m: Mesh = { v: [], t: [] }, out = vec(AXIS[f]), u = vec(SIDE[f].u), w = vec(SIDE[f].v), K = 14, R = 0.385, q = new THREE.Vector3(), white = new THREE.Color('#ffffff'), edge = new THREE.Color('#6b5a48')
  for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) {
    let x = (i / K) * 2 - 1, y = (j / K) * 2 - 1; const k = Math.max(Math.abs(x), Math.abs(y)), l = Math.hypot(x, y) || 1, sq = 0.2; x = x * (1 - sq) + ((x / l) * k) * sq; y = y * (1 - sq) + ((y / l) * k) * sq
    q.copy(out).addScaledVector(u, 0.2 * Math.sin(x * 3.1 + 0.6) * Math.cos(y * 2.2) + (k > 0.9 ? x * 0.7 : 0)).addScaledVector(w, 0.2 * Math.sin(y * 3.6 + x) + (k > 0.9 ? y * 0.7 : 0)).normalize()
    const p = onFace(f, x * R, y * R, 0.5 + (k > 0.99 ? -0.004 : 0.008)), c = k > 0.99 ? edge : white; m.v.push([p.x, p.y, p.z, q.x, q.y, q.z, i / K, j / K, c.r, c.g, c.b])
  }
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + 1, c = a + K + 1, d = c + 1; m.t.push([a, b, d], [a, d, c]) }
  return m
}

// ---------- materials ----------
let env: THREE.Texture | null = null
/** What shiny things see: the lamp on the left, jars, a dark cellar. Painted once. */
function cellar(): THREE.Texture {
  if (env) return env
  const c = canvas(512, 256), x = c.getContext('2d')!, sky = x.createLinearGradient(0, 0, 0, 256)
  sky.addColorStop(0, '#5a4348'); sky.addColorStop(0.42, '#3c2530'); sky.addColorStop(0.52, '#6e4028'); sky.addColorStop(1, '#2a1622'); x.fillStyle = sky; x.fillRect(0, 0, 512, 256)
  const glow = (cx: number, cy: number, r: number, colour: string) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, colour); g.addColorStop(1, colour.slice(0, 7) + '00'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2) }
  glow(120, 70, 100, '#ffb648'); glow(120, 70, 42, '#fff2cc'); glow(330, 40, 70, '#a9835c'); glow(400, 96, 26, '#9cc53b'); glow(440, 96, 26, '#9cc53b'); glow(250, 100, 40, '#d0874a')
  x.fillStyle = '#1d1420'; for (const [a, w] of [[200, 9], [290, 12], [480, 20]]) x.fillRect(a, 0, w, 140)
  env = new THREE.CanvasTexture(c); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace; return env
}
const shared = new Map<string, THREE.Material>()
const mat = (key: string, make: () => THREE.Material) => { let m = shared.get(key); if (!m) shared.set(key, (m = make())); return m }
/** Light that comes through the thin edges of soap and ice. */
function glowEdge(m: THREE.MeshStandardMaterial, colour: string, power: number, amount: number, solid: number) {
  m.onBeforeCompile = (s) => {
    s.uniforms.edgeColour = { value: new THREE.Color(colour) }
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 edgeColour;\nvoid main() {').replace('#include <opaque_fragment>', `float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), ${power.toFixed(2)});
      outgoingLight += edgeColour * edge * ${amount.toFixed(2)} * (0.25 + dot(outgoingLight, vec3(0.5)));
      float ink = 1.0 - smoothstep(0.1, 0.5, dot(sampledDiffuseColor.rgb, vec3(0.3333)));
      diffuseColor.a = mix(diffuseColor.a, 1.0, clamp(edge * ${solid.toFixed(2)} + ink, 0.0, 1.0));
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => colour + power + amount + solid
}
function boneMaterial(maps: Maps, skin: Skin): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, roughness: 1, metalness: 0, envMap: cellar(), envMapIntensity: skin.key === 'ice' ? 0.7 : skin.key === 'soap' ? 0.9 : 0.45, normalScale: new THREE.Vector2(1, 1) })
  if (skin.key === 'soap') glowEdge(m, '#ffd9e6', 1.6, 0.8, 0)
  if (skin.key === 'ice') { m.transparent = true; m.opacity = 0.55; m.emissive.set('#5fb4e8'); m.emissiveMap = maps.map; m.emissiveIntensity = 0.5; glowEdge(m, '#d8f3ff', 1.7, 1.5, 0.9) }
  return m
}
function cutMaterial() {
  return mat('cut', () => {
    // Bone, not wood: the file went one way and then the other, and the inside is full of pores.
    const c = canvas(256, 256), x = c.getContext('2d')!, rnd = rng(3); x.fillStyle = '#fff2d4'; x.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 26; i++) { const px = rnd() * 256, py = rnd() * 256, r = 20 + rnd() * 50, q = x.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, alpha(rnd() < 0.5 ? '#e2bd84' : '#fffaf0', 0.24)); q.addColorStop(1, '#fff2d400'); x.fillStyle = q; x.fillRect(px - r, py - r, r * 2, r * 2) }
    for (const [turn, n] of [[0.62, 130], [0.5, 40]]) for (let i = 0; i < n; i++) { const px = rnd() * 256, py = rnd() * 256, l = 12 + rnd() * 60, dx = Math.cos(turn + rnd() * 0.12) * l, dy = Math.sin(turn + rnd() * 0.12) * l; x.strokeStyle = alpha(rnd() < 0.6 ? '#8a5c2c' : '#ffffff', 0.16 + rnd() * 0.34); x.lineWidth = 0.6 + rnd() * 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + dx, py + dy); x.stroke() }
    for (let i = 0; i < 90; i++) { x.fillStyle = alpha('#5d3a1c', 0.25 + rnd() * 0.4); x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 0.8 + rnd() * 1.8, 0.6 + rnd(), rnd() * 3, 0, 7); x.fill() }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping
    return new THREE.MeshStandardMaterial({ map, bumpMap: map, vertexColors: true, bumpScale: 2, roughness: 0.85 })
  })
}
const goldMaterial = () => mat('gold', () => new THREE.MeshStandardMaterial({ color: '#ffc24a', metalness: 1, roughness: 0.24, envMap: cellar(), envMapIntensity: 2.2 }))
const holeMaterial = () => mat('hole', () => new THREE.MeshStandardMaterial({ color: '#2a1712', roughness: 0.95 }))
const metal = (key: string, rough: number, shine: number, amount = 1) => mat(key, () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: amount, roughness: rough, envMap: cellar(), envMapIntensity: shine }))
/** The environment is too blurred to read as a mirror at this size, so the lamp and the dark bars are painted into the silver. */
const mirrorMaterial = () => mat('mirror', () => {
  const c = canvas(128, 128), x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 128, 128)
  for (const [k, colour] of [[0, '#eef3f8'], [0.2, '#c3ccd6'], [0.3, '#4c4452'], [0.42, '#2a2030'], [0.5, '#8d95a3'], [0.56, '#ffffff'], [0.64, '#aab4c0'], [0.8, '#5a5563'], [1, '#d5dce4']] as const) g.addColorStop(k, colour)
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const lamp = x.createRadialGradient(44, 52, 0, 44, 52, 17); lamp.addColorStop(0, '#fff6d8'); lamp.addColorStop(0.35, '#ffb648'); lamp.addColorStop(1, '#ffb64800'); x.setTransform(1, 0.15, -0.35, 1.3, 16, -22); x.fillStyle = lamp; x.fillRect(20, 30, 50, 46)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardMaterial({ map, vertexColors: true, metalness: 0.85, roughness: 0.08, envMap: cellar(), envMapIntensity: 1, emissive: '#cfd8e6', emissiveMap: map, emissiveIntensity: 0.18 })
})
const matt = (key: string, rough: number, both = false) => mat(key, () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, envMap: cellar(), envMapIntensity: 0.4, side: both ? THREE.DoubleSide : THREE.FrontSide }))
const film = (key: string, opacity: number) => mat(key, () => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, envMap: cellar(), envMapIntensity: 2, transparent: true, opacity, depthWrite: false }); return m })

// ---------- sharing ----------
/** Things kept while a die uses them, and a few more in case it comes back. */
class Shelf<T> {
  private things = new Map<string, { it: T; users: number }>()
  private free: (it: T) => void
  private spare: number
  constructor(spare: number, free: (it: T) => void) { this.spare = spare; this.free = free }
  take(key: string, make: () => T): T { const x = this.things.get(key) ?? { it: make(), users: 0 }; x.users++; this.things.delete(key); this.things.set(key, x); return x.it }
  give(key: string) {
    const x = this.things.get(key); if (!x) return
    x.users--; let idle = [...this.things.values()].filter((y) => !y.users).length
    for (const [k, y] of this.things) { if (idle <= this.spare) break; if (!y.users) { this.free(y.it); this.things.delete(k); idle-- } }
  }
}
const bodies = new Shelf<THREE.BufferGeometry>(8, (g) => g.dispose())
const bits = new Shelf<THREE.BufferGeometry>(8, (g) => g.dispose())
const skins = new Shelf<THREE.Material>(4, (m) => { const s = m as THREE.MeshStandardMaterial; s.map?.dispose(); s.normalMap?.dispose(); s.roughnessMap?.dispose(); s.dispose() })

const LOOKS = 3 // fixed: how many different worn bones there are. Each one is a sheet of pictures in the phone's memory
const MELT = [0.62, 0.68, 0.84, 1] // fixed: size of the ice with 0, 1, 2 and 3 hands left

/** Holds the die's body. A melted one is smaller, so it sinks by itself until it touches the table again. */
class Core extends THREE.Group {
  melt = 1
  updateMatrixWorld(force?: boolean) {
    super.updateMatrixWorld(force); if (this.melt === 1) return
    const e = this.matrixWorld.elements, low = (0.5 * (1 - this.melt) * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]))) / this.melt
    e[13] -= low; for (const c of this.children) { c.matrixWorld.multiplyMatrices(this.matrixWorld, c.matrix) }
  }
}

export class DieMesh {
  group = new THREE.Group()
  private core = new Core()
  private his: boolean
  private cell: number
  private made = ''
  private back: (() => void)[] = []
  /** `fine`: twice the detail, for the one die that fills the screen in the workshop. */
  constructor(die: Die, his = false, fine = false) {
    this.his = his; this.cell = his ? 128 : fine ? 512 : 256
    this.group.add(this.core); this.refresh(die)
  }
  refresh(die: Die) {
    const key = JSON.stringify([die.id, die.pips, die.paint, die.file, die.lead, die.part, die.part === 'ice' ? die.hands : 0, die.gold]); if (key === this.made) return
    const old = this.back; this.made = key; this.back = []; this.core.clear()
    const look = (((die.id % LOOKS) + LOOKS) % LOOKS) + (this.his ? LOOKS : 0), skin = skinOf(die, this.his), bare = die.part === 'soap' || die.part === 'egg' || die.part === 'ice' ? die.part : ''
    const shape = `${bare || look}/${die.file.length ? die.file.join('') + ':' + die.pips.join('') + die.paint.join('') : ''}/${die.gold ? 'g' : ''}/${die.part === 'hiccup' ? 'h' : ''}`
    // Green paint is crooked in its own way on each die; plain bone is shared.
    const paint = `${skin.key}/${look}/${this.cell}/${die.pips.join('')}/${die.paint.join('')}/${die.paint.length || die.part === 'seven' ? die.id : ''}/${die.part === 'seven'}`
    const geometry = bodies.take(shape, () => makeBody(die, look)), bone = skins.take(paint, () => boneMaterial(paintMaps(die, skin, look, this.cell), skin)); this.back.push(() => bodies.give(shape), () => skins.give(paint))
    const main = new THREE.Mesh(geometry, [bone, cutMaterial(), goldMaterial(), holeMaterial()]); main.castShadow = main.receiveShadow = true; this.core.add(main)
    const bit = (name: string, make: () => Mesh, material: THREE.Material, shadow = false) => { const m = new THREE.Mesh(bits.take(name, () => { const g = toGeometry([make()]); g.clearGroups(); return g }), material); m.castShadow = shadow; m.receiveShadow = true; this.back.push(() => bits.give(name)); this.core.add(m); return m }
    if (die.lead) bit(`lead${die.lead}/${die.pips[die.lead]}/${die.paint.includes(die.lead) ? die.id : ''}`, () => leadPlug(die), metal('lead', 0.4, 0.8, 0.45))
    if (die.part === 'twin') bit('string', string, matt('string', 0.9), true)
    if (die.part === 'hiccup') bit('springs', springs, metal('brass', 0.28, 1.8), true)
    if (die.part === 'cat') { bit(`fang${ratFace(die)}`, () => fang(die), matt('fang', 0.22), true); bit('fur', fur, matt('fur', 0.95, true), true) }
    if (die.part === 'soap') bit('suds', () => bubbles(false), film('suds', 0.42)).renderOrder = 2
    if (die.part === 'ice') bit('drops', () => bubbles(true), film('drops', 0.5)).renderOrder = 2
    for (const f of FACES) if (die.pips[f] === 0) bit(`mirror${f}`, () => mirrorPlate(f), mirrorMaterial())
    this.core.melt = die.part === 'ice' ? MELT[clampInt(die.hands ?? 3, 0, 3)] : 1; this.core.scale.setScalar((this.his ? 0.7 : 1) * this.core.melt)
    old.forEach((f) => f())
  }
  dispose() { this.back.forEach((f) => f()); this.back = []; this.made = ''; this.core.clear(); this.group.removeFromParent() }
}
