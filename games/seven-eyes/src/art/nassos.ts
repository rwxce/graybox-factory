// The man of the noses: his calendar, his poster, a sneeze, and what goes past the window at the wrong moment.
import { def } from './sprites.ts'
import { at, ball, box, dark, light, line, part } from './joguines.ts'

const num = (t: string, x: number, y: number, s: number, c = '#2a1a16') => `<text x="${x}" y="${y}" font-family="Georgia, serif" font-weight="900" font-size="${s}" text-anchor="middle" fill="${c}">${t}</text>`
const nose = (x: number, y: number, k: number) => at(x, y, k, part('M-10 -60Q12 -70 16 -20Q46 -6 40 22Q22 44 -8 34Q-36 40 -38 12Q-34 -10 -16 -18Z', '#d98f68') + line('M-24 20q8 -8 16 0M10 22q8 -8 16 0', '#7a3f2a', 5))
const leaf = (x: number, y: number, w: number, h: number, t: string, rot = 0) => `<g transform="rotate(${rot} ${x + w / 2} ${y})">` + part(box(x, y, w, h, 3), '#f3e6c6', 0.6) + part(box(x, y, w, h * 0.2, 3), '#7a4a62') + num(t, x + w / 2, y + h * 0.78, h * 0.56) + '</g>'

/** Hangs from his neck. 1: a single leaf left; solt: it holds on by a corner; ple: the whole year, thick as a brick. */
const calendar = (s: string) => {
  const strap = line('M36 40Q44 -40 60 -74M144 40Q136 -40 120 -74', '#6b4a2c', 7), board = part(box(12, 28, 156, 174, 8), '#8a5a34') + part(box(20, 36, 140, 26, 4), '#5a3a26')
  if (s === 'ple') { let edge = ''; for (let i = 9; i >= 0; i--) edge += part(box(18 + i * 1.4, 52 + i * 3.4, 140, 118, 3), i % 2 ? '#e2d2ac' : '#f6ecd2', 0.8); return strap + board + edge + part(box(18, 50, 140, 24, 3), '#7a4a62') + num('1', 88, 156, 86) + line('M40 46V60M66 46V60M110 46V60M136 46V60', '#c99a3a', 6) }
  // What is left of the other leaves: a comb of torn paper.
  const torn = part('M22 58L30 74L38 64L46 78L56 66L66 76L76 64L88 80L98 66L108 76L118 64L128 78L138 66L148 74L158 60V50H22Z', '#efe0ba')
  return strap + board + torn + (s === 'solt' ? leaf(54, 78, 88, 104, '31', -32) : leaf(36, 60, 108, 132, '31')) + line('M40 44V58M66 44V58M110 44V58M136 44V58', '#c99a3a', 6)
}
/** Somebody who faces left is a mirror image: an m at the end keeps the figures the right way round. It hangs low, so the nose can be seen. */
def('nas_cal', { w: 1.8, h: 2.9, draw: (s) => { const m = s.endsWith('m'); return at(m ? 180 : 0, 82, 1, `<g transform="scale(${m ? -1 : 1} 1)">${calendar(m ? s.slice(0, -1) : s)}</g>`) } })
const small = () => part(box(10, 10, 96, 118, 5), '#8a5a34') + [4, 2, 0].map((i) => part(box(16 + i, 22 + i * 2, 82, 96, 3), i ? '#e2d2ac' : '#f6ecd2')).join('') + part(box(16, 20, 82, 20, 3), '#7a4a62') + num('1', 57, 104, 66)
/** c: the arm lies flat and the calendar stands up; m: mirrored, as above. */
def('nas_calpetit', { w: 1.4, h: 1.4, draw: (s) => { const m = s.endsWith('m') ? -1 : 1, inner = `<g transform="translate(${m < 0 ? 128 : 12} 2) scale(${m} 1)">${small()}</g>`; return s.startsWith('c') ? `<g transform="rotate(90 70 70)">${inner}</g>` : s.startsWith('d') ? `<g transform="rotate(180 70 70)">${inner}</g>` : inner } })
/** Two leaves, two noses. One leaf, one nose. In the other version it is only an advertisement. */
def('nas_cartell', { w: 3.4, h: 3.9, draw: (s) => {
  const sheet = part('M10 16L326 6L332 378L16 386Z', '#ead7aa') + `<circle cx="28" cy="26" r="6" fill="#6b4a2c"/><circle cx="314" cy="20" r="6" fill="#6b4a2c"/>`
  if (s === 'venda') return sheet + at(56, 34, 1.25, part(box(10, 10, 156, 156, 5), '#8a5a34') + [6, 4, 2, 0].map((i) => part(box(18 + i, 26 + i * 2, 134, 126, 3), i % 4 ? '#e2d2ac' : '#f6ecd2')).join('') + part(box(18, 24, 134, 26, 3), '#7a4a62') + num('1', 86, 134, 92)) + [92, 168, 244].map((x) => part(ball(x, 312, 34), '#c99a3a') + part(ball(x, 312, 24), '#e2b85a')).join('') + num('3', 92, 326, 40, '#6b4a1c') + num('3', 168, 326, 40, '#6b4a1c') + num('3', 244, 326, 40, '#6b4a1c')
  const eq = (y: number) => line(`M166 ${y}H198M166 ${y + 15}H198`, '#5a3a26', 8)
  return sheet + leaf(28, 34, 64, 80, '30', -5) + leaf(92, 38, 64, 80, '31', 4) + eq(72) + nose(238, 82, 0.72) + nose(292, 86, 0.72) + line('M36 150H306', '#8a5a34', 4, 0.5) + leaf(52, 182, 104, 134, '31', -2) + eq(246) + nose(256, 262, 1.35) + line('M202 340Q250 364 310 336', '#8a5a34', 6, 0.7)
} })
/** A New Year paper cone, worn on top of whatever was already there: the drawing is at the top of its box. */
const cone = () => part('M12 116L62 8L112 116Q62 134 12 116Z', '#4a6fa5') + part('M22 94L32 74Q62 88 92 72L102 92Q62 112 22 94Z', '#e2b53b') + part('M42 52L51 34Q62 42 73 34L82 52Q62 64 42 52Z', '#e2b53b') + part(ball(62, 10, 12, 10), '#8a5f7c') + part('M6 112Q62 134 118 112L116 126Q62 146 8 126Z', '#8a5f7c')
def('nas_con', { w: 1.24, h: 1.45, draw: () => cone() })
def('nas_con_cap', { w: 1.24, h: 2.7, draw: () => cone() })
def('nas_gorra', { w: 2.1, h: 0.95, draw: () => part('M22 60Q24 10 104 8Q186 10 188 60Q104 80 22 60Z', '#6d5f45') + part('M12 58Q104 40 198 58Q204 82 168 82Q104 66 42 82Q6 82 12 58Z', '#574a36') + part(ball(104, 10, 9, 6), '#574a36') + line('M66 14Q56 36 58 58M142 14Q152 36 150 58', '#3a3024', 4, 0.6) })
def('nas_atxim', { w: 3.6, h: 2.8, draw: () => part('M20 146Q70 128 74 96Q40 74 92 74Q90 26 140 52Q180 4 206 54Q262 22 262 78Q330 74 304 122Q352 156 298 172Q312 232 250 212Q222 268 188 224Q132 258 126 208Q72 220 88 178Q50 176 20 146Z', '#dfe6e2', 0.7) + line('M108 120Q140 104 168 118M182 90Q216 78 238 100M160 164Q200 152 236 170M118 168L134 162', '#8fa3a8', 6, 0.7) + [[40, 70, 9], [330, 60, 11], [334, 216, 8], [60, 236, 10]].map(([x, y, r]) => part(ball(x, y, r), '#dfe6e2')).join('') })
/** The window at home. pas1, pas2: he goes past, waving. ven1, ven2: he goes past, selling. */
def('nas_finestra', { w: 3.9, h: 4.3, draw: (s) => {
  const man = (x: number, arm: boolean, sells: boolean) => part(`M${x - 62} 372Q${x - 64} 262 ${x} 252Q${x + 64} 262 ${x + 62} 372Z`, '#5f4634') + part(`M${x - 42} 262Q${x} 240 ${x + 42} 262Q${x + 34} 284 ${x} 284Q${x - 34} 284 ${x - 42} 262Z`, '#c9932a') + part(`M${x - 50} 214Q${x - 66} 176 ${x - 44} 150L${x + 44} 150Q${x + 66} 176 ${x + 50} 214Q${x} 232 ${x - 50} 214Z`, '#b9b3aa')
    + part(`M${x - 34} 148H${x + 34}Q${x + 42} 220 ${x + 24} 248Q${x} 262 ${x - 24} 248Q${x - 42} 220 ${x - 34} 148Z`, '#dba27c') + part(`M${x - 62} 146Q${x} 120 ${x + 62} 146Q${x} 166 ${x - 62} 146Z`, '#4a3020') + part(`M${x - 34} 140Q${x - 32} 104 ${x} 104Q${x + 32} 104 ${x + 34} 140Z`, '#5a3a26')
    + part(`M${x - 6} 164Q${x + 4} 158 ${x + 9} 176Q${x + 24} 214 ${x + 20} 226Q${x} 246 ${x - 20} 226Q${x - 20} 204 ${x - 6} 164Z`, '#d9835c') + `<circle cx="${x - 19}" cy="180" r="8" fill="#fbf3df"/><circle cx="${x + 21}" cy="180" r="8" fill="#fbf3df"/><circle cx="${x - 16}" cy="181" r="4" fill="#2a1a16"/><circle cx="${x + 24}" cy="181" r="4" fill="#2a1a16"/>` + line(`M${x - 14} 244Q${x} 254 ${x + 16} 242`, '#5a2a22', 5)
    + (arm ? line(`M${x + 48} 292Q${x + 96} 280 ${x + 86} 214`, '#5f4634', 26) + part(ball(x + 86, 202, 15, 18), '#dba27c') : '') + (sells ? at(x + 34, arm ? 116 : 250, 0.62, part(box(10, 10, 96, 118, 5), '#8a5a34') + part(box(16, 22, 82, 96, 3), '#f6ecd2') + part(box(16, 20, 82, 20, 3), '#7a4a62') + num('1', 57, 104, 66)) : '')
  const x = s.endsWith('1') ? 118 : 206, who = s ? `<g clip-path="url(#nasw)">${man(x, s.endsWith('2'), s.startsWith('ven'))}</g>` : ''
  let snow = ''; for (let i = 0; i < 26; i++) snow += `<circle cx="${50 + (i * 83) % 290}" cy="${50 + (i * 59) % 310}" r="${2 + (i % 3)}" fill="#e6ebf2" fill-opacity=".85"/>`
  const c = '#cbb88e'
  return `<defs><clipPath id="nasw"><path d="M44 40H346V376H44Z"/></clipPath></defs>` + part(box(20, 16, 350, 384, 6), dark(c, 0.15)) + part(box(44, 40, 302, 336, 2), '#33456f', 0.4) + part('M44 330Q130 296 210 322Q290 304 346 326V376H44Z', '#c6d2e2') + who + snow
    + line('M195 40V120', c, 13) + line('M44 100H346', c, 12) + part('M20 16H370V40H20Z', c) + part(box(18, 16, 28, 384, 4), c) + part(box(344, 16, 28, 384, 4), c) + part(box(6, 376, 378, 36, 6), light(c, 0.2))
} })
/** The stall: a crate of whole years. */
def('nas_caixa', { w: 3.2, h: 2.1, draw: () => [0, 1, 2, 3].map((i) => at(24 + i * 66, 8 + (i % 2) * 16, 0.92, part(box(10, 10, 86, 118, 5), '#8a5a34') + part(box(16, 22, 74, 96, 3), '#f6ecd2') + part(box(16, 20, 74, 20, 3), ['#7a4a62', '#4f7a5c', '#4a6fa5', '#c9932a'][i]) + num('1', 53, 100, 60), i * 5 - 7)).join('') + part(box(10, 96, 300, 106, 6), '#a9713f') + line('M14 132H306M14 168H306', '#5a3a26', 5, 0.5) + part(box(10, 92, 22, 112, 4), '#8a5a34') + part(box(288, 92, 22, 112, 4), '#8a5a34') + [92, 160, 228].map((x) => part(ball(x, 150, 21), '#c99a3a') + num('3', x, 164, 34, '#6b4a1c')).join('') })
def('nas_moneda', { w: 0.62, h: 0.62, draw: () => part(ball(31, 31, 24), '#c99a3a') + part(ball(31, 31, 16), '#e2b85a') })
