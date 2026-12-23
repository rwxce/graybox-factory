// The nativity scene, the fridge and Botifarra, a cat with style. The sheep case borrows the nativity.
import { def } from './sprites.ts'

const ink = '#2a1a16'
let n = 0
/** The marks of the brush: short, along the piece, some lighter and some darker than its colour. */
function grain(d: string): string {
  const p = [...d.matchAll(/[MLQCST]([^A-Za-z]+)/g)].flatMap((m) => m[1].trim().split(/[ ,]+/).map(Number)), xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2)
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, tall = h > w * 0.7, long = Math.min(24, Math.max(7, (tall ? h : w) * 0.24)), many = Math.round(Math.min(110, Math.max(10, (w * h) / 75)))
  const r = (i: number) => { const v = Math.sin((i + 1) * 57.3 + w * 1.7 + h) * 9301.7; return v - Math.floor(v) }
  let dark = '', light = ''
  for (let i = 0; i < many; i++) { const x = x0 + r(i * 3) * w, y = y0 + r(i * 3 + 1) * h, lean = (r(i * 3 + 2) - 0.5) * 7, m = `M${x.toFixed(1)} ${y.toFixed(1)}` + (tall ? `q${lean.toFixed(1)} ${(long / 2).toFixed(1)} ${(lean * 0.4).toFixed(1)} ${long.toFixed(1)}` : `q${(long / 2).toFixed(1)} ${lean.toFixed(1)} ${long.toFixed(1)} ${(lean * 0.4).toFixed(1)}`); if (i % 5 < 3) dark += m; else light += m }
  const s = Math.max(1.8, Math.min(4, long * 0.14)); return `<path d="${dark}" fill="none" stroke="#2a1030" stroke-opacity=".17" stroke-width="${s}" stroke-linecap="round"/><path d="${light}" fill="none" stroke="#fff3d0" stroke-opacity=".26" stroke-width="${s}" stroke-linecap="round"/>`
}
/** One piece of painted card: its colour, a lighter top left, a darker bottom right, and whatever is painted on it. */
export function piece(d: string, fill: string, inner = '', w = 14) {
  const id = `p${n++}`
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">${grain(d)}${inner}<path d="${d}" fill="none" stroke="#2a1030" stroke-opacity=".3" stroke-width="${w}" transform="translate(${-w * 0.3} ${-w * 0.45})"/><path d="${d}" fill="none" stroke="#fff0c8" stroke-opacity=".3" stroke-width="${w * 0.7}" transform="translate(${w * 0.35} ${w * 0.5})"/></g>`
}
export const line = (d: string, c: string, w: number, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`
export const oval = (x: number, y: number, rx: number, ry: number, c: string, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" fill-opacity="${o}"/>`
const move = (x: number, y: number, s: string, r = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${s}</g>`

// ---- Sausages: three kinds, because a string with only one kind is a sad string.
const MEAT = [['#6d3d34', '#96594a', '#c88a72'], ['#a98468', '#d3b192', '#f0dcc0'], ['#35232a', '#57404a', '#8b7079']] as const
export function links(p: readonly (readonly [number, number])[], w = 24, from = 0) {
  let s = ''
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b] = p[i], [c, d] = p[i + 1], [dark, mid, light] = MEAT[(i + from) % 3], l = Math.hypot(c - a, d - b) || 1, ux = (c - a) / l, uy = (d - b) / l, r = w * 0.52, side = i % 2 ? 1 : -1
    const x1 = a + ux * r, y1 = b + uy * r, x2 = c - ux * r, y2 = d - uy * r, qx = (x1 + x2) / 2 + uy * w * 0.22 * side, qy = (y1 + y2) / 2 - ux * w * 0.22 * side, q = `M${x1} ${y1}Q${qx} ${qy} ${x2} ${y2}`
    s += line(q, dark, w) + `<g transform="translate(0 ${-w * 0.09})">${line(q, mid, w * 0.68)}</g><g transform="translate(${-w * 0.05} ${-w * 0.24})">${line(q, light, w * 0.16, 0.85)}</g>` + oval(a, b, w * 0.17, w * 0.17, '#efe0c0')
  }
  return s
}

// ---- Botifarra is painted: assets/props/gatcat@<pose>.webp, cut from art/raw/cat.png
def('gatcat', { w: 3, h: 2.6, draw: () => '', painted: (s) => s || 'sit' })
def('gatcoixi', { w: 3.8, h: 0.95, draw: () => [[20, 34], [360, 34], [26, 80], [354, 80]].map(([x, y], i) => line(`M${x} ${y}q${i % 2 ? 12 : -12} 2 ${i % 2 ? 14 : -14} 12`, '#d9a63c', 6)).join('') + piece('M22 34Q30 16 70 24Q110 34 150 46Q190 58 236 44Q290 24 320 22Q356 18 360 36Q350 58 356 80Q340 92 300 86Q190 92 80 88Q36 94 24 80Q34 56 22 34Z', '#8d5c7c', line('M24 58Q100 74 190 74Q290 74 356 56', '#5d3a54', 4, 0.7) + line('M120 38Q150 62 190 62Q236 60 262 36', '#4f3048', 6, 0.55) + line('M52 30l12 10M78 28l8 12M312 26l-8 12M338 26l-10 12M70 82l6-10M150 86l2-10M240 86l-2-10M318 84l-6-10', '#d2a9be', 3.5, 0.7) + line('M170 52l10-6M184 56l12-4M204 54l8-7M160 56l6-8', '#c9a070', 2.5)) })
def('gatristra', { w: 3.5, h: 0.75, draw: (s) => links(s === 'b' ? [[10, 40], [66, 56], [122, 40], [180, 56], [238, 42], [292, 54], [342, 26]] : [[10, 56], [66, 40], [122, 57], [180, 42], [238, 56], [292, 40], [342, 20]], 26) })
def('gatcua', { w: 3.6, h: 2.9, draw: (s) => links(s === 'b' ? [[10, 262], [64, 272], [122, 260], [178, 272], [232, 250], [266, 204], [292, 152], [318, 98], [346, 46]] : [[10, 274], [64, 260], [122, 273], [178, 258], [230, 244], [258, 196], [288, 148], [320, 98], [346, 46]], 27) })
def('gatscarf', { w: 2.1, h: 1.7, draw: () => links([[14, 30], [66, 62], [138, 64], [196, 28]], 29) + links([[22, 58], [76, 94], [138, 92], [190, 56]], 28, 1) + links([[150, 84], [168, 124], [160, 164]], 27, 2) })

// ---- The kitchen
const food = (string: boolean) => `<rect x="126" y="54" width="248" height="470" rx="16" fill="#ffe9a8"/><rect x="126" y="54" width="248" height="60" rx="16" fill="#fff6d0"/>` + [190, 300, 410].map((y) => `<rect x="126" y="${y}" width="248" height="9" fill="#c9a870"/><rect x="126" y="${y + 9}" width="248" height="16" fill="#b98f4a" fill-opacity=".25"/>`).join('')
  + piece('M146 188L158 128H196L206 188Z', '#efe6d2', line('M150 160H204', '#4a6fa5', 8)) + piece('M222 188Q226 140 264 146Q300 138 304 188Z', '#e0b04a', oval(250, 166, 9, 7, '#a9782a') + oval(278, 172, 7, 6, '#a9782a')) + piece('M318 188V136Q336 118 354 136V188Z', '#7d9a6a')
  + [150, 182, 214].map((x) => piece(`M${x} 298Q${x - 6} 262 ${x + 14} 256Q${x + 34} 262 ${x + 28} 298Z`, '#ead6b8', '', 8)).join('') + piece('M262 298Q256 246 312 250Q360 250 356 298Z', '#c98a5a', line('M282 256l10 40M312 252v44M338 256l-8 40', '#8a5230', 5))
  + piece('M148 408Q150 366 196 368Q236 366 238 408Z', '#5f8a5a', line('M170 372q10 18 0 34M200 370q10 18 0 36', '#3f6a40', 6)) + (string ? links([[262, 316], [278, 358], [304, 390], [332, 358], [350, 316]], 25) + links([[250, 316], [262, 380], [300, 402], [344, 384], [362, 330]], 22, 1): '')
  + piece('M140 522V440H360V522Z', '#cfe0d4', line('M210 470H290', '#7d9a8a', 9)) + (string ? '' : links([[196, 432], [236, 430]], 20, 2))
def('gatnevera', { w: 5, h: 5.9, draw: (s) => {
  const mint = '#8fb3a2', body = piece('M104 40Q104 12 140 12H360Q396 12 396 40V560H104Z', mint, line('M120 40V540', '#fff0c8', 10, 0.4) + line('M380 60V540', '#3f5f56', 16, 0.35), 22) + `<path d="M130 556V584H158V556ZM342 556V584H370V556Z" fill="#4a3a34"/>`
  if (s === 'tancada' || !s) return body + line('M108 178H392', '#3f5f56', 6, 0.6) + piece('M128 98H146V160H128ZM128 204H146V300H128Z', '#efe6d2', '', 6) + piece('M300 62H362V104H300Z', '#efe0c0', line('M312 78q10 -10 20 0t20 0M314 94h30', '#7d5470', 4), 5) + oval(312, 230, 13, 13, '#c9983a') + piece('M250 210L292 206L296 258L254 262Z', '#f1e6cc', oval(273, 228, 9, 9, '#a08a70') + line('M264 250q10 -14 18 0', '#a08a70', 7), 4)
  return body + food(s === 'oberta') + piece('M128 40L20 74Q8 78 8 96V552Q8 570 24 566L128 528Z', '#7fa392', line('M26 100L112 74M26 300L112 292M26 430L112 416', '#efe6d2', 12, 0.8) + [44, 74, 98].map((x) => oval(x, 278, 9, 16, '#ead6b8')).join('') + piece('M34 420V356L50 340L64 356V418Z', '#f4ecd8', '', 6), 14)
} })
def('gatratoli', { w: 1.9, h: 1.35, draw: (s) => {
  const glam = s === 'glam', b = s === 'b'
  return line(b ? 'M52 104Q14 112 18 78Q20 60 8 56' : 'M52 104Q18 118 10 88Q6 70 18 62', '#b98a86', 6) + piece('M42 124C30 84 66 60 104 68C132 74 138 104 130 126Z', '#8d7f86', line('M62 80q8 6 6 16M84 72q8 6 6 16', '#6b5e68', 4))
    + [[62, b ? -4 : 5], [112, b ? 5 : -4]].map(([x, d]) => oval(x + d, 126, 12, 6, '#d9a89c')).join('')
    + move(128, 64, piece('M-34 6C-36 -22 -10 -32 10 -22C28 -14 40 6 42 14C30 30 -28 34 -34 6Z', '#9a8c94', '', 9) + oval(-16, -24, 17, 17, '#8d7f86') + oval(-16, -23, 10, 10, '#d9a89c') + oval(42, 12, 6, 5, '#5a3a4a') + (glam ? line('M8 -4Q16 4 24 -4', ink, 4) : oval(15, -3, 5, 6, ink) + oval(17, -5, 1.8, 2, '#fff')) + line('M34 18L54 26M32 22L46 34', '#fbf0d6', 2), glam ? -16 : 0)
    + links([[92, 82], [150, 100]], 24, 0) + links([[96, 84], [70, 104]], 13, 1)
} })

// ---- Bethlehem, on a low table
const tuft = (x: number, y: number, c: string) => line(`M${x} ${y}q-6 -10 -10 -12M${x} ${y}q0 -12 2 -18M${x} ${y}q6 -10 11 -11`, c, 5)
def('gatpessebre', { w: 10, h: 1.6, draw: () => `<path d="M70 80V154M930 80V154M330 80V150M670 80V150" stroke="#5c3d26" stroke-width="30"/>`
  + piece('M22 46H978L968 128Q930 146 890 126T810 128T730 126T650 128T570 126T490 128T410 126T330 128T250 126T170 128T90 126Q50 146 30 126Z', '#ead9b8', line('M30 108Q500 122 970 108', '#7d5470', 7) + Array.from({ length: 23 }, (_, i) => `<path d="M${50 + i * 40} 78q10 10 0 20q-10 -10 0 -20z" fill="#5b8a72"/>`).join('') + line('M150 50l-8 70M330 50l6 70M520 50l-6 70M700 50l8 70M880 50l-4 70', '#b9a27c', 7, 0.7))
  + piece('M14 54Q8 30 40 30Q70 14 110 26Q160 10 210 28Q260 16 300 28L470 32Q520 14 560 28Q620 12 680 28Q740 14 790 26Q850 12 900 28Q960 18 986 40Q994 58 970 60Q500 72 30 62Z', '#64803f', Array.from({ length: 60 }, (_, i) => line(`M${20 + i * 16} ${34 + (i * 7) % 22}q6 -9 12 0`, i % 3 ? '#8fa858' : '#40592c', 5)).join(''), 10)
  + piece('M296 34Q330 26 350 36T404 34T470 36L480 60Q380 70 290 60Z', '#a9c2cc', line('M306 44q20 -8 40 0t40 0t40 0t40 0M316 54q20 -6 40 0t40 0t40 0', '#f4f6ea', 4), 6)
  + [30, 128, 236, 540, 636, 742, 850, 960].map((x, i) => tuft(x, 34, i % 2 ? '#8fa858' : '#4c6a34')).join('') })
const house = (x: number, y: number, k: number, c: string) => move(x, y, piece('M0 0V-40L26 -62L52 -40V0Z', c, `<rect x="10" y="-32" width="13" height="14" fill="#f3c65a"/><rect x="31" y="-26" width="12" height="26" fill="#5a3a2a"/>`, 6) + line('M-6 -38L26 -66L58 -38', '#8a4f36', 9), 0, k)
def('gatmuntanyes', { w: 9.2, h: 2.1, draw: () => piece('M10 200Q20 120 90 110Q130 30 210 60Q250 90 300 84Q360 20 440 40Q520 14 580 70Q640 90 690 60Q760 10 820 76Q900 100 910 200Z', '#8a6a48', line('M90 112q40 30 30 80M210 62q-20 60 20 130M440 42q-40 60 -10 150M580 72q20 50 0 120M700 60q-20 60 10 130M820 78q-30 40 0 110', '#5f452e', 9, 0.7) + line('M120 100q40 -40 80 -36M380 60q30 -20 60 -16M720 56q30 -26 60 -10', '#c9a06c', 9, 0.7) + oval(160, 206, 130, 26, '#64803f') + oval(520, 208, 170, 24, '#64803f') + oval(820, 206, 110, 28, '#64803f'), 22)
  + house(112, 104, 0.8, '#e6d3ae') + house(180, 74, 0.7, '#d9c29a') + house(560, 78, 0.9, '#e6d3ae') + house(720, 64, 0.75, '#dcc6a0') + house(782, 82, 0.95, '#e9d8b6') })
const halo = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#e2b54a" stroke-width="5"/>`
const doll = (x: number, y: number, robe: string, veil: string, k = 1) => move(x, y, piece('M-30 0Q-32 -44 -16 -60Q0 -68 16 -60Q32 -44 30 0Q0 6 -30 0Z', robe, line('M-16 -40Q-22 -16 -18 0M16 -40Q22 -16 18 0M0 -22Q2 -10 0 0', '#1c1226', 3.5, 0.35) + line('M-22 -36Q-26 -16 -24 -2', '#ffffff', 3, 0.25), 8)
  + piece('M-22 -52Q-28 -98 0 -101Q28 -98 22 -52Q26 -34 30 -26Q14 -34 10 -52Q0 -44 -10 -52Q-14 -34 -30 -26Q-26 -34 -22 -52Z', veil, line('M-18 -84Q-20 -60 -22 -44M18 -84Q20 -60 22 -44', '#1c1226', 3, 0.25), 7) + oval(0, -73, 12.5, 15, '#dfa77e') + oval(-7, -67, 3.4, 2.4, '#c06a52', 0.5) + oval(7, -67, 3.4, 2.4, '#c06a52', 0.5) + line('M-7.5 -75q3 3 6 0M2 -75q3 3 6 0M-3 -64q3 2.6 6 0', ink, 2.3) + line('M0 -73l-1.5 4', '#b97a55', 2)
  + line('M-24 -30Q-14 -26 -3 -36M24 -30Q14 -26 3 -36', robe, 11) + line('M-24 -25Q-14 -20 -4 -30M24 -25Q14 -20 4 -30', '#1c1226', 2.2, 0.35) + piece('M-6 -32Q-5 -46 0 -48Q5 -46 6 -32Q0 -28 -6 -32Z', '#dfa77e', line('M0 -46V-31', '#a8683f', 2), 4) + halo(0, -80, 28), 0, k)
/** The ox, lying down with his chin nearly on the straw: horns, ears, a wet nose and all the patience in the world. */
const ox = (x: number, y: number) => move(x, y, piece('M-40 0Q-48 -46 -20 -58Q22 -66 40 -36Q48 -14 44 0Z', '#7c5638', line('M-20 -52Q6 -60 28 -44M34 -30Q40 -18 38 -4', '#a97e56', 5, 0.6) + line('M-6 -20Q8 -8 28 -12', '#4c321f', 4, 0.5), 9)
  + move(-16, -34, line('M-15 -22Q-32 -28 -30 -46M15 -22Q32 -28 30 -46', '#5a4630', 9) + line('M-15 -22Q-32 -28 -30 -46M15 -22Q32 -28 30 -46', '#eadfc2', 6) + piece('M-15 -14Q-34 -20 -38 -8Q-28 2 -14 -4Z', '#8a6242', oval(-26, -9, 7, 3.4, '#c99a82'), 5) + piece('M15 -14Q34 -20 38 -8Q28 2 14 -4Z', '#8a6242', oval(26, -9, 7, 3.4, '#c99a82'), 5)
    + piece('M-17 -20Q0 -30 17 -20Q20 0 14 16Q0 30 -14 16Q-20 0 -17 -20Z', '#946a47', line('M0 -22Q3 -10 0 2', '#e9d6b4', 7, 0.8), 7) + piece('M-15 12Q-14 2 0 2Q14 2 15 12Q14 28 0 29Q-14 28 -15 12Z', '#dcbfa2', '', 5) + oval(-6, 12, 2.6, 3.6, '#5a3527') + oval(6, 12, 2.6, 3.6, '#5a3527') + line('M-7 21Q0 25 7 21', '#5a3527', 2.6)
    + oval(-9, -5, 4.4, 5, ink) + oval(9, -5, 4.4, 5, ink) + oval(-7.6, -6.6, 1.5, 1.6, '#fff') + oval(10.4, -6.6, 1.5, 1.6, '#fff') + line('M-14 -10q5 -4 10 0M4 -10q5 -4 10 0', '#4c321f', 2.6)))
def('gatportal', { w: 3.6, h: 3, draw: (s) => {
  const inside = `<path d="M58 292V120H302V292Z" fill="#4a3226"/>` + oval(180, 220, 100, 70, '#d9983a', 0.35) + ox(104, 292)
    + doll(166, 292, '#4a6fa5', '#e9dcc0') + doll(262, 292, '#8a6a3f', '#5f4a34', 1.05) + piece('M190 292L196 262H238L246 292Z', '#a9783f', line('M196 276H242', '#6b4622', 4), 5) + line('M196 262l-7 -7M206 260l-4 -9M228 260l5 -9M238 262l8 -6M214 262l-2 -6', '#e6c878', 4) + oval(217, 260, 22, 9, '#e6c878') + piece('M203 262Q206 250 217 250Q230 250 233 262Q218 270 203 262Z', '#f4ecd8', line('M210 263Q218 258 227 263', '#bfae90', 2.4), 4) + oval(209, 251, 8, 8.4, '#e4ad86') + line('M204.6 251q2 2 3.6 0M210 251q2 2 3.6 0M207 255q2 1.6 4 0', ink, 1.7) + halo(208, 250, 14)
  const posts = piece('M44 292V108H68V292ZM292 292V108H316V292Z', '#8a5f38', line('M52 120V290M304 120V290', '#5c3d22', 4), 8)
  const roof = piece('M14 128L180 28L346 128L328 150L180 66L32 150Z', '#a07a3f', Array.from({ length: 15 }, (_, i) => line(`M${30 + i * 21} ${132 - (7 - Math.abs(i - 7)) * 12}l-6 26`, i % 2 ? '#d9b866' : '#6e5226', 5)).join(''), 10)
  return inside + posts + (s === 'caigut' ? move(24, 66, roof, 9) : roof)
} })
def('gatestrella', { w: 1.5, h: 1.2, draw: () => line('M66 60Q104 30 142 20M66 66Q110 52 144 52M64 74Q100 74 132 86', '#e9c766', 8) + piece('M54 8L68 40L104 42L76 64L86 98L54 80L22 98L32 64L6 42L40 40Z', '#ecb73e', line('M54 20V62M54 62L88 48M54 62L76 90M54 62L32 90M54 62L20 48', '#b9801e', 4, 0.7), 8) })
/** A clay shepherd. In the air his opinion of the evening changes. */
def('gatpastor', { w: 1.3, h: 1.75, draw: (s) => {
  const [who, how] = s.split('/'), b = who === 'b', air = how === 'vola', nap = how === 'dorm', low = how === 'son'
  const coat = b ? '#7a6a4a' : '#5f7f74', arm = b ? '#8b7a56' : '#6f9084'
  return line('M108 168V40Q108 14 90 18Q80 22 84 32', '#8a5f38', 9) + piece('M28 168Q26 96 62 88Q98 96 98 168Z', coat, line('M62 92V166', ink, 3, 0.4) + `<path d="M36 128Q62 146 92 128L94 146Q62 160 34 146Z" fill="${b ? '#5f7f74' : '#c9983a'}"/>`, 11)
    + (air ? line('M36 112L12 76M90 112L110 78', arm, 17) + oval(11, 72, 9, 9, '#d79a70') + oval(110, 74, 9, 9, '#d79a70') : line('M36 112Q24 132 44 142M92 112L104 106', arm, 17) + oval(47, 142, 9, 8, '#d79a70') + oval(107, 104, 9, 9, '#d79a70'))
    + move(62, nap ? 66 : 60, piece('M-28 -4Q-28 -30 0 -30Q28 -30 28 -4Q26 26 0 28Q-26 26 -28 -4Z', '#e0a67c', oval(-16, 10, 7, 5, '#c06a52', 0.5) + oval(16, 10, 7, 5, '#c06a52', 0.5), 8) + (b ? line('M-22 12Q0 38 22 12', '#5a3d28', 13) : '')
      + (air ? [-11, 11].map((x) => oval(x, -4, 8, 9, '#fbf3dc') + oval(x, -3, 3, 3.5, ink)).join('') + oval(0, 14, 6, 8, '#4a2024') + line('M-19 -17l10 -5M19 -17l-10 -5', '#4a2d1d', 4)
        : nap ? line('M-18 -2q7 6 13 0M5 -2q7 6 13 0', ink, 3.5) + oval(2, 13, 4, 5, '#4a2024') : low ? [-11, 11].map((x) => oval(x, -3, 6, 6, '#fbf3dc') + oval(x + 1, -1, 3, 3, ink) + `<path d="M${x - 8} -11H${x + 8}V-3H${x - 8}Z" fill="#d79a70"/>` + line(`M${x - 7} -3H${x + 7}`, ink, 2.5)).join('') + line('M-6 13H7', ink, 3.5)
          : [-10, 10].map((x) => oval(x, -3, 3.5, 4.5, ink)).join('') + line('M-8 10Q0 17 8 10', ink, 3.5))
      + piece('M-34 -18Q-30 -50 2 -48Q32 -46 34 -18Q0 -30 -34 -18Z', b ? '#4a5a4a' : '#7d5a3a', '', 7), nap ? 16 : 0)
} })
def('gatbugadera', { w: 1.7, h: 1.4, draw: () => piece('M20 134Q14 78 58 74Q92 78 96 134Z', '#8a5f7a', line('M40 86q-8 24 -8 46M68 84q6 24 8 48', '#5d3a54', 4), 10) + piece('M92 134L98 104H156L162 134Z', '#a9783f', line('M96 118H160', '#6b4622', 5), 7) + oval(127, 104, 28, 8, '#cfe0e4') + line('M70 92Q96 96 114 102', '#e9dcc0', 15) + oval(118, 101, 8, 7, '#d79a70') + oval(134, 98, 12, 6, '#fbf6e4') + oval(62, 48, 22, 23, '#e0a67c') + piece('M36 58Q30 18 62 16Q92 18 88 44Q66 30 54 42Q50 62 36 58Z', '#e2c06a', '', 7) + oval(60, 56, 5, 3.4, '#c06a52', 0.5) + oval(80, 55, 4, 3.2, '#c06a52', 0.5) + oval(64, 48, 3, 4, ink) + oval(78, 48, 3, 4, ink) + oval(65, 46.6, 1, 1.2, '#fff') + oval(79, 46.6, 1, 1.2, '#fff') + line('M59 41q5 -4 9 -1M74 40q5 -3 8 1', '#a8823c', 2.4) + line('M72 49q4 4 -1 5', '#a8683f', 2) + line('M66 60q6 4 11 -1', ink, 2.6) })
def('gatpalmera', { w: 1.9, h: 2.8, draw: () => piece('M82 272Q96 170 84 84H106Q120 170 112 272Z', '#8a6238', Array.from({ length: 9 }, (_, i) => line(`M82 ${104 + i * 18}q16 10 32 0`, '#5c3d22', 4)).join(''), 8) + [[-1, 0.2], [1, 0.2], [-1, 1], [1, 1], [-0.7, -0.7], [0.7, -0.7]].map(([x, y]) => { const ex = 95 + x * 82, ey = 80 + y * 62; return line(`M95 80Q${95 + x * 50} ${34 + y * 20} ${ex} ${ey}`, '#3f6238', 20) + line(`M95 78Q${95 + x * 50} ${30 + y * 20} ${ex - x * 6} ${ey - 5}`, '#7c9c4c', 8) + Array.from({ length: 7 }, (_, i) => { const t = 0.22 + i * 0.12, u = 1 - t, px = u * u * 95 + 2 * u * t * (95 + x * 50) + t * t * ex, py = u * u * 80 + 2 * u * t * (32 + y * 20) + t * t * ey; return line(`M${px.toFixed(1)} ${py.toFixed(1)}l${(x * 5).toFixed(1)} 11M${px.toFixed(1)} ${py.toFixed(1)}l${(x * 9).toFixed(1)} -7`, i % 2 ? '#2f4c2b' : '#a3bd68', 3, 0.8) }).join('') }).join('') + oval(86, 88, 9, 9, '#a9682a') + oval(104, 90, 9, 9, '#8a5222') })
/** Seen from the front, at peace with himself. */
def('gatcaganer', { w: 1.6, h: 1.8, draw: (s) => piece('M34 172Q20 124 50 104H110Q140 124 126 172L104 172Q80 152 56 172Z', '#3f4658', '', 10) + piece('M46 128Q42 82 80 78Q118 82 114 128Q80 140 46 128Z', '#f0e6cf', line('M80 84V128', '#c9b797', 4), 9) + piece('M44 116Q80 130 116 116L116 130Q80 144 44 130Z', '#c9983a', '', 5) + piece('M48 92Q54 80 64 80L66 122Q52 122 46 116ZM112 92Q106 80 96 80L94 122Q108 122 114 116Z', '#6d4a34', '', 6)
  + piece('M22 142Q18 108 46 108Q64 112 58 140Q54 158 44 160ZM138 142Q142 108 114 108Q96 112 102 140Q106 158 116 160Z', '#4a5266', '', 9) + piece('M16 174Q18 156 40 156Q56 158 56 174ZM144 174Q142 156 120 156Q104 158 104 174Z', '#d9c39a', line('M24 166l20 0M116 166l20 0', '#7d5470', 4), 6)
  + line('M50 96Q28 104 38 118M110 96Q132 104 122 118', '#f0e6cf', 14) + oval(40, 119, 9, 8, '#dca078') + oval(120, 119, 9, 8, '#dca078')
  + piece('M50 54Q50 30 80 30Q110 30 110 54Q108 88 80 90Q52 88 50 54Z', '#e4aa80', oval(60, 70, 8, 6, '#c06a52', 0.55) + oval(100, 70, 8, 6, '#c06a52', 0.55), 8) + (s === 'mira' ? [68, 92].map((x) => oval(x, 58, 6, 6.5, '#fbf3dc') + oval(x - 2, 59, 3, 3.5, ink)).join('') : line('M61 58q7 5 13 0M86 58q7 5 13 0', ink, 3.8)) + line('M72 76Q80 81 89 75', ink, 3.8) + line('M60 49l13 -3M100 49l-13 -3', '#5a3d28', 4)
  + piece('M44 48Q40 16 74 10Q112 2 134 26Q148 44 138 56Q126 60 122 44Q114 34 112 48Q80 36 44 48Z', '#7a4468', line('M70 14Q92 18 116 36', '#a9789a', 5), 9) + line('M46 48Q80 36 112 48', '#3a2434', 11) })
