// Paper limbs with brass pins. len is the distance to the next joint; top is how far the card reaches above its own.
import type { Clothes } from '../types.ts'
import { PX, addPaint, cutOut } from './sprites.ts'
export const LIMB = {
  thigh: { w: 0.62, h: 1.05, top: 0.2, len: 0.75 }, shin: { w: 0.86, h: 1.2, top: 0.18, len: 0.9 },
  arm: { w: 0.56, h: 0.98, top: 0.2, len: 0.66 }, fore: { w: 0.62, h: 1.12, top: 0.18, len: 0.72 },
  torso: { w: 1.5, h: 1.9, top: 1.55, len: 1.35 }, skirt: { w: 1.9, h: 1.5, top: 0.25, len: 0 },
} as const
const SHAPES = (c: Clothes, skin: string): Record<keyof typeof LIMB, string> => {
  const shoe = c.shoes ?? '#5a3a26', bare = c.kind === 'dress' || c.kind === 'nightdress', leg = bare ? skin : c.bottom, sleeve = c.kind === 'nightdress' || c.kind === 'robe' ? 'M8 20Q31 2 54 20L58 92L4 92Z' : 'M10 20Q28 2 46 20L46 92Q28 100 10 92Z', pin = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="5.5" fill="#c99a3a" stroke="#6b4a1c" stroke-width="1.5"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="1.6" fill="#fff0c0"/>`
  const pattern = c.pattern === 'stripes' ? `<g stroke="#fff" stroke-opacity=".45" stroke-width="7">${[18, 40, 62, 84, 106, 128, 150, 172].map((y) => `<path d="M0 ${y}H190"/>`).join('')}</g>` : c.pattern === 'cable' ? `<g fill="none" stroke="#000" stroke-opacity=".16" stroke-width="3.5">${[18, 45, 75, 105, 132].map((x) => `<path d="M${x} 0q12 12 0 24t0 24t0 24t0 24t0 24t0 24t0 24t0 24"/>`).join('')}</g><g fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2.5">${[24, 51, 81, 111, 138].map((x) => `<path d="M${x} 0q12 12 0 24t0 24t0 24t0 24t0 24t0 24t0 24t0 24"/>`).join('')}</g>` : c.pattern === 'dots' ? `<g fill="#fff" fill-opacity=".5">${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 37) % 190}" cy="${(i * 23) % 190}" r="5"/>`).join('')}</g>` : c.pattern === 'check' ? `<g stroke="#000" stroke-opacity=".18" stroke-width="9"><path d="M20 0V200M60 0V200M100 0V200M140 0V200M0 25H190M0 65H190M0 105H190M0 145H190M0 185H190"/></g>` : ''
  const cloth = (d: string, fill: string, pat = pattern, id = 'c') => `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">${pat}<path d="${d}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="12"/></g>`
  return {
    thigh: cloth('M10 18Q31 0 52 18L50 98Q31 108 12 98Z', leg, '') + pin(31, 20),
    shin: cloth('M14 16Q31 2 48 16L46 90L16 90Z', bare ? '#efe0c4' : c.bottom, '') + `<path d="M12 88H48Q80 92 82 110Q82 118 74 118H12Q8 104 12 88Z" fill="${shoe}"/><path d="M12 112H82" stroke="#000" stroke-opacity=".35" stroke-width="5"/>` + pin(31, 18),
    arm: cloth(sleeve, c.top) + pin(28, 20),
    fore: `<ellipse cx="29" cy="94" rx="17" ry="17" fill="${skin}"/><path d="M42 84q12 2 9 12q-6 5-12-2z" fill="${skin}"/>` + cloth('M9 18Q29 2 49 18L45 82Q29 88 13 82Z', c.top) + `<path d="M12 74L46 74" stroke="#000" stroke-opacity=".2" stroke-width="8"/>` + pin(29, 18),
    torso: cloth(c.kind === 'suit' ? 'M20 22Q75 -4 130 22L146 186L4 186Z' : 'M26 22Q75 -4 124 22Q138 100 132 178Q75 194 18 178Q12 100 26 22Z', c.top) + (c.kind === 'suit' ? '<path d="M56 6L75 90L94 6Z" fill="#f4e6c8"/><path d="M70 20L80 20L84 78L75 90L66 78Z" fill="#4a6fa5"/><path d="M56 6L44 60L75 96L106 60L94 6" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="4"/>' : c.kind === 'pyjamas' ? '<path d="M75 12V180" stroke="#000" stroke-opacity=".3" stroke-width="3"/><g fill="#f4e6c8"><circle cx="75" cy="50" r="5"/><circle cx="75" cy="90" r="5"/><circle cx="75" cy="130" r="5"/></g>' : '<path d="M46 12Q75 40 104 12" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="9"/><path d="M22 168Q75 184 128 168" fill="none" stroke="#000" stroke-opacity=".2" stroke-width="12"/>'),
    skirt: cloth('M36 14Q95 0 154 14L186 142Q95 158 4 142Z', c.kind === 'dress' ? c.bottom : c.top),
  }
}
export async function limbs(c: Clothes, skin: string, _adult: boolean) {
  const out = {} as Record<keyof typeof LIMB, HTMLCanvasElement>, shapes = SHAPES(c, skin)
  await Promise.all((Object.keys(LIMB) as (keyof typeof LIMB)[]).map(async (n) => {
    const L = LIMB[n], w = L.w * PX, h = L.h * PX, img = new Image()
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="-5 -5 ${L.w * 100 + 10} ${L.h * 100 + 10}">${shapes[n]}</svg>`) })
    const q = document.createElement('canvas'); q.width = Math.ceil(w); q.height = Math.ceil(h); const g = q.getContext('2d')!; g.drawImage(img, 0, 0, w, h); addPaint(g, q.width, q.height); out[n] = cutOut(q, q.width, q.height, 3)
  }))
  return out
}
