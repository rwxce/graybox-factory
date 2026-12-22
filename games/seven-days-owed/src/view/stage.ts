// The canvases one frame is built on, and how a sprite is put on them.
import { blit, look, type Cut, type Look, type Sheet } from './assets.ts'
import { bayer, keep, paint, picture } from './pal.ts'

// body: what the light darkens. shine: the parts that glow, kept apart and laid over the dark; a body in front still hides them.
export const body = picture(), shine = picture(), shade = picture(), mask = picture()
export const at = { x: 0, y: 0, time: 0, dt: 0, sun: 0, wet: false } // the camera, and this frame
export const screen = { k: 1 } // css pixels to one art pixel

export type Put = { flip?: boolean; sx?: number; sy?: number; look?: Look; alpha?: number; outline?: boolean; bright?: boolean }
export function put(s: Sheet, k: Cut, x: number, y: number, o: Put = {}) {
  const { flip = false, sx = 1, sy = 1, alpha = 1 } = o, pic = look(s, o.look ?? 'base')
  body.globalAlpha = alpha; blit(body, pic, k, x, y, flip, sx, sy); body.globalAlpha = 1
  if (o.outline) { const w = look(s, 'white'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blit(shine, w, k, x + a, y + b, flip, sx, sy) }
  if (alpha > 0.7) { shine.globalCompositeOperation = 'destination-out'; blit(shine, pic, k, x, y, flip, sx, sy); shine.globalCompositeOperation = 'source-over' }
  shine.globalAlpha = alpha; blit(shine, o.bright ? pic : look(s, 'glow'), k, x, y, flip, sx, sy); shine.globalAlpha = 1
}
// Shadows are drawn solid on their own canvas and laid down once, so two that meet do not get darker.
export function shadow(x: number, y: number, r: number) {
  r = Math.max(3, Math.round(r)); const h = Math.max(2, Math.round(r * 0.45))
  shade.drawImage(keep(`sh${r}`, () => paint(r * 2 + 1, h * 2 + 1, (p) => { for (let b = -h; b <= h; b++) for (let a = -r; a <= r; a++) { const d = (a / r) ** 2 + (b / h) ** 2; if (d < 0.6 || (d < 1.05 && bayer(a, b) < 0.55)) p(a + r, b + h, [16, 12, 28]) } })), x - r, y - h)
}
// The long shadow of a low sun: the sprite's own shape laid on the ground. In water, its reflection.
export function cast(s: Sheet, k: Cut, x: number, y: number, flip = false) {
  if (at.sun < 0.05) return
  shade.setTransform(flip ? -1 : 1, 0, 0.9, -0.34, x, y); shade.drawImage(look(s, 'dark'), k.x, k.y, k.w, k.h, -k.fx, -k.fy, k.w, k.h); shade.setTransform(1, 0, 0, 1, 0, 0)
}
export function mirror(c: CanvasRenderingContext2D, s: Sheet, k: Cut, x: number, y: number, flip = false) {
  c.globalAlpha = 0.6; c.setTransform(flip ? -1 : 1, 0, 0, -0.7, x + Math.round(Math.sin(at.time * 2 + y) * 0.7), y); c.drawImage(look(s, 'base'), k.x, k.y, k.w, k.h, -k.fx, -k.fy, k.w, k.h); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1
}
