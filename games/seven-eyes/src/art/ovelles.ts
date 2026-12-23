// Ten sheep who are a cloud, a storm and a sleepover. Nine have a face of their own; the tenth is Paquita, and she runs it.
import { def } from './sprites.ts'
import { line, oval, piece } from './gat.ts'

const ink = '#2a1a16', at = (x: number, y: number, s: string, r = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${s}</g>`
/** A closed line of curls round an oval. */
const curls = (cx: number, cy: number, rx: number, ry: number, n: number, turn = 0) => {
  const p = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] }), r = Math.PI * (rx + ry) / n * 0.6
  return `M${p[0].map((v) => v.toFixed(1))}` + p.map((_, i) => `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${p[(i + 1) % n].map((v) => v.toFixed(1))}`).join('') + 'Z'
}
interface Who { wool: string; shade: string; skin: string; kind: number }
const WHITE = ['#f3ead6', '#ece0c6', '#f6efdf', '#e9dcc4', '#f1e6cf']
const wool = (w: Who, cx: number, cy: number, rx: number, ry: number, n: number, turn = 0) => piece(curls(cx, cy, rx, ry, n, turn), w.wool, [[-0.45, -0.3], [0.1, -0.5], [0.5, -0.1], [-0.15, 0.15], [0.3, 0.4], [-0.55, 0.35]].map(([x, y]) => line(`M${cx + x * rx - 8} ${cy + y * ry}q3 -11 11 -7q6 6 -2 10`, w.shade, 3.5, 0.75)).join(''), 11)
type Look = 'day' | 'bliss' | 'nap' | 'fly'
function head(w: Who, look: Look) {
  const k = w.kind, boss = k === 9, shut = look === 'bliss' || look === 'nap'
  const lid = (x: number, h: number) => `<path d="M${x - 9} -10H${x + 9}V${-10 + h}H${x - 9}Z" fill="${w.skin}"/>` + line(`M${x - 8} ${-10 + h}H${x + 8}`, ink, 2.5)
  const eye = (x: number, i: number) => {
    if (shut) return line(look === 'bliss' ? `M${x - 7} 0q7 -8 14 0` : `M${x - 7} -3q7 7 14 0`, boss ? '#f0dfb8' : ink, 3.5)
    if (look === 'fly') return oval(x, -3, 9, 10, '#fffaf0') + oval(x, -2, 3, 3.5, ink)
    const to = k === 1 ? (i ? -4 : 4) : boss ? 2 : 1
    return oval(x, -3, 8, 8.5, '#fffaf0') + oval(x + to, -2, 3.6, 4.4, ink) + (k === 4 ? lid(x, 8) : boss ? lid(x, 7) : k === 6 ? line(`M${x - 7} -10l-4 -5M${x} -12v-6M${x + 7} -10l4 -5`, ink, 2.5) : '')
  }
  return line('M-20 -8Q-40 -14 -44 2', w.skin, 14) + line('M20 -8Q40 -14 44 2', w.skin, 14) + line('M-24 -7Q-36 -10 -40 0M24 -7Q36 -10 40 0', '#c08a80', 5, 0.8)
    + piece('M-23 -16C-23 -30 23 -30 23 -16C25 4 20 30 0 32C-20 30 -25 4 -23 -16Z', w.skin, oval(0, 23, 17, 13, '#fff0c8', boss ? 0.12 : 0.35), 8)
    + [-11, 11].map(eye).join('') + (k === 2 && !shut ? `<g fill="none" stroke="#6b4a2c" stroke-width="3"><circle cx="-11" cy="-3" r="11"/><circle cx="11" cy="-3" r="11"/></g>` : '')
    + line('M-4 14L0 18L4 14M0 18V22', boss ? '#e8cfae' : ink, 3) + line(look === 'fly' ? 'M-4 26q4 5 8 0' : k === 7 ? 'M-3 25h6' : 'M-9 22Q0 30 9 22', boss ? '#e8cfae' : ink, 3) + (k === 3 && !shut ? '<path d="M-6 25H6V33H-6Z" fill="#fffaf0"/>' + line('M0 25V33', ink, 1.5) : '') + (k === 5 ? line('M6 24L34 14M34 14l8 -7M34 14l9 1', '#c9a23c', 3.5) : '')
    + (k === 0 ? piece(curls(0, -20, 23, 12, 8), w.wool, '', 6) : at(0, -26, piece(curls(0, 0, 19, 9, 7), w.wool, line('M-6 2q3 -8 9 -4', w.shade, 3), 6)))
    + (boss && look !== 'nap' ? line('M-13 -18L-3 -15M13 -18L3 -15', '#e8cfae', 3) : '')
}
const towels = ['#c9803a', '#4f7f86', '#d9b05a', '#8a5f7a', '#7d9a6a', '#4a6fa5', '#b98a5a', '#6d8f8a', '#a9789a', '#efe0c0']
/** Folded on the head, as in all good bath houses. */
const folded = (k: number) => piece('M-24 -30Q-26 -48 -4 -48Q24 -50 25 -34Q24 -26 0 -27Q-22 -25 -24 -30Z', towels[k], line('M-20 -38Q0 -44 22 -39', '#fff0c8', 5, 0.7), 6)
const legs = (d: string, w: Who) => line(d, w.kind === 9 ? '#2b2329' : '#5b463c', 11)
function sheep(w: Who, s: string) {
  const k = w.kind, boss = k === 9, bell = boss ? line('M86 74Q102 88 122 76', '#c9983a', 7) + oval(104, 88, 8, 9, '#e2b54a') + line('M104 90v5', ink, 3) : ''
  if (s === 'bany' || s === 'bany2') return wool(w, 80, 104, 56, 34, 11) + at(80, 66, head(w, s === 'bany' ? 'bliss' : 'day') + (boss ? piece('M-27 -22Q-34 -58 2 -58Q36 -56 27 -22Q0 -32 -27 -22Z', towels[9], line('M-20 -30Q-6 -44 18 -52M-6 -28Q10 -36 26 -40', '#b9a27c', 4), 8) + oval(0, -46, 9, 8, '#d9c39a') + (s === 'bany' ? [-11, 11].map((x) => oval(x, -2, 11, 11, '#6d8f4a') + oval(x, -2, 8.5, 8.5, '#cfe0a0') + oval(x - 3, -4, 1.5, 2.5, '#8fa858') + oval(x + 3, -1, 1.5, 2.5, '#8fa858')).join('') : '') : folded(k)), k % 2 ? -5 : 5, 1.12)
  if (s === 'llit' || s === 'llit2') return wool(w, 80, 108, 52, 32, 11) + at(80, 72, head(w, s === 'llit' ? 'nap' : 'day') + (boss && s === 'llit' ? piece('M-27 -12Q0 -20 27 -12Q29 8 10 8Q2 6 0 0Q-2 6 -10 8Q-29 8 -27 -12Z', '#8a5f7a', line('M-17 -3q5 5 10 0M7 -3q5 5 10 0', '#f0dfb8', 3), 5) : ''), [-9, 5, 0, 12, -14, 7, -4, 0, 10, 0][k], 1.12)
  const fly = s === 'salta', cape = s.startsWith('capa'), run = s === 'corre1' || s === 'capa1' ? 1 : s === 'corre2' || s === 'capa2' ? -1 : 0
  if (s === 'mana' || s === 'mana2') return legs('M56 100V132M72 104V134M94 104V134M108 100V132', w) + wool(w, 80, 82, 54, 38, 12) + at(80, 56, head(w, 'day'), s === 'mana' ? 0 : -9, 1.12) + line('M56 84Q80 104 104 84', '#c9983a', 7) + oval(80, 98, 8, 9, '#e2b54a') + line('M80 100v5', ink, 3)
  return legs(fly ? 'M46 96L22 112M60 102L42 124M92 102L112 122M104 94L130 106' : run ? `M48 98L${48 - 14 * run} 132M62 102L${62 + 14 * run} 133M90 102L${90 - 14 * run} 133M102 98L${102 + 14 * run} 132` : 'M48 98V132M62 102V134M90 102V134M102 98V132', w)
    + wool(w, 22, 72, 11, 10, 6) + wool(w, 72, 76, 48, 36, 12, k * 0.2) + bell + (cape ? piece('M108 52Q70 30 28 44Q10 60 2 96Q30 108 62 92Q96 88 112 70Z', towels[k], line('M20 66Q60 52 104 60M10 88Q50 80 84 80', '#fff0c8', 5, 0.7), 9) : '') + at(112, fly ? 48 : 54, head(w, fly && !boss ? 'fly' : 'day'), fly ? -12 : (k % 3 - 1) * 5)
}
for (let i = 0; i < 9; i++) def(`oveella${i}`, { w: 1.65, h: 1.4, draw: (s) => sheep({ wool: WHITE[i % 5], shade: '#b9a582', skin: ['#cda27c', '#d9b28c', '#b98a6a'][i % 3], kind: i }, s) })
def('ovepaquita', { w: 1.65, h: 1.4, draw: (s) => sheep({ wool: '#3a323c', shade: '#7a6c7e', skin: '#5b4a50', kind: 9 }, s) })

/** Pol's pocket, from "something in there" to "weather". */
def('ovebutxaca', { w: 3, h: 2.7, draw: (s) => {
  const w: Who = { wool: '#f3ead6', shade: '#b9a582', skin: '#d9b28c', kind: 7 }, n = Number(s[0]), leg = (x: number, y: number, r: number) => at(x, y, line('M0 0V26', '#5b463c', 11) + line('M0 26v5', ink, 11), r), ear = (x: number, y: number, r: number) => at(x, y, line('M0 0Q2 -16 14 -20', '#cda27c', 13), r)
  const puff = n === 0 ? '' : n === 1 ? wool(w, 150, 178, 40, 24, 9) : n === 2 ? leg(96, 150, 70) + ear(192, 140, 30) + wool(w, 150, 164, 60, 42, 12) : n === 3
    ? leg(66, 150, 75) + leg(226, 180, -70) + ear(110, 88, -40) + wool(w, 150, 148, 86, 62, 14) + wool(w, 206, 120, 38, 30, 9)
    : leg(42, 166, 78) + leg(258, 190, -76) + leg(74, 84, 130) + ear(222, 78, 30) + wool(w, 150, 152, 108, 76, 16) + wool(w, 84, 112, 42, 34, 9) + wool(w, 220, 118, 44, 36, 9) + at(150, 74, `<g>${wool({ wool: '#3a323c', shade: '#7a6c7e', skin: '#5b4a50', kind: 9 }, 0, 26, 44, 22, 10)}${head({ wool: '#3a323c', shade: '#7a6c7e', skin: '#5b4a50', kind: 9 }, 'day')}</g>`, s === '4b' ? -9 : 4, 1.22)
  const half = [44, 48, 56, 66, 74][n], low = [0, 0, 4, 10, 16][n]
  return puff + piece(`M${150 - half} ${178 - low}Q150 ${188 + low * 0.4} ${150 + half} ${178 - low}L${150 + half + low * 0.5} ${238}Q150 ${264} ${150 - half - low * 0.5} ${238}Z`, '#6f8f58', line(`M${150 - half} ${190 - low}Q150 ${200 + low * 0.4} ${150 + half} ${190 - low}`, '#40592c', 8) + line(`M${150 - half} 214Q150 236 ${150 + half} 214`, '#dfe6c4', 7, 0.6), 9) + line(`M${150 - half + 9} ${200 - low}V234Q150 252 ${150 + half - 9} 234V${200 - low}`, '#efe0c0', 3, 0.8).replace('/>', ' stroke-dasharray="7 8"/>')
} })

// ---- The bathroom
def('ovebanyera', { w: 9, h: 2.5, draw: () => `<path d="M150 200Q120 236 96 242H168Q190 230 200 206ZM750 200Q780 236 804 242H732Q710 230 700 206Z" fill="#b98a3a"/>` + piece('M56 52H844Q836 176 760 210Q450 236 140 210Q64 176 56 52Z', '#e9e2d0', line('M120 90Q130 160 190 190', '#fffaf0', 12, 0.8) + line('M180 212Q460 232 740 206', '#8a9a94', 14, 0.35) + Array.from({ length: 13 }, (_, i) => `<path d="M${180 + i * 45} 126q9 9 0 18q-9 -9 0 -18z" fill="#4f7f86" fill-opacity=".8"/>`).join(''), 24) + piece('M26 34Q26 20 44 20H856Q874 20 874 34Q874 58 850 60H50Q26 58 26 34Z', '#f7f1e2', line('M50 50H850', '#a9b2a6', 6, 0.6), 7) })
// Tall and empty on top: the finger that lands on a wet head has landed on the bath.
def('oveescuma', { w: 8.6, h: 2.35, draw: (s) => { const o = s === 'b' ? 8 : 0; return at(0, 120, Array.from({ length: 13 }, (_, i) => piece(curls(48 + i * 63, 72 - ((i * 37 + o * 3) % 24), 34 + ((i * 13 + o) % 12), 24 + ((i * 7) % 9), 8, i + o), i % 3 ? '#fbf7ea' : '#e3ece6', line(`M${36 + i * 63} 60q8 -10 18 -4`, '#a9c2cc', 3.5), 8)).join('') + [120, 330, 505, 700].map((x, i) => `<circle cx="${x + o}" cy="${22 + i * 3}" r="${8 + (i % 2) * 3}" fill="#dfeae8" stroke="#a9c2cc" stroke-width="3"/>`).join('')) } })
def('ovegalleda', { w: 2, h: 1.5, draw: () => piece('M18 34H182L160 142H40Z', '#7f8f9a', line('M24 62H176M34 116H166', '#55636e', 6, 0.7) + line('M52 44L64 134', '#d3dde0', 9, 0.6), 14) + piece(curls(100, 32, 74, 12, 14), '#fbf7ea', '', 6) + line('M18 40Q-2 90 34 96', '#55636e', 5) })
def('oveanec', { w: 1.3, h: 1.15, draw: (s) => piece('M12 66Q26 78 48 66Q72 52 92 70Q112 84 96 102Q60 114 28 104Q8 92 12 66Z', '#e6bd45', line('M44 82Q60 98 82 84', '#b98a24', 5), 9) + piece('M58 44Q58 14 86 14Q112 16 110 44Q106 68 84 68Q60 66 58 44Z', '#ecc64e', '', 8) + piece('M104 40Q124 38 126 48Q118 58 100 54Z', '#c9803a', '', 4) + (s === 'serè' ? line('M78 38q8 -8 15 0', ink, 4) : oval(88, 38, 7, 8, '#fffaf0') + oval(90, 39, 3.5, 4, ink) + line('M74 24L96 32', ink, 5)) + (s === 'tovallola' ? piece('M58 28Q64 4 88 6Q110 8 112 28Q86 16 58 28Z', '#c9803a', line('M64 22Q86 10 108 22', '#fff0c8', 4), 5) : '') })
def('oveesquitx', { w: 2.2, h: 1.3, draw: () => line('M110 120Q100 60 110 20M84 122Q56 70 40 60M136 122Q162 70 182 58M66 124Q34 104 14 104M154 124Q186 104 206 106', '#cfe0e4', 11) + [[110, 12], [32, 52], [190, 50], [70, 32], [150, 30]].map(([x, y]) => oval(x, y, 7, 9, '#e6f0f0')).join('') })
def('overaspall', { w: 1.3, h: 0.7, draw: () => line('M14 54Q26 40 34 60M44 56v8M60 56v8M76 56v8M92 56v8', '#efe0c0', 9) + line('M20 52V64M34 52V66M48 52V66M62 52V66M76 52V66M90 52V66M104 52V64', '#efe0c0', 8) + piece('M8 34Q8 14 64 14Q122 14 122 34Q122 52 64 52Q8 52 8 34Z', '#a9783f', line('M20 30Q64 20 110 30', '#e0b87a', 5), 7) })
def('ovepetjades', { w: 6, h: 0.5, bare: true, draw: () => Array.from({ length: 12 }, (_, i) => { const x = 20 + i * 48, y = i % 2 ? 14 : 32; return oval(x, y, 9, 5, '#dfeae8', 0.75) + oval(x + 12, y + 3, 9, 5, '#dfeae8', 0.75) }).join('') })

// ---- Pol's bed, seen from the long side: ten fit, if nobody is Pol
const PATCH = ['#8a5f7a', '#c9983a', '#5f7f74', '#b98a5a', '#4a6fa5', '#7d9a6a', '#a9789a', '#d9b98a']
def('ovellit', { w: 11.2, h: 3.9, draw: () => piece('M14 380V60Q14 20 46 20Q80 20 80 60V380Z', '#8a5f38', line('M34 50V370', '#c9985a', 7, 0.6), 12) + piece('M1040 380V60Q1040 20 1074 20Q1106 20 1106 60V380Z', '#8a5f38', line('M1060 50V370', '#c9985a', 7, 0.6), 12) + `<path d="M70 200H1050V340H70Z" fill="#6b4626"/>` + piece('M76 176Q560 158 1044 176V262H76Z', '#efe6d2', line('M100 200Q560 184 1020 200', '#c9b797', 5), 12) + [0, 1, 2, 3, 4].map((i) => piece(`M${88 + i * 190} 178Q${84 + i * 190} 104 ${120 + i * 190} 110Q${180 + i * 190} 98 ${240 + i * 190} 110Q${276 + i * 190} 106 ${270 + i * 190} 178Q${180 + i * 190} 196 ${88 + i * 190} 178Z`, i % 2 ? '#e3ece6' : '#f7f1e2', line(`M${112 + i * 190} 160q20 -20 30 -18M${248 + i * 190} 160q-16 -20 -28 -16`, '#b9c2b6', 4), 10)).join('') })
def('ovemanta', { w: 10, h: 4.1, draw: (s) => {
  const full = s === 'plena', top = Array.from({ length: 10 }, (_, i) => `Q${10 + i * 98 + 49} ${full ? 10 + (i % 3) * 7 : 40} ${10 + (i + 1) * 98} ${full ? 46 : 44}`).join(''), d = `M10 46${top}L984 262Q960 284 930 266T860 268T790 266T720 268T650 266T580 268T510 266T440 268T370 266T300 268T230 266T160 268T90 266Q40 286 16 262Z`
  return at(0, 120, piece(d, '#a9789a', Array.from({ length: 40 }, (_, i) => { const x = 8 + (i % 10) * 98, y = 20 + Math.floor(i / 10) * 64, c = PATCH[(i * 3 + Math.floor(i / 10) * 2) % 8]; return `<path d="M${x} ${y}h98v64h-98z" fill="${c}"/>` + (i % 2 ? oval(x + 26, y + 20, 6, 6, '#f4e6c8', 0.7) + oval(x + 68, y + 42, 6, 6, '#f4e6c8', 0.7) : line(`M${x + 12} ${y + 18}h74M${x + 12} ${y + 44}h74`, '#f4e6c8', 4, 0.5)) + `<path d="M${x} ${y}h98v64h-98z" fill="none" stroke="#f4e6c8" stroke-opacity=".7" stroke-width="3" stroke-dasharray="8 7"/>` }).join('') + (full ? Array.from({ length: 10 }, (_, i) => line(`M${24 + i * 98} 60Q${36 + i * 98} 110 ${20 + i * 98} 170`, '#2a1030', 13, 0.16)).join('') : '') + line(`M10 62${top.replace(/ (\d+)(?=Q|$)/g, (_, y) => ` ${Number(y) + 14}`)}`, '#f7f1e2', 20), 20))
} })
def('oveangel', { w: 1.9, h: 1.8, draw: (s) => `<ellipse cx="95" cy="20" rx="34" ry="10" fill="none" stroke="#e2b54a" stroke-width="6"/>` + piece('M60 170Q10 150 12 96Q30 84 66 116ZM130 170Q180 150 178 96Q160 84 124 116Z', '#f7f1e2', line('M26 104Q40 130 58 146M164 104Q150 130 132 146', '#b9c2cc', 5), 8) + piece('M52 174Q54 104 95 102Q136 104 138 174Z', '#d9c9e0', line('M80 114l-8 58M110 114l8 58', '#8a7a9a', 4, 0.6), 10) + piece('M64 72Q62 38 95 36Q128 38 126 72Q122 104 95 106Q68 104 64 72Z', '#dca57c', oval(76, 84, 7, 5, '#c06a52', 0.5) + oval(114, 84, 7, 5, '#c06a52', 0.5), 8) + piece('M58 66Q56 26 95 28Q134 26 132 66Q118 48 95 50Q72 48 58 66Z', '#8a5a34', line('M66 52q10 -14 22 -16M124 52q-10 -14 -22 -16', '#c08a52', 4), 7) + (s === 'desperta' ? [82, 108].map((x) => oval(x, 72, 8, 9, '#fffaf0') + oval(x, 73, 3, 3.5, ink)).join('') + line('M86 92h18', ink, 4) : line('M75 74q7 6 14 0M101 74q7 6 14 0', ink, 4) + oval(95, 91, 5, 6, '#4a2024')) })
