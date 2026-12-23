// The twins: a mirror that plays chess, a sugar bowl, and what coffee does when it is salty.
import { def } from './sprites.ts'
export const INK = '#2a1a16'
let uid = 0, seed = 11
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
/** Towards cream when k > 0, towards warm dark when k < 0. */
export function tone(hex: string, k: number) {
  const to = k > 0 ? [255, 244, 214] : [38, 20, 28], a = Math.abs(k), n = parseInt(hex.slice(1), 16)
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i] - v) * a).toString(16).padStart(2, '0')).join('')
}
/** One painted piece of card: lit from the upper left, darker to the lower right, brushed, with its details cut to its shape. box = x y w h. */
export function piece(d: string, c: string, [x, y, w, h]: readonly [number, number, number, number], detail = '', o: { lean?: number; soft?: number } = {}) {
  const id = `k${uid++}`, m = Math.min(w, h), rim = Math.max(3, Math.min(16, m * 0.13)), lean = o.lean ?? -18, soft = o.soft ?? 1
  seed = 11 + ((x * 31 + y * 17 + w * 7 + h) | 0) % 9000 + 1
  let brush = ''
  for (let i = 0, n = Math.min(34, 8 + (w * h) / 900); i < n; i++) {
    const bx = x + rnd() * w, by = y + rnd() * h, l = m * (0.15 + rnd() * 0.45), up = rnd() < 0.5
    brush += `<path d="M${bx.toFixed(1)} ${by.toFixed(1)}q${(l / 2).toFixed(1)} ${(-l * 0.12).toFixed(1)} ${l.toFixed(1)} 0" transform="rotate(${(lean + rnd() * 24 - 12).toFixed(0)} ${bx.toFixed(1)} ${by.toFixed(1)})" stroke="${tone(c, up ? 0.35 : -0.4)}" stroke-opacity="${(0.12 + rnd() * 0.16) * soft}" stroke-width="${(m * (0.02 + rnd() * 0.06) + 1).toFixed(1)}"/>`
  }
  return `<linearGradient id="${id}g" x1="0.1" y1="0" x2="0.75" y2="1"><stop offset="0" stop-color="${tone(c, 0.2 * soft)}"/><stop offset=".5" stop-color="${c}"/><stop offset="1" stop-color="${tone(c, -0.3 * soft)}"/></linearGradient><clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="url(#${id}g)"/><g clip-path="url(#${id})"><g fill="none" stroke-linecap="round">${brush}</g>${detail}<path d="${d}" fill="none" stroke="${tone(c, -0.65)}" stroke-opacity="${0.34 * soft}" stroke-width="${rim * 1.5}" transform="translate(${-rim * 0.35} ${-rim * 0.45})"/><path d="${d}" fill="none" stroke="${tone(c, 0.6)}" stroke-opacity="${0.4 * soft}" stroke-width="${rim * 0.8}" transform="translate(${rim * 0.3} ${rim * 0.35})"/></g>`
}
export const oval = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`
export const slab = (x: number, y: number, w: number, h: number, r = 8) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
export const line = (d: string, c = INK, w = 4, a = 0.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${a}" stroke-linecap="round" stroke-linejoin="round"/>`
const grainWood = (x: number, y: number, w: number, h: number, n = 5) => Array.from({ length: n }, (_, i) => line(`M${x} ${y + (h * (i + 0.5)) / n}q${w * 0.25} ${(i % 2 ? -1 : 1) * h * 0.1} ${w * 0.5} 0t${w * 0.5} 0`, '#2b1610', 2.5, 0.28)).join('')
export { grainWood }

// ---- Chess
def('junts-taula', { w: 3.3, h: 2.2, draw: () =>
  piece('M146 40H184L190 150H140Z', '#7a4a2c', [140, 40, 50, 110], line('M156 44V148M172 44V148', '#2b1610', 3, 0.3)) +
  piece('M150 138Q90 150 52 206Q48 214 60 213L150 184L165 212L180 184L270 213Q282 214 278 206Q240 150 180 138Z', '#6c3f26', [50, 138, 230, 76]) +
  piece(slab(8, 10, 314, 34, 15), '#97623a', [8, 10, 314, 34], grainWood(8, 12, 314, 30, 3)) + line('M30 44Q165 60 300 44', '#2b1610', 6, 0.25) })
const man = (x: number, y: number, k: number, white: boolean, kind = 'p') => {
  const c = white ? '#eadcbc' : '#5b3a36', top = kind === 'q' ? 'M-13 -62L-9 -48L-4 -64L0 -48L5 -64L9 -48L14 -62L10 -40H-10Z' : kind === 'k' ? 'M-4 -74H4V-66H11V-58H4V-52L11 -40H-11L-4 -52V-58H-11V-66H-4Z' : kind === 'r' ? 'M-13 -56H-7V-50H-3V-56H3V-50H7V-56H13V-40H-13Z' : oval(0, -40, 11, 11)
  return `<g transform="translate(${x} ${y}) scale(${k})">${piece(`M-9 -40H9L12 -12Q20 -8 19 2H-19Q-20 -8 -12 -12Z`, c, [-19, -40, 38, 42])}${piece(top, c, [-14, -74, 28, 34])}</g>`
}
def('escacs', { w: 2.7, h: 1.25, draw: (s) => {
  const cells = Array.from({ length: 6 }, (_, r) => Array.from({ length: 8 }, (_, i) => { if ((r + i) % 2) return ''; const y0 = 66 + r * 8, y1 = y0 + 8, a = (y: number) => 34 - (y - 66) * 0.5, x = (y: number, q: number) => a(y) + ((270 - 2 * a(y)) * q) / 8; return `<path d="M${x(y0, i)} ${y0}H${x(y0, i + 1)}L${x(y1, i + 1)} ${y1}H${x(y1, i)}Z" fill="#5d3626"/>` }).join('')).join('')
  return piece('M34 66H236L262 116H8Z', '#e3cd9d', [8, 66, 254, 50], cells) + piece('M8 114H262V122H8Z', '#7a4a2c', [8, 114, 254, 8]) +
    man(62, 82, 0.72, true, 'r') + man(52, 104, 0.8, true) + man(88, 100, 0.8, true) + (s === 'mat' ? '' : man(208, 82, 0.8, false, 'k')) + man(180, 82, 0.72, false) +
    (s === 'ple' ? man(212, 107, 0.92, false, 'q') : '') + man(176, 106, 0.8, false) + man(118, 82, 0.8, true, 'k') +
    (s === 'mat' ? `<g transform="translate(214 100) rotate(84)">${man(0, 0, 0.9, false, 'k')}</g>` : '')
} })
def('dama', { w: 0.62, h: 1.1, draw: () => `<g transform="translate(31 100) scale(1.35)">${man(0, 0, 1, false, 'q')}</g>` })
const FRAME = 'M200 22C286 22 338 84 338 190V470H62V190C62 84 114 22 200 22Z', HOLE = 'M200 56C262 56 304 104 304 196V438H96V196C96 104 138 56 200 56Z'
def('mirall', { w: 4, h: 5.6, draw: () =>
  piece('M36 250H58V520L84 546H14L36 520ZM342 250H364V520L386 546H316L342 520Z', '#6b4426', [14, 250, 372, 296]) + piece('M44 484H356V506H44Z', '#7a4e2c', [44, 484, 312, 22]) +
  `<g fill-rule="evenodd">${piece(`${FRAME}${HOLE}`, '#b98a42', [62, 22, 276, 448], '').replaceAll('<path d="' + FRAME + HOLE + '"/>', `<path clip-rule="evenodd" d="${FRAME}${HOLE}"/>`)}</g>` +
  line(HOLE, '#4a2f18', 6, 0.6) + line('M78 200C78 96 128 40 200 40C272 40 322 96 322 200V454H78Z', '#f5dc9a', 4, 0.45) +
  piece('M158 40Q200 -16 242 40Q222 34 200 46Q178 34 158 40Z', '#c99a4c', [158, 8, 84, 38]) + piece(oval(47, 262, 14, 14), '#d8ac58', [33, 248, 28, 28]) + piece(oval(353, 262, 14, 14), '#d8ac58', [339, 248, 28, 28]) })
def('mirall-vidre', { w: 2.6, h: 4.3, bare: true, draw: () => `<linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfe0dc"/><stop offset=".55" stop-color="#8fb0b4"/><stop offset="1" stop-color="#5f8290"/></linearGradient><rect width="260" height="430" rx="60" fill="url(#v)"/><g fill="#f3f7ea" fill-opacity=".4"><path d="M40 0H92L0 190V90Z"/><path d="M120 0H138L0 280V244Z"/><path d="M260 250V320L190 430H150Z"/></g>` })

// ---- Sugar and salt. The pictures on them say what is inside: cubes, and a shaker.
const heap = (c: string, cubes: boolean) => piece('M24 40Q36 12 66 10Q98 12 108 40Z', c, [24, 10, 84, 30], cubes ? '<g fill="#fff8e4" stroke="#b9935a" stroke-width="2.5"><path d="M44 18h17v17h-17zM66 12l16 5l-5 16l-16 -5zM84 24h14v14h-14z"/></g>' : '<g fill="#8fa3b4"><circle cx="50" cy="26" r="3"/><circle cx="70" cy="18" r="3"/><circle cx="86" cy="30" r="3"/><circle cx="62" cy="34" r="3"/></g>')
def('sucrera', { w: 1.36, h: 1.5, draw: (s) =>
  (s === 'buit' ? '' : heap(s === 'sal' ? '#dfe8ee' : '#f0dcae', s !== 'sal')) + line('M20 66Q-4 74 8 98Q14 110 26 106M112 66Q140 74 128 98Q122 110 110 106', '#c58a78', 11, 1) +
  piece('M16 40H118Q128 92 102 142H32Q6 92 16 40Z', '#e8b8a4', [10, 40, 116, 102], '<path d="M0 52H140" stroke="#a85a58" stroke-width="7"/><path d="M0 128H140" stroke="#a85a58" stroke-width="7"/><g fill="#fffaf0" stroke="#8a4a48" stroke-width="4" stroke-linejoin="round"><path d="M42 92h24v24h-24z"/><path d="M70 92h24v24h-24z"/><path d="M56 66h24v24h-24z"/></g>') +
  piece(oval(67, 40, 52, 8), s === 'buit' ? '#6b4642' : s === 'sal' ? '#dfe8ee' : '#f0dcae', [15, 32, 104, 16]) })
def('salsac', { w: 1.7, h: 1.95, draw: () =>
  piece('M36 40Q22 24 40 14Q60 26 84 14Q108 26 128 12Q148 24 132 42Q164 100 152 178Q86 194 18 178Q6 100 36 40Z', '#7c93a8', [10, 10, 150, 180], line('M50 44Q46 100 34 172M118 46Q128 110 134 170', '#33465a', 5, 0.35)) + piece('M34 34Q84 52 134 34L132 50Q84 64 36 50Z', '#c9a868', [34, 34, 100, 24]) +
  piece('M64 92H104L112 156H56Z', '#f1ead8', [56, 92, 56, 64], line('M58 120H110M58 134H110', '#7c93a8', 5, 0.8)) + piece('M64 92Q66 70 84 70Q102 70 104 92Z', '#55687c', [64, 70, 40, 22], '<g fill="#f1ead8"><circle cx="77" cy="82" r="3"/><circle cx="85" cy="77" r="3"/><circle cx="92" cy="83" r="3"/></g>') })
def('raig', { w: 0.6, h: 2.2, draw: (s) => piece('M24 6Q34 2 38 8Q46 90 48 150Q58 196 52 212H8Q4 196 14 150Q26 90 24 6Z', s === 'sal' ? '#e4edf2' : '#f6e3b4', [6, 4, 50, 208], `<g fill="${s === 'sal' ? '#8fa3b4' : '#c99a54'}">${Array.from({ length: 16 }, (_, i) => `<circle cx="${22 + ((i * 7) % 18)}" cy="${14 + i * 12}" r="2.6"/>`).join('')}</g>`) })
const ant = (x: number, y: number, load: string) => `<g transform="translate(${x} ${y})">${line('M-14 8L-20 22M-4 10L-4 24M8 8L16 22M20 -4L30 -16M16 -6L20 -18', '#2a1a16', 4, 1)}${piece(oval(-16, 2, 14, 10), '#4a2a22', [-30, -8, 28, 20])}${piece(oval(2, 2, 8, 7), '#4a2a22', [-6, -5, 16, 14])}${piece(oval(17, -1, 11, 10), '#5a3428', [6, -11, 22, 20])}<circle cx="20" cy="-3" r="3.4" fill="#fbf3df"/><circle cx="21" cy="-3" r="1.6" fill="#1b100e"/>${load}</g>`
const cube = piece('M-26 -36H6V-6H-26Z', '#fff3d6', [-26, -36, 32, 30], line('M-20 -30H0', '#c99a54', 2, 0.5))
def('formigues', { w: 5.6, h: 0.9, draw: () => [60, 142, 224, 306].map((x, i) => ant(x, 60 - (i % 2) * 3, cube)).join('') + ant(410, 60, '') + line('M334 30L450 34', '#9aa0a4', 7, 1) + piece(oval(470, 34, 24, 13), '#b8bcbc', [446, 21, 48, 26]) + ant(500, 62, '') })

// ---- Grandfather's coffee
const cup = () => piece(oval(48, 74, 42, 9), '#d9c8a4', [6, 65, 84, 18]) + line('M74 34Q98 34 92 50Q86 62 68 58', '#e9e0c8', 9, 1) + piece('M16 22H76Q78 62 58 72H34Q14 62 16 22Z', '#efe6d0', [14, 22, 64, 50], '<path d="M0 34H100" stroke="#5b7f8a" stroke-width="6"/>') + piece(oval(46, 22, 30, 7), '#4a2a1a', [16, 15, 60, 14])
def('tassa', { w: 1, h: 0.9, draw: (s) => s === 'beu' ? `<g transform="rotate(188 50 45)">${cup()}</g>` : cup() })
// Drawn from right to left: the mouth is on the right.
def('cafe-raig', { w: 6, h: 2.2, draw: (s) => {
  const c = '#8a5228', blob = (x: number, y: number, r: number) => piece(`M${x - r * 1.5} ${y + r * 0.5}Q${x - r} ${y - r} ${x + r * 0.2} ${y - r}Q${x + r * 1.2} ${y - r * 0.6} ${x + r * 1.7} ${y - r * 0.9}Q${x + r} ${y + r} ${x - r * 0.2} ${y + r}Q${x - r} ${y + r * 1.1} ${x - r * 1.5} ${y + r * 0.5}Z`, c, [x - r, y - r, r * 2, r * 2])
  if (s === 'gotes') return blob(50, 176, 15) + blob(100, 140, 11) + blob(160, 176, 14) + blob(250, 156, 10) + blob(340, 184, 13) + blob(430, 168, 9) + blob(210, 200, 8)
  const t = s === 'curt' ? 300 : 44, m = (t + 588) / 2
  const d = `M588 60Q${m + 90} 44 ${m + 50} 26Q${m} 40 ${m - 40} 20Q${t + 100} 30 ${t + 70} 10Q${t + 50} 34 ${t} 26Q${t + 40} 56 ${t - 30} 78Q${t + 30} 84 ${t - 20} 122Q${t + 40} 106 ${t + 52} 118Q${t + 40} 146 ${t + 62} 158Q${t + 80} 124 ${t + 116} 118Q${m - 30} 140 ${m} 112Q${m + 60} 116 ${m + 100} 94Q540 92 588 76Z`
  return piece(d, c, [t - 30, 10, 618 - t, 148], line(`M584 67Q${m + 60} 58 ${m} 62T${t + 40} 56M560 74Q${m + 40} 84 ${m - 30} 88T${t + 30} 98`, '#f0d3a2', 9, 0.75) + line(`M540 62Q${m + 40} 44 ${m - 20} 42T${t + 80} 36`, '#5a2f18', 7, 0.5), { lean: 4 }) + blob(t + 6, 180, 12) + blob(t + 100, 172, 10) + blob(m, 156, 9) + blob(m + 80, 136, 6) + blob(m - 80, 6, 6)
} })
// Open towards the right, where trouble comes from.
def('paraigua', { w: 3.5, h: 3.9, draw: (s) => {
  if (s === 'tancat') return `<g transform="rotate(38 175 195)">${line('M175 30V350Q175 376 154 374Q140 372 142 356', '#6b4a2c', 11, 1)}${piece('M175 34L204 100L194 262Q175 276 156 262L146 100Z', '#4d6f86', [146, 34, 58, 240], line('M175 40V262M160 90L168 264M190 90L184 264', '#22384a', 4, 0.5))}</g>`
  const spots = s === 'brut' ? `<g fill="#6b3d22">${[[256, 110, 30], [290, 176, 34], [262, 250, 26], [236, 180, 18], [298, 250, 16], [240, 60, 14]].map(([x, y, r]) => `<path d="${oval(x, y, r, r * 0.86)}"/><path d="M${x - r * 0.3} ${y}V${y + r * 2.1}" stroke="#6b3d22" stroke-width="${r * 0.4}" stroke-linecap="round"/>`).join('')}</g>` : ''
  return line('M212 192L46 250Q22 260 26 280Q30 294 44 288', '#6b4a2c', 12, 1) + piece('M196 12Q330 42 338 180Q340 316 246 380Q250 342 224 316Q236 280 208 254Q222 214 194 190Q206 146 184 122Q206 92 188 62Q206 40 196 12Z', '#4d6f86', [184, 12, 156, 368], `<path d="M188 62Q290 80 338 180Q270 110 184 122ZM194 190Q290 170 338 180Q290 230 208 254ZM224 316Q300 270 338 180Q330 310 246 380Z" fill="#dcc794" fill-opacity=".85"/>${line('M196 12Q300 70 338 180M188 62Q290 80 338 180M184 122Q270 110 338 180M194 190Q290 170 338 180M208 254Q290 230 338 180M224 316Q300 270 338 180', '#22384a', 3, 0.5)}${spots}`) + piece('M334 172L346 178L334 188Z', '#6b4a2c', [334, 172, 12, 16])
} })
def('junts-cadira', { w: 2.4, h: 4.7, draw: () =>
  piece('M22 226H42L46 462H26ZM196 226H216L212 462H190Z', '#5f3a22', [22, 226, 194, 236]) + piece('M190 16Q214 8 218 28L216 236H192Z', '#7a4e2c', [190, 12, 28, 224], line('M204 24V230', '#2b1610', 3, 0.35)) +
  piece('M14 206H224Q230 228 218 236H20Q8 226 14 206Z', '#b98a4c', [10, 206, 218, 30], Array.from({ length: 22 }, (_, i) => line(`M${14 + i * 10} 206l8 30`, '#5a3a1c', 3, 0.35)).join('')) + line('M34 330H204M36 392H200', '#5f3a22', 11, 1) })
def('junts-tovallola', { w: 5.8, h: 2.25, draw: () => piece('M56 40H84L80 214H60ZM496 40H524L520 214H500Z', '#6b4326', [56, 40, 468, 174]) +
  piece('M10 14H570L558 112Q520 138 478 116T392 118T304 116T216 118T128 116T22 112Z', '#d9c39a', [10, 14, 560, 124], `<g fill="none" stroke="#8a5a4a" stroke-opacity=".55" stroke-width="7">${Array.from({ length: 13 }, (_, i) => `<path d="M${30 + i * 44} 0V150"/>`).join('')}<path d="M0 52H580M0 88H580"/></g>${line('M70 60Q80 100 66 130M200 40Q214 90 206 124M350 40Q344 90 356 124M470 50Q482 96 470 126', '#4a2a1c', 8, 0.18)}`) + piece(slab(6, 8, 568, 18, 8), '#eadab4', [6, 8, 568, 18]) })
