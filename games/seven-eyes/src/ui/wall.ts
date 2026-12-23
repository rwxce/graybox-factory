// The inside of the chimney behind everything: old bricks at the edges, a beam under the eyes, black in the middle. Painted once per size.
import { addPaint } from '../art/sprites.ts'
export function paintWall(c: HTMLCanvasElement) {
  const w = c.width = Math.min(1600, Math.ceil(innerWidth)), h = c.height = Math.min(1200, Math.ceil(innerHeight)), g = c.getContext('2d')!, wide = w > h; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  g.fillStyle = '#1d1a22'; g.fillRect(0, 0, w, h); const bh = Math.max(26, h / 24), bw = bh * 2.5
  for (let j = 0, y = 0; y < h; j++, y += bh) for (let x = (j % 2) * -bw / 2; x < w; x += bw) {
    const cx = Math.abs((x + bw / 2) / w - 0.5) * 2, edge = Math.max(0, cx - (wide ? 0.72 : 0.62)) / 0.3; if (edge <= 0.02) continue
    const v = r(); g.globalAlpha = Math.min(0.85, edge * 0.9); g.fillStyle = `hsl(${14 + v * 12} ${20 + v * 12}% ${15 + v * 9}%)`; g.beginPath(); g.roundRect(x + 2 + v * 2, y + 2, bw - 5, bh - 5, 4); g.fill()
    g.fillStyle = 'rgba(255,190,120,.10)'; g.fillRect(x + 5, y + 4, bw - 12, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 5, y + bh - 9, bw - 12, 5)
  }
  g.globalAlpha = 1
  // The beam, furred with soot.
  const b = wide ? Math.max(70, h * 0.145) : 88; g.fillStyle = '#2a2126'; g.fillRect(0, 0, w, b); for (let i = 0; i < 60; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(130,95,70,.12)' : 'rgba(0,0,0,.22)'; g.lineWidth = 1 + r() * 4; const y = r() * b, x = r() * w; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 60, y + 5, x + 140, y - 5, x + 120 + r() * 260, y); g.stroke() }
  for (let x = 0; x < w; x += 5) { const l = 6 + r() * 16; g.strokeStyle = '#1b171f'; g.lineWidth = 3 + r() * 3; g.beginPath(); g.moveTo(x, b - 5); g.quadraticCurveTo(x + r() * 8 - 4, b + l * 0.6, x + r() * 14 - 7, b + l); g.stroke() }
  const v = g.createRadialGradient(w / 2, h * 0.55, h * 0.2, w / 2, h * 0.55, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(20,16,24,.75)'); v.addColorStop(1, 'rgba(20,16,24,.15)'); g.fillStyle = v; g.fillRect(0, b, w, h - b)
  const f = g.createRadialGradient(w * (wide ? 0.2 : 0.5), h * 1.05, 10, w * (wide ? 0.2 : 0.5), h * 1.05, h * 0.7); f.addColorStop(0, 'rgba(226,140,50,.20)'); f.addColorStop(1, 'rgba(226,140,50,0)'); g.fillStyle = f; g.fillRect(0, 0, w, h)
  addPaint(g, w, h, 0.35)
}
