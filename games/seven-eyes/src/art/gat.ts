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
def('gatcoixi', { w: 3.8, h: 0.95, draw: () => [[20, 34], [360, 34], [26, 80], [354, 80]].map(([x, y], i) => line(`M${x} ${y}q${i % 2 ? 12 : -12} 2 ${i % 2 ? 14 : -14} 12`, '#d9a63c', 6)).join('') + piece('M22 34Q30 16 70 24Q110 34 150 46Q190 58 236 44Q290 24 320 22Q356 18 360 36Q350 58 356 80Q340 92 300 86Q190 92 80 88Q36 94 24 80Q34 56 22 34Z', '#8d5c7c', line('M24 58Q100 74 190 74Q290 74 356 56', '#5d3a54', 4, 0.7) + line('M120 38Q150 62 190 62Q236 60 262 36', '#4f3048', 6, 0.55) + line('M52 30l12 10M78 28l8 12M312 26l-8 12M338 26l-10 12M70 82l6-10M150 86l2-10M240 86l-2-10M318 84l-6-10', '#d2a9be', 3.5, 0.7) + line('M170 52l10-6M184 56l12-4M204 54l8-7M160 56l6-8', '#c9a070', 2.5) + [[88, 76, 0.8], [190, 82, 1], [294, 75, 0.8]].map(([x, y, k]) => `<g transform="translate(${x} ${y - 4}) scale(${k}) rotate(${(x % 5) * 5 - 8})" fill="#ead2a4"><path d="M-11 6Q-9 -6 0 -6Q9 -6 11 6Q8 12 0 8Q-8 12 -11 6Z"/><ellipse cx="-13" cy="-6" rx="4" ry="5"/><ellipse cx="-5" cy="-13" rx="4" ry="5"/><ellipse cx="5" cy="-13" rx="4" ry="5"/><ellipse cx="13" cy="-6" rx="4" ry="5"/></g>`).join('')) })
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
// Painted: art/raw/props.png
def('gatportal', { w: 3.67, h: 3, draw: () => '', painted: (s) => s === 'caigut' ? 'caigut' : 'dret' })
def('gatestrella', { w: 1.5, h: 1.2, draw: () => line('M66 60Q104 30 142 20M66 66Q110 52 144 52M64 74Q100 74 132 86', '#e9c766', 8) + piece('M54 8L68 40L104 42L76 64L86 98L54 80L22 98L32 64L6 42L40 40Z', '#ecb73e', line('M54 20V62M54 62L88 48M54 62L76 90M54 62L32 90M54 62L20 48', '#b9801e', 4, 0.7), 8) })
/** A clay shepherd. In the air his opinion of the evening changes. */
def('gatpastor', { w: 1.9, h: 1.84, draw: () => '', painted: (s) => { const [who, how] = s.split('/'), b = who === 'b'; return how === 'vola' ? `${b ? 'b' : 'a'}-vola` : b ? 'b' : how ? 'a-dorm' : 'a' } })
def('gatbugadera', { w: 1.65, h: 1.56, draw: () => '', painted: () => '' })
def('gatpalmera', { w: 2.42, h: 2.8, draw: () => '', painted: () => '' })
/** Seen from the front, at peace with himself. */
def('gatcaganer', { w: 2.15, h: 2.15, draw: () => '', painted: (s) => s === 'mira' ? 'mira' : 'pau' })
