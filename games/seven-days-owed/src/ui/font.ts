// The game's own pixel font, drawn here and turned into a real TrueType font when the page opens: real HTML text, on the picture's grid.
// Rows go from the top of a capital down; letters with a tail have two more. One # is one pixel.
const GLYPHS: Record<string, string> = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.', C: '.###./#...#/#..../#..../#..../#...#/.###.',
  D: '####./.#..#/.#..#/.#..#/.#..#/.#..#/####.', E: '####/#.../#.../###./#.../#.../####', F: '####/#.../#.../###./#.../#.../#...',
  G: '.###./#...#/#..../#..##/#...#/#...#/.###.', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#', I: '###/.#./.#./.#./.#./.#./###',
  J: '..##/...#/...#/...#/...#/#..#/.##.', K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#.../#.../#.../#.../#.../#.../####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#', O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/####./#..../#..../#....', Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..', U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..', W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  a: '//.##./...#/.###/#..#/.###', b: '#.../#.../###./#..#/#..#/#..#/###.', c: '//.###/#.../#.../#.../.###', d: '...#/...#/.###/#..#/#..#/#..#/.###',
  e: '//.##./#..#/####/#.../.###', f: '..#/.#./###/.#./.#./.#./.#.', g: '//.###/#..#/#..#/#..#/.###/...#/.##.', h: '#.../#.../###./#..#/#..#/#..#/#..#',
  i: '#//#/#/#/#/#', j: '.#//.#/.#/.#/.#/.#/.#/#.', k: '#.../#.../#..#/#.#./##../#.#./#..#', l: '#./#./#./#./#./#./.#',
  m: '//##.#./#.#.#/#.#.#/#.#.#/#.#.#', n: '//###./#..#/#..#/#..#/#..#', o: '//.##./#..#/#..#/#..#/.##.', p: '//###./#..#/#..#/#..#/###./#.../#...',
  q: '//.###/#..#/#..#/#..#/.###/...#/...#', r: '//#.#/##./#../#../#..', s: '//.###/#.../.##./...#/###.', t: '.#./.#./###/.#./.#./.#./..#',
  u: '//#..#/#..#/#..#/#..#/.###', v: '//#...#/#...#/.#.#./.#.#./..#..', w: '//#.#.#/#.#.#/#.#.#/#.#.#/.#.#.', x: '//#..#/#..#/.##./#..#/#..#',
  y: '//#..#/#..#/#..#/#..#/.###/...#/.##.', z: '//####/...#/.##./#.../####', 'ı': '//#/#/#/#/#',
  0: '.##./#..#/#..#/#..#/#..#/#..#/.##.', 1: '..#./.##./..#./..#./..#./..#./.###', 2: '.##./#..#/...#/..#./.#../#.../####', 3: '###./...#/...#/.##./...#/...#/###.',
  4: '#..#/#..#/#..#/####/...#/...#/...#', 5: '####/#.../###./...#/...#/#..#/.##.', 6: '.##./#.../#.../###./#..#/#..#/.##.', 7: '####/...#/...#/..#./..#./.#../.#..',
  8: '.##./#..#/#..#/.##./#..#/#..#/.##.', 9: '.##./#..#/#..#/.###/...#/...#/.##.',
  '.': '//////#', ',': '//////.#/.#/#.', ':': '///#///#', ';': '///.#///.#/#.', '!': '#/#/#/#/#//#', '¡': '//#//#/#/#/#/#', '?': '.##./#..#/...#/..#./.#..//.#..', '¿': '//..#.//..#./.#../#.../#..#/.##.',
  "'": '#/#', '’': '.#/.#/#.', '‘': '.#/#./#.', '"': '#.#/#.#', '“': '.#.#/#.#./#.#.', '”': '.#.#/.#.#/#.#.', '«': '//..#.#/.#.#./#.#../.#.#./..#.#', '»': '//#.#../.#.#./..#.#/.#.#./#.#..',
  '-': '///.../###', '–': '///..../####', '—': '///....../######', '+': '//..#../..#../#####/..#../..#..', '=': '///###//###', '×': '///#.#/.#./#.#', '/': '..#/..#/.#./.#./.#./#../#..', '\\': '#../#../.#./.#./.#./..#/..#',
  '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', '[': '##/#./#./#./#./#./##', ']': '##/.#/.#/.#/.#/.#/##', '{': '..#/.#./.#./#../.#./.#./..#', '}': '#../.#./.#./..#/.#./.#./#..',
  '%': '##..#/##..#/...#./..#../.#.../#..##/#..##', '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#', '*': '/#.#/.#./#.#', '#': '/.#.#./#####/.#.#./#####/.#.#.', $: '..#../.####/#.#../.###./..#.#/####./..#..', '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
  '<': '/..#/.#./#../.#./..#', '>': '/#../.#./..#/.#./#..', '|': '#/#/#/#/#/#/#/#', _: '///////####', '^': '.#./#.#', '~': '///.#.#/#.#.', '`': '#./.#', '·': '////#', '…': '//////#.#.#', '•': '///##/##', '°': '.#./#.#/.#.', 'º': '.#./#.#/.#.//###', 'ª': '.##/#.#/.##//###',
  '€': '..###/.#.../####./.#.../####./.#.../..###', '→': '//..#../...#./#####/...#./..#..', '←': '//..#../.#.../#####/.#.../..#..', '↑': '/..#../.###./#.#.#/..#../..#..', '↓': '/..#../..#../#.#.#/.###./..#..',
}
const MARKS: Record<string, string> = { '\u0301': '.#/#.', '\u0300': '#./.#', '\u0308': '/#.#', '\u0303': '.#.#/#.#.', '\u0302': '.#./#.#' }
const ACCENTED = 'ÀÁÈÉÍÌÏÒÓÚÙÜÑÇÂÊÎÔÛÄËÖàáèéíìïòóúùüñçâêîôûäëö'
const ROWS = 12, TOP = 3, BASE = 10 // fixed: the font's grid; three rows of accents, seven of capital, two of tail
type Bits = boolean[][]
const bits = (s: string, up = TOP): Bits => { const rows = s.split('/'), w = Math.max(...rows.map((r) => r.length)); return Array.from({ length: ROWS }, (_, y) => Array.from({ length: w }, (_, x) => rows[y - up]?.[x] === '#')) }

function draw(ch: string): Bits {
  if (GLYPHS[ch]) return bits(GLYPHS[ch])
  const [base, mark] = ch.normalize('NFD'), small = base === base.toLowerCase(), g = bits(GLYPHS[small && base === 'i' && mark !== '\u0327' ? 'ı' : base])
  if (mark === '\u0327') { const mid = g[0].length >> 1; g[10][mid] = true; g[11][mid - 1] = true; return g }
  const m = bits(MARKS[mark], small ? 2 : 0), w = Math.max(g[0].length, m[0].length), off = (b: Bits) => (w - b[0].length) >> 1
  return Array.from({ length: ROWS }, (_, y) => Array.from({ length: w }, (_, x) => !!g[y][x - off(g)] || !!m[y][x - off(m)]))
}
// Twice as big with rounded steps (the old EPX rule): the display size stays on the same pixel grid.
function twice(b: Bits): Bits {
  const at = (x: number, y: number) => !!b[y]?.[x]
  return Array.from({ length: b.length * 2 }, (_, Y) => Array.from({ length: b[0].length * 2 }, (_, X) => {
    const x = X >> 1, y = Y >> 1, u = at(x, y - 1), d = at(x, y + 1), l = at(x - 1, y), r = at(x + 1, y)
    const v = Y & 1 ? d : u, h = X & 1 ? r : l
    return v === h && u !== d && l !== r ? v : at(x, y)
  }))
}
// The outline of the filled pixels, as closed loops: no seams between pixels at any size.
function outline(b: Bits, base: number) {
  const next = new Map<string, [number, number][]>(), on = (x: number, y: number) => !!b[y]?.[x]
  const edge = (x: number, y: number, X: number, Y: number) => { const k = x + ',' + y; next.set(k, [...(next.get(k) ?? []), [X, Y]]) }
  b.forEach((row, y) => row.forEach((v, x) => {
    if (!v) return
    if (!on(x, y - 1)) edge(x, y, x + 1, y); if (!on(x + 1, y)) edge(x + 1, y, x + 1, y + 1)
    if (!on(x, y + 1)) edge(x + 1, y + 1, x, y + 1); if (!on(x - 1, y)) edge(x, y + 1, x, y)
  }))
  const loops: [number, number][][] = []
  for (const [k] of next) while (next.get(k)?.length) {
    const start = k.split(',').map(Number) as [number, number], loop = [start]; let p = next.get(k)!.pop()!
    while (p[0] !== start[0] || p[1] !== start[1]) { loop.push(p); p = next.get(p.join())!.pop()! }
    loops.push(loop.filter((q, i) => { const a = loop.at(i - 1)!, c = loop[(i + 1) % loop.length]; return !((a[0] === q[0] && q[0] === c[0]) || (a[1] === q[1] && q[1] === c[1])) }).map(([x, y]) => [x * 100, (base - y) * 100]))
  }
  return loops
}

class Bytes {
  a: number[] = []
  u8(...v: number[]) { for (const n of v) this.a.push(n & 255); return this }
  u16(...v: number[]) { for (const n of v) this.a.push((n >> 8) & 255, n & 255); return this }
  u32(...v: number[]) { for (const n of v) this.u16(n >>> 16, n & 0xffff); return this }
  pad() { while (this.a.length % 4) this.a.push(0); return this }
}
function build(family: string, scale: 1 | 2): ArrayBuffer {
  const chars = [' ', '\u00a0', ...Object.keys(GLYPHS), ...ACCENTED].sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0))
  const em = ROWS * scale * 100, up = BASE * scale * 100, down = em - up
  const shapes = [null, ...chars].map((c) => {
    if (c === null || c === ' ' || c === '\u00a0') return { w: 3 * scale * 100, loops: [] as [number, number][][] }
    const g = draw(c), b = scale === 2 ? twice(g) : g; return { w: (b[0].length + scale) * 100, loops: outline(b, BASE * scale) }
  })
  const glyf = new Bytes(), loca = new Bytes(), hmtx = new Bytes(); let maxPts = 0, maxLoops = 0
  for (const s of shapes) {
    loca.u32(glyf.a.length); const pts = s.loops.flat(), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
    hmtx.u16(s.w, pts.length ? Math.min(...xs) : 0)
    if (!pts.length) continue
    maxPts = Math.max(maxPts, pts.length); maxLoops = Math.max(maxLoops, s.loops.length)
    glyf.u16(s.loops.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); let end = -1
    for (const l of s.loops) glyf.u16((end += l.length))
    glyf.u16(0); for (const _ of pts) glyf.u8(1)
    for (const v of [xs, ys]) v.forEach((n, i) => glyf.u16(n - (i ? v[i - 1] : 0)))
    glyf.pad()
  }
  loca.u32(glyf.a.length)
  const n = shapes.length, seg = chars.length + 1, pow = Math.floor(Math.log2(seg)), codes = chars.map((c) => c.charCodeAt(0)), sub = new Bytes()
  sub.u16(4, 16 + seg * 8, 0, seg * 2, 2 ** pow * 2, pow, seg * 2 - 2 ** pow * 2, ...codes, 0xffff, 0, ...codes, 0xffff, ...codes.map((c, i) => i + 1 - c), 1, ...Array(seg).fill(0))
  const names = [[1, family], [2, 'Regular'], [3, family], [4, family], [6, family]] as const, text = new Bytes(), name = new Bytes().u16(0, names.length, 6 + names.length * 12)
  for (const [id, s] of names) { name.u16(3, 1, 0x409, id, s.length * 2, text.a.length); for (const c of s) text.u16(c.charCodeAt(0)) }
  name.a.push(...text.a)
  const wide = Math.max(...shapes.map((s) => s.w))
  const tables: [string, Bytes][] = [
    ['OS/2', new Bytes().u16(4, 600, 400, 5, 0, 600, 600, 0, 100, 600, 600, 0, 400, 100, 300, 0).u8(2, 0, 5, 3, 0, 0, 0, 0, 0, 0).u32(3, 0, 0, 0).u8(79, 87, 69, 68).u16(0x40, 32, 0xffff, up, -down, 0, up, down).u32(1, 0).u16(5 * scale * 100, 7 * scale * 100, 0, 32, 1)],
    ['cmap', new Bytes().u16(0, 1, 3, 1).u32(12)], ['glyf', glyf],
    ['head', new Bytes().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(3, em).u32(0, 0, 0, 0).u16(0, -down, wide, up, 0, 8, 2, 1, 0)],
    ['hhea', new Bytes().u32(0x10000).u16(up, -down, 0, wide, 0, 0, wide, 1, 0, 0, 0, 0, 0, 0, 0, n)], ['hmtx', hmtx], ['loca', loca],
    ['maxp', new Bytes().u32(0x10000).u16(n, maxPts, maxLoops, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0)], ['name', name],
    ['post', new Bytes().u32(0x30000, 0).u16(-100, 100).u32(0, 0, 0, 0, 0)],
  ]
  tables[1][1].a.push(...sub.a)
  const count = tables.length, p = Math.floor(Math.log2(count)), file = new Bytes().u32(0x10000).u16(count, 2 ** p * 16, p, count * 16 - 2 ** p * 16); let at = 12 + count * 16
  for (const [tag, b] of tables) {
    const size = b.a.length; b.pad(); let sum = 0; for (let i = 0; i < b.a.length; i += 4) sum = (sum + ((b.a[i] << 24) | (b.a[i + 1] << 16) | (b.a[i + 2] << 8) | b.a[i + 3])) >>> 0
    file.u8(...[...tag].map((c) => c.charCodeAt(0))).u32(sum, at, size); at += b.a.length
  }
  const out = file.a; for (const [, b] of tables) for (const v of b.a) out.push(v)
  return new Uint8Array(out).buffer
}
export function installFont() {
  for (const [family, scale] of [['Owed', 1], ['Owed Big', 2]] as const) { const f = new FontFace(family, build(family, scale)); document.fonts.add(f); f.load().catch((e) => console.warn('font', e)) }
}
