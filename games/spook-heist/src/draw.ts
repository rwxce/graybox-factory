// Draws a room. For now: grey boxes, lilac shadow and yellow light, enough to judge the rules.
import { FLOOR_H } from './levels.ts'
import type { Sim } from './sim.ts'
import { tune } from './tuning.ts'
import { drawArt } from './art.ts'

export interface Cam { s: number; ox: number; oy: number }
export const INK = '#2a2238'
export const LILAC = '#9d86d6'
export const LIGHT = '#ffd95a'

export function roomHeight(sim: Sim) { return sim.level.floors.length * FLOOR_H }

export function drawRoom(ctx: CanvasRenderingContext2D, sim: Sim, cam: Cam, time: number) {
  if (!tune.grey) return drawArt(ctx, sim, cam, time)
  const { s, ox, oy } = cam
  const X = (x: number) => ox + x * s, Y = (y: number) => oy - y * s
  const L = sim.level
  // building
  ctx.fillStyle = '#3b3150'
  ctx.fillRect(X(-0.6), Y(roomHeight(sim) + 0.6), (L.width + 1.2) * s, (roomHeight(sim) + 1.2) * s)
  L.floors.forEach((f, i) => {
    ctx.fillStyle = '#8f8a99'
    ctx.fillRect(X(f.x0), Y(i * FLOOR_H + FLOOR_H - 0.3), (f.x1 - f.x0) * s, (FLOOR_H - 0.3) * s)
    // shadow everywhere, light where lamps and torches are
    ctx.fillStyle = 'rgba(110, 86, 180, 0.55)'
    ctx.fillRect(X(f.x0), Y(i * FLOOR_H + FLOOR_H - 0.3), (f.x1 - f.x0) * s, (FLOOR_H - 0.3) * s)
    ctx.fillStyle = '#5a5266'
    ctx.fillRect(X(f.x0), Y(i * FLOOR_H), (f.x1 - f.x0) * s, 0.3 * s)
  })
  for (const l of L.lamps) {
    const y0 = l.floor * FLOOR_H
    ctx.fillStyle = INK
    ctx.fillRect(X(l.x - 0.25), Y(y0 + FLOOR_H - 0.3), 0.5 * s, 0.3 * s)
    if (!sim.lampsOn[l.id]) continue
    ctx.fillStyle = 'rgba(255, 217, 90, 0.55)'
    ctx.beginPath()
    ctx.moveTo(X(l.x - 0.25), Y(y0 + FLOOR_H - 0.4)); ctx.lineTo(X(l.x + 0.25), Y(y0 + FLOOR_H - 0.4))
    ctx.lineTo(X(l.x + l.r), Y(y0)); ctx.lineTo(X(l.x - l.r), Y(y0)); ctx.fill()
  }
  for (const g of sim.guards) if (g.type === 'torch' && g.state !== 'gone' && g.state !== 'flee') {
    const y0 = g.y
    ctx.fillStyle = 'rgba(255, 217, 90, 0.5)'
    ctx.beginPath()
    ctx.moveTo(X(g.x + g.dir * 0.3), Y(y0 + 1.3)); ctx.lineTo(X(g.x + g.dir * tune.torchReach), Y(y0 + 2.4)); ctx.lineTo(X(g.x + g.dir * tune.torchReach), Y(y0)); ctx.fill()
  }
  for (const c of L.connectors) {
    ctx.strokeStyle = c.kind === 'duct' ? '#b9b2c4' : INK
    ctx.lineWidth = c.kind === 'duct' ? 0.5 * s : 0.15 * s
    ctx.setLineDash(c.kind === 'duct' ? [0.2 * s, 0.2 * s] : [])
    ctx.beginPath(); ctx.moveTo(X(c.a.x), Y(c.a.floor * FLOOR_H + 0.3)); ctx.lineTo(X(c.b.x), Y(c.b.floor * FLOOR_H + 0.3)); ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.fillStyle = INK
  ctx.fillRect(X(L.vent.x - 0.6), Y(L.vent.floor * FLOOR_H + 1.2), 1.2 * s, 1 * s)
  // the case
  ctx.strokeStyle = INK; ctx.lineWidth = 2
  ctx.fillStyle = sim.hasPiece ? '#ddd' : '#e8b931'
  ctx.fillRect(X(L.piece.x - 0.5), Y(L.piece.floor * FLOOR_H + 1.6), 1 * s, 1.3 * s)
  ctx.strokeRect(X(L.piece.x - 0.5), Y(L.piece.floor * FLOOR_H + 1.6), 1 * s, 1.3 * s)
  ctx.font = `${Math.max(10, 0.4 * s)}px sans-serif`
  ctx.textAlign = 'center'
  for (const t of sim.traps) {
    const y0 = t.floor * FLOOR_H
    ctx.fillStyle = t.spent ? '#666' : t.armed ? '#f0a3c8' : '#c9c3d2'
    const h = t.kind === 'dino' ? 8 : t.hide ? 2 : 1.4
    const w = t.kind === 'dino' ? 6 : 1.1
    ctx.fillRect(X(t.x - w / 2), Y(y0 + h + (t.kind === 'painting' || t.kind === 'banner' ? 1.2 : 0.3)), w * s, h * s)
    ctx.fillStyle = INK
    ctx.fillText(t.kind + (t.armed ? ' ' + (sim.queue.indexOf(t.id) + 1 || '•') : ''), X(t.x), Y(y0 + 3))
  }
  for (const k of sim.keys) { ctx.fillStyle = '#ffcc00'; ctx.fillRect(X(k.x - 0.2), Y(k.floor * FLOOR_H + 0.6), 0.4 * s, 0.3 * s) }
  for (const g of sim.guards) {
    if (g.state === 'gone') continue
    const h = g.type === 'dog' ? 0.8 : 1.9
    ctx.fillStyle = { normal: '#4a6fa5', brave: '#a54a4a', headphones: '#4aa58f', torch: '#a58f4a', dog: '#8a6a4a' }[g.type]
    if (g.state === 'scared' || g.state === 'flee') ctx.fillStyle = '#fff'
    ctx.fillRect(X(g.x - 0.35), Y(g.y + 0.3 + h), 0.7 * s, h * s)
    ctx.fillStyle = INK
    ctx.fillRect(X(g.x + g.dir * 0.25 - 0.08), Y(g.y + 0.3 + h - 0.25), 0.16 * s, 0.16 * s)
    if (g.type !== 'dog') {
      for (let i = 0; i < g.threshold; i++) {
        ctx.fillStyle = i < g.fear ? '#ff5470' : 'rgba(255,255,255,0.4)'
        ctx.fillRect(X(g.x - g.threshold * 0.12 + i * 0.24), Y(g.y + 0.3 + h + 0.5), 0.2 * s, 0.2 * s)
      }
    }
    ctx.fillStyle = INK
    ctx.fillText(g.state, X(g.x), Y(g.y + h + 1.2))
    if (g.sees) { ctx.fillStyle = '#ff2040'; ctx.fillText('!', X(g.x), Y(g.y + h + 1.6)) }
  }
  const m = sim.monster
  ctx.globalAlpha = m.hidden ? 0.35 : 1
  ctx.fillStyle = '#7fdc8a'
  ctx.beginPath(); ctx.arc(X(m.x), Y(m.y + 0.3 + 0.45), 0.45 * s, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = 1
  if (m.busy) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.arc(X(m.x), Y(m.y + 1.8), 0.3 * s, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * m.busy.t) / m.busy.total); ctx.stroke()
  }
  if (sim.caught) { ctx.fillStyle = `rgba(255, 230, 120, ${Math.min(0.6, sim.caught.t)})`; ctx.fillRect(X(0), Y(roomHeight(sim)), L.width * s, roomHeight(sim) * s) }
  void time
}
