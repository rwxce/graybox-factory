// One panel for every kind of World.choice. The panel only shows and reports: ui.ts owns the focus, the keys and when the answer is sent.
import type { Choice, Option, World } from '../sim/core.ts'
import { SKILLS } from '../sim/content.ts'
import { settings } from '../settings.ts'
import { has, t } from '../strings.ts'
import { art } from './art.ts'
import { button, el, pic, PICS, type Kid } from './dom.ts'
import { roadMap } from './road.ts'
import { first, traitNames, weaponName } from './words.ts'

export type Panel = { el: HTMLElement; tick?(real: number): void; press?(): boolean } // press: true when it used the key itself (dialogue)
export const optionButton = (o: Option, i: number, cls: string, pick: (i: number) => void, ...kids: Kid[]) => {
  const b = button('opt ' + cls + (o.off ? ' off' : ''), null, () => pick(i), ...kids); b.dataset.i = String(i); if (o.off) b.setAttribute('aria-disabled', 'true'); return b
}
// Icons the sheet has no drawing for: the smith's jobs and what lies in a chest.
const SIGNS: Record<string, keyof typeof PICS> = { gold: 'gold', ore: 'ore', forge: 'smith', great: 'relic', stash: 'swap', trait: 'soul' }
const icon = (id: string) => el('span', 'frame', SIGNS[id] ? pic(SIGNS[id]) : art('icons', id))
export const keycap = (s: string) => el('kbd', '', s)
const heading = (c: Choice) => el('header', 'head', el('h2', '', t(c.title, c.args)))
const texts = (c: Choice) => (c.text ?? []).filter((k) => k !== 'smith.purse').map((k) => el('p', 'say', t(k, c.args)))

export function choicePanel(w: World, c: Choice, pick: (i: number) => void): Panel {
  if (c.kind === 'place') return roadMap(w, c, pick)
  if (c.kind === 'talk' || c.kind === 'end') return talk(c, pick)
  if (c.kind === 'card' || c.kind === 'skill') return cards(w, c, pick)
  return rows(w, c, pick)
}

function cards(w: World, c: Choice, pick: (i: number) => void): Panel {
  const list = el('div', 'cards'), others = el('div', 'answers')
  c.options.forEach((o, i) => {
    if (!o.icon) return others.append(optionButton(o, i, 'btn', pick, keycap(String(i + 1)), t(o.label, o.args), o.back && keycap('Esc')))
    const skill = c.kind === 'skill' ? SKILLS[o.icon] : null, times = w.hero.cards[o.id] ?? 0
    list.append(optionButton(o, i, 'card', pick, keycap(String(i + 1)), icon(o.icon), el('b', '', t(o.label, o.args)), el('span', 'what', o.sub && t(o.sub, o.args)),
      el('span', 'foot', skill ? `${t('fuel.' + w.hero.cls)} ${skill.cost} · ${skill.cd} s` : times ? '×' + times : null, ...price(o))))
  })
  return { el: el('section', 'choice wide ' + c.kind, heading(c), ...texts(c), list, others.childElementCount ? others : null) }
}

function rows(w: World, c: Choice, pick: (i: number) => void): Panel {
  const h = w.hero, list = el('div', 'rows')
  c.options.forEach((o, i) => list.append(optionButton(o, i, 'row', pick, keycap(String(i + 1)), o.icon ? icon(o.icon) : null,
    el('span', 'body', el('b', '', t(o.label, o.args)), o.sub ? el('span', 'what', t(o.sub, o.args)) : null, detail(o)), o.cost ? el('span', 'cost', ...price(o)) : o.back ? keycap('Esc') : null)))
  const held = el('div', 'held', ...h.weapons.map((p) => el('span', 'mine', el('span', 'frame', art('icons', p.id)), el('span', '', el('b', '', weaponName(p)), el('i', '', traitNames(p))))))
  const purse = el('div', 'purse', pic('gold'), String(h.gold), pic('ore'), String(h.ore), pic('relic'), String(h.relics))
  return { el: el('section', 'choice wide list ' + c.kind, el('div', 'top', c.speaker ? art('portraits', c.speaker, 'face') : null, el('div', '', heading(c), ...texts(c)), purse), list, held) }
}
// What the smith or the chest would change: the forge marks before and after, or how a new weapon hits.
function detail(o: Option) {
  const [verb, a] = o.id.split(':'), n = Number(o.args?.n), marks = (k: number) => el('span', 'forge', ...[0, 1, 2].map((i) => el('i', i < k ? 'f' : '')))
  if (verb === 'forge' && a && o.cost) return el('span', 'change', marks(n - 1), '→', marks(n))
  if ((verb === 'weapon' || verb === 'fetch') && o.icon && has(`weapon.${o.icon}.hit`)) return el('small', '', t(`weapon.${o.icon}.hit`))
  return null
}
// What an option costs, with pictures instead of the words for gold, ore and relics.
export function price(o: Option): Node[] {
  const a = o.args ?? {}, coin = (n: string | number, p?: 'gold' | 'ore' | 'relic' | 'heart') => el('span', 'coin', String(n), p && pic(p))
  if (!o.cost) return []
  if (o.cost === 'cost.gold') return [coin(a.gold, 'gold')]
  if (o.cost === 'cost.forge') return [coin(a.gold, 'gold'), coin(a.ore, 'ore')]
  if (o.cost === 'cost.relics') return [coin(a.n, 'relic')]
  if (o.cost === 'cost.blood') return [coin(a.hp, 'heart')]
  return [el('span', 'coin', t(o.cost, a))]
}

function talk(c: Choice, pick: (i: number) => void): Panel {
  const lines = (c.text?.length ? c.text : [c.title]).map((k) => t(k, c.args)), who = c.speaker ?? 'death'
  const shown = el('span'), rest = el('span', 'ghost'), line = el('p', 'line', shown, rest), more = el('span', 'more', keycap('↓')), options = el('div', 'answers')
  const aloud = el('p', 'sr'); aloud.setAttribute('aria-live', 'polite'); line.setAttribute('aria-hidden', 'true') // read whole, not letter by letter
  c.options.forEach((o, i) => options.append(optionButton(o, i, 'btn', pick, c.options.length > 1 ? keycap(String(i + 1)) : null, el('span', '', el('b', '', t(o.label, o.args)), o.sub ? el('span', 'what', t(o.sub, o.args)) : null))))
  let at = 0, n = 0, full = false
  const put = () => { const s = lines[at]; if (aloud.textContent !== s) aloud.textContent = s; const k = Math.min(s.length, Math.floor(n)); if (shown.textContent!.length !== k || rest.textContent!.length !== s.length - k) { shown.textContent = s.slice(0, k); rest.textContent = s.slice(k) } full = k >= s.length }
  const last = () => full && at === lines.length - 1
  const name = first([`speaker.${who}`, `foe.${who}`], c.args)
  const box = el('section', 'choice talk ' + c.kind, art('portraits', who, 'face'), el('div', 'words', el('h2', '', name, has(c.title) && t(c.title, c.args) !== name && el('small', '', t(c.title, c.args))), aloud, line, more, options)), dress = () => { box.classList.toggle('asked', last()); box.classList.toggle('full', full) }
  const press = () => { if (last()) return false; if (!full) n = Infinity; else { at++; n = 0 } put(); dress(); return true }
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) press() })
  if (settings.reduced) n = Infinity
  put(); dress()
  return { el: box, press, tick(real) { if (full) return; n = settings.reduced ? Infinity : n + real * 95; put(); dress() } } // fixed: 95 letters a second, quicker than anybody reads
}
