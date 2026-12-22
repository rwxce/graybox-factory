// Small helpers for building the interface: elements, and pixel pictures that sit on the interface's own grid.
export type Kid = Node | string | null | undefined | false
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls
  for (const k of kids) if (k) e.append(k)
  return e
}
export function button(cls: string, label: string | null, press: () => void, ...kids: Kid[]) {
  const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = press; return b
}
export const INK: Record<string, string> = { k: '#14101f', n: '#1d182c', d: '#2f2a4a', D: '#4a4470', p: '#766d99', m: '#4f6b58', M: '#35493f', b: '#c9b48a', w: '#f1e4c3', s: '#8a7857', r: '#5d4a3f', t: '#6ff2d6', T: '#2f8f82', e: '#ff8a3d', E: '#a94e25' }
// A canvas of w x h art pixels, shown one art pixel to one interface unit.
export function board(w: number, h: number, cls = '') {
  const c = el('canvas', 'px ' + cls); c.width = w; c.height = h; c.style.setProperty('--w', String(w)); c.style.setProperty('--h', String(h)); c.setAttribute('aria-hidden', 'true')
  return c
}
export function stamp(g: CanvasRenderingContext2D, art: string, x: number, y: number, swap?: Record<string, string>) {
  art.split('/').forEach((row, j) => [...row].forEach((ch, i) => { const k = swap?.[ch] ?? ch; if (INK[k]) { g.fillStyle = INK[k]; g.fillRect(x + i, y + j, 1, 1) } }))
}
export const size = (art: string) => { const r = art.split('/'); return [Math.max(...r.map((x) => x.length)), r.length] as const }
export function pic(name: keyof typeof PICS, cls = '', swap?: Record<string, string>) { const [w, h] = size(PICS[name]), c = board(w, h, cls); stamp(c.getContext('2d')!, PICS[name], 0, 0, swap); return c }

export const PICS = {
  heart: '.kk...kk./kwwk.kwbk/kwbbkbbbk/kbbbbbbsk/kbbbbbbsk/.kbbbbsk./..kbbsk../...ksk.../....k....',
  gold: '..kkkk../.kwwbbk./kwbbbbsk/kwbkkbsk/kwbkkbsk/kbbbbbsk/.kbsssk./..kkkk..',
  ore: '...kkk../..kwppk./.kwpppDk/kwpppDDk/kpppDDdk/.kDDDdk./..kkkk..',
  relic: '...kk.../..kttk../.kttTTk./kttwTTTk/kttTTTTk/.ktTTTk./..kTTk../...kk...',
  soul: '....k..../...ktk.../..kttk.k./.kttk.ktk/.kttkkttk/kttttttTk/kttwwttTk/kttwwtTTk/.kttttTk./..kkkkk..',
  candle: '..k../.ktk./.ktk./.kTk./kkkkk/kwbsk/kwbsk/kwbsk/kwbsk/kwbsk/kkkkk',
  stub: '...../...../...../...../...../...../...../.kkk./kwbsk/kbbsk/kkkkk',
  hand: 'kk....../kwk...../kwwk..../kwwwk.../kwwwwk../kwwwwwk./kwwkkkk./kwk...../kk......',
  mute: '...kk..k..k/.kkwk.kwkwk/kwwwk..kwk./kwwwk.kwkwk/kwwwk..k.k./.kkwk....../...kk......',
  phone: '.kkkkkkkkkkkkkk./kwwwwwwwwwwwwwwk/kwDDDDDDDDDDDDwk/kwDDDDDDDDDDDbwk/kwDDDDDDDDDDDbwk/kwDDDDDDDDDDDDwk/kwwwwwwwwwwwwwwk/.kkkkkkkkkkkkkk.',
  lock: '..kkkk../.kppppk./.kpkkpk./kkkkkkkk/kpppppDk/kppkkpDk/kpppppDk/kkkkkkkk',
  back: '...k..../..kwk.../.kwwkkkk/kwwwwwwk/.kwwkkkk/..kwk.../...k....',
  pause: 'kkkk.kkkk/kwbk.kwbk/kwbk.kwbk/kwbk.kwbk/kwbk.kwbk/kwbk.kwbk/kwbk.kwbk/kkkk.kkkk',
  shield: 'kkkkkkkkk/kwwwkbbbk/kwwbkbbsk/kwbbkbssk/kkkkkkkkk/kwbbkbssk/.kbbkbsk./..kbkbk../...kkk...',
  roll: '..kkkkk../.kwwwwwk./kwwkkkwwk/kwk...kwk/kwk.kkkwk/kwk.kwwwk/kwwk.kwk./.kwwk.k../..kkk....',
  swap: '...k....../..kwk...../.kwwkkkkk./kwwwwwwwwk/.kwwkkkkk./..kkkkwk../.kkkkkwwk./kbbbbbbbbk/.kkkkkbbk./.....kbk../......k...',
  // the places on the road, 20 wide
  grave: '......kkkkkk......../....kkppppkk......../...kpppppDDk......../...kppkkpDDk......../...kpkkkkDDk......../...kppkkpDDk......../...kppkkpDDk......../...kpppppDDk......../...kppppDDDk......../...kpppDDDDk......../..kkkkkkkkkkkkkkkkk./.krrrrrrrrrrrrrrrrrk/.krkkkkkkkkkkkkkkkrk/..kkkkkkkkkkkkkkkkk.',
  wilds: '.......kkkk........./.....kkmmmmkk......./....kmmmmmmMMk....../...kmmmmmmMMMMk...../...kmmmmMMmmMMk...../..kmmmmmmmmmMMMk..../..kmmMMmmmmMMMMk..../...kMMMMMMMMMMkkkk../....kkMMkrkMkkmmmMk./......kkkrkkkmmmmMMk/........krk.kmmMMMMk/........krk..kkMMkk./.......krrk....kr.../......krrrrk..krrk../......kkkkkk..kkkk..',
  cave: '......kkkkkkkk....../....kkppppppDDkk..../...kppppppppDDDDk.../..kpppppkkkkpDDDDk../..kppppkkkkkkpDDDk../.kppppkkkkkkkkpDDDk./.kpppkkkkkkkkkkDDDk./kppppkkkkkkkkkkDDDDk/kpppkkkkkttkkkkkDDDk/kpppkkkkktTkkkkkDDDk/kppDkkkkkkkkkkkkDDDk/kpDDkkkkkkkkkkkkDDDk/kkkkkkkkkkkkkkkkkkkk',
  smith: '..kkkkkkkkkkkkkkkk../.kwwwwwwwwwwwwppDk../..kppppppppppppDDkkk/...kkkpppppppDDDDDDk/......kpppppDDDkkkk./.......kpppDDk....../.......kpppDDk....../......kppppDDDk...../....kkpppppDDDDkk.../...kpppppppDDDDDDk../...kkkkkkkkkkkkkkk..',
  rescue: '.......kkkkkk......./......kbk..kbk....../...kkkkkkkkkkkkkk.../..kbbbbbbbbbbbbbbk../..kkkkkkkkkkkkkkkk../..kb.kb.wwww.bk.bk../..kb.kb.wkkw.bk.bk../..kb.kb.wwww.bk.bk../..kb.kb..ww..bk.bk../..kb.kbwwwwwwbk.bk../..kb.kbwwwwwwbk.bk../..kb.kb.wwww.bk.bk../..kkkkkkkkkkkkkkkk../..kssssssssssssssk../..kkkkkkkkkkkkkkkk..',
  shrine: '.........kk........./........kttk......../.......kttTk......../.......kttwtk......./.......kTwwTk......./........kkkk......../.....kkkkkkkkkk...../....kwwbbbbbbssk..../.....kkkkkkkkkk...../......kbbbbssk....../......kbbbbssk....../......kbbbbssk....../.....kkkkkkkkkk...../....kwbbbbbbbssk..../....kkkkkkkkkkkk....',
  lair: 'k..k............k..k/bk.bk..........kb.kb/kbkbk..........kbkbk/.kbbbk.kkkkkk.kbbbk./..kkbbkbbbbbbkbbkk../....kkbwwwwwwbkk..../....kwwwwwwwwwwk..../....kweekwwkeewk..../....kweekwwkeewk..../....kbwwwwwwwwbk..../.....kkbwkkwbkk...../.......kwwwwk......./.......kbkkbk......./........k..k........',
  other: '....kkkkkk..../..kkwwwwbbkk../.kwwbbbbbbssk./.kwbkkkkbbssk./.kkkk..kbbssk./......kbbssk../.....kbbssk.../.....kbbsk..../.....kkkkk..../.....kbbsk..../.....kkkkk....',
  death: '....kkkkkkkk..../...kwwwwbbbbk.../..kwwwbbbbbbsk../..kwwkkkkkkbsk../.kwwkkkkkkkkssk./.kwbkkkkkkkkssk./.kwbkkttkttkssk./.kwbkkttkttkssk./.kwbkkkkkkkkssk./.kwbbkkkkkkbssk./..kwbbkkkkbbsk../.kwwwbbkkbbbssk./kwwwbbbbbbbbsssk/kwwbbbbbbbbbbssk/kwbbbbbbbbbbbssk/kkkkkkkkkkkkkkkk',
} as const
