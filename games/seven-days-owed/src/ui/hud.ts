// What shows during play. Each piece touches the page only when its value changes. On touch the skill slots are the buttons:
// anything with data-in is pressed through input.ts.
import { clamp, dist, type ClassId, type Weapon, type World } from '../sim/core.ts'
import { progress, visitor } from '../sim/roads.ts'
import { SKILLS } from '../sim/content.ts'
import { xpFor } from '../sim/sim.ts'
import { t } from '../strings.ts'
import { tune } from '../tuning.ts'
import { art } from './art.ts'
import { board, button, el, INK, pic, type Kid } from './dom.ts'
import { keycap } from './choice.ts'
import { traitNames, weaponName } from './words.ts'

const FUEL = 72, SKY = [46, 22] as const // fixed: widths and heights of the drawn gauges, in art pixels
const control = (name: string, label: string, ...kids: Kid[]) => { const b = button('tb ' + name, label, () => {}, ...kids); b.dataset.in = name; b.tabIndex = -1; return b }

export function createHud() {
  const hpFill = el('i'), hpTrail = el('u'), hpText = el('span'), hp = el('div', 'hp', pic('heart'), el('div', 'bar', hpTrail, hpFill), hpText)
  const fuel = board(FUEL, 10, 'fuel'), xpFill = el('i'), level = el('span'), xp = el('div', 'xp', level, el('div', 'bar', xpFill))
  const candles = el('div', 'candles'), sky = board(SKY[0], SKY[1], 'sky'), hour = el('span', 'hour'), gold = el('span'), ore = el('span'), relics = el('span')
  const bossName = el('b'), bossFill = el('i'), bossTrail = el('u'), boss = el('div', 'boss', bossName, el('div', 'bar', bossTrail, bossFill))
  const weapons = el('div', 'weapons'), skills = el('div', 'skills'), prompt = el('div', 'prompt'), banner = el('div', 'banner'), note = el('div', 'note'), aim = el('div', 'aim')
  banner.setAttribute('role', 'status')
  const swapIcon = el('span', 'ic'), blade = el('span', 'ic'), strike = control('attack', t('touch.attack'), blade), use = control('use', t('touch.use'), pic('hand')), swap = control('swap', t('touch.swap'), swapIcon)
  const touch = el('div', 'touchpad', el('div', 'stick l', el('i')), el('div', 'stick r', el('i')), strike, control('roll', t('touch.roll'), pic('roll')), control('guard', t('touch.guard'), pic('shield')), swap, use)
  const root = el('div', 'hud', el('div', 'tl', hp, fuel, xp), el('div', 'tr', el('div', 'clock', candles, el('div', 'sun', sky, hour)), el('div', 'purse', pic('gold'), gold, pic('ore'), ore, pic('relic'), relics)), boss, weapons, skills, prompt, banner, note, aim, touch)

  let seen: Record<string, unknown> = {}, bannerT = 0, fresh = 0, last: World | null = null
  const on = (k: string, v: unknown, f: () => void) => { if (seen[k] !== v) { seen[k] = v; f() } }
  const width = (e: HTMLElement, share: number, of: number) => e.style.setProperty('--v', String(Math.round(clamp(share, 0, 1) * of)))
  let came = -1 // the place where a great monster is looking at you: only there is it said that it leaves
  const say2 = (text: string, danger = false) => { banner.textContent = text; banner.className = 'banner on' + (danger ? ' danger' : ''); bannerT = 2.6 }

  function weaponLine(w: Weapon, active: boolean, key: Kid) {
    return el('div', 'wp' + (active ? ' on' : '') + (w.great ? ' great' : ''), el('span', 'frame', art('icons', w.id)), el('span', 'forge', ...Array.from({ length: 3 }, (_, i) => el('i', i < w.forge ? 'f' : ''))), key)
  }
  const compare = (w: Weapon, fresh = false) => el('span', 'side', el('span', 'frame', art('icons', w.id)), el('span', '', el('b', '', weaponName(w)), el('i', '', traitNames(w)), fresh && el('i', 'hit', t(`weapon.${w.id}.hit`))))

  return {
    root,
    update(w: World, real: number) {
      const h = w.hero
      if (w !== last) { last = w; seen = {}; bannerT = 0; fresh = 0; banner.className = 'banner' }
      on('cls', h.cls, () => { root.dataset.cls = h.cls; fuel.setAttribute('aria-label', t('fuel.' + h.cls)) })
      on('hp', Math.ceil(h.hp) + '/' + h.maxHp, () => { width(hpFill, h.hp / h.maxHp, 80); width(hpTrail, h.hp / h.maxHp, 80); hpText.textContent = String(Math.max(0, Math.ceil(h.hp))); hp.classList.toggle('low', h.hp < h.maxHp * 0.3) })
      on('fuel', Math.round((h.fuel / h.maxFuel) * FUEL), () => drawFuel(fuel, h.cls, h.fuel / h.maxFuel))
      on('level', h.level, () => { level.textContent = String(h.level); level.title = t('hud.level', { n: h.level }) })
      on('xp', Math.round((h.xp / xpFor(h.level)) * 60), () => width(xpFill, h.xp / xpFor(h.level), 60))
      on('gold', h.gold, () => { gold.textContent = String(h.gold) }); on('ore', h.ore, () => { ore.textContent = String(h.ore) }); on('relics', h.relics, () => { relics.textContent = String(h.relics) })
      on('day', w.day, () => { candles.replaceChildren(...Array.from({ length: 7 }, (_, i) => pic(i < w.day - 1 ? 'stub' : 'candle', i === w.day - 1 ? 'now' : '', i < w.day ? undefined : { t: '.', T: 's' }))); candles.setAttribute('aria-label', t('hud.day', { day: w.day })); if (!w.choice) say2(t('hud.day', { day: w.day })) })
      const late = w.mode === 'lair', steps = w.places.length
      on('sky', w.step + '/' + steps + w.mode, () => { drawSky(sky, 1 - w.step / steps, late, false); hour.textContent = `${Math.min(steps, w.step + 1)}/${steps}`; hour.title = t('hud.step') })
      on('late', late, () => { root.classList.toggle('late', late); if (late) say2(t('note.dusk'), true) })
      // The rule of this road, and how much of it is left, while it lasts.
      const a = w.mode === 'place' && !w.choice ? w.level.aim : undefined, plain = !a && w.flags.varied && w.mode === 'place' && !w.choice && !w.cleared, rule = plain ? 'fell' : a && (!a.done || a.kind === 'calm') ? a.kind : '', of = a ? progress(a) : '' // a place without a rule says what it asks too: a fight, or a rest
      on('rule', rule && w.day + '.' + w.step + rule, () => { if (rule) say2(t('aim.' + rule)) })
      on('aim', rule + of, () => { aim.classList.toggle('on', !!rule); if (rule) aim.replaceChildren(el('b', '', t('aim.' + rule)), of ? el('span', '', of) : '') })
      on('clear', w.cleared && !w.choice, () => { if (w.cleared && !w.choice && w.mode === 'place' && w.level.aim?.kind !== 'calm') say2(t('note.clear')) })

      const b = w.foes.find((f) => f.boss && f.hp > 0)
      on('boss', b?.kind ?? '', () => { boss.classList.toggle('on', !!b); if (b) bossName.textContent = t('foe.' + b.kind); if (b && visitor(w)) say2(t('note.visit'), true); if (!b && came === w.day * 9 + w.step && w.mode === 'place' && w.flags.wound > 0) say2(t('note.wound')); came = b && visitor(w) ? w.day * 9 + w.step : -1 })
      // The Twins are two bodies and one bar.
      if (b) { const all = w.foes.filter((f) => f.boss), left = all.reduce((s, f) => s + Math.max(0, f.hp), 0) / all.reduce((s, f) => s + f.maxHp, 0); on('bosshp', Math.round(left * 180), () => { width(bossFill, left, 180); width(bossTrail, left, 180) }); on('rage', b.phase, () => boss.classList.toggle('rage', b.phase > 1)) }

      on('weapons', h.slot + h.weapons.map((x) => x.id + x.forge + x.great + x.traits).join(), () => {
        weapons.replaceChildren(...h.weapons.map((x, i) => weaponLine(x, i === h.slot, i !== h.slot && keycap('Q'))))
        blade.replaceChildren(art('icons', h.weapons[h.slot].id)); const other = h.weapons[h.slot ? 0 : 1]; swap.classList.toggle('gone', !other); if (other) swapIcon.replaceChildren(art('icons', other.id))
      })
      on('skills', h.skills.join(), () => skills.replaceChildren(...[0, 1, 2, 3].map((i) => {
        const id = h.skills[i]; if (!id) return el('div', 'slot none', keycap(String(i + 1)))
        const s = control('skill' + i, t('skill.' + id), el('span', 'frame', art('icons', id)), el('i', 'wait'), el('b', 'secs'), keycap(String(i + 1)), el('span', 'price', String(SKILLS[id]?.cost ?? 0))); s.classList.add('slot'); return s
      })))
      h.skills.forEach((id, i) => {
        const s = skills.children[i] as HTMLElement, def = SKILLS[id]; if (!def) return
        const cd = h.cds[i], poor = h.fuel < def.cost
        on('cd' + i, cd > 0 ? Math.ceil((cd / Math.max(def.cd * h.mods.cdr, 0.1)) * 24) : 0, () => { s.style.setProperty('--cd', String(clamp(Math.ceil((cd / Math.max(def.cd * h.mods.cdr, 0.1)) * 24), 0, 24))); s.classList.toggle('cooling', cd > 0) })
        on('sec' + i, Math.ceil(cd), () => { (s.querySelector('.secs') as HTMLElement).textContent = cd > 0 ? String(Math.ceil(cd)) : '' })
        on('poor' + i, poor, () => s.classList.toggle('poor', poor))
      })

      const loot = w.choice ? undefined : w.pickups.find((p) => p.kind === 'weapon' && p.weapon && dist(p, h) < 16), thing = w.choice || loot ? undefined : w.level.things.filter((x) => !x.used && !(x.kind === 'exit' && x.open) && dist(x, h) < (x.kind === 'exit' ? 36 : 26)).sort((p, q) => +q.open - +p.open)[0]
      on('prompt', loot ? 'w' + loot.id + h.slot + h.weapons.length : thing ? thing.kind + thing.open : '', () => {
        prompt.classList.toggle('on', !!(loot || thing)); prompt.classList.toggle('big', !!loot); use.classList.toggle('ready', !!(loot || thing?.open))
        if (loot) prompt.replaceChildren(el('span', 'do', keycap('E'), t('prompt.weapon', { weapon: weaponName(loot.weapon!) })), el('span', 'versus', h.weapons.length > 1 ? compare(h.weapons[h.slot]) : el('span', 'side free', t('ui.second')), h.weapons.length > 1 && el('span', 'arrow', '→'), compare(loot.weapon!, true)))
        else if (thing) prompt.replaceChildren(el('span', 'do' + (thing.open ? '' : ' shut'), thing.open ? keycap('E') : pic('lock'), t(thing.open ? 'prompt.' + thing.kind : 'prompt.closed')))
      })
      if (bannerT > 0 && (bannerT -= real) <= 0) banner.className = 'banner'
      // The keys, once, at the start of a week.
      if (!w.choice && w.day === 1 && fresh < 9) { fresh += real; on('note', fresh < 9, () => { note.replaceChildren(el('span', '', keycap('W'), keycap('A'), keycap('S'), keycap('D'), t('help.move')), el('span', '', keycap(t('key.left')), t('help.attack')), el('span', '', keycap(t('key.space')), t('help.roll')), h.skills[0] && el('span', '', keycap('1'), t('skill.' + h.skills[0]))); note.classList.toggle('on', fresh < 9) }) }
    },
    say: (key: string) => say2(t(key)),
    lost(free: boolean) { on('free', free, () => { root.classList.toggle('free', free); root.dataset.click = t('ui.click') }) },
  }
}
export type Hud = ReturnType<typeof createHud>

// Each fuel in its own shape: rage in teeth, mana in a flask, focus in arrowheads, souls in five flames.
function drawFuel(c: HTMLCanvasElement, cls: ClassId, share: number) {
  const g = c.getContext('2d')!, W = c.width, full = Math.round(share * W), put = (x: number, y: number, k: string, h = 1) => { g.fillStyle = INK[k]; g.fillRect(x, y, 1, h) }
  g.clearRect(0, 0, W, c.height)
  if (cls === 'necromancer') { for (let i = 0; i < 5; i++) { const lit = share * 5 >= i + 0.99; g.drawImage(pic('soul', '', lit ? undefined : { t: 'd', T: 'd', w: 'D' }), i * 12, 0) } return }
  for (let x = 0; x < W; x++) {
    let top: number, bottom: number
    if (cls === 'warrior') { const s = x % 8; top = 1 + Math.abs(s - 4); bottom = 8 } // teeth
    else if (cls === 'mage') { const e = Math.min(x, W - 1 - x); top = Math.max(1, 5 - e); bottom = Math.min(8, 5 + e) } // flask
    else { const s = x % 12; if (s > 8) continue; top = Math.max(1, s - 3); bottom = Math.min(8, 12 - s) ; if (s < 4) { top = 1 + 0; bottom = 8 } } // arrowheads
    const lit = x < full, h = bottom - top + 1
    put(x, top - 1, 'k', h + 2); put(x, top, lit ? 't' : 'd', h)
    if (lit) { put(x, bottom, 'T'); if (cls === 'mage' && (x * 5) % 11 < 2 && h > 5) put(x, top + 2 + (x % 3), 'w') }
    if (lit && x === full - 1) put(x, top, 'w', h)
  }
  if (cls !== 'archer') { put(0, 1, 'k', 8); put(W - 1, 1, 'k', 8) }
}
// The sun crosses a small sky as the steps go by; before the great monster it turns the colour of danger.
function drawSky(c: HTMLCanvasElement, left: number, late: boolean, stopped: boolean) {
  const g = c.getContext('2d')!, [W, H] = SKY, ground = H - 5, rect = (x: number, y: number, w: number, h: number, k: string) => { g.fillStyle = INK[k]; g.fillRect(x, y, w, h) }
  rect(0, 0, W, H, 'k'); rect(1, 1, W - 2, H - 2, 'n')
  for (let y = 1; y < ground; y++) for (let x = 1; x < W - 1; x++) if ((y > ground - 5 && (x + y) % 2) || (y > ground - 2)) rect(x, y, 1, 1, late ? 'E' : 'D')
  const a = Math.PI * (1 - clamp(1 - left, 0, 1)), at = (k: number) => [W / 2 + Math.cos(k) * (W / 2 - 7), ground - Math.sin(k) * (ground - 6)]
  for (let i = 0; i <= 12; i++) { const [x, y] = at((Math.PI * i) / 12); rect(Math.round(x), Math.round(y), 1, 1, 'p') }
  const [sx, sy] = at(a).map(Math.round), k = stopped ? 'p' : late ? 'e' : 'w'
  if (left > 0) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 17 && sy + y < ground + 0) rect(sx + x, sy + y, 1, 1, x * x + y * y > 9 && !late && !stopped ? 'b' : k)
  rect(1, ground, W - 2, H - ground - 1, 'k'); for (let x = 2; x < W - 2; x += 5) rect(x, ground - ((x * 7) % 3), 2, 3, 'k')
}
