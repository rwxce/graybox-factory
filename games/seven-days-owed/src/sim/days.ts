// The seven days, which are seven maps: the road of each, the smith, the people you save, the pact, the ending.
// Every answer to a choice lands in answer(). Option ids read as `verb:detail:detail`; labels are keys of strings.ts.
import { TAU, blocked, dist, decided, emit, heal, rng, type Choice, type Option, type PlaceOffer, type TraitId, type Weapon, type World } from './core.ts'
import { CARDS, SKILLS } from './content.ts'
import { comers, makeLevel, type Act } from './levels.ts'
import { begin, ruleOf } from './roads.ts'
import { ask, enter, recalc, rollWeapon, spawn, takeWeapon } from './sim.ts'

export const BOSSES = ['miller', 'drowned', 'ossuary', 'moth', 'twins', 'hollowking', 'stag'] // one for each day, in order
export const CAPTIVES = ['berta', 'pau', 'nina', 'guillem', 'ferran', 'iona']
export const ENDINGS = ['free', 'release', 'heir']
// The road of each map, walked in this order; the lair of its great monster closes it.
export const ROADS: PlaceOffer['kind'][][] = [
  ['wilds', 'cave', 'smith'], ['wilds', 'rescue', 'smith'], ['wilds', 'shrine', 'smith'], ['wilds', 'rescue', 'smith'],
  ['wilds', 'cave', 'smith'], ['wilds', 'rescue', 'shrine'], ['wilds', 'cave', 'smith'],
]
// Who else comes when you think it is over, in this order.
const ACTS: Record<PlaceOffer['kind'], Act[]> = { wilds: ['swarm', 'hunters', 'captains'], cave: ['swarm', 'champion'], rescue: ['hunters', 'champion'], smith: ['hunters', 'champion'], shrine: ['captains'], lair: [] }
const TRAITS: TraitId[] = ['burn', 'chain', 'leech', 'swift', 'keen', 'heavy', 'frost', 'fuel']
const REASONS = ['someone', 'amends', 'morning'] // what the hero wanted the week for: w.flags.why, 1 to 3
export const PRICE = { forge: [{ gold: 60, ore: 4 }, { gold: 130, ore: 8 }, { gold: 260, ore: 14 }], trait: { gold: 90, ore: 4 }, relics: 2 }
const STASH = 6 // fixed: as many weapons as a list on screen can hold

const saved = (w: World, who: string) => w.flags['saved.' + who] > 0
// Who calls for help on this map. A week has three calls, so the seed decides who they are.
function caller(w: World) { const r = rng(w.seed * 13 + 1), line = [...CAPTIVES]; let who = ''; for (let i = 0; i < Math.max(1, w.flags.rescues ?? 1); i++) who = line.splice(Math.floor(r() * line.length), 1)[0]; return who }
const talk = (w: World, title: string, speaker: string, text: string[], options: Option[], args: Choice['args'] = {}) => ask(w, { kind: 'talk', title, speaker, text, options, args: { day: w.day, ...args } })
const back = (id: string, label = 'talk.back'): Option => ({ id, label, back: true })

// ---------- the day ----------
export function dawn(w: World) {
  const boss = BOSSES[w.day - 1], road = ROADS[w.day - 1]
  w.mode = 'place'; heal(w, w.hero.maxHp)
  const text = greeting(w)
  w.places = [...road.map((kind): PlaceOffer => ({ id: kind, kind, done: false })), { id: 'lair:' + boss, kind: 'lair', boss, done: false }]
  w.step = 0; delete w.flags.gift
  if (road.includes('rescue')) w.flags.rescues = (w.flags.rescues ?? 0) + 1
  w.flags.deathsAtDawn = w.stats.deaths; w.flags.lairFalls = 0; w.flags.wound = w.flags.deed = w.flags.visitT = 0
  emit(w, 'dawn', w.hero, { n: w.day })
  if (w.day === 1) talk(w, 'pact.title', 'death', ['pact.1', 'pact.2', 'pact.3'], REASONS.map((r, i) => ({ id: 'why:' + (i + 1), label: 'pact.' + r })))
  talk(w, 'dawn.title', 'death', text.lines, [back('go', 'talk.go')], text.args)
  const friend = CAPTIVES.find((c) => saved(w, c) && !w.flags['told.' + c])
  if (friend) { w.flags['told.' + friend] = 1; talk(w, 'dawn.title', 'captive', [`captive.${friend}.later`], [back('go', 'talk.go')], { name: 'name.' + friend }) }
  map(w)
}
// Death's morning: a word on yesterday, then on whoever is due today.
function greeting(w: World) {
  const lines: string[] = [], args: Record<string, string | number> = {}, died = w.stats.deaths - (w.flags.deathsAtDawn ?? 0)
  if (w.places.some((p) => p.kind === 'rescue')) { const who = caller(w); args.name = 'name.' + who; lines.push(saved(w, who) ? 'dawn.saved' : 'dawn.lost') }
  if (died > 2) lines.push('dawn.died')
  else if (!died && w.day > 1) lines.push('dawn.clean')
  return { lines: [...lines, 'dawn.' + w.day], args }
}
// The road ahead, with one answer: on. Shown at dawn, after a fall and before the lair.
export function map(w: World) { ask(w, { kind: 'place', title: 'map.title', args: { day: w.day }, options: [{ id: 'go', label: 'map.go' }] }) }

function travel(w: World) {
  const h = w.hero, p = w.places[w.step], lair = p.kind === 'lair'
  w.mode = lair ? 'lair' : 'place'
  w.flags.more = ACTS[p.kind].length
  w.level = makeLevel(lair ? p.id : p.kind, w.day, rng(w.seed * 101 + w.day * 11 + w.step), ruleOf(w, w.step)); enter(w); begin(w) // the same ground every time you walk it
  for (const t of w.level.things) if (t.kind === 'chest' || t.kind === 'shrine' || t.kind === 'captive') t.used = given(w, slot(w, t.kind)) // what the field gave once stays given
  if (saved(w, 'berta')) heal(w, h.maxHp * 0.12)
  if (!lair) return
  if (w.flags.wound > 0) for (const f of w.foes) if (f.boss) f.hp = Math.round(f.maxHp * (1 - w.flags.wound)) // what it lost when it came to look at you
  emit(w, 'dusk', h)
  h.hp = Math.max(h.hp, Math.round(h.maxHp * (saved(w, 'iona') ? 1 : 0.7))) // at least a fair fight; her bell makes it a whole one
  if (saved(w, 'iona')) { h.buffs.haste = Math.max(h.buffs.haste ?? 0, 12); h.buffs.speed = Math.max(h.buffs.speed ?? 0, 12) }
}
// On to the next step, one at a time: no place is ever jumped. The road only stops at the door of the lair.
function onward(w: World) {
  w.places[w.step].done = true; w.step++
  if (w.places[w.step].kind === 'lair') { w.mode = 'place'; map(w) } else travel(w)
}
// Awake again at the start of the place where you fell, or at the door of the lair. What was given once stays given (travel); the fights come back.
function again(w: World) { w.mode = 'place'; map(w) }
function finish(w: World, ending: string) { w.ending = ending; w.phase = 'won'; emit(w, 'won', w.hero, { kind: ending }) }

// ---------- something happened out there ----------
// 'exit', 'death', 'soul', or a thing was used: 'chest', 'smith', 'captive', 'shrine'.
export function arrive(w: World, why: string) {
  if (why === 'chest') { gift(w); ambush(w); return chest(w) }
  if (why === 'smith') return smith(w)
  if (why === 'captive') { gift(w); ambush(w); return captive(w) }
  if (why === 'shrine') return shrine(w)
  if (why === 'death' && w.flags.soul) { delete w.flags.soul; w.hero.relics++; why = 'soul' } // both fell at once: the deed still counts
  gather(w, why !== 'death')
  if (why === 'soul') return soul(w)
  if (why === 'death') return death(w)
  onward(w)
}
const given = (w: World, step: number) => ((w.flags.gift ?? 0) & (1 << step)) > 0 // one bit for each step
const slot = (w: World, thing: string) => (thing === 'shrine' && w.places[w.step].kind !== 'shrine' ? 7 : w.step) // fixed: a road has fewer steps, so 7 is free for a second gift on the same ground
const gift = (w: World, thing = '') => { w.flags.gift = (w.flags.gift ?? 0) | (1 << slot(w, thing)) } // given once on each map, even if you fall before the way out
const CHAMPION = 600 // fixed: health before the day and the elite double it; about a quarter of a minute alone
/** The next of those who come after a fight. */
export function further(w: World) { const acts = ACTS[w.places[w.step].kind]; ambush(w, acts[acts.length - w.flags.more--]) }
// Somebody heard the lid, the ropes, the prayer or the noise of the fight. They come down the ways you came, never on top of you, and the gate shuts until they are dealt with.
export function ambush(w: World, act: Act = 'hunters') {
  if (w.level.aim) return // where a road has its rule, nothing else shuts the gate
  const h = w.hero, l = w.level, packs = comers(act, w.day, w.rnd), ways = l.waves.filter((v) => dist(v.at, h) > 170).sort((a, b) => dist(a.at, h) - dist(b.at, h)).slice(0, packs.length)
  if (!ways.length) return
  for (const [i, { at }] of ways.entries()) for (const kind of packs[i]) {
    const a = w.rnd() * TAU, d = w.rnd() * 36, f = spawn(w, kind, { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d }, { awake: true, hp: act === 'champion' && kind.endsWith('*') ? CHAMPION : undefined })
    if (blocked(l, f.x, f.y, f.r)) { f.x = at.x; f.y = at.y }
    emit(w, 'notice', f, { kind: f.kind })
  }
  w.cleared = false; for (const t of l.things) if (t.kind === 'exit') t.open = false
}
// What lies on the ground when you leave: the smith's people bring the weapons in, the purse is yours unless you died.
function gather(w: World, purse: boolean) {
  for (const p of w.pickups) {
    if (p.kind === 'weapon' && p.weapon) stash(w, p.weapon)
    if (purse && p.kind === 'gold') w.hero.gold += p.n
    if (purse && p.kind === 'ore') w.hero.ore += p.n
  }
  w.pickups = []
}
const worth = (x: Weapon) => (x.great ? 10 : 0) + x.forge * 2 + x.traits.length
function stash(w: World, wp: Weapon) {
  const s = w.hero.stash; s.push(wp)
  if (s.length > STASH) { s.splice(s.indexOf(s.reduce((a, b) => (worth(b) < worth(a) ? b : a))), 1); w.hero.ore += 2 } // no shelf left: the worst one is melted
}
function death(w: World) {
  const n = w.stats.deaths, lair = w.mode === 'lair', foe = BOSSES[w.day - 1]
  const line = lair && !w.flags['fell.' + foe] ? 'death.lair' : `death.${((n - 1) % 8) + 1}`
  if (lair) { w.flags['fell.' + foe] = 1; w.flags.lairFalls = (w.flags.lairFalls ?? 0) + 1 }
  talk(w, 'death.title', 'death', [line], [back('go', 'talk.again')], lair ? { foe: 'foe.' + foe } : {})
  again(w)
}

// ---------- a great monster fell ----------
function soul(w: World) {
  const h = w.hero, who = w.souls[w.souls.length - 1]
  w.places[w.step].done = true
  emit(w, 'soul', h, { kind: who, n: w.souls.length })
  if (w.day >= 7) return last(w)
  const pool = Object.values(SKILLS).filter((s) => s.cls === h.cls && !h.skills.includes(s.id)).map((s) => s.id), three: string[] = []
  while (three.length < 3 && pool.length) three.push(pool.splice(Math.floor(w.rnd() * pool.length), 1)[0])
  teach(w, three)
}
const skillOption = (id: string, s: string): Option => ({ id, label: 'skill.' + s, sub: `skill.${s}.d`, icon: s })
function teach(w: World, three: string[]) {
  const h = w.hero, options = three.map((s) => skillOption(s, s))
  if (h.skills.length >= 4) options.push({ id: 'keep', label: 'soul.keep', sub: 'soul.keep.d', icon: 'might' })
  ask(w, { kind: 'skill', title: 'soul.title', speaker: 'death', text: ['soul.' + w.souls[w.souls.length - 1], 'soul.pick'], options })
}
function learn(w: World, id: string, c: Choice) {
  const h = w.hero
  if (h.skills.length < 4) { h.skills.push(id); return goOn(w) }
  ask(w, { kind: 'skill', title: 'skill.replace', text: ['skill.replace.text'], args: { skill: 'skill.' + id }, options: [...h.skills.map((s, i) => skillOption(`forget:${i}:${id}`, s)), back('undo:' + c.options.map((o) => o.id).filter((x) => SKILLS[x]))] })
}
const goOn = (w: World) => { w.day++; dawn(w) } // the next map opens
function last(w: World) {
  const why = REASONS[(w.flags.why || 1) - 1]
  ask(w, { kind: 'end', title: 'last.title', speaker: 'death', text: ['last.1', 'last.2', 'last.' + why, 'last.3'], options: ENDINGS.map((e) => ({ id: e, label: 'last.' + e, sub: `last.${e}.d`, icon: e })) })
}

// ---------- the chest ----------
const traitLine = (x: Weapon): Pick<Option, 'sub' | 'args'> => ({ sub: x.traits.length > 1 ? 'weapon.two' : x.traits.length ? 'weapon.one' : 'weapon.plain', args: { weapon: 'weapon.' + x.id, n: x.forge, ...(x.traits[0] && { a: 'trait.' + x.traits[0] }), ...(x.traits[1] && { b: 'trait.' + x.traits[1] }) } })
const weaponOption = (id: string, x: Weapon, label = x.great ? 'weapon.great' : 'weapon.name'): Option => ({ id, label, icon: x.id, ...traitLine(x) })
const pack = (x: Weapon) => `${x.id}.${x.forge}.${x.traits.join('+')}` // a weapon small enough to travel in an option id
function unpack(s: string): Weapon { const [id, forge, traits] = s.split('.'); return { id, forge: Number(forge) as Weapon['forge'], traits: traits.split('+').filter(Boolean) as TraitId[], great: false } }
function chest(w: World) {
  const h = w.hero, mine = [...h.weapons, ...h.stash].map((x) => x.id)
  let wp = rollWeapon(w); for (let i = 0; i < 4 && mine.includes(wp.id); i++) wp = rollWeapon(w) // something you have not tried yet, if luck allows
  const ore = 2 + w.day, gold = 30 + 15 * w.day
  ask(w, { kind: 'weapon', title: 'chest.title', text: ['chest.text'], options: [weaponOption('weapon:' + pack(wp), wp), { id: 'ore:' + ore, label: 'chest.ore', sub: 'chest.n', icon: 'ore', args: { n: ore } }, { id: 'gold:' + gold, label: 'chest.gold', sub: 'chest.n', icon: 'gold', args: { n: gold } }] })
}
function carry(w: World, code: string) {
  const h = w.hero, wp = unpack(code)
  if (h.weapons.length < 2) return takeWeapon(w, wp)
  ask(w, { kind: 'weapon', title: 'chest.where', text: ['chest.take.d'], options: [...h.weapons.map((x, i) => weaponOption(`take:${i}:${code}`, x, 'chest.take')), { id: 'stash:' + code, label: 'chest.stash', icon: wp.id }] })
}
function swapIn(w: World, slot: number, wp: Weapon) { const h = w.hero; stash(w, h.weapons[slot]); h.weapons[slot] = wp; h.attack = null; recalc(w) }

// ---------- the smith ----------
const cut = (w: World, gold: number) => Math.round(gold * (saved(w, 'pau') ? 0.8 : 1))
const canPay = (w: World, p: { gold: number; ore: number }) => w.hero.gold >= cut(w, p.gold) && w.hero.ore >= p.ore
const pay = (w: World, p: { gold: number; ore: number }) => { w.hero.gold -= cut(w, p.gold); w.hero.ore -= p.ore }
const bench = (w: World, title: string, options: Option[], home = 'smith') => ask(w, { kind: 'smith', title, speaker: 'smith', text: ['smith.purse'], args: { gold: w.hero.gold, ore: w.hero.ore, relics: w.hero.relics }, options: [...options, back(home)] })
function smith(w: World) {
  const h = w.hero
  ask(w, {
    kind: 'smith', title: 'smith.title', speaker: 'smith', text: [saved(w, 'pau') ? 'smith.hello.pau' : 'smith.hello', 'smith.purse'], args: { gold: h.gold, ore: h.ore, relics: h.relics },
    options: [
      { id: 'forge', label: 'smith.forge', sub: 'smith.forge.d', icon: 'forge', off: h.weapons.every((x) => x.forge >= 3) },
      { id: 'trait', label: 'smith.trait', sub: 'smith.trait.d', icon: 'trait' },
      { id: 'great', label: 'smith.great', sub: 'smith.great.d', icon: 'great', off: h.relics < PRICE.relics || !h.weapons.some((x) => x.forge === 3 && !x.great) },
      { id: 'stash', label: 'smith.stash', sub: h.stash.length ? 'smith.stash.d' : 'smith.stash.empty', icon: 'stash', off: !h.stash.length },
      back('leave', 'talk.leave'),
    ],
  })
}
function smithAnswer(w: World, id: string) {
  const h = w.hero, [verb, a, b, c] = id.split(':'), i = Number(a), wp = h.weapons[i]
  if (verb === 'smith') return smith(w)
  if (verb === 'forge') {
    if (wp) { pay(w, PRICE.forge[wp.forge]); wp.forge++; recalc(w); emit(w, 'forge', h, { kind: wp.id, n: wp.forge }) }
    return bench(w, 'smith.forge', h.weapons.map((x, k): Option => {
      const p = PRICE.forge[x.forge]
      return p ? { id: 'forge:' + k, label: 'smith.forge.to', icon: x.id, cost: 'cost.forge', off: !canPay(w, p), args: { weapon: 'weapon.' + x.id, n: x.forge + 1, gold: cut(w, p.gold), ore: p.ore } } : { id: 'forge:' + k, label: x.great ? 'weapon.great' : 'weapon.name', sub: 'smith.max', icon: x.id, off: true, args: { weapon: 'weapon.' + x.id, n: x.forge } }
    }))
  }
  if (verb === 'trait') return bench(w, 'smith.trait.which', h.weapons.flatMap((x, k) => [0, 1].slice(0, x.traits.length + 1).map((n): Option => {
    const old = x.traits[n]
    return { id: `out:${k}:${n}`, label: old ? 'smith.trait.of' : 'smith.trait.free', sub: old && `trait.${old}.d`, icon: old ?? x.id, cost: 'cost.forge', off: !canPay(w, PRICE.trait), args: { weapon: 'weapon.' + x.id, ...(old && { trait: 'trait.' + old }), gold: cut(w, PRICE.trait.gold), ore: PRICE.trait.ore } }
  })))
  if (verb === 'out') { // the same three all day for the same slot: walking out and in again does not reroll them
    const r = rng(w.seed * 31 + w.day * 7 + i * 3 + Number(b)), left = TRAITS.filter((x) => !wp.traits.includes(x)), three: TraitId[] = []
    while (three.length < 3) three.push(left.splice(Math.floor(r() * left.length), 1)[0])
    return bench(w, 'smith.trait.new', three.map((x) => ({ id: `in:${i}:${b}:${x}`, label: 'trait.' + x, sub: `trait.${x}.d`, icon: x, cost: 'cost.forge', args: { gold: cut(w, PRICE.trait.gold), ore: PRICE.trait.ore } })), 'trait')
  }
  if (verb === 'in') { pay(w, PRICE.trait); wp.traits[Number(b)] = c as TraitId; recalc(w); emit(w, 'forge', h, { kind: wp.id, n: wp.forge }); return smith(w) }
  if (verb === 'great') {
    if (!wp) return bench(w, 'smith.great.which', h.weapons.map((x, k) => ({ id: 'great:' + k, label: 'weapon.great', sub: `weapon.${x.id}.great`, icon: x.id, cost: 'cost.relics', off: x.forge < 3 || x.great, args: { weapon: 'weapon.' + x.id, n: PRICE.relics } })))
    h.relics -= PRICE.relics; wp.great = true; recalc(w); emit(w, 'great', h, { kind: wp.id }); return smith(w)
  }
  if (verb === 'stash') return bench(w, 'smith.stash.which', h.stash.map((x, k) => weaponOption('fetch:' + k, x)))
  if (verb === 'fetch') {
    if (h.weapons.length < 2) { takeWeapon(w, h.stash.splice(i, 1)[0]); return smith(w) }
    return bench(w, 'smith.stash.leave', h.weapons.map((x, k) => weaponOption(`swap:${k}:${i}`, x, 'chest.take')), 'stash')
  }
  if (verb === 'swap') { swapIn(w, i, h.stash.splice(Number(b), 1)[0]); return smith(w) }
}

// ---------- the ones who called, and the shrine ----------
function captive(w: World) {
  const who = caller(w)
  w.flags['saved.' + who] = w.day
  if (who === 'guillem') recalc(w)
  if (who === 'ferran') { w.hero.cards.vigour = (w.hero.cards.vigour ?? 0) + 1; recalc(w) } // the other gifts are read where they matter, with saved()
  talk(w, 'captive.title', 'captive', ['captive.' + who, `captive.${who}.gift`], [back('go', 'talk.bye')], { name: 'name.' + who })
}
function shrine(w: World) {
  const h = w.hero, r = rng(w.seed * 17 + w.day), pool = Object.values(CARDS).filter((c) => (c.cls === h.cls || c.cls === 'any') && c.id !== 'glasscannon' && (h.cards[c.id] ?? 0) + 2 <= c.max)
  const card = pool.length ? pool[Math.floor(r() * pool.length)].id : 'might', hp = Math.floor(h.hp / 2), gold = 60 + 15 * w.day, args = { card: 'card.' + card, hp, gold }
  ask(w, {
    kind: 'weapon', title: 'shrine.title', text: ['shrine.text', 'shrine.gift', `card.${card}.d`], args, options: [
      { id: `blood:${card}`, label: 'shrine.blood', icon: card, cost: 'cost.blood', off: hp < 1, args },
      { id: `gold:${card}`, label: 'shrine.gold', icon: card, cost: 'cost.gold', off: h.gold < gold, args },
      back('unused', 'talk.leave'),
    ],
  })
}
function shrineAnswer(w: World, c: Choice, id: string) {
  const h = w.hero, [price, card] = id.split(':')
  if (price === 'unused') { for (const t of w.level.things) if (t.kind === 'shrine') t.used = false; return }
  gift(w, 'shrine'); ambush(w)
  if (price === 'blood') h.hp -= Number(c.args!.hp)
  if (price === 'gold') h.gold -= Number(c.args!.gold)
  h.cards[card] = (h.cards[card] ?? 0) + 2; recalc(w); emit(w, 'levelup', h, { n: h.level, kind: card })
}

// ---------- every answer ----------
export function answer(w: World, c: Choice, o: Option) {
  const h = w.hero, colon = o.id.indexOf(':'), verb = colon < 0 ? o.id : o.id.slice(0, colon), rest = o.id.slice(colon + 1)
  if (c.kind === 'card') { h.cards[o.id] = (h.cards[o.id] ?? 0) + 1; recalc(w) }
  else if (c.kind === 'smith') { if (verb !== 'leave') smithAnswer(w, o.id) }
  else if (c.kind === 'end') finish(w, o.id)
  else if (c.kind === 'place') travel(w)
  else if (c.kind === 'skill') {
    if (SKILLS[verb]) learn(w, verb, c)
    else if (verb === 'undo') teach(w, rest.split(','))
    else if (verb === 'forget') { const [i, id] = rest.split(':'); h.skills[Number(i)] = id; h.cds[Number(i)] = 0; goOn(w) }
    else { h.cards.might = (h.cards.might ?? 0) + 1; recalc(w); goOn(w) }
  } else if (c.title === 'shrine.title') shrineAnswer(w, c, o.id)
  else if (c.kind === 'weapon') {
    if (verb === 'weapon') carry(w, rest)
    else if (verb === 'ore') h.ore += Number(rest)
    else if (verb === 'gold') h.gold += Number(rest)
    else if (verb === 'stash') stash(w, unpack(rest))
    else if (verb === 'take') { const [i, code] = rest.split(':'); swapIn(w, Number(i), unpack(code)) }
  } else if (verb === 'why') w.flags.why = Number(rest)
  decided(w)
}
