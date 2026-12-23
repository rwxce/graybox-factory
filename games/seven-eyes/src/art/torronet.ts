// Jan's business: glue, slippers, a pigeon that finds out, and the paper man that makes it legal.
import { def } from './sprites.ts'
import { line, oval, piece, slab } from './junts.ts'

/** The Innocents' paper man, cut from a folded newspaper margin. Used on backs, on the orders paper and wherever a prank is legal. */
const MAN = 'M75 10Q104 10 104 38Q104 58 90 66L92 76L138 60Q148 62 146 76L142 86L98 108L100 138L124 186Q126 200 112 202L98 202L75 152L52 202L38 202Q24 200 26 186L50 138L52 108L8 86L4 76Q2 62 12 60L58 76L60 66Q46 58 46 38Q46 10 75 10Z'
const paperMan = () => piece(MAN, '#fbf6e6', [4, 10, 142, 192],
  line('M75 66V150M30 74L56 92M120 74L94 92M56 122H94', '#9aa6ae', 3, 0.7) + `<g fill="#4a5a80"><circle cx="65" cy="34" r="5"/><circle cx="86" cy="34" r="5"/></g>` + line('M58 45Q75 62 93 45', '#4a5a80', 5, 1) + '<g fill="#4a5a80"><circle cx="75" cy="92" r="4"/><circle cx="75" cy="108" r="4"/><circle cx="75" cy="124" r="4"/></g>', { soft: 0.45 }) + `<g transform="rotate(-9 75 74)">${piece('M52 66H100L96 72L100 78L96 84H54L50 78L54 72Z', '#d9b45c', [50, 66, 50, 18])}</g>`
def('llufa', { w: 1.5, h: 2.1, draw: paperMan })

// Hung on somebody who faces right: it hangs off the back, not over the belly.
def('llufa-esquena', { w: 3.5, h: 2.5, draw: () => `<g transform="translate(6 30) rotate(9 75 74)">${paperMan()}</g>` })

const slipper = (x: number, y: number) => piece(`M${x + 2} ${y + 34}Q${x} ${y + 12} ${x + 16} ${y + 10}Q${x + 40} ${y + 16} ${x + 56} ${y + 2}Q${x + 96} ${y + 4} ${x + 98} ${y + 34}Z`, '#8a6a4c', [x, y, 98, 34], `<g stroke="#e8cf9a" stroke-opacity=".7" stroke-width="5">${[10, 30, 50, 70, 90].map((i) => `<path d="M${x + i} ${y - 4}V${y + 40}"/>`).join('')}<path d="M${x} ${y + 12}H${x + 100}M${x} ${y + 26}H${x + 100}"/></g>`) + piece(oval(x + 26, y + 13, 20, 7), '#f1e4c6', [x + 6, y + 6, 40, 14]) + piece(slab(x - 2, y + 32, 102, 8, 4), '#4f3524', [x - 2, y + 32, 102, 8]) + piece(oval(x + 78, y + 6, 12, 10), '#e3c078', [x + 66, y - 4, 24, 20])
const goo = (d: string, box: [number, number, number, number]) => piece(d, '#dfe0a4', box, '', { soft: 0.6 })
def('sabatilles', { w: 2.6, h: 0.9, draw: (s) => slipper(120, 34) + slipper(18, 40) + (s === 'cola' ? goo('M6 82Q10 70 30 74Q60 66 90 74Q130 64 160 72Q200 62 236 70Q256 74 252 84H8Z', [6, 64, 248, 20]) + goo('M40 74L46 52Q50 46 54 54L58 74Z', [40, 48, 18, 26]) : '') })
// What is left on the floor when the wearer leans: strings.
def('cola-fils', { w: 2.6, h: 0.9, draw: () => goo('M4 84Q8 66 22 70L20 40Q24 30 30 42L38 68Q48 64 54 66L48 22Q54 12 60 24L72 66Q100 60 120 68L112 34Q118 26 124 36L136 68Q190 60 236 72Q258 76 254 86H6Z', [4, 14, 252, 72]) })
const POT = 'M22 34H92Q104 40 102 56L98 118Q58 130 16 118L12 56Q10 40 22 34Z'
def('cola', { w: 1.14, h: 1.4, draw: () => piece(POT, '#5f8f7a', [12, 34, 92, 90], line('M12 60H104M14 112H102', '#2f5648', 5, 0.6)) + piece(slab(24, 66, 66, 40, 5), '#f1ead8', [24, 66, 66, 40], line('M36 100V80Q38 74 42 80V88V76Q46 70 50 76V86M66 100V80Q70 74 74 80V88V76Q78 72 80 78V96', '#8a5a3a', 5, 0.9) + line('M50 92Q58 98 66 92', '#c9b840', 7, 1)) + piece(slab(18, 20, 78, 18, 6), '#cfa552', [18, 20, 78, 18]) + goo('M28 18Q56 2 88 18L90 40Q92 62 84 62Q76 62 78 40L62 34Q64 52 56 52Q50 50 50 34L28 32Z', [28, 8, 64, 54]) })
// Held: drawn from the hand down, because arms hang.
def('pinzell-cola', { w: 0.7, h: 2.6, draw: () => piece('M30 118H40L42 190H28Z', '#b5793f', [28, 118, 14, 72]) + piece('M22 188H48V206H22Z', '#9aa0a0', [22, 188, 26, 18]) + piece('M22 204H48Q54 230 44 250Q34 256 26 250Q16 230 22 204Z', '#dfe0a4', [18, 204, 34, 50], line('M28 208V244M35 208V250M42 208V244', '#9a9650', 3, 0.6)) })

const wing = (up: boolean) => up ? piece('M70 70Q40 30 52 6Q74 6 84 20Q98 14 106 30Q122 34 116 72Z', '#7f8796', [44, 6, 76, 66], line('M62 22L82 66M84 24L94 66M106 34L104 68', '#4a5060', 4, 0.5)) : piece('M66 62Q90 48 118 64Q132 92 108 116Q100 126 88 118Q74 124 70 108Q52 90 66 62Z', '#7f8796', [56, 52, 72, 72], line('M76 104Q92 96 110 100M72 88Q92 80 118 84', '#4a5060', 4, 0.5))
const pigeon = (up: boolean | null, wide = false) => piece('M18 66Q4 62 6 52L42 50Q60 36 96 44Q118 46 132 32Q136 18 154 20Q172 24 170 44Q162 62 158 74Q146 106 102 108Q56 106 40 72Z', '#a9adb6', [6, 18, 166, 90], '<path d="M130 46Q150 58 168 48L160 78Q142 74 128 60Z" fill="#7d6f94"/><path d="M134 44Q150 54 168 46" stroke="#7ba08c" stroke-width="7" fill="none"/>') + piece('M168 34L184 40L168 46Z', '#d8a64a', [168, 34, 16, 12]) + `<circle cx="156" cy="34" r="${wide ? 9 : 7}" fill="#fbf3df" stroke="#6b4a2c" stroke-width="2"/><circle cx="${wide ? 157 : 158}" cy="35" r="${wide ? 2.6 : 3.4}" fill="#1b100e"/>` + (up === null ? piece('M44 62Q78 46 112 58Q104 90 74 90Q46 84 20 74Q36 70 44 62Z', '#7f8796', [20, 50, 92, 40], line('M44 74Q70 76 98 66M50 84Q74 84 94 76', '#4a5060', 4, 0.5)) : '')
def('colom', { w: 1.9, h: 1.7, draw: (s) => {
  const legs = line(s === 'b' ? 'M88 134L74 162M106 134L122 160M66 162H82M114 160H132' : 'M92 134L88 162M106 134L108 162M80 162H96M100 162H118', '#c9785a', 6, 1)
  if (s === 'dalt') return `<g transform="translate(0 32)">${pigeon(true, true)}${line('M88 106V132M106 106V132', '#c9785a', 6, 1)}</g><g transform="translate(0 28)">${wing(true)}</g>`
  if (s === 'baix') return `<g transform="translate(0 32)">${pigeon(false, true)}${line('M88 106V132M106 106V132', '#c9785a', 6, 1)}${wing(false)}</g>`
  return `${legs}<g transform="translate(0 ${s === 'b' ? 28 : 32})">${pigeon(null)}</g>`
} })
def('test-planta', { w: 3, h: 4.4, draw: () => {
  const leaf = (x: number, y: number, a: number, k: number, c: string) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${piece('M0 0Q-34 -50 0 -124Q36 -50 0 0Z', c, [-26, -124, 52, 124], line('M0 0V-116M0 -30L-16 -48M0 -30L16 -48M0 -62L-14 -78M0 -62L14 -78', '#23402c', 3, 0.5))}</g>`
  return line('M150 250Q140 180 150 90M150 240Q190 180 226 150M150 240Q100 190 70 160', '#4a5a34', 9, 1) + leaf(70, 170, -58, 0.95, '#4c7a4e') + leaf(226, 160, 56, 1, '#5b8a56') + leaf(148, 130, -4, 1, '#6a9a5e') + leaf(120, 210, -34, 1.05, '#5b8a56') + leaf(184, 210, 30, 1.08, '#4c7a4e') + leaf(150, 236, 6, 0.8, '#78a566') +
    piece(oval(150, 268, 98, 14), '#4a3226', [52, 254, 196, 28]) + piece('M58 284H242L218 420Q150 434 82 420Z', '#b0714a', [58, 284, 184, 146], line('M76 336Q96 318 116 336T156 336T196 336T236 336M84 366H220', '#e8c89a', 7, 0.7)) + piece(slab(44, 264, 212, 30, 10), '#bf7f54', [44, 264, 212, 30])
} })
const sock = (x: number, c: string) => piece(`M${x} 30H${x + 34}V92Q${x + 40} 104 ${x + 62} 110Q${x + 72} 122 ${x + 58} 130H${x + 14}Q${x - 4} 122 ${x} 92Z`, c, [x, 30, 70, 100], `<path d="M${x - 4} 46H${x + 40}M${x - 4} 62H${x + 40}" stroke="#f4e6c8" stroke-opacity=".7" stroke-width="7"/>`) + piece(slab(x + 10, 14, 10, 28, 3), '#c99a58', [x + 10, 14, 10, 28])
def('estenedor', { w: 7, h: 1.9, draw: () => line('M4 18Q350 44 696 18', '#d9c9a0', 5, 1) + sock(70, '#7d5a86') + sock(170, '#c08a4a') + piece('M300 32H452L444 170Q376 180 308 170Z', '#dfe3da', [300, 32, 152, 140], line('M340 40V168M400 40V170', '#7f93a0', 5, 0.35)) + piece(slab(316, 18, 10, 28, 3), '#c99a58', [316, 18, 10, 28]) + piece(slab(426, 18, 10, 28, 3), '#c99a58', [426, 18, 10, 28]) + sock(520, '#5b8a72') + sock(612, '#7d5a86') })
