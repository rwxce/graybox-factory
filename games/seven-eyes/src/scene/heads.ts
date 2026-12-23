// Who is who. The drawing of each head has no face; the numbers say where the face goes.
import type { HeadId } from '../types.ts'
import type { HeadSpec } from './face.ts'

const base: HeadSpec = { ex: 0.5, ey: 0.47, gap: 0.125, er: 0.062, tall: 1.05, mx: 0.5, my: 0.645, mw: 0.095, iris: '#5b3a1e', brow: '#3a2418', browW: 0.014, browY: 0.105, skin: '#d99a6c', lip: '#a8483c', teeth: 'full', lash: 0, bag: 0, blush: 'rgba(206,82,58,.75)', hx: 0.5, hy: 0.43, hr: 0.32, chin: 0.76, pace: 1, pitch: 300 }
const H = (o: Partial<HeadSpec>): HeadSpec => ({ ...base, ...o })
export const HEADS: Record<HeadId, HeadSpec> = {
  martina: H({ teeth: 'gap', lash: 2, pitch: 330, pace: 1.1, ex: 0.505, ey: 0.445, my: 0.64, mx: 0.504, hx: 0.504, hy: 0.42, hr: 0.29, chin: 0.735, er: 0.066, browW: 0.017, skin: '#e89154' }),
  marti: H({ teeth: 'gap', lash: 2, pitch: 210, pace: 0.9 }),
  nil: H({ gap: 0.115, er: 0.058, iris: '#4a6b8a', brow: '#b98a4a', browW: 0.009, teeth: 'one', mw: 0.06, pitch: 420, pace: 0.75, skin: '#ecb894' }),
  pol: H({ gap: 0.14, er: 0.07, iris: '#3f6b4a', brow: '#8c4a24', teeth: 'none', mw: 0.085, pitch: 390, pace: 0.9, skin: '#e8ae88' }),
  queralt: H({ gap: 0.12, er: 0.055, iris: '#2d1b12', brow: '#1d1512', browW: 0.02, teeth: 'full', mw: 0.085, pitch: 370, pace: 1.35, skin: '#8f5a3a' }),
  jan: H({ gap: 0.115, er: 0.05, tall: 0.9, iris: '#6b5a2e', brow: '#5a4028', browW: 0.018, teeth: 'brace', mw: 0.11, pitch: 250, pace: 0.8, skin: '#dca57c' }),
  bruna: H({ gap: 0.13, er: 0.058, iris: '#5a7a72', brow: '#c26a2c', teeth: 'big', mw: 0.09, pitch: 340, pace: 1.2, skin: '#f0c09c' }),
  biel: H({ gap: 0.13, er: 0.058, iris: '#5a7a72', brow: '#c26a2c', teeth: 'big', mw: 0.09, pitch: 325, pace: 1.2, skin: '#f0c09c' }),
  aina: H({ gap: 0.12, er: 0.066, tall: 1.15, iris: '#33251c', brow: '#1f1a1c', browW: 0.01, teeth: 'full', mw: 0.07, lash: 3, pitch: 310, pace: 1, skin: '#e3b184' }),
  remei: H({ gap: 0.11, er: 0.045, iris: '#51708c', brow: '#c9c2bb', browW: 0.012, teeth: 'one', mw: 0.085, bag: 2, pitch: 190, pace: 0.7, skin: '#e0a988' }),
  page: H({ gap: 0.1, er: 0.042, tall: 0.8, iris: '#3a2a1c', brow: '#2a1c16', browW: 0.014, teeth: 'full', mw: 0.07, bag: 1, pitch: 160, pace: 1.2, skin: '#c98f66' }),
  melcior: H({ er: 0.042, gap: 0.1, iris: '#51708c', brow: '#efe8da', browW: 0.022, mw: 0.065, bag: 2, beard: true, pitch: 105, pace: 0.7, skin: '#e2ab87' }),
  gaspar: H({ er: 0.045, gap: 0.1, iris: '#4f6b3a', brow: '#8a4a22', browW: 0.02, mw: 0.07, bag: 1, beard: true, pitch: 130, pace: 0.9, skin: '#dca07a' }),
  baltasar: H({ er: 0.046, gap: 0.1, iris: '#24150e', brow: '#1a1210', browW: 0.018, mw: 0.08, bag: 1, beard: true, pitch: 118, pace: 0.8, skin: '#6e452e' }),
  dad: H({ er: 0.042, gap: 0.1, iris: '#4a3624', brow: '#3a2a20', browW: 0.02, mw: 0.08, bag: 1, pitch: 120, skin: '#d59b70' }),
  mum: H({ er: 0.05, gap: 0.11, iris: '#4a3624', brow: '#3a2418', mw: 0.08, lash: 3, bag: 1, pitch: 220, skin: '#d99a6c' }),
  nassos: H({ er: 0.042, gap: 0.115, iris: '#4a3624', brow: '#8b857c', browW: 0.022, mw: 0.075, my: 0.7, bag: 1, pitch: 100, skin: '#dba27c' }),
  fumera: H({ er: 0.05, gap: 0.11, iris: '#8a5a1e', brow: '#0f0d12', browW: 0.02, mw: 0.1, bag: 2, pitch: 90, skin: '#3a3440' }),
}

// Grey-box heads: hair and neck in flat paint, until the drawings arrive in assets/heads/<id>.webp.
const HAIR: Record<HeadId, [string, string]> = { martina: ['#4a2d1d', 'buns'], marti: ['#4a2d1d', 'cap'], nil: ['#d8b068', 'tuft'], pol: ['#a8552a', 'curl'], queralt: ['#1f1614', 'puffs'], jan: ['#6b4a2c', 'wave'], bruna: ['#c8702e', 'braids'], biel: ['#c8702e', 'bowl'], aina: ['#241c1e', 'long'], remei: ['#d9d3cc', 'bun'], page: ['#2a1c16', 'hat'], melcior: ['#efe8da', 'crown'], gaspar: ['#8a4a22', 'crown'], baltasar: ['#1a1210', 'crown'], dad: ['#3a2a20', 'short'], mum: ['#4a2d1d', 'long'], nassos: ['#8b857c', 'hat'], fumera: ['#1d1a22', 'tuft'] }
const drawings = import.meta.glob('../assets/heads/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const ready = new Map<HeadId, Promise<HTMLCanvasElement | HTMLImageElement>>()
export const HEAD_PX = 1024 // fixed: size of every head drawing
export function head(id: HeadId): Promise<HTMLCanvasElement | HTMLImageElement> {
  const was = ready.get(id); if (was) return was
  const url = drawings[`../assets/heads/${id}.webp`]
  const p = url ? new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url }) : Promise.resolve(grey(id))
  ready.set(id, p); return p
}
function grey(id: HeadId) {
  const c = document.createElement('canvas'); c.width = c.height = HEAD_PX; const g = c.getContext('2d')!, h = HEADS[id], [hair, cut] = HAIR[id], s = HEAD_PX
  const oval = (x: number, y: number, rx: number, ry: number, f: string) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * s, y * s, rx * s, ry * s, 0, 0, 7); g.fill() }
  if (cut === 'buns' || cut === 'puffs') for (const d of [-1, 1]) oval(0.5 + d * 0.26, 0.16, 0.11, 0.11, hair)
  if (cut === 'long' || cut === 'braids') { oval(0.5, 0.52, 0.35, 0.36, hair) }
  if (cut === 'bun') oval(0.5, 0.1, 0.1, 0.09, hair)
  oval(0.5, 0.42, 0.33, 0.33, hair); g.fillStyle = h.skin; g.fillRect(0.43 * s, 0.7 * s, 0.14 * s, 0.2 * s)
  g.fillStyle = '#8b8790'; g.beginPath(); g.moveTo(0.12 * s, s); g.quadraticCurveTo(0.16 * s, 0.84 * s, 0.4 * s, 0.82 * s); g.lineTo(0.6 * s, 0.82 * s); g.quadraticCurveTo(0.84 * s, 0.84 * s, 0.88 * s, s); g.fill()
  for (const d of [-1, 1]) oval(0.5 + d * 0.3, 0.5, 0.05, 0.065, h.skin)
  oval(0.5, 0.5, 0.29, 0.27, h.skin); if (cut !== 'crown' && cut !== 'hat') { g.fillStyle = hair; g.beginPath(); g.ellipse(0.5 * s, 0.32 * s, 0.29 * s, 0.13 * s, 0, Math.PI, 0); g.quadraticCurveTo(0.6 * s, 0.24 * s, 0.21 * s, 0.32 * s); g.fill() }
  if (h.beard) { oval(0.5, 0.68, 0.22, 0.16, hair); oval(0.5, 0.645, 0.08, 0.03, h.skin) }
  if (cut === 'crown') { g.fillStyle = '#e2a93b'; g.fillRect(0.24 * s, 0.17 * s, 0.52 * s, 0.09 * s) } if (cut === 'hat') { g.fillStyle = '#4a6fa5'; g.fillRect(0.2 * s, 0.12 * s, 0.6 * s, 0.14 * s) }
  g.strokeStyle = 'rgba(80,40,30,.5)'; g.lineWidth = 8; g.beginPath(); g.moveTo(0.485 * s, 0.56 * s); g.quadraticCurveTo(0.5 * s, 0.59 * s, 0.525 * s, 0.565 * s); g.stroke()
  return c
}

/** The head without neck and shoulders, so it can turn on its own. */
export function skullOf(drawing: CanvasImageSource, spec: HeadSpec): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = HEAD_PX; const q = c.getContext('2d')!, s = HEAD_PX
  q.drawImage(drawing, 0, 0, s, s); q.globalCompositeOperation = 'destination-in'; q.fillStyle = '#000'; q.beginPath(); q.rect(0, 0, s, spec.hy * s); q.ellipse(spec.hx * s, spec.hy * s, spec.hr * 1.5 * s, (spec.chin - spec.hy + 0.015) * s, 0, 0, Math.PI); q.fill()
  return c
}
