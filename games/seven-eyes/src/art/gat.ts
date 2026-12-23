// The nativity scene, the fridge and Botifarra, a cat with style. The sheep case borrows the nativity.
import { def } from './sprites.ts'

const ink = '#2a1a16'
let n = 0
/** One piece of painted card: its colour, a lighter top left, a darker bottom right, and whatever is painted on it. */
export function piece(d: string, fill: string, inner = '', w = 14) {
  const id = `p${n++}`
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">${inner}<path d="${d}" fill="none" stroke="#2a1030" stroke-opacity=".3" stroke-width="${w}" transform="translate(${-w * 0.3} ${-w * 0.45})"/><path d="${d}" fill="none" stroke="#fff0c8" stroke-opacity=".3" stroke-width="${w * 0.7}" transform="translate(${w * 0.35} ${w * 0.5})"/></g>`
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

// ---- Botifarra
const FUR = '#a08a70', DARK = '#5b4a3e', CREAM = '#eadbc0'
type Eyes = 'open' | 'glam' | 'sleep' | 'you'
function face(eyes: Eyes) {
  const e = eyes === 'open' || eyes === 'you'
    ? [-21, 21].map((x) => oval(x, -4, 13, 14, '#f6e7b8') + oval(x + (eyes === 'open' ? 6 : 0), -3, 6, 10, '#241613') + oval(x + (eyes === 'open' ? 8 : 2), -8, 2.5, 3, '#fff8e0') + `<path d="M${x - 15} -5Q${x} ${eyes === 'you' ? -10 : -20} ${x + 15} -5L${x + 15} -22H${x - 15}Z" fill="${FUR}"/>` + line(`M${x - 14} -5Q${x} ${eyes === 'you' ? -9 : -19} ${x + 14} -5`, ink, 4)).join('')
    : eyes === 'glam' ? line('M-34 -6Q-21 6 -9 -4M9 -4Q21 6 34 -6', ink, 5) + line('M-34 -6l-7 -5M-29 -1l-7 1M34 -6l7 -5M29 -1l7 1', ink, 3.5)
      : line('M-33 -2Q-21 8 -9 -2M9 -2Q21 8 33 -2', ink, 5)
  return piece('M-52 4C-55 -20 -52 -50 -45 -68Q-30 -60 -19 -45Q0 -51 19 -45Q30 -60 45 -68C52 -50 55 -20 52 4L60 16L47 21C40 40 22 48 0 48C-22 48 -40 40 -47 21L-60 16Z', FUR,
    `<path d="M-43 -56L-24 -42L-45 -28ZM43 -56L24 -42L45 -28Z" fill="#c08a80"/>` + line('M0 -50V-26M-13 -48L-10 -28M13 -48L10 -28', DARK, 7) + line('M-60 -2L-40 2M-58 12L-40 12M60 -2L40 2M58 12L40 12', DARK, 6))
    + e + oval(-12, 24, 16, 12, CREAM) + oval(12, 24, 16, 12, CREAM) + `<path d="M-8 9H8L0 18Z" fill="#7d4a5a"/>` + line(eyes === 'glam' ? 'M0 18V23Q-9 33 -19 24M0 23Q9 33 19 24' : 'M0 18V23Q-7 29 -14 25M0 23Q7 29 14 25', ink, 3.5)
    + line('M-26 20L-60 12M-26 26L-62 30M26 20L60 12M26 26L62 30', '#fbf0d6', 2.5)
}
const stripes = (d: string) => line(d, DARK, 10, 0.8)
const paw = (x: number, y: number, c = CREAM) => piece(`M${x - 15} ${y}Q${x - 16} ${y - 18} ${x + 2} ${y - 18}Q${x + 22} ${y - 16} ${x + 21} ${y}Z`, c, '', 7) + line(`M${x + 5} ${y - 3}v-7M${x + 13} ${y - 3}v-6`, ink, 2, 0.5)
const leg = (x: number, y: number, tx: number, far = false) => line(`M${x} ${y}Q${(x + tx) / 2 + 4} ${(y + 246) / 2} ${tx} 240`, far ? '#7e6b57' : FUR, 27) + (far ? '' : line(`M${x + 6} ${y + 10}Q${(x + tx) / 2 + 10} ${(y + 246) / 2} ${tx + 6} 232`, '#fff0c8', 6, 0.2)) + paw(tx, 253, far ? '#c4b496' : CREAM)
const tail = (d: string) => line(d, '#6d5b4b', 27) + line(d, FUR, 20) + `<path d="${d}" fill="none" stroke="${DARK}" stroke-width="20" stroke-dasharray="9 17"/>`
function walking(step: 1 | 2, scarf: boolean) {
  const k = step === 1 ? 1 : -1
  return tail(step === 1 ? 'M60 128C20 118 8 80 22 50C30 32 48 34 46 48' : 'M60 128C22 122 2 86 12 54C18 36 38 34 38 50')
    + leg(84, 168, 84 - 22 * k, true) + leg(202, 172, 202 + 20 * k, true)
    + piece('M46 150C40 112 74 98 112 104C150 110 176 96 212 100C246 104 250 150 236 176C206 198 160 186 128 192C92 200 54 190 46 150Z', FUR, stripes('M84 96Q92 122 82 150M112 98Q122 126 110 156M142 98Q152 124 142 154M172 96Q182 120 172 148') + oval(150, 200, 90, 18, CREAM, 0.7))
    + leg(78, 170, 78 + 22 * k) + leg(212, 170, 212 - 20 * k)
    + (scarf ? links([[34, 176], [58, 140], [96, 112], [138, 106], [182, 116]], 25, 2) : '')
    + move(236, 82 + (step === 1 ? 0 : 5), face(scarf ? 'glam' : 'open'), scarf ? -9 : 0)
    + (scarf ? links([[178, 122], [212, 146], [250, 146], [286, 120]], 27) + links([[186, 146], [222, 170], [262, 166]], 25, 1) + links([[250, 160], [262, 200]], 24, 2) : '')
}
function sitting(eyes: Eyes, scarf: boolean, up = 0) {
  return tail(up ? 'M96 238C40 246 14 206 30 170C38 154 54 158 50 172' : 'M96 238C46 254 10 236 20 206C26 192 42 196 40 208')
    + piece('M84 250C62 204 88 132 128 108L190 108C214 140 224 200 214 250Z', FUR, stripes('M84 178L112 186M80 206L112 210M98 150L122 160') + oval(168, 170, 26, 56, CREAM, 0.85) + line('M156 150l6 10M172 156l5 10M160 178l6 10', '#c9b797', 4))
    + piece('M80 250C70 206 104 188 130 208C146 222 142 244 134 250Z', FUR, stripes('M88 206Q104 214 104 232'), 10)
    + line('M160 200V240M194 200V240', '#8a7660', 4, 0.6) + paw(152, 253) + paw(190, 253) + paw(118, 254)
    + move(166, 78 - up * 4, face(eyes), scarf ? -8 : up ? 6 : 0)
    + (scarf ? links([[108, 112], [146, 140], [186, 142], [226, 112]], 27) + links([[118, 138], [156, 164], [200, 158]], 25, 1) + links([[190, 150], [212, 184], [214, 222]], 25, 2) + links([[118, 118], [84, 142], [66, 180], [60, 220]], 24, 1) : '')
}
def('gatcat', { w: 3, h: 2.6, draw: (s) => {
  if (s === 'walk2') return walking(2, false)
  if (s === 'walk1') return walking(1, false)
  if (s === 'scarf1') return walking(1, true)
  if (s === 'scarf2') return walking(2, true)
  if (s === 'glam') return sitting('glam', true)
  if (s === 'glam2') return sitting('you', true, 1)
  if (s === 'you') return sitting('you', false, 1)
  // On two legs, one paw on the handle, like somebody who has done it before.
  if (s === 'reach') return tail('M116 226C60 250 24 220 34 186C40 172 54 176 50 188') + line('M196 122Q226 104 252 74', '#7e6b57', 25) + piece('M112 250C92 200 116 128 146 104L200 104C214 140 210 200 192 250Z', FUR, stripes('M108 170L138 178M106 200L138 204') + oval(188, 170, 16, 56, CREAM, 0.7)) + paw(130, 253) + paw(176, 253) + move(180, 74, face('open'), -14) + line('M172 138Q214 126 262 92', FUR, 27) + oval(268, 86, 17, 15, CREAM)
  // What sticks out of a fridge while the front half is shopping.
  if (s === 'rummage' || s === 'rummage2') return tail(s === 'rummage' ? 'M150 170C146 110 110 96 104 60C102 40 122 36 126 52' : 'M150 170C154 110 192 100 200 62C202 42 182 38 180 54') + piece('M84 250C64 196 98 140 150 140C202 140 236 196 216 250Z', FUR, stripes('M88 190L118 198M212 190L182 198M150 140V172') + oval(150, 214, 34, 30, CREAM, 0.6), 18) + paw(112, 253) + paw(184, 253)
  if (s === 'dorm' || s === 'dormbufanda') return `<g transform="translate(2 108) scale(.98)">${lying(s === 'dormbufanda')}</g>`
  return sitting('open', false)
} })
const lying = (scarf: boolean) => tail('M236 128C300 126 298 72 262 78') + piece('M46 146C26 96 80 52 150 54C226 52 284 92 270 146Z', FUR, stripes('M150 54Q162 78 154 104M184 56Q198 82 190 110M216 66Q230 88 224 114M118 58Q126 78 120 96')) + piece('M176 146C168 112 210 96 236 114C252 126 250 140 246 146Z', FUR, '', 9) + paw(196, 147) + paw(48, 147) + paw(108, 148)
  + move(82, 96, face('sleep'), -10, 0.94) + (scarf ? links([[30, 126], [70, 146], [116, 140], [144, 104]], 25) + links([[136, 98], [176, 66], [222, 72], [262, 108], [282, 144]], 25, 1) : '')
def('gatcoixi', { w: 3.8, h: 0.75, draw: () => piece('M14 40Q10 8 60 14Q190 26 320 14Q370 8 366 40Q364 68 320 68H60Q16 68 14 40Z', '#7d5470', line('M40 24Q190 44 340 24M30 50Q190 62 350 50', '#5d3a54', 4) + line('M60 14l10 52M120 18l6 50M190 20v48M260 18l-6 50M320 14l-10 52', '#b98aa2', 4, 0.6)) })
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
const doll = (x: number, y: number, robe: string, veil: string, k = 1) => move(x, y, piece('M-26 0Q-24 -56 0 -62Q24 -56 26 0Z', robe, line('M-8 -48Q-12 -20 -10 0M10 -46Q12 -20 10 0', '#2a1030', 4, 0.3), 8) + piece('M-19 -58Q-22 -96 0 -98Q22 -96 19 -58Q0 -44 -19 -58Z', veil, '', 7) + oval(0, -72, 12, 14, '#dfa77e') + line('M-7 -73q3 3 6 0M2 -73q3 3 6 0M-3 -64q3 3 6 0', ink, 2.5) + halo(0, -78, 27), 0, k)
def('gatportal', { w: 3.6, h: 3, draw: (s) => {
  const inside = `<path d="M58 292V120H302V292Z" fill="#4a3226"/>` + oval(180, 220, 100, 70, '#d9983a', 0.35) + piece('M70 292Q66 226 104 222Q138 226 134 292Z', '#8a6248', oval(102, 252, 18, 14, '#d8bfa2') + oval(92, 238, 4, 5, ink) + oval(112, 238, 4, 5, ink) + line('M76 226Q66 214 72 204M128 226Q138 214 132 204', '#e9dcc0', 6), 9)
    + doll(166, 292, '#4a6fa5', '#e9dcc0') + doll(262, 292, '#8a6a3f', '#5f4a34', 1.05) + piece('M190 292L196 262H238L246 292Z', '#a9783f', line('M196 276H242', '#6b4622', 4), 5) + oval(217, 260, 21, 9, '#e6c878') + oval(217, 254, 8, 8, '#e4ad86') + halo(217, 252, 14)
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
def('gatbugadera', { w: 1.7, h: 1.4, draw: () => piece('M20 134Q14 78 58 74Q92 78 96 134Z', '#8a5f7a', line('M40 86q-8 24 -8 46M68 84q6 24 8 48', '#5d3a54', 4), 10) + piece('M92 134L98 104H156L162 134Z', '#a9783f', line('M96 118H160', '#6b4622', 5), 7) + oval(127, 104, 28, 8, '#cfe0e4') + line('M70 92Q96 96 114 102', '#e9dcc0', 15) + oval(118, 101, 8, 7, '#d79a70') + oval(134, 98, 12, 6, '#fbf6e4') + oval(62, 48, 22, 23, '#e0a67c') + piece('M36 58Q30 18 62 16Q92 18 88 44Q66 30 54 42Q50 62 36 58Z', '#e2c06a', '', 7) + oval(64, 48, 3, 4, ink) + oval(78, 48, 3, 4, ink) + line('M66 60q6 4 11 -1', ink, 3) })
def('gatpalmera', { w: 1.9, h: 2.8, draw: () => piece('M82 272Q96 170 84 84H106Q120 170 112 272Z', '#8a6238', Array.from({ length: 9 }, (_, i) => line(`M82 ${104 + i * 18}q16 10 32 0`, '#5c3d22', 4)).join(''), 8) + [[-1, 0.2], [1, 0.2], [-1, 1], [1, 1], [-0.7, -0.7], [0.7, -0.7]].map(([x, y]) => { const ex = 95 + x * 82, ey = 80 + y * 62; return line(`M95 80Q${95 + x * 50} ${34 + y * 20} ${ex} ${ey}`, '#3f6238', 20) + line(`M95 78Q${95 + x * 50} ${30 + y * 20} ${ex - x * 6} ${ey - 5}`, '#7c9c4c', 8) }).join('') + oval(86, 88, 9, 9, '#a9682a') + oval(104, 90, 9, 9, '#8a5222') })
/** Seen from the front, at peace with himself. */
def('gatcaganer', { w: 1.6, h: 1.8, draw: (s) => piece('M34 172Q20 124 50 104H110Q140 124 126 172L104 172Q80 152 56 172Z', '#3f4658', '', 10) + piece('M46 128Q42 82 80 78Q118 82 114 128Q80 140 46 128Z', '#f0e6cf', line('M80 84V128', '#c9b797', 4), 9) + piece('M44 116Q80 130 116 116L116 130Q80 144 44 130Z', '#c9983a', '', 5) + piece('M48 92Q54 80 64 80L66 122Q52 122 46 116ZM112 92Q106 80 96 80L94 122Q108 122 114 116Z', '#6d4a34', '', 6)
  + piece('M22 142Q18 108 46 108Q64 112 58 140Q54 158 44 160ZM138 142Q142 108 114 108Q96 112 102 140Q106 158 116 160Z', '#4a5266', '', 9) + piece('M16 174Q18 156 40 156Q56 158 56 174ZM144 174Q142 156 120 156Q104 158 104 174Z', '#d9c39a', line('M24 166l20 0M116 166l20 0', '#7d5470', 4), 6)
  + line('M50 96Q28 104 38 118M110 96Q132 104 122 118', '#f0e6cf', 14) + oval(40, 119, 9, 8, '#dca078') + oval(120, 119, 9, 8, '#dca078')
  + piece('M50 54Q50 30 80 30Q110 30 110 54Q108 88 80 90Q52 88 50 54Z', '#e4aa80', oval(60, 70, 8, 6, '#c06a52', 0.55) + oval(100, 70, 8, 6, '#c06a52', 0.55), 8) + (s === 'mira' ? [68, 92].map((x) => oval(x, 58, 6, 6.5, '#fbf3dc') + oval(x - 2, 59, 3, 3.5, ink)).join('') : line('M61 58q7 5 13 0M86 58q7 5 13 0', ink, 3.8)) + line('M72 76Q80 81 89 75', ink, 3.8) + line('M60 49l13 -3M100 49l-13 -3', '#5a3d28', 4)
  + piece('M44 48Q40 16 74 10Q112 2 134 26Q148 44 138 56Q126 60 122 44Q114 34 112 48Q80 36 44 48Z', '#7a4468', line('M70 14Q92 18 116 36', '#a9789a', 5), 9) + line('M46 48Q80 36 112 48', '#3a2434', 11) })
