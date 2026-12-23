// The table: old boards, the marks of the people who sat here before, and the leather mat.
import * as THREE from 'three'
import { contact, drawn, geometry, mesh, plank, seeded, tex, wave, wood } from './kit.ts'
export const TOP = -0.045 // fixed: the wood lies a mat's thickness under the dice
const BACK = -4.45, FRONT = 11.2, HALF = 10.6, MAT = { x: 3.62, z0: -3.72, z1: 4.42 } // fixed: past the edge of the page at the sides and the bottom, whatever the screen

function boards() {
  const g = new THREE.Group(), r = seeded(5); let z = BACK, i = 0
  while (z < FRONT) { const w = 1.45 + r() * 0.75, b = mesh(plank(HALF * 2 + r() * 0.5, 0.55, w - 0.035, { seed: 20 + i, seg: 44, wear: 0.05, bend: 0.012, shade: 0.98 }), wood('#b07a55')); b.position.set((r() - 0.5) * 0.3, TOP - 0.275 - r() * 0.018, z + w / 2); b.castShadow = false; g.add(b); z += w; i++ }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 - 0.4, FRONT - BACK - 0.2), new THREE.MeshBasicMaterial({ color: '#120a12' })); under.rotation.x = -Math.PI / 2; under.position.set(0, TOP - 0.3, (BACK + FRONT) / 2); g.add(under)
  return g
}

// ---------- knives, glasses and boredom ----------
const CELL = 512 // fixed: side of one drawing in the sheet, in pixels
type Cell = 0 | 1 | 2 | 3 // rings, cuts, a tally with a rat, a spill
const sheet = () => drawn(CELL * 2, CELL * 2, (g) => {
  const r = seeded(11), at = (c: Cell, draw: () => void) => { g.save(); g.beginPath(); g.rect((c % 2) * CELL, (c >> 1) * CELL, CELL, CELL); g.clip(); g.translate((c % 2) * CELL, (c >> 1) * CELL); draw(); g.restore() }
  g.lineCap = 'round'; g.lineJoin = 'round'
  // A cut is a dark line with a pale lip on the side the lamp catches.
  const cut = (p: [number, number][], w: number) => { for (const [o, c, k] of [[w * 0.7, 'rgba(226,160,104,.5)', 0.6], [0, 'rgba(18,8,10,.88)', 1]] as const) { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x + o, y + o) : g.moveTo(x + o, y + o))); g.stroke() } }
  at(0, () => { for (const [x, y, R, a] of [[210, 230, 150, 0.5], [300, 300, 146, 0.34]]) for (let i = 0; i < 90; i++) { const s = r() * 6.3, k = 0.5 + 0.5 * Math.sin(s * 1.5 + x); g.strokeStyle = `rgba(24,8,8,${a * 0.22 * (0.25 + k)})`; g.lineWidth = 2 + r() * 10; g.beginPath(); g.arc(x, y, R + (r() - 0.5) * 11, s, s + 0.5 + r()); g.stroke() } })
  at(1, () => { for (let i = 0; i < 15; i++) { const x = 60 + r() * 390, y = 60 + r() * 390, a = -0.5 + (r() - 0.5) * 0.9 + (r() < 0.2 ? 1.4 : 0), l = 30 + r() * 150; cut([[x, y], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 5], [Math.min(500, x + Math.cos(a) * l), y + Math.sin(a) * l]], 1.6 + r() * 3.4) } })
  at(2, () => {
    for (let k = 0; k < 3; k++) { for (let i = 0; i < 4; i++) { const x = 60 + k * 140 + i * 24; cut([[x + r() * 6, 60 + r() * 12], [x + (r() - 0.5) * 10, 160 + r() * 14]], 5) } if (k < 2) cut([[46 + k * 140, 142], [150 + k * 140, 78]], 5) }
    const o = (x: number, y: number) => [x + 90, y + 210] as [number, number]; cut([o(40, 150), o(60, 100), o(120, 70), o(190, 76), o(240, 110), o(296, 138), o(250, 158), o(150, 164), o(40, 150)], 5); cut([o(228, 96), o(222, 66), o(250, 62), o(252, 104)], 4); cut([o(262, 122), o(265, 124)], 7); cut([o(296, 138), o(340, 122)], 2.5); cut([o(296, 140), o(342, 146)], 2.5); cut([o(40, 150), o(-6, 160), o(-30, 200), o(20, 226), o(70, 214)], 4); cut([o(90, 162), o(84, 184)], 4); cut([o(212, 162), o(216, 184)], 4)
  })
  at(3, () => { for (let i = 0; i < 60; i++) { const a = r() * 6.3, d = r() * 120, x = 256 + Math.cos(a) * d * 1.4, y = 256 + Math.sin(a) * d, s = 20 + r() * 80, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(20,8,12,.11)'); q.addColorStop(0.8, 'rgba(20,8,12,.09)'); q.addColorStop(1, 'rgba(20,8,12,0)'); g.fillStyle = q; g.fillRect(0, 0, CELL, CELL) } })
})
function marks() {
  const list: [Cell, number, number, number, number][] = [ // which, x, z, size, turn
    [0, -5.9, 1.9, 2.6, 0], [0, 5.4, -1.5, 2.5, 2], [0, 2.1, 6.1, 2.3, 1.1], [0, 7.7, 2.4, 2.4, 4], [1, -1.7, 5.9, 3, 0.2], [1, 5.6, 1.4, 3.2, 1.5], [1, -6.6, -1.9, 3, 0.6], [1, 1.2, 8.2, 3.2, 2.6], [1, 8.4, -2.4, 3, 0], [2, -5.6, 4.6, 2.5, 0.14], [2, -1.9, 7.75, 1.7, -0.1], [3, 6.2, 3.6, 5, 1], [3, -3.4, 6.8, 5, 0], [3, -7.6, 0.2, 5, 2], [3, 2.6, 9, 5, 2]]
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  list.forEach(([c, x, z, s, a], i) => { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = (u - 0.5) * s, q = (v - 0.5) * s; pos.push(x + p * Math.cos(a) - q * Math.sin(a), 0, z + p * Math.sin(a) + q * Math.cos(a)); uv.push(((c % 2) + 0.01 + u * 0.98) / 2, 1 - ((c >> 1) + 0.01 + v * 0.98) / 2) } const k = i * 4; idx.push(k, k + 2, k + 1, k, k + 3, k + 2) })
  const m = new THREE.Mesh(geometry(pos, idx, uv), new THREE.MeshStandardMaterial({ map: sheet(), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.y = TOP + 0.022; m.receiveShadow = true; return m
}

// ---------- the mat ----------
/** Flat under the dice, curling up where nothing rests on it any more. */
function lie(u: number, v: number, p: THREE.Vector3) {
  const x = (u * 2 - 1) * MAT.x, z = MAT.z0 + (MAT.z1 - MAT.z0) * v, rim = (k: number) => Math.max(0, 1 - Math.min(k, 1 - k) / 0.08)
  const near = THREE.MathUtils.smoothstep(z, 3.62, MAT.z1) ** 1.6, corner = Math.max(0, Math.abs(x) - 2.2) / 1.4
  const y = near * (0.07 + 0.09 * Math.max(0, wave(x * 0.9, 4)) + corner ** 2 * (x > 0 ? 0.34 : 0.16)) + THREE.MathUtils.smoothstep(-z, 2.9, 3.72) * corner ** 2 * 0.12
  return p.set(x + rim(u) * wave(z * 1.1, 1) * 0.07 * Math.sign(x) + (z * -0.012), y, z + rim(v) * wave(x * 1.2, 2) * 0.09 - near * corner * 0.12)
}
function leather() {
  const rows = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [], p = new THREE.Vector3()
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= rows; i++) { const v = 1 - (1 - j / rows) ** 1.35; lie(i / rows, v, p); pos.push(p.x, p.y, p.z); uv.push(i / rows, 1 - v) } // closer rows at the near edge, where it curls
  for (let j = 0; j < rows; j++) for (let i = 0; i < rows; i++) { const a = j * (rows + 1) + i; idx.push(a, a + rows + 1, a + 1, a + 1, a + rows + 1, a + rows + 2) }
  const top = mesh(geometry(pos, idx, uv), new THREE.MeshStandardMaterial({ map: tex('mat_col'), normalMap: tex('mat_nor'), normalScale: new THREE.Vector2(0.9, 0.9), color: '#ffffff', roughness: 0.68 })); top.castShadow = false
  const side: number[] = [], si: number[] = [], M = 200 // the cut edge of the hide, thick enough to catch the light
  for (let k = 0; k <= M; k++) { const s = (k / M) * 4, f = s % 1, e = Math.min(3, Math.floor(s)); const [u, v] = k === M ? [0, 0] : e === 0 ? [f, 0] : e === 1 ? [1, f] : e === 2 ? [1 - f, 1] : [0, 1 - f]; lie(u, v, p); side.push(p.x, p.y, p.z, p.x, p.y - 0.05, p.z) }
  for (let k = 0; k < M; k++) { const a = k * 2; si.push(a, a + 2, a + 1, a + 2, a + 3, a + 1) }
  const edge = new THREE.Mesh(geometry(side, si), new THREE.MeshStandardMaterial({ color: '#8d5a48', roughness: 0.8, side: THREE.DoubleSide }))
  const g = new THREE.Group(); g.add(top, edge); return g
}
const halo = () => { // the wood is darker all round the mat
  const t = drawn(256, 256, (g) => { g.filter = 'blur(9px)'; g.fillStyle = '#fff'; g.fillRect(22, 22, 212, 212) }), m = new THREE.Mesh(new THREE.PlaneGeometry(MAT.x * 2 * 1.16, (MAT.z1 - MAT.z0) * 1.16), new THREE.MeshBasicMaterial({ map: t, color: '#0f0710', transparent: true, opacity: 0.8, depthWrite: false }))
  m.rotation.x = -Math.PI / 2; m.position.set(0, TOP + 0.02, (MAT.z0 + MAT.z1) / 2 + 0.04); return m
}
/** Where the painted arms touch the table: wide and faint, then narrow and dark. */
function arms() {
  const g = new THREE.Group(); for (const [x, z, w, d, k] of [[0, -3.5, 10.4, 2.1, 0.75], [-2.3, -3.62, 4.6, 1.05, 0.8], [2.3, -3.62, 4.6, 1.05, 0.8], [0, -3.6, 3.6, 0.8, 0.7]]) { const s = contact(w, d, k); s.position.x = x; s.position.z = z; g.add(s) } return g
}
export function createTable() { const g = new THREE.Group(); g.add(boards(), marks(), halo(), leather(), arms()); return g }
