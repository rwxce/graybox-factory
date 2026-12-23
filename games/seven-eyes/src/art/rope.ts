// The rope from the camel's mouth to the waist of the King in the chimney. One line for the drawing and for the hands that hold it.
type P = readonly [number, number]
const PINS: readonly P[] = [[5.2, 3.55], [7.4, 3.72], [9.1, 4.4], [10.05, 4.82], [10.55, 5.25], [10.85, 5.95], [11.25, 6.75]] // fixed: places on the roof, under the faces and over the snow
const LINE: P[] = PINS.slice(0, -1).flatMap((b, i) => { const a = PINS[i - 1] ?? b, c = PINS[i + 1], d = PINS[i + 2] ?? c; return Array.from({ length: 8 }, (_, n): P => { const t = n / 8, f = (p: number, q: number, r: number, s: number) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3); return [f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])] }) }).concat([PINS[PINS.length - 1]])
/** Where the card stands, and how big it is: 100 drawing units are 1 unit of the theatre times SIZE. */
export const ROPE = { size: 0.75, x: 8.6, y: 3.4, w: 9.2, h: 4.6 }
export const ropeAt = (x: number): number => { let i = 1; while (i < LINE.length - 1 && LINE[i][0] < x) i++; const [a, b] = [LINE[i - 1], LINE[i]], k = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * k }
export const ropePath = () => 'M' + LINE.map(([x, y]) => `${(((x - ROPE.x) / ROPE.size + ROPE.w / 2) * 100).toFixed(1)} ${((ROPE.h - (y - ROPE.y) / ROPE.size) * 100).toFixed(1)}`).join('L')
