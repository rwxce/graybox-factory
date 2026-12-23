// What happens between tables: the story, the stairs, Pim's gift and the ending. All drawn in code, moved by one clock, hurried by a tap.
import './road.css'
import { audio } from '../audio.ts'
import { settings } from '../settings.ts'
import { CLOTHES, RIVALS } from '../sim/rivals.ts'
import type { Run } from '../sim/run.ts'
import { GIFT, t } from '../strings.ts'
import { button, el } from './dom.ts'

export type News = { won?: string; lost?: string; back?: string; caught?: boolean }
const INK = '#150c16', BONE = '#efe3c8', BRASS = '#c79a5a', LAMP = '#ffb648', WOOD = '#6d4030', SKIN = '#d99a68', PLUM = '#43283f'
const HOLD = 430 // fixed: ms the dark stays after a passage ends, while the lead's veil comes down over the change
const HURRY = 5 // fixed: how much faster the stairs go after a tap
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }

// ---------- things to hang on a hook ----------
/** A die with these pips in front, 0 to 60. */
const face = (n: number, dot = '#2a1a22') => ({ 1: [[30, 30]], 2: [[16, 16], [44, 44]], 3: [[16, 16], [30, 30], [44, 44]], 4: [[16, 16], [44, 16], [16, 44], [44, 44]], 5: [[16, 16], [44, 16], [30, 30], [16, 44], [44, 44]], 6: [[17, 14], [43, 14], [17, 30], [43, 30], [17, 46], [43, 46]], 7: [[17, 14], [43, 14], [17, 30], [43, 30], [17, 46], [43, 46], [30, 22]] }[n] ?? []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.4" fill="${dot}"/>`).join('')
const THINGS: Record<string, string> = {
  doorbell: `<path d="M32 13C30 13 29 15 29 17 19 19 15 28 15 39 15 44 12 46 11 49L53 49C52 46 49 44 49 39 49 28 45 19 35 17 35 15 34 13 32 13Z" fill="${BRASS}"/><path d="M21 41C20 31 23 25 28 22" fill="none" stroke="#ffe3a6" stroke-width="3"/><path d="M26 49C26 57 38 57 38 49Z" fill="#8a6540"/><path d="M8 24C6 29 6 33 7 37M56 24C58 29 58 33 57 37" fill="none" stroke="${BONE}" stroke-width="2.4"/>`,
  teapot: `<path d="M17 28C7 24 3 34 9 41 12 45 17 46 20 44" fill="none" stroke="#a8553f" stroke-width="4.6"/><path d="M45 36C52 36 52 25 59 22L61 26C56 31 57 44 45 47Z" fill="#c26a4c"/><path d="M32 22C20 22 14 31 15 41 16 50 23 54 32 54 41 54 48 50 49 41 50 31 44 22 32 22Z" fill="#c26a4c"/><path d="M22 24C24 17 40 17 42 24 36 27 28 27 22 24Z" fill="#a8553f"/><path d="M29 17C28 12 36 12 35 17 34 19 30 19 29 17Z" fill="${BRASS}"/><path d="M21 38C22 32 25 29 29 28" fill="none" stroke="#f0b28d" stroke-width="3"/><path d="M26 42l4-4 4 4-4 4zM37 42l3-3 3 3-3 3z" fill="${BONE}" stroke="none"/>`,
  armchair: `<path d="M17 34C14 17 19 11 32 11 45 11 50 17 47 34Z" fill="#7d4a66"/><path d="M9 32C9 26 18 26 19 32L20 41H44L45 32C46 26 55 26 55 32 55 38 53 41 53 51H11C11 41 9 38 9 32Z" fill="#96597a"/><path d="M20 41C24 37 40 37 44 41L43 47H21Z" fill="#b8738f"/><path d="M14 51L12 58M50 51L52 58" stroke="${BRASS}" stroke-width="4"/><path d="M26 20v.1M38 20v.1M32 27v.1" stroke="${INK}" stroke-width="3.4"/><path d="M40 47C43 50 41 54 44 55" fill="none" stroke="${BONE}" stroke-width="1.6"/>`,
  stove: `<path d="M38 20V8L46 5V20Z" fill="#54434f"/><path d="M10 20C22 18 42 18 54 20L53 26H11Z" fill="#8a7580"/><path d="M12 26H52L51 53C40 55 24 55 13 53Z" fill="#5e4b58"/><path d="M19 32H45V47H19Z" fill="#2a1a22"/><path d="M24 47C22 40 27 41 28 35 33 38 32 41 35 38 40 42 39 47 38 47Z" fill="${LAMP}" stroke="none"/><path d="M16 54L14 59M48 54L50 59" stroke="${INK}" stroke-width="4"/><path d="M18 29H46" stroke="${BRASS}" stroke-width="2.4"/>`,
  door: `<path d="M16 58V20C17 9 26 6 33 6 41 6 48 10 48 20V58Z" fill="#7d4a35"/><path d="M23 21C24 14 29 13 32 13 36 13 41 15 41 21Z" fill="${LAMP}"/><path d="M23 28H30V38H23ZM35 28H41V38H35ZM23 43H30V52H23ZM35 43H41V52H35Z" fill="#5a3326" stroke-width="1.4"/><circle cx="44" cy="41" r="2.6" fill="${BRASS}"/>`,
  roof: `<path d="M41 20V9L49 8V28Z" fill="#8e4a3a"/><path d="M4 45C13 34 21 23 29 12 40 23 50 34 60 44 57 48 54 49 51 48 38 46 24 47 11 50 8 50 5 48 4 45Z" fill="#a8553f"/><path d="M20 27C26 29 34 29 41 26M13 37C24 40 38 39 51 36M29 13L30 28M22 28L21 38M38 28L40 38M30 39V47M14 38L13 49M49 37L51 47" fill="none" stroke="#6b2f26" stroke-width="2"/>`,
  house: `<path d="M41 18V7L48 6V25Z" fill="#8e4a3a"/><path d="M13 30L52 28 50 58H16Z" fill="#cdb084"/><path d="M5 33C15 24 23 15 31 8 41 16 50 23 60 31L55 34C40 31 24 32 9 36Z" fill="#a8553f"/><path d="M28 58V44C29 38 38 38 39 44V58Z" fill="${WOOD}"/><path d="M18 38H25V46H18ZM42 37H48V45H42Z" fill="${LAMP}"/>`,
  hat: `<path d="M17 38C15 24 19 15 27 15 31 15 32 18 35 17 44 15 48 25 48 37Z" fill="#8a5540"/><path d="M16 33C27 37 39 36 48 32L49 39C38 43 26 43 16 40Z" fill="${BRASS}"/><path d="M5 39C14 36 20 39 32 39 44 39 51 34 60 37 57 46 44 49 32 49 19 49 7 47 5 39Z" fill="#70402f"/>`,
  scarf: `<path d="M18 12C27 8 39 8 47 13 50 19 47 25 41 27 34 29 26 28 20 25 15 22 15 16 18 12Z" fill="#d6a04c"/><path d="M24 23L38 25C39 36 36 45 39 57L25 58C22 46 27 35 24 23Z" fill="#d6a04c"/><path d="M36 24L46 20C50 30 54 37 52 48L42 50C43 40 38 33 36 24Z" fill="#b98436"/><path d="M25 33L38 34M24 44L37 44M41 33L50 32M43 42L52 40" stroke="${BONE}" stroke-width="4"/><path d="M27 58v4M32 58v4M37 57v4M44 50v4M50 48v4" stroke="#d6a04c" stroke-width="2"/>`,
  coat: `<path d="M24 9L15 14C10 22 8 34 7 45L15 47 18 32C18 42 16 50 15 58 27 61 38 61 50 58 48 50 46 42 46 32L50 47 57 44C56 33 54 22 49 14L40 9 32 14Z" fill="#76506e"/><path d="M24 9L32 32 40 9M32 32V59" fill="none" stroke="${INK}" stroke-width="2"/><path d="M21 42H28V49H21Z" fill="${BRASS}"/><circle cx="36" cy="38" r="2" fill="${BONE}"/><circle cx="36" cy="47" r="2" fill="${BONE}"/>`,
  shoe: `<path d="M12 20C17 23 24 23 29 19 32 28 38 34 48 36 57 38 60 42 59 48L11 49C9 40 13 31 12 20Z" fill="#8a5540"/><path d="M9 48C24 50 44 50 60 47L60 53C44 55 24 55 9 54Z" fill="#3a2020"/><path d="M29 28L36 24M33 33L40 28M38 36L44 31" stroke="${BONE}" stroke-width="2.6"/><path d="M52 41C55 42 57 43 57 46" fill="none" stroke="${INK}" stroke-width="2"/>`,
  trousers: `<path d="M17 9H47C51 26 53 42 53 58L38 59C38 46 35 36 32 28 29 37 27 47 26 59L11 58C11 42 13 26 17 9Z" fill="#7f6a4c"/><path d="M17 9H47L48 15H16Z" fill="#54432f"/><path d="M39 38H48V47H40Z" fill="#a8553f"/><path d="M41 36v4M45 36v4M41 45v4M46 45v4" stroke="${BONE}" stroke-width="1.6"/><path d="M32 15V28" stroke="${INK}" stroke-width="1.6"/>`,
  barrel: `<path d="M15 10H49C56 24 56 42 49 56H15C8 42 8 24 15 10Z" fill="#8a5a3c"/><path d="M25 10C22 26 22 40 25 56M39 10C42 26 42 40 39 56" fill="none" stroke="#5a3326" stroke-width="2"/><path d="M11 21H53M11 45H53" stroke="${BRASS}" stroke-width="5"/>`,
  die: `<rect x="9" y="9" width="46" height="46" rx="9" fill="${BONE}"/><g transform="translate(2 2)">${face(6)}</g>`,
}
/** The picture of a prize ('doorbell', 'teapot', 'armchair', 'stove', 'door', 'roof', 'house'), a garment ('hat', 'scarf', 'coat', 'shoe', 'trousers', 'barrel') or a 'die',
 *  as an element that fills its parent. This is the only place that draws them, so when src/assets/things.webp exists, return an <i> here with that
 *  sheet as background and nothing else has to change. An id nobody has drawn gives an empty picture. */
export function picture(id: string): Element {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 64 64'); s.setAttribute('class', 'rd-thing'); s.setAttribute('aria-hidden', 'true')
  s.innerHTML = `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${THINGS[id] ?? ''}</g>`; return s
}
const thing = (id: string, x: number, y: number, size: number, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size / 64}) translate(-32 -32)" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${THINGS[id]}</g>`

// ---------- you ----------
// Drawn from the side, feet at 0,0, looking right. `lost` is how many of CLOTHES are gone; the last one leaves a barrel.
function person(lost: number, lamp = true) {
  const has = (g: (typeof CLOTHES)[number]) => CLOTHES.indexOf(g) >= lost, barrel = lost >= CLOTHES.length, skin = `fill="${SKIN}"`
  const leg = (side: 'back' | 'front') => {
    const cloth = has('trousers'), fill = cloth ? `fill="${side === 'back' ? '#5d4c36' : '#7f6a4c'}"` : side === 'back' ? 'fill="#b57a50"' : skin, shoe = side === 'front' || has('shoe')
    return `<g data-j="${side}Hip" transform="translate(${side === 'back' ? -7 : 5} -42)"><path d="M-7.5-4C-9 6-6.5 14-5.5 22L5 22C7.5 13 9 5 8-4Z" ${fill}/><g data-j="${side}Knee" transform="translate(0 20)"><path d="${cloth ? 'M-5.5-2C-7 6-6 12-5.5 17L5.5 17C6.5 11 7 5 5.5-2Z' : 'M-4.5-2C-7 5-4 12-3.5 18L3.5 18C4 12 6 5 5-2Z'}" ${fill}/>${cloth ? '' : '<path d="M-5 5l-3 1M-4.5 9l-3 1.5M5.5 6l3 1M4.5 10l3 1" stroke-width="1"/>'}
      ${shoe ? `<path d="M-6 14.5C-7 18-7 21-6 22.5L14 22.5C16 18 10 16 5 13.5Z" fill="#4a2a22"/><path d="M-7 22H15" stroke-width="2.6"/>` : `<path d="M-4 15C-7 19-6 22-4 22.5L11 22.5C15 22.5 15 18.5 12 18.5 8 18 5 16 4 14Z" ${skin}/><path d="M9 20v2.5M11.5 20v2.5" stroke-width="1"/>`}</g></g>`
  }
  const torso = 'M-12-88C-24-84-29-66-28-50-27-40-20-36-11-36L10-36C21-37 26-48 22-63 19-76 11-86 5-88Z'
  return `<g stroke="${INK}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">
    <g data-j="backArm" transform="translate(-6 -80)"><path d="M-5-1C-9 8-9 18-5 26L4 25C5 17 5 8 6 0Z" fill="${has('coat') ? '#4a2e46' : barrel ? '#b57a50' : 'url(#rd-knit)'}"/><path d="M-5 25C-7 31-3 35 1 34 5 33 6 29 4 25Z" fill="#b57a50"/></g>
    ${leg('back')}${leg('front')}
    <path d="${torso}" ${barrel ? skin : 'fill="url(#rd-knit)"'}/>
    ${has('trousers') ? '<path d="M-28-49C-14-44 10-43 24-49 24-42 19-34 13-32L-18-32C-25-35-28-42-28-49Z" fill="#7f6a4c"/>' : barrel ? '' : `<path d="M-28-49C-14-45 10-44 24-49 25-40 20-31 14-28L1-28-3-34-7-27-20-28C-26-33-28-42-28-49Z" fill="${BONE}"/><path d="M-19-39c-2-3-5 0 0 4 5-4 2-7 0-4zM-3-41c-2-3-5 0 0 4 5-4 2-7 0-4zM12-38c-2-3-5 0 0 4 5-4 2-7 0-4z" fill="#b8543f" stroke="none"/>`}
    ${has('coat') ? `<path d="M-13-90C-28-86-34-62-39-22-30-16-19-15-9-19L-2-44 5-20C14-16 23-17 29-22 29-46 23-76 6-89L-1-62Z" fill="#76506e"/><path d="M-13-90L-1-62 6-89M-1-62L-2-44M-30-38C-31-30-34-24-38-22" fill="none"/><path d="M8-46L19-47 20-36 9-35Z" fill="${BRASS}"/><path d="M10-49v5M15-49v5M20-43h-4" stroke="${BONE}" stroke-width="1.2"/><path d="M8-86C20-74 25-48 27-25" fill="none" stroke="#c98d8c" stroke-width="1.6"/>` : ''}
    ${barrel ? `<path d="M-17-86L-22-70M9-86L16-70" stroke="#5a3326" stroke-width="4"/><path d="M-29-72C-37-58-37-40-29-25L24-25C32-40 32-58 24-72Z" fill="#8a5a3c"/><path d="M-15-72C-19-56-19-40-15-25M0-72V-25M12-72C16-56 16-40 12-25" fill="none" stroke="#5a3326"/><path d="M-34-61C-16-57 12-57 29-61M-34-37C-16-33 12-33 29-37" fill="none" stroke="${BRASS}" stroke-width="4.4"/>` : ''}
    <g data-j="head" transform="translate(-3 -88)"><path d="M-10 2C-9-3-11-6-13-11-18-24-12-37 1-38 11-39 17-32 16-25 18-25 20-24 21-23 28-24 33-20 32-15 31-10 24-9 18-11L17-8C20-6 20-4 17-3 19 2 14 6 7 5 4 5 2 5 1 7Z" ${skin}/>
      <path d="M-4-20C-9-23-12-17-9-13-7-10-4-11-3-14" fill="#c2824f"/><ellipse cx="12" cy="-24" rx="4.2" ry="5" fill="#fff6df"/><circle data-j="eye" cx="13.5" cy="-23.5" r="1.9" fill="${INK}" stroke="none"/><path d="M6-32C9-35 14-34 17-31" fill="none" stroke-width="3"/><path d="M10-4C13-3 16-4 18-6" fill="none"/><path d="M24-20C27-20 29-18 29-16" fill="none" stroke="#f3c79a"/>
      <path d="M-13-12C-17-20-16-28-13-32L-7-30C-9-25-8-19-9-15Z" fill="#4a2a22"/>
      ${has('hat') ? '<path d="M-14-32C-17-46-12-54-4-54 0-54 1-51 4-52 14-54 17-44 17-34Z" fill="#8a5540"/><path d="M-15-37C-5-33 9-33 17-38L18-32C8-28-6-28-15-31Z" fill="#c79a5a"/><path d="M-23-30C-16-34-8-29 2-30 12-30 19-35 28-31 25-25 12-24 2-24-9-24-21-24-23-30Z" fill="#70402f"/>' : '<path d="M-4-38C-8-44-12-44-14-42M0-38C-1-46-5-49-8-48M4-38C5-45 3-49 0-51" fill="none" stroke="#4a2a22" stroke-width="2"/>'}</g>
    ${has('scarf') ? `<path data-j="tail" d="M-14-88C-22-86-30-90-41-84L-39-74C-30-79-22-76-13-79Z" fill="#b98436"/><path d="M-17-91C-8-86 6-85 13-90 17-86 16-80 12-78 2-74-10-75-17-79-20-83-20-88-17-91Z" fill="#d6a04c"/><path d="M-8-87L-9-76M2-86L3-76M-27-87L-26-78" stroke="${BONE}" stroke-width="3.6"/>` : ''}
    <g data-j="arm" transform="translate(-4 -78)"><path d="M-7-5C-13 5-8 16 2 20 11 23 21 23 28 19L25 10C18 12 11 11 8 7 7 0 3-9-7-5Z" fill="${has('coat') ? '#76506e' : barrel ? SKIN : 'url(#rd-knit)'}"/><path d="M25 9.5C30 6 37 8 37 14 37 20 31 22 27 20Z" ${skin}/>
    ${lamp ? `<g data-j="lamp" transform="translate(33 17)"><path d="M-6 8C-7-3 7-3 6 8" fill="none" stroke="${BRASS}" stroke-width="2"/><path d="M-6 8L6 8 8 13-8 13Z" fill="${BRASS}"/><path d="M-7 13C-11 20-9 27-6 31L6 31C9 27 11 20 7 13Z" fill="#ffd98c"/><path d="M0 17C5 22 4 28 0 29-4 28-4 23 0 17Z" fill="#fff6df" stroke="none"/><path d="M-9 31H9L10 36H-10Z" fill="${BRASS}"/></g>` : ''}</g></g>`
}
type Joints = Record<string, SVGGraphicsElement>
const joints = (g: Element): Joints => Object.fromEntries([...g.querySelectorAll<SVGGraphicsElement>('[data-j]')].map((e) => [e.dataset.j!, e]))
const turn = (e: SVGGraphicsElement | undefined, x: number, y: number, deg: number) => e?.setAttribute('transform', `translate(${x} ${y}) rotate(${deg.toFixed(1)})`)
/** One moment of a walk. phase: steps taken, going: 0 standing, 1 walking, sit: 0 to 1. */
function walk(j: Joints, phase: number, going: number, sit: number, swing: number) {
  const a = Math.sin(phase * Math.PI) * 27 * going
  turn(j.frontHip, 5, -42, a - 82 * sit); turn(j.backHip, -7, -42, -a - 74 * sit); turn(j.frontKnee, 0, 20, (a < 0 ? -a * 1.3 : 6 * going) + 22 * sit); turn(j.backKnee, 0, 20, (a > 0 ? a * 1.3 : 6 * going) + 8 * sit)
  turn(j.backArm, -6, -80, a * 1.1 + 24 * sit); turn(j.arm, -4, -78, -a * 0.18 - 20 * sit); turn(j.lamp, 33, 17, swing); turn(j.head, -3, -88, Math.sin(phase * Math.PI * 2) * 2 * going + 7 * sit)
}

// ---------- bits of scenery ----------
const die3 = (x: number, y: number, s: number, f: [number, number, number], r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s / 60})" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M-30-14C-30-18-27-20-24-21L-4-33C-1-34 2-34 5-33L27-21C30-20 31-17 31-14L31 14C31 17 30 19 27 21L5 33C2 35-1 35-4 33L-24 21C-28 19-30 17-30 14Z" fill="#cbb48d"/>
  <path d="M-28-19L0-33 29-19 1-4Z" fill="#fff3d6" stroke="none"/><path d="M-29-17L0-3V34L-29 19Z" fill="${BONE}" stroke="none"/><g stroke="none"><g transform="matrix(.48 .25 -.48 .25 0.5 -33.5)">${face(f[0])}</g><g transform="matrix(.47 .24 0 .58 -28.5 -15.5)">${face(f[1])}</g><g transform="matrix(.47 -.24 0 .58 1.5 -1.5)">${face(f[2])}</g></g><path d="M-29-17L0-3 30-18M0-3V34" fill="none" stroke="#8a6540" stroke-width="1.5"/></g>`
const jar = (x: number, y: number, s: number, what: 'pickle' | 'die' | 'teeth' = 'pickle') => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"><path d="M-11-33C-15-31-16-27-16-22L-15-3C-15 0-12 0-10 0H10C13 0 15 0 15-3L16-22C16-27 15-31 11-33Z" fill="#4c5c26"/>${what === 'pickle' ? '<path d="M-10-4C-14-10-11-20-7-23-2-22-3-9-5-3ZM0-3C-3-11 0-22 4-26 9-22 7-9 4-3ZM8-4C7-10 9-17 12-19 14-14 13-7 12-3Z" fill="#7d9a35"/><path d="M-8-17v.1M-7-10v.1M3-19v.1M4-11v.1" stroke="#b9cf6c" stroke-width="2" stroke-linecap="round"/>' : what === 'die' ? `<g transform="translate(-9 -21) rotate(12 9 9) scale(.3)"><rect width="60" height="60" rx="10" fill="${BONE}" stroke-width="4"/>${face(1)}</g>` : `<path d="M-10-15C-9-22 9-22 10-15L7-13H-7ZM-9-9H9C8-2-8-2-9-9Z" fill="#c96f5e"/><path d="M-7-14h14v3h-14zM-7-9h14v3h-14z" fill="${BONE}" stroke-width="1"/>`}
  <path d="M-12-26C-12-15-11-8-11-4" fill="none" stroke="#dfe9b0" stroke-width="1.6" opacity=".6"/><path d="M-14-31C-15-39-11-41 0-41 11-41 15-39 14-31 9-28 5-33 0-30-5-33-9-28-14-31Z" fill="#a88a72"/><path d="M-12-34H12" stroke="#5a3326" stroke-width="2"/></g>`
const HOUSE = `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M22-92V-128L41-131V-76Z" fill="#7a4034"/><path d="M19-128L44-132 43-124 20-121Z" fill="#a8553f"/><path d="M-46-62L49-66 43 0H-40Z" fill="#c4a67a"/><path d="M-46-62L-12-63-9 0H-40Z" fill="#dcc295" stroke="none"/><path d="M-64-55C-42-74-22-94-3-115 21-96 42-76 66-59L55-53C18-60-20-59-55-49Z" fill="#a8553f"/><path d="M-43-69C-15-76 15-76 44-70M-25-86C-10-90 10-90 23-88M-2-113L-1-58M-23-87L-26-56M20-91L25-57" fill="none" stroke="#6b2f26" stroke-width="2"/><path d="M-10 0V-32C-8-43 10-43 12-32V0Z" fill="${WOOD}"/><circle cx="7" cy="-17" r="2" fill="${BRASS}" stroke="none"/><path d="M-36-46H-18V-26H-35ZM22-47H40L38-27H22Z" fill="${LAMP}"/><path d="M-27-46V-26M-36-36H-18M31-47V-27M22-37H39" stroke-width="2"/></g>`
// A heavy at work: bowler, bull neck, braces, bent forward. One outline, lit from the right.
const HEAVY = `<g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M-24-44C-30-26-34-12-44-3L-42 3H-22C-18-10-10-22-3-32 4-22 9-12 8 3H30C32-1 26-5 20-6 21-20 17-36 13-46Z" fill="#3d2a38"/><path d="M-26-42C-34-66-22-92 4-101 20-105 33-96 34-84 33-70 24-56 14-42 0-37-14-37-26-42Z" fill="#8c7a6a"/><path d="M-21-44C-20-68-8-88 10-100" fill="none" stroke="#5a3326" stroke-width="5"/><path d="M12-92C28-90 44-80 60-74L57-62C40-63 22-68 10-76Z" fill="#a08c79"/><path d="M57-76C63-80 71-77 71-70 70-63 62-61 56-63Z" fill="#c98a5e"/><path d="M14-98C10-108 14-122 28-125 41-127 51-120 52-111 60-112 65-107 63-102 61-97 55-97 51-99 52-91 45-85 36-86 27-86 18-90 14-98Z" fill="#c98a5e"/><path d="M50-103C47-99 41-99 39-102" fill="none" stroke-width="4"/><path d="M42-113v.1" stroke-width="3.5"/><path d="M36-119L46-117" stroke-width="3"/><path d="M12-119C10-136 20-146 32-144 44-142 50-133 49-122Z" fill="#4a2e46"/><path d="M5-119C18-125 42-126 57-118 45-113 20-111 5-119Z" fill="#5f3f5a"/><path d="M30-140C37-139 43-134 44-128" fill="none" stroke="${LAMP}" stroke-width="2" opacity=".7"/></g>`
const GRAN = `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M-88 130C-92 74-70 38-36 26L38 26C74 40 92 76 90 130Z" fill="#7d4a66"/><path d="M-36 26C-52 58-40 96-6 128M38 26C54 60 40 98 6 128" fill="none" stroke="#b8738f" stroke-width="6"/><path d="M-74 62l10 10M-80 86l12 9M-60 48l9 11M76 62l-10 10M81 86l-12 9M61 48l-9 11" stroke="#b8738f" stroke-width="3.5"/><circle cx="0" cy="48" r="8" fill="${BRASS}"/>
  <path d="M-26-84C-30-104-14-116 2-115 20-114 30-100 25-84Z" fill="#cfc3bd"/><path d="M-14-108C-4-102 8-102 17-109M-20-97C-6-91 10-91 23-97" fill="none" stroke="#9a8b8b" stroke-width="2"/><path d="M-50-20C-62-60-40-92 0-92 42-92 62-58 50-18Z" fill="#d9cec7"/><path d="M-43-26C-46-54-30-72-8-68 14-74 42-58 44-26 48-2 32 32 2 33-28 33-46 2-43-26Z" fill="#dda27a"/><path d="M-43-26C-40-50-22-68-4-68-14-58-32-50-43-26ZM44-26C42-52 22-68-4-68 8-58 32-50 44-26Z" fill="#e6dcd5"/>
  <path d="M-3-16C-12-6-14 4-6 8 0 11 9 10 11 4 12-3 5-8 4-16" fill="#c97b5e"/><circle cx="-19" cy="-19" r="15" fill="#fff6df"/><circle cx="22" cy="-19" r="15" fill="#fff6df"/><circle data-j="g1" cx="-15" cy="-17" r="4.5" fill="${INK}" stroke="none"/><circle data-j="g2" cx="26" cy="-17" r="4.5" fill="${INK}" stroke="none"/><path d="M-4-20C0-23 4-23 7-20M-34-22L-44-27M37-22L46-27" stroke="${BRASS}" stroke-width="3"/><path d="M-35-40C-28-46-18-45-11-39M12-46C20-52 31-50 38-42" fill="none" stroke="#cfc3bd" stroke-width="5"/><path d="M-19 14C-6 23 14 22 26 9 24 24 8 30-4 27-12 25-18 20-19 14Z" fill="#5a2228"/><path d="M-9 19L-8 24-1 25V21ZM5 20.5V25L12 23V18.5Z" fill="${BONE}" stroke-width="1.2"/><path d="M12 18.5V23L18 20 19 15Z" fill="${LAMP}" stroke-width="1.2"/><path d="M-33 4c4 3 8 4 12 3M35 2c-3 3-6 4-9 4" fill="none" stroke="#a8694a" stroke-width="1.8"/></g>`
const LAMPBIG = (x: number, y: number, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M-10-34C-24-52-12-66-10-88H10C12-66 24-52 10-34Z" fill="#ffd98c"/><path class="rd-flame" d="M0-72C10-60 8-46 0-42-8-46-9-56 0-72Z" fill="#fff6df" stroke="none"/><path d="M-13-34H13L9-22C26-20 34-8 32 0H-32C-34-8-26-20-9-22Z" fill="${BRASS}"/><path d="M-22-6C-20-12-15-15-9-16" fill="none" stroke="#ffe3a6" stroke-width="2.5"/></g>`
const art = (inside: string, sky = '#2b1a30') => `<svg viewBox="0 0 320 320" aria-hidden="true"><rect width="320" height="320" fill="${sky}"/>${inside}<rect width="320" height="320" fill="url(#rd-edge)"/></svg>`
const table = (y: number, tone = PLUM) => `<path d="M-5 ${y + 6}C90 ${y - 4} 230 ${y - 4} 325 ${y + 6}V325H-5Z" fill="${WOOD}"/><path d="M16 ${y + 14}C100 ${y + 6} 220 ${y + 6} 304 ${y + 14}L325 ${y + 74}V325H-5V${y + 74}Z" fill="${tone}"/><path d="M22 ${y + 20}C100 ${y + 12} 220 ${y + 12} 298 ${y + 20}L325 ${y + 88}M22 ${y + 20}L-5 ${y + 88}" fill="none" stroke="${BRASS}" stroke-width="1.6" stroke-dasharray="6 5" opacity=".6"/>`
const glow = (x: number, y: number, r: number, k = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#rd-glow)" opacity="${k}"/>`
const hill = `<path d="M-5 262C60 214 120 206 172 214 226 222 276 238 325 226V325H-5Z" fill="#3c2638"/><path d="M-5 262C60 214 120 206 172 214 226 222 276 238 325 226" fill="none" stroke="#7b5262" stroke-width="2"/>`

const INTRO = [
  // the house itself is on the table as the stake
  () => art(`${glow(60, 90, 190)}${table(196)}<ellipse cx="222" cy="244" rx="70" ry="12" fill="#150c16" opacity=".5"/><g class="rd-nervous"><g transform="translate(222 242) scale(1.05)">${HOUSE}</g></g><g transform="translate(66 236) scale(1.45)">${person(0, false)}</g>${table(262).replace(PLUM, '#4d2d48')}<g class="rd-toss">${die3(146, 96, 28, [3, 2, 1], 14)}</g><g class="rd-toss rd-late">${die3(184, 66, 26, [5, 1, 4], -24)}</g><path d="M128 134C130 126 134 120 138 116M160 100C164 92 168 86 174 82" fill="none" stroke="${BONE}" stroke-width="2" stroke-linecap="round" opacity=".5"/>`),
  // three ones, which in this game are rats
  () => art(`${glow(160, 60, 210)}<g transform="translate(262 116) scale(.62)" class="rd-going">${HOUSE}</g>${table(118)}${([[80, 226, -8], [236, 210, 9], [160, 268, -2]] as const).map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse cx="2" cy="42" rx="50" ry="10" fill="#150c16" opacity=".5"/><path d="M40 22C66 30 62 4 80 10 92 14 88 28 78 26" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M40 22C66 30 62 4 80 10 92 14 88 28 78 26" fill="none" stroke="#c98a80" stroke-width="4.5" stroke-linecap="round"/><g class="rd-ears" style="animation-delay:${-i * 0.7}s"><path d="M-34-32C-46-56-16-62-14-40ZM16-42C18-64 48-56 34-32Z" fill="#a08c79" stroke="${INK}" stroke-width="2.5"/><path d="M-30-36C-36-50-20-52-19-41ZM21-42C22-54 38-50 31-36Z" fill="#c98a80"/></g><g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"><path d="M-40-30C-40-37-35-40-28-40H28C36-40 40-36 40-29V28C40 36 35 40 28 40H-28C-36 40-40 35-40 28Z" fill="${BONE}"/><path d="M-36 24C-20 32 20 32 37 22V28C37 35 33 37 28 37H-28C-33 37-36 34-36 28Z" fill="#cbb48d" stroke="none"/></g><circle r="10" fill="#2a1a22"/><circle cx="3.5" cy="-3.5" r="3" fill="#fff6df"/><path d="M-14 16C-30 12-44 14-54 10M-14 20C-30 22-42 26-52 28M14 16C30 12 44 14 54 10M14 20C30 22 42 26 52 28" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><path d="M-6 23H6V32H-6ZM0 23V32" fill="#fff6df" stroke="${INK}" stroke-width="1.6"/></g>`).join('')}`),
  // and off it goes, on a cart, into the cellar
  () => art(`<circle cx="70" cy="62" r="26" fill="#ffe0a0"/>${glow(70, 62, 120, 0.7)}<path d="M96 40C120 34 138 40 150 48M18 92C44 86 60 90 78 96" fill="none" stroke="#6b4a60" stroke-width="5" stroke-linecap="round"/>${hill}${glow(278, 268, 90)}<path d="M236 262L318 254 325 325H226Z" fill="${LAMP}"/><path d="M236 262L318 254 316 246 234 254Z" fill="${WOOD}" stroke="${INK}" stroke-width="2"/><path d="M246 272L322 266M242 288L325 282M238 304L325 299" stroke="#b0651c" stroke-width="5"/><g class="rd-cart"><g transform="translate(94 236) rotate(-5) scale(.95)">${HOUSE}<g stroke="${INK}" stroke-width="2"><path d="M-70 0H64L92-14 95-8 66 14H-64Z" fill="${WOOD}"/><path d="M-52-2C-56-50-20-128 2-128 26-126 56-60 54-2" fill="none" stroke="${BRASS}" stroke-width="3.5" stroke-dasharray="7 2"/>${[-40, 34].map((x) => `<g transform="translate(${x} 18)"><g class="rd-wheel"><circle r="17" fill="#3a2020" stroke="${BRASS}" stroke-width="4"/><path d="M-15 0H15M0-15V15" stroke="${BRASS}" stroke-width="3"/></g></g>`).join('')}</g></g><g transform="translate(206 262) scale(.8)" class="rd-heave">${HEAVY}</g></g>`, '#38213a'),
  // you, the hatch, and what fell out of the sleeve
  () => art(`<path d="M-5 0H325V150C240 138 80 138-5 150Z" fill="#35202f"/><path d="M20 30H70M96 26H150M176 30H230M254 26H306M-5 62H44M70 60H124M150 62H204M230 60H282M24 96H74M100 92H154M180 96H232M258 92H310" stroke="#4a2e40" stroke-width="22"/><path d="M-5 150C80 138 240 138 325 150V325H-5Z" fill="#4a2c28"/><path d="M-5 190H325M-5 240H325M60 146L30 325M150 142L146 325M238 143L270 325" stroke="#35201f" stroke-width="3"/><path d="M168 218L292 210 312 286 176 298Z" fill="${LAMP}" stroke="${INK}" stroke-width="3"/><path d="M182 240L294 231M184 260L302 250M184 280L306 269" stroke="#a55f1c" stroke-width="7"/><path d="M168 218L188 116 306 110 292 210Z" fill="${WOOD}" stroke="${INK}" stroke-width="3"/><path d="M208 115L192 216M246 113L232 214M282 112L268 212" stroke="${INK}" stroke-width="2"/><path d="M186 142L300 136M176 190L294 184" stroke="${BRASS}" stroke-width="6"/>${glow(238, 240, 170)}<ellipse cx="96" cy="276" rx="56" ry="9" fill="#150c16" opacity=".5"/><g transform="translate(92 276) scale(1.5)">${person(0)}</g><g class="rd-drip">${die3(74, 252, 24, [6, 6, 6], 18)}</g>${die3(40, 288, 26, [6, 6, 6], -12)}${die3(132, 298, 24, [6, 6, 6], 30)}`),
]
const gran = (inside: string, look: number, lamp = 1) => art(`${glow(66, 150, 250, lamp)}<g transform="translate(22 84)"><path d="M-30 0H300" stroke="${WOOD}" stroke-width="9"/>${jar(36, -5, 1, 'teeth')}${jar(82, -5, 1.15)}${jar(212, -5, 1.1, 'die')}${jar(256, -5, 0.95)}</g><g transform="translate(168 158) scale(1.05)" class="rd-breath">${GRAN.replace('cx="-15"', `cx="${-19 + look}"`).replace('cx="26"', `cx="${22 + look}"`)}</g>${table(236)}${inside}`)
const FINALE = [
  () => gran(`<g class="rd-raise">${LAMPBIG(62, 282, 1.25)}</g>${die3(150, 292, 30, [6, 6, 6], 8)}${die3(206, 280, 30, [6, 6, 6], -10)}`, -6),
  () => gran(`${LAMPBIG(40, 262, 0.9)}<g transform="translate(236 300) scale(.62)">${HOUSE}</g><path d="M150 288C164 276 178 276 188 284" fill="none" stroke="${BONE}" stroke-width="3" stroke-linecap="round" opacity=".5"/>`, 7),
  () => gran(`${LAMPBIG(40, 262, 0.9)}${[0, 1, 2, 3, 4].map((i) => die3(104 + i * 42, 286 + (i % 2) * 6, 32, [i === 4 ? 7 : 6, 6, 6], i * 9 - 16)).join('')}`, 0),
  () => gran(`<g class="rd-pour">${thing('teapot', 118, 226, 104, 22)}</g><path d="M170 232C176 244 176 258 176 272" stroke="#a8652c" stroke-width="5" fill="none"/><path d="M150 268H206C206 290 196 300 178 300 160 300 150 290 150 268ZM206 274C220 272 220 290 202 290" fill="${BONE}" stroke="${INK}" stroke-width="2.5"/><g class="rd-drip">${die3(104, 276, 22, [6, 6, 6], 20)}</g>${die3(82, 304, 24, [6, 5, 6], -14)}${die3(120, 308, 22, [6, 6, 4], 32)}`, -7),
  (lost: number) => art(`<circle cx="246" cy="176" r="40" fill="#ffd98c"/>${glow(246, 176, 230)}<path d="M20 60C50 48 78 54 96 64M200 44C226 36 250 40 272 50" fill="none" stroke="#c77a68" stroke-width="7" stroke-linecap="round" opacity=".7"/>${hill}<path d="M196 218C190 250 170 280 120 325H250C246 280 226 246 214 219Z" fill="#8a6540"/><g transform="translate(218 222) scale(1.12)">${HOUSE}</g><path class="rd-smoke" d="M254 70C244 56 266 48 256 34 248 22 264 14 260 0" fill="none" stroke="${BONE}" stroke-width="6" stroke-linecap="round" opacity=".6"/><ellipse cx="74" cy="296" rx="50" ry="8" fill="#150c16" opacity=".5"/><g transform="translate(72 296) scale(1.35)">${person(lost, false)}</g>`, '#7a4152'),
]

// ---------- the stairs ----------
const RISE = 17, TURN = Math.PI / 8, OUT = 150, WAY = 104, FLAT = 0.32 // fixed: the shape of the spiral, sixteen steps a turn, in drawing units
const DOOR = 206 // fixed: where the next table's door stands, to the right of the eighth step
const spot = (k: number, r: number, a = Math.PI - k * TURN) => [r * Math.cos(a), k * RISE + r * Math.sin(a) * FLAT] as const
function shaft(tableNo: number, nailed: boolean) {
  const steps: { z: number; s: string }[] = []
  for (let k = -22; k < 30; k++) {
    const a = Math.PI - k * TURN, z = Math.sin(a), p = ([[20, 1.7], [OUT, 0.5], [OUT, 0], [OUT, -0.5], [20, -1.7]] as const).map(([r, d]) => { const b = a + d * TURN * 1.06; return [r * Math.cos(b), k * RISE + r * Math.sin(b) * FLAT] })
    const line = (q: number[][]) => q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '), far = z < -0.05, low = p.map(([x, y]) => [x, y + 9])
    steps.push({ z, s: `<g stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"><polygon points="${line(low)}" fill="${far ? '#2e1a20' : '#432419'}"/>${p.map((q, i) => { const n = (i + 1) % 5; return `<polygon points="${line([q, p[n], low[n], low[i]])}" fill="${far ? '#2e1a20' : '#4d2a1e'}" stroke="none"/>` }).join('')}<polygon points="${line(p)}" fill="${far ? '#42262a' : k % 2 ? '#8a5540' : '#7d4a37'}"/></g>` })
  }
  steps.sort((a, b) => a.z - b.z); const back = steps.filter((s) => s.z < -0.05), front = steps.filter((s) => s.z >= -0.05), bricks: string[] = [], shelves: string[] = []
  for (let r = -18; r < 24; r++) for (let c = -7; c < 8; c++) if ((r * 7 + c * 13 + 400) % 5 < 3) bricks.push(`<path d="M${c * 62 + (r % 2 ? 31 : 0)} ${r * 24}h52"/>`)
  for (let i = -3; i < 5; i++) { const x = i % 2 ? 62 : -78, y = i * 82 + 14; shelves.push(`<g transform="translate(${x} ${y})"><path d="M-52 3H52" stroke="${INK}" stroke-width="10"/><path d="M-52 2H52" stroke="${WOOD}" stroke-width="7"/>${jar(-32, -2, 1.05, i === 1 ? 'die' : 'pickle')}${jar(2, -2, 1.25, i === 0 || i === 4 ? 'teeth' : 'pickle')}${jar(35, -2, 0.95, i === 2 ? 'die' : 'pickle')}</g>`) }
  const door = (x: number, y: number, n: number) => `<g transform="translate(${x} ${y})"><path d="M-46 3V-112C-44-150 44-150 46-112V3Z" fill="#241420" stroke="${INK}" stroke-width="2"/><path d="M-41 2V-110C-38-141 38-141 41-110V2" fill="none" stroke="#6b4a55" stroke-width="7" stroke-dasharray="17 3"/><path d="M-36 2V-108C-32-133 32-133 36-108V2Z" fill="${LAMP}"/><g data-j="${n === tableNo ? 'door' : ''}"><path d="M-36 2V-108C-32-133 32-133 36-108V2Z" fill="${WOOD}" stroke="${INK}" stroke-width="2"/><path d="M-18 2V-122M0 2V-127M18 2V-122" stroke="${INK}" stroke-width="1.5"/><path d="M-36-96H30M-36-22H30" stroke="${BRASS}" stroke-width="6"/><circle cx="26" cy="-56" r="4" fill="${BRASS}" stroke="${INK}"/><g transform="translate(-15 -82) scale(.5)"><rect width="60" height="60" rx="11" fill="${BONE}" stroke="${INK}" stroke-width="4"/>${face(n + 1)}</g></g></g>`
  const ledge = (x: number, y: number) => `<path d="M${x - 62} ${y}H${x + 78}L${x + 70} ${y + 16}H${x - 56}Z" fill="#7d4a37" stroke="${INK}" stroke-width="2"/>`
  return `<rect x="-520" y="-500" width="1040" height="1100" fill="#271626"/><g stroke="#3a2337" stroke-width="15">${bricks.join('')}</g>${shelves.join('')}${ledge(-DOOR, -6)}${door(-DOOR, -8, tableNo - 1)}${ledge(DOOR, 8 * RISE)}${door(DOOR, 8 * RISE - 2, tableNo)}
    ${nailed ? `<g transform="translate(${DOOR - 64} ${8 * RISE - 92}) rotate(-14)">${thing('die', 0, 0, 27)}<path d="M0-3L-9-16" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M0-3L-9-16" stroke="#b9aeb4" stroke-width="3" stroke-linecap="round"/><path d="M-14-13L-5-19" stroke="#b9aeb4" stroke-width="4" stroke-linecap="round"/></g>` : ''}
    ${back.map((s) => s.s).join('')}<path d="M-15-520H15V640H-15Z" fill="#5a3326" stroke="${INK}" stroke-width="2"/><path d="M-9-520V640M6-520V640" stroke="#45261d" stroke-width="2"/>${front.map((s) => s.s).join('')}`
}

const DEFS = `<svg class="rd-defs" aria-hidden="true"><defs>
  <pattern id="rd-knit" width="12" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(4)"><rect width="12" height="13" fill="#d8c7a3"/><rect width="12" height="6.5" fill="#96402f"/><path d="M0 3h12M0 10h12" stroke="#0002" stroke-width="1" stroke-dasharray="2 1.5"/></pattern>
  <radialGradient id="rd-glow"><stop offset="0" stop-color="#ffb648" stop-opacity=".62"/><stop offset=".5" stop-color="#d9702f" stop-opacity=".2"/><stop offset="1" stop-color="#d9702f" stop-opacity="0"/></radialGradient>
  <radialGradient id="rd-edge" cx=".5" cy=".48" r=".74"><stop offset=".62" stop-color="#150c16" stop-opacity="0"/><stop offset="1" stop-color="#150c16" stop-opacity=".78"/></radialGradient>
  <radialGradient id="rd-dark" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="300"><stop offset="0" stop-color="#ffb648" stop-opacity=".3"/><stop offset=".2" stop-color="#d9702f" stop-opacity=".1"/><stop offset=".42" stop-color="#1d1420" stop-opacity=".12"/><stop offset="1" stop-color="#150c16" stop-opacity=".94"/></radialGradient></defs></svg>`

export class Road {
  private box: HTMLElement
  private layer: HTMLElement | null = null
  private press: (() => void) | null = null
  private say: (() => void)[] = []
  constructor(root: Element) {
    this.box = el('div', 'rd', '', root); this.box.hidden = true; this.box.innerHTML = DEFS; let down: number | null = null
    // A tap anywhere is a whole press too: a finger that was already down when this opened does nothing.
    this.box.addEventListener('pointerdown', (e) => { if (e.button === 0) down = e.pointerId })
    this.box.addEventListener('pointerup', (e) => { const mine = down !== null && down === e.pointerId; down = null; if (mine) this.press?.() })
    this.box.addEventListener('pointercancel', () => { down = null }); this.box.addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('keydown', (e) => {
      if (!this.layer) return; const go = e.key === 'Enter' || e.key === ' ', on = document.activeElement
      if (go && e.repeat) return e.preventDefault()
      if (go && !(on instanceof HTMLButtonElement && this.layer.contains(on))) { e.preventDefault(); this.press?.() }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return
      const all = [...this.layer.querySelectorAll('button')], at = all.indexOf(on as HTMLButtonElement); e.preventDefault(); all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length]?.focus()
    })
    new MutationObserver(() => { for (const f of this.say) f() }).observe(document.documentElement, { attributeFilter: ['lang'] }) // setLang() writes it, so an open scene changes its words too
  }
  /** True from the first frame of a scene until its promise ends. */
  get open() { return !!this.layer }

  private start(cls: string) {
    this.box.querySelectorAll('.rd-layer').forEach((e) => e.remove()); this.say = []; this.press = null; this.box.hidden = false; this.box.classList.toggle('rd-calm', settings.reduced)
    const l = this.layer = el('div', `rd-layer ${cls}`, '', this.box); l.tabIndex = -1; l.setAttribute('role', 'dialog'); l.focus({ preventScroll: true }); return l
  }
  /** Ends the scene. `hold` keeps it dark a little longer, so that whatever changes behind is never seen changing. */
  private finish(hold: boolean) {
    const l = this.layer!; this.layer = this.press = null; this.say = []; l.inert = true; if (hold) l.classList.add('rd-black')
    setTimeout(() => { l.classList.add('rd-out'); setTimeout(() => { l.remove(); if (!this.layer) this.box.hidden = true }, 320) }, hold ? HOLD : 0)
  }
  private text(e: Element, words: () => string) { const f = () => { e.textContent = words() }; f(); this.say.push(f) }

  /** Story panels, one press each. The words sit on a paper label under the picture. */
  private panels(l: HTMLElement, list: { art: () => string; words: () => string }[], from: number, skip: (() => void) | null): Promise<void> {
    return new Promise((done) => {
      let i = from, old: HTMLElement | null = null; const stage = el('div', 'rd-stage', '', l), foot = el('div', 'rd-foot', '', l), label = { now: null as Element | null }
      const show = () => {
        l.focus({ preventScroll: true }) // each picture opens with nothing chosen, like a new screen
        old?.classList.add('rd-gone'); const was = old; if (was) setTimeout(() => was.remove(), 380)
        const p = old = el('figure', 'rd-panel', '', stage), pic = el('div', 'rd-pic', '', p); pic.innerHTML = list[i].art(); label.now = el('figcaption', '', list[i].words(), p); pic.style.rotate = `${i % 2 ? 1.2 : -1.2}deg`
      }
      this.say.push(() => { if (label.now) label.now.textContent = list[i].words() })
      const end = () => { this.press = null; done() }, next = () => { audio.ui('press'); if (++i < list.length) show(); else end() }
      const b = button('rd-next', '', next, foot, null); this.text(b, () => t('btn.next'))
      if (skip) { const s = button('rd-tab rd-skip', '', () => { this.press = null; skip() }, foot, 'back'); this.text(s, () => t('btn.hurry')) }
      this.press = next; show()
    })
  }

  /** How the house was lost. A tap goes on, "Hurry up!" skips the rest. */
  async intro(): Promise<void> {
    const l = this.start('rd-story'); await new Promise<void>((done) => { void this.panels(l, INTRO.map((art, i) => ({ art, words: () => t(`road.intro.${i + 1}`) })), 0, done).then(done) }); this.finish(true)
  }

  /** Down to `table` with what was won, or thrown back up a few steps by the same door. About 4.8 s; a tap hurries it. */
  async stairs(table: number, news: News): Promise<void> {
    const won = !!news.won, at = (g?: string) => CLOTHES.indexOf(g as (typeof CLOTHES)[number]), down = won || (!news.lost && !news.caught && table === 0)
    const bare = news.lost ? at(news.lost) + 1 : news.back ? at(news.back) : down ? 0 : CLOTHES.length // garments go and come back in the order of CLOTHES
    const l = this.start('rd-stairs'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-hidden', 'true'); l.append(svg)
    svg.innerHTML = `<g data-j="world">${shaft(table, !!news.caught)}<g data-j="dust" opacity="0"><path d="M-40-4C-52-14-40-26-28-20-24-34-4-32-2-20 12-30 28-20 20-8 34-6 30 6 18 4H-32C-42 6-46 0-40-4Z" fill="#a08c79" stroke="${INK}" stroke-width="2"/></g><g data-j="me">${person(bare)}</g><g data-j="spare"></g></g><rect x="-1000" y="-1000" width="2000" height="2000" fill="url(#rd-dark)" data-j="night"/>`
    const j = joints(svg), dark = this.box.querySelector('#rd-dark')!
    // The board of hooks: what has been won back, and the clothes that are gone.
    const rails = el('div', 'rd-rails', '', l), rail = (ids: readonly string[], hung: (id: string, i: number) => boolean, cls: string) => { const r = el('div', `rd-rail ${cls}`, '', rails); ids.forEach((id, i) => { const h = el('span', 'rd-hook', '', r); if (hung(id, i)) h.append(picture(id)); h.dataset.id = id }); return r }
    rail(RIVALS.map((r) => r.prize), (id, i) => i < table && id !== news.won, 'rd-won'); rail(CLOTHES, (id, i) => (i < bare && id !== news.lost) || id === news.back, 'rd-worn')
    const hook = (id?: string) => (id ? rails.querySelector<HTMLElement>(`[data-id="${id}"]`) : null)
    const paper = el('div', 'rd-paper', '', l), big = el('b', '', '', paper), small = el('p', '', '', paper)
    this.text(big, () => won ? [t('road.win', { prize: t(`prize.${news.won}`) }), news.back ? t('road.back', { garment: t(`clothes.${news.back}`) }) : ''].join('\n').trim() : news.lost ? t('road.lose', { garment: t(`clothes.${news.lost}`) }) : down ? '' : t('road.barrel'))
    this.text(small, () => won ? t(`road.down.${table}`) : news.lost === 'trousers' ? t('road.barrel') : down ? '' : t('road.shy')); paper.hidden = !big.textContent && !small.textContent
    const cues: [number, () => void][] = won
      ? [[0.1, () => audio.ui('stairs')], [0.55, () => { hook(news.won)?.append(picture(news.won!)); audio.ui('prize') }], [1.3, () => { const h = hook(news.back); if (h?.firstChild) { (h.firstChild as Element).classList.add('rd-taken'); audio.ui('part') } }]]
      : down ? [[0.1, () => audio.ui('stairs')]] : [[0.4, () => audio.ui('back')], [1.2, () => audio.ui('part')], [1.45, () => { if (news.lost) { hook(news.lost)?.append(picture(news.lost)); audio.ui('press') } }], [2.7, () => audio.ui('stairs')]]
    if (news.lost && !down) j.spare.innerHTML = thing(news.lost, 0, 0, 46); if (news.back) j.spare.innerHTML = thing(news.back, 0, 0, 40)
    if (news.back) this.dress(j.me, bare + 1) // it comes back on the way down
    let me = joints(j.me), dressed = !news.back; const calm = settings.reduced
    const pose = (s: number) => {
      let k = 0, going = 1, sit = 0, x: number, y: number, spin = 0 // spin also leans back while sitting
      if (down) { k = ease((s - 0.25) / 3.75) * 9.3 - 0.6; going = clamp(Math.min(s * 2, (4.15 - s) * 4)) } else { k = 3.2 + ease((s - 2.75) / 1.8) * 5.6; going = s > 2.75 ? clamp((4.6 - s) * 4) : 0; sit = s < 2.2 ? 1 : 1 - ease((s - 2.2) / 0.45) }
      const f = Math.floor(k), step = f + ease((k - f) * 1.5), [sx, sy] = spot(clamp(k, 0, 8), WAY); x = sx; y = sy + (clamp(step, 0, 8) - clamp(k, 0, 8)) * RISE; if (k < 0) x += k * 70; if (k > 8) x += (k - 8) * 66
      if (!down && s < 1.25) { const u = clamp((s - 0.4) / 0.85), [lx, ly] = spot(3.2, WAY); x = DOOR + (lx - DOOR) * u; y = 8 * RISE - 20 + (ly - 8 * RISE + 20) * u - Math.sin(u * Math.PI) * 74; spin = calm ? 0 : (1 - u) * -400 - 13; j.me.setAttribute('opacity', s < 0.4 ? '0' : '1') }
      if (!down && s >= 1.25) spin = -13 * sit
      const rock = calm ? 3 : 9 + 9 * going, swing = Math.sin(s * 4.3) * rock, bump = !down && s > 1.25 ? Math.max(0, 1 - (s - 1.25) * 3) : 0
      walk(me, k, going, sit, swing); y += 38 * sit - Math.abs(Math.sin(k * Math.PI)) * 2.5 * going; const cold = bare > 1 && !calm ? Math.sin(s * 52) * 0.7 : 0
      j.me.setAttribute('transform', `translate(${(x + cold).toFixed(1)} ${y.toFixed(1)}) translate(0 -45) rotate(${spin.toFixed(1)}) translate(0 45) scale(1 ${(1 - bump * 0.14).toFixed(3)})`)
      j.dust?.setAttribute('transform', `translate(${spot(3.2, WAY)[0]} ${spot(3.2, WAY)[1] + 4}) scale(${(1.6 - bump * 0.7).toFixed(2)})`); j.dust?.setAttribute('opacity', (bump * 0.9).toFixed(2))
      // the door: thrown open, or opening as you come
      const open = down ? ease((s - 3.35) / 0.6) : s < 1.7 ? ease((s - 0.34) / 0.12) * (1 - ease((s - 1.45) / 0.2)) : ease((s - 4) / 0.5); j.door?.setAttribute('transform', `translate(${(-36 * open).toFixed(1)} 0) scale(${(1 - 0.86 * open).toFixed(3)} 1)`)
      if (news.lost && !down) { const u = clamp((s - 0.62) / 0.8); j.spare.setAttribute('opacity', s < 0.62 || u >= 1 ? '0' : '1'); j.spare.setAttribute('transform', `translate(${DOOR - 90 * u} ${8 * RISE - 60 - 330 * u}) rotate(${calm ? 0 : u * 300})`) }
      if (news.back) { const u = clamp((s - 1.3) / 0.6); j.spare.setAttribute('opacity', u <= 0 || u >= 1 ? '0' : '1'); j.spare.setAttribute('transform', `translate(${x + 60 * (1 - u)} ${y - 80 - 230 * (1 - u) ** 2}) rotate(${calm ? 0 : 200 * (1 - u)})`); if (u >= 1 && !dressed) { dressed = true; this.dress(j.me, bare); me = joints(j.me) } }
      const tall = innerHeight > innerWidth, vh = tall ? 500 : 340, vw = vh * innerWidth / innerHeight, cx = x * (tall ? 0.72 : 0.22), cy = y - 58, side = tall ? 0.5 : 0.66, jolt = calm ? 0 : bump * Math.sin(s * 60) * 5
      const ox = vw * side - cx, oy = vh * (tall ? 0.53 : 0.52) - cy + jolt; svg.setAttribute('viewBox', `0 0 ${vw.toFixed(1)} ${vh}`); j.world.setAttribute('transform', `translate(${ox.toFixed(1)} ${oy.toFixed(1)})`)
      dark.setAttribute('cx', (x + ox + 28 + swing * 0.5).toFixed(1)); dark.setAttribute('cy', (y + oy - 40).toFixed(1)); j.night.setAttribute('opacity', '1')
    }
    let rate = 1; this.press = () => { rate = HURRY }; l.classList.toggle('rd-back', !down)
    await this.clock(4.85, () => rate, (s) => { while (cues.length && s >= cues[0][0]) cues.shift()![1](); pose(s) }); this.finish(true)
  }
  private dress(me: Element, lost: number) { me.innerHTML = person(lost) }
  private clock(seconds: number, rate: () => number, draw: (s: number) => void): Promise<void> {
    return new Promise((done) => { let s = 0, before = performance.now(); draw(0); const tick = (now: number) => { s += Math.min(0.05, Math.max(0, now - before) / 1000) * rate(); before = now; draw(Math.min(s, seconds)); if (s < seconds) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) })
  }

  /** Pim pushes a die over. The table stays in sight; one press for each thing said, and the last one keeps the die. */
  async gift(): Promise<void> {
    const l = this.start('rd-gift'), talk = el('div', 'rd-talk', '', l), foot = el('div', 'rd-foot', '', l), dice = el('div', 'rd-die', '', l); dice.innerHTML = `<svg viewBox="-60 -60 120 120" aria-hidden="true">${glow(0, 0, 60)}<g>${die3(0, 0, 74, [6, 6, 6])}</g></svg>`
    await new Promise<void>((done) => {
      let i = 0; const b = button('rd-next', '', () => next(), foot, null)
      const words = () => { b.textContent = t(i === GIFT.length - 1 ? 'gift.keep' : 'btn.next'); talk.querySelectorAll('p').forEach((p) => { p.textContent = t(p.dataset.key!) }) }; this.say.push(words)
      const show = () => { l.focus({ preventScroll: true }); const g = GIFT[i], old = [...talk.children]; if (old.length > 1) old[0].remove(); const p = el('p', `rd-says rd-${g.who}`, '', talk); p.dataset.key = g.key; l.dataset.step = String(i); if (g.who === 'pim') audio.voice('pim', 0.6); words(); this.press = i === GIFT.length - 1 ? null : next }
      const next = () => { if (++i < GIFT.length) { audio.ui('press'); show() } else { audio.ui('prize'); done() } }; show()
    }); this.finish(false)
  }

  /** Who owns the cellar, how you leave it, and the numbers. */
  async end(run: Run): Promise<void> {
    const l = this.start('rd-story'), lost = run.lost, s = run.stats, how = lost === 0 ? 'end.full' : lost >= CLOTHES.length ? 'end.barrel' : 'end.some'
    await this.panels(l, FINALE.slice(0, 4).map((art, i) => ({ art: () => art(lost), words: () => t(`end.${i + 1}`) })), 0, null)
    l.replaceChildren(); l.focus({ preventScroll: true }); this.say = []; l.classList.add('rd-last'); const p = el('figure', 'rd-panel', '', el('div', 'rd-stage', '', l)), pic = el('div', 'rd-pic', '', p); pic.innerHTML = FINALE[4](lost); this.text(el('figcaption', '', '', p), () => t(how)); audio.ui('prize')
    const list = el('ul', 'rd-stats', '', l), sec = Math.round(s.seconds), two = (n: number) => String(n).padStart(2, '0'), time = sec >= 3600 ? `${Math.floor(sec / 3600)}:${two(Math.floor(sec / 60) % 60)}:${two(sec % 60)}` : `${Math.floor(sec / 60)}:${two(sec % 60)}`
    for (const [key, n] of [['hands', s.hands], ['best', s.best], ['tricks', s.tricks], ['seen', s.seen], ['swallowed', s.swallowed]] as const) this.text(el('li', '', '', list), () => t(`end.${key}`, { n })); this.text(el('li', '', '', list), () => t('end.time', { time }))
    await new Promise<void>((done) => { const b = button('rd-tab rd-home', '', () => done(), el('div', 'rd-foot', '', l)); this.text(b, () => t('pause.quit')) }); this.finish(true)
  }
}
