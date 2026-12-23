// Aina's case: the toys, the sack that goes choo-choo, the balaclava, the house across the street.
import { def } from './sprites.ts'

// ---- A small box of paints: every shape gets light from the top left, a dark side and brush marks.
let ids = 0
const mixHex = (c: string, to: number, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')
export const light = (c: string, k = 0.3) => mixHex(c, 255, k)
export const dark = (c: string, k = 0.35) => mixHex(c, 18, k)
/** A painted shape. rim: how strong its lit and shaded edges are. */
export function part(d: string, c: string, rim = 1): string {
  const n = 'p' + ++ids, a = light(c, 0.55), b = dark(c, 0.6)
  let marks = ''; for (let i = 0; i < 15; i++) { const x = (i * 47) % 130, y = (i * 29) % 90, l = 16 + (i * 13) % 34; marks += `<path d="M${x} ${y}q${l / 2} ${i % 2 ? 5 : -5} ${l} 0" stroke="${i % 3 ? b : a}" stroke-opacity="${0.1 + (i % 4) * 0.045}" stroke-width="${2 + (i % 4) * 1.6}"/>` }
  return `<defs><linearGradient id="${n}g" x1=".1" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="${light(c, 0.26)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${dark(c, 0.42)}"/></linearGradient><pattern id="${n}p" width="130" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)"><g fill="none" stroke-linecap="round">${marks}</g></pattern><clipPath id="${n}c"><path d="${d}"/></clipPath></defs><path d="${d}" fill="url(#${n}g)"/><path d="${d}" fill="url(#${n}p)"/><g clip-path="url(#${n}c)" fill="none"><path d="${d}" transform="translate(-3 -4)" stroke="${b}" stroke-opacity="${0.34 * rim}" stroke-width="9"/><path d="${d}" transform="translate(3 4)" stroke="${a}" stroke-opacity="${0.32 * rim}" stroke-width="5"/></g>`
}
export const line = (d: string, c = '#2a1a16', w = 4, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`
export const ball = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}A${rx} ${ry} 0 1 1 ${x + rx} ${y}A${rx} ${ry} 0 1 1 ${x - rx} ${y}Z`
export const box = (x: number, y: number, w: number, h: number, r = 4) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`
export const at = (x: number, y: number, k: number, s: string, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})">${s}</g>`
const dot = (x: number, y: number, r: number, c = '#2a1a16') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`

// ---- The toys, each in a box of its own, foot at the bottom.
const bear = () => part(ball(34, 26, 17), '#a8733f') + part(ball(96, 26, 17), '#a8733f') + dot(34, 27, 8, '#d9a878') + dot(96, 27, 8, '#d9a878')
  + part('M22 104Q4 112 8 136Q22 146 34 132ZM108 104Q126 112 122 136Q108 146 96 132Z', '#94632f') + part('M30 100Q65 74 100 100Q114 150 92 170Q65 180 38 170Q16 150 30 100Z', '#a8733f') + part(ball(65, 134, 23, 27), '#d6a878')
  + part(ball(40, 172, 20, 14), '#94632f') + part(ball(92, 172, 20, 14), '#94632f') + part('M16 62Q18 18 65 16Q112 18 114 62Q110 102 65 104Q20 102 16 62Z', '#b27c46')
  + part(ball(65, 74, 25, 20), '#e2bb8a') + dot(44, 52, 6.5) + dot(86, 52, 6.5) + dot(46, 50, 2, '#fff6e2') + dot(88, 50, 2, '#fff6e2') + `<path d="M55 65Q65 58 75 65Q70 76 65 76Q60 76 55 65Z" fill="#3a2418"/>` + line('M65 76V82M54 83Q65 92 76 83', '#3a2418', 3.5)
  + line('M58 112L74 118M59 122L73 128', '#6b4522', 3) + part('M65 100L38 90L40 114ZM65 100L92 90L90 114Z', '#4a6fa5')
const train = () => part(box(86, 14, 62, 74, 8), '#4f7a5c') + part(box(78, 6, 78, 16, 7), '#c99a3a') + `<rect x="100" y="32" width="34" height="28" rx="5" fill="#f1d58c"/>` + line('M117 32V60M100 46H134', '#4a3020', 3)
  + part(box(18, 44, 78, 46, 18), '#4a6fa5') + part('M30 46L34 14H56L60 46Z', '#5a4a58') + part(box(26, 6, 38, 13, 5), '#c99a3a') + line('M48 46V90M72 46V90', '#e2b85a', 5) + part(box(10, 84, 142, 15, 5), '#6b3f4a')
  + part('M12 98L-2 112H22Z', '#c99a3a') + [36, 78, 124].map((x) => part(ball(x, 102, 17), '#c99a3a') + dot(x, 102, 6, '#4a3020') + line(`M${x - 11} 102H${x + 11}M${x} 91V113`, '#6b4a1c', 2.5)).join('') + dot(24, 64, 6, '#ffe9a8')
const robot = () => line('M60 22V6', '#5c5963', 5) + part(ball(60, 8, 8), '#e2a93b') + part(box(26, 20, 68, 48, 10), '#8fa3a8') + part(box(20, 74, 80, 64, 10), '#7f9499') + part(box(4, 78, 18, 46, 8), '#64787d') + part(box(98, 78, 18, 46, 8), '#64787d')
  + part(box(30, 136, 24, 30, 5), '#64787d') + part(box(66, 136, 24, 30, 5), '#64787d') + dot(45, 42, 11, '#fbf3df') + dot(76, 42, 11, '#fbf3df') + dot(47, 43, 5) + dot(74, 43, 5) + line('M42 59H78', '#3a3440', 4) + line('M50 56V62M60 56V62M70 56V62', '#3a3440', 3) + part(box(34, 86, 52, 24, 4), '#e8d29a') + line('M44 104L56 92L64 102L76 90', '#6b3f4a', 4) + dot(42, 124, 5, '#c99a3a') + dot(60, 124, 5, '#4f7a5c') + dot(78, 124, 5, '#4a6fa5')
const duck = () => part('M14 74Q4 40 22 44Q44 60 70 54Q70 24 98 20Q128 22 126 52Q122 68 112 74Q122 104 92 112H42Q18 108 14 74Z', '#e2b53b') + part('M122 44Q148 42 150 54Q142 66 120 62Z', '#c9772e') + part('M34 72Q58 60 82 76Q74 100 48 96Q36 90 34 72Z', '#c9932a') + dot(104, 42, 7, '#fbf3df') + dot(106, 43, 4) + part(box(20, 108, 96, 11, 4), '#7a5230') + part(ball(38, 124, 13), '#8a4f5a') + part(ball(98, 124, 13), '#8a4f5a') + dot(38, 124, 4, '#f4e6c8') + dot(98, 124, 4, '#f4e6c8')
const beach = () => part(ball(50, 50, 46), '#e9dcc0') + part('M50 4Q20 30 22 78Q8 66 4 50Q8 12 50 4Z', '#4a6fa5', 0.6) + part('M50 4Q84 34 74 88Q96 72 96 50Q92 10 50 4Z', '#c9932a', 0.6) + part('M50 4Q58 50 46 96Q34 94 28 88Q26 40 50 4Z', '#4f7a5c', 0.6) + part(ball(50, 8, 9, 6), '#f4e6c8')
export const TOYS = { bear, train, robot, duck, beach }
def('ain_os', { w: 1.3, h: 1.9, draw: () => bear() })
def('ain_tren', { w: 1.7, h: 1.25, draw: () => at(6, 2, 1, train()) })
def('ain_robot', { w: 1.2, h: 1.72, draw: () => robot() })
def('ain_anec', { w: 1.55, h: 1.42, draw: () => duck() })
def('ain_pilota', { w: 1, h: 1, draw: () => beach() })

/** The shelf: each state leaves one toy less. */
def('ain_prestatge', { w: 4.2, h: 4.4, draw: (s) => {
  const left = { ple: 5, quatre: 4, tres: 3, dos: 2, un: 1, buit: 0 }[s] ?? 5, wood = '#a9713f'
  return part(box(8, 8, 404, 424, 10), '#6d4526') + part(box(28, 30, 364, 178, 4), '#4b2f20', 0.4) + part(box(28, 230, 364, 170, 4), '#4b2f20', 0.4)
    + (left > 4 ? at(42, 66, 1, duck()) : '') + (left > 3 ? at(214, 38, 0.98, robot()) : '') + (left > 0 ? at(296, 28, 0.5, '') + at(60, 232, 0.93, bear()) : '') + (left > 2 ? at(222, 292, 1, train()) : '') + (left > 1 ? at(318, 118, 0.86, beach()) : '')
    + part(box(20, 204, 380, 26, 5), wood) + part(box(20, 398, 380, 26, 5), wood) + part(box(6, 4, 408, 28, 8), light(wood, 0.1)) + part(box(6, 16, 24, 414, 6), wood) + part(box(390, 16, 24, 414, 6), wood)
    // Nothing left but dust, where each one stood.
    + (left < 1 ? line('M300 60L340 36M300 60L352 66M300 60L330 88M318 50Q328 56 324 72M334 40Q350 52 342 76', '#d9cdb8', 2, 0.7) + dot(333, 92, 6, '#d9cdb8') + line('M326 90L318 84M326 95L317 98M340 90L348 84M340 95L349 98', '#d9cdb8', 2) : '')
} })
/** The sack: buit, mig, ple (the train looks out of it), obert (toys coming out). */
def('ain_sac', { w: 2.9, h: 3.1, draw: (s) => {
  const c = '#b99566', patch = part('M150 196L206 188L212 236L156 244Z', '#7d9a8a', 0.7) + line('M146 200L154 199M150 220L158 219M153 240L161 238M176 188L177 196M196 184L198 193M208 206L216 204M209 226L217 224M184 236L186 246', '#4a3020', 3.5)
  const folds = line('M92 150Q80 210 96 282M140 140Q134 170 138 188M214 150Q232 200 220 276', '#6b4a2c', 5, 0.4)
  if (s === 'buit') return part('M40 300Q24 240 62 226Q104 206 150 214Q222 206 244 236Q268 262 252 300Q150 312 40 300Z', c) + part('M62 238Q150 216 242 240Q200 262 150 260Q96 262 62 238Z', '#5a4028') + line('M90 270Q110 288 96 298M190 268Q180 284 200 298', '#6b4a2c', 5, 0.45)
  if (s === 'mig') return part('M36 298Q14 220 60 150Q146 126 232 152Q276 222 252 298Q150 312 36 298Z', c) + part('M58 156Q146 132 234 158Q190 178 146 176Q96 178 58 156Z', '#5a4028') + folds
  const inside = s === 'obert' ? '' : at(72, 14, 0.95, train(), -6)
  if (s === 'obert') return part('M30 298Q10 210 44 128Q146 96 248 130Q282 214 260 298Q150 312 30 298Z', c) + part('M42 136Q146 104 250 138Q200 164 146 162Q88 164 42 136Z', '#4a3322') + part('M36 128Q90 104 146 106Q206 104 256 128L262 152Q200 126 146 128Q88 128 32 152Z', light(c, 0.15)) + folds + patch
  return inside + part('M26 298Q-2 196 52 128Q146 96 244 128Q288 208 262 298Q150 314 26 298Z', c) + part('M54 132Q96 98 146 106Q202 96 242 132Q246 150 226 148Q146 128 70 150Q50 150 54 132Z', light(c, 0.12)) + line('M56 146Q146 122 240 148', '#6b3f4a', 9) + part('M150 134L128 172L146 166L152 184L160 138Z', '#6b3f4a') + folds + patch
} })
/** Choo-choo. */
def('ain_xuxu', { w: 1.8, h: 1.5, draw: (s) => s === '2' ? part('M20 98Q8 70 36 62Q40 30 76 36Q104 14 126 44Q160 48 154 78Q148 104 116 98Q90 116 66 102Q38 116 20 98Z', '#efe8da') : part('M52 116Q42 96 62 90Q68 70 90 80Q114 74 114 96Q122 116 98 118Q74 128 52 116Z', '#efe8da') })
/** Hangs over the whole head: eyes look through the hole, the pompom has ideas of its own. */
def('ain_passamuntanyes', { w: 2.7, h: 3.3, draw: () => {
  const c = '#5d6b46', d = 'M40 306Q16 250 34 178Q52 112 96 84Q112 34 168 22Q206 16 226 44Q196 46 180 78Q222 112 236 178Q254 250 230 306Q136 330 40 306Z', hole = 'M66 214Q134 178 204 214Q212 254 192 266Q134 284 78 266Q58 254 66 214Z'
  let knit = ''; for (let y = 60; y < 320; y += 15) knit += `M16 ${y}` + Array.from({ length: 16 }, () => 'l8 7l8 -7').join('')
  return `<defs><mask id="ainm"><rect width="270" height="330" fill="#fff"/><path d="${hole}" fill="#000"/></mask><clipPath id="aink"><path d="${d}"/></clipPath></defs><g mask="url(#ainm)">` + part(d, c) + `<g clip-path="url(#aink)">${line(knit, '#2f3a24', 2.6, 0.42)}<path d="M20 146Q134 104 250 146V166Q134 124 20 166Z" fill="#d6b45c"/><path d="M20 172Q134 130 250 172V178Q134 138 20 180Z" fill="#8a4f5a"/></g></g>` + line(hole, '#d6b45c', 9) + line(hole, '#3a4429', 2.5, 0.6)
    + part('M212 34Q202 16 222 14Q232 2 242 14Q262 14 256 34Q266 52 246 56Q236 68 224 56Q204 54 212 34Z', '#d6b45c') + line('M222 24L232 34M246 22L238 32M226 48L234 40M248 46L240 38', '#8a6a24', 3, 0.7)
} })
const sock = () => part('M30 146Q22 90 14 58Q8 14 52 10Q98 10 98 46Q96 70 78 74Q82 110 80 146Z', '#8fb0a0') + part('M28 128H82L80 146H30Z', '#6b3f4a') + line('M18 66Q56 78 88 66M22 90Q54 98 80 90', '#f4e6c8', 6, 0.8) + dot(40, 30, 11, '#fbf3df') + dot(70, 28, 11, '#fbf3df') + dot(43, 32, 5) + dot(68, 31, 5) + line('M36 53q7 -7 13 0t13 0t13 0', '#3a2418', 5) + line('M28 20L42 13M62 11L78 17', '#5a3a26', 5)
def('ain_mitjo', { w: 1.05, h: 1.5, draw: () => sock() })
// On the hand of somebody kneeling: the arm lies flat, the sock stands up.
def('ain_mitjo_ma', { w: 2.4, h: 1.9, draw: () => at(180, 20, 1.15, sock(), 90) })
def('ain_llit', { w: 6, h: 3.3, draw: () => part(box(8, 14, 34, 306, 12), '#8a5a34') + part(box(558, 110, 34, 210, 12), '#8a5a34') + part(box(30, 200, 540, 66, 8), '#7a4d2c') + part('M40 142Q90 116 160 138L162 200H40Z', '#efe3cb') + part('M130 158Q330 120 566 154L570 244Q340 268 126 244Z', '#8a5f7c') + part('M130 158Q150 140 216 148L218 246Q160 250 126 244Z', '#efe0c4') + line('M270 148V250M350 144V254M430 144V254M510 148V250M222 182Q400 166 566 184M222 218Q400 206 568 218', '#5b3c56', 4, 0.5) + line('M290 170l10 10m0 -10l-10 10M390 196l10 10m0 -10l-10 10M470 164l10 10m0 -10l-10 10', '#e2b85a', 5) })
/** The house across the street: fosc, llum (somebody is up), obert. */
def('ain_casa', { w: 6.2, h: 8.6, draw: (s) => {
  const lit = s !== 'fosc', glass = lit ? '#f6cf72' : '#33436b', win = (x: number, y: number) => part(box(x, y, 118, 138, 6), '#d9c9a4') + part(box(x + 12, y + 12, 94, 114, 2), glass, 0.4) + line(`M${x + 59} ${y + 12}V${y + 126}M${x + 12} ${y + 66}H${x + 106}`, '#d9c9a4', 7) + part(box(x - 8, y + 134, 134, 16, 4), '#efe8da')
  let stones = ''; for (let i = 0; i < 26; i++) stones += part(ball(50 + (i * 97) % 520, 210 + (i * 61) % 620, 20 + (i % 3) * 5, 10 + (i % 2) * 3), i % 2 ? '#a58a72' : '#8d7462', 0.5)
  return part('M30 170L310 40L590 170V856H30Z', '#9a7d66') + stones + part('M4 190L310 20L616 190L600 214L310 62L20 214Z', '#7a4a3a') + part('M6 178Q60 140 110 124Q210 60 310 10Q420 62 520 120Q580 150 614 180Q570 178 540 160Q500 168 470 138Q420 142 380 98Q340 92 310 58Q270 70 240 98Q190 104 160 142Q110 142 80 166Q40 176 6 178Z', '#e6ebf2') + win(76, 270) + win(420, 270) + win(410, 520)
    + part('M96 856V560Q100 500 190 494Q284 500 288 560V856Z', '#5a3a26') + (s === 'obert' ? part('M112 856V566Q118 516 190 512Q266 516 272 566V856Z', '#f6cf72', 0.3) + part('M112 856V566Q112 540 130 528L158 560V842Z', '#4f7a5c') : part('M112 856V566Q118 516 190 512Q266 516 272 566V856Z', '#4f7a5c') + line('M192 520V852', '#2f4a38', 5) + part(box(128, 590, 48, 92, 6), '#446a50') + part(box(208, 590, 48, 92, 6), '#446a50') + part(box(128, 712, 48, 100, 6), '#446a50') + part(box(208, 712, 48, 100, 6), '#446a50') + part(ball(192, 628, 26), '#3f6b3a') + dot(174, 620, 5, '#c98a3a') + dot(206, 616, 5, '#c98a3a') + dot(196, 648, 5, '#c98a3a') + dot(192, 628, 13, '#4f7a5c'))
    + part(box(306, 640, 34, 48, 6), '#c99a3a') + dot(323, 664, 8, lit ? '#ffe9a8' : '#6b4a1c') + part(box(80, 836, 226, 22, 4), '#c9c2bb')
} })
def('ain_arbre', { w: 2.6, h: 7.2, draw: () => part('M118 712Q128 480 120 300Q118 200 132 120L142 122Q136 220 142 320Q144 500 154 712Z', '#6b5140') + line('M130 300Q90 240 40 220M134 240Q180 190 226 178M132 180Q100 130 70 110M136 150Q160 100 186 84M60 228Q40 200 38 176M200 186Q216 160 214 140', '#6b5140', 11) + line('M126 290Q90 232 44 212M140 230Q180 184 220 170M128 170Q100 124 74 104M142 142Q162 96 182 78', '#e6ebf2', 7) + part('M84 712Q96 690 136 690Q180 690 190 712Z', '#e6ebf2') })
def('ain_paperera', { w: 2.3, h: 2.9, draw: () => part('M28 74H202L188 284H44Z', '#4f6a5c') + line('M66 92L74 268M104 92L106 268M146 92L142 268M180 92L170 268', '#2f4238', 6, 0.5) + part(ball(60, 280, 13), '#3a3440') + part(ball(172, 280, 13), '#3a3440') + part('M14 76Q20 42 60 36H172Q212 42 218 76Z', '#5f7f6c') + part(box(92, 24, 48, 16, 7), '#3a4a42') + part('M20 60Q30 28 66 24Q116 10 168 24Q206 30 212 60Q190 48 172 56Q150 42 124 52Q96 40 72 54Q44 46 20 60Z', '#e6ebf2') + part('M96 150L118 116L140 150L128 150V168H108V150Z', '#d9c9a4', 0.5) + line('M84 176L104 208M150 176L132 208M92 214H142', '#d9c9a4', 8) })
def('ain_olla', { w: 2, h: 1.05, draw: () => part('M30 20Q100 4 170 20L166 84Q100 104 34 84Z', '#8d97a0') + part(box(4, 34, 34, 14, 6), '#5c5963') + part(box(162, 34, 34, 14, 6), '#5c5963') + line('M52 34Q56 60 60 78', '#eef2f4', 6, 0.7) + line('M34 74Q100 92 166 74', '#4a5058', 4, 0.5) })
def('ain_cullera', { w: 0.6, h: 1.6, draw: () => part('M24 150L26 62H34L37 150Q30 156 24 150Z', '#a9713f') + part(ball(30, 36, 19, 27), '#b98050') + part(ball(31, 38, 11, 17), '#7a4d2c', 0.5) })
// The same toys as they sit in a hand: a hand turns what it holds, so there is a drawing for each way of holding it. dalt: arm up; costat: arm forward.
const grip = (toy: string, w: number, h: number) => (s: string) => s === 'dalt' ? at(120 + w / 2, 130 + h, 1, toy, 180) : at(120 + h / 2, 130 - w / 2, 1, toy, 90)
def('ain_os_ma', { w: 2.4, h: 3.2, draw: (s) => grip(bear(), 130, 185)(s) })
def('ain_robot_ma', { w: 2.4, h: 3.2, draw: (s) => grip(robot(), 120, 166)(s) })
def('ain_anec_cap', { w: 1.55, h: 2.5, draw: () => duck() })
