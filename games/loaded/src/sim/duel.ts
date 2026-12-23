// One table: a rival, five matches each. Runs in seconds, takes inputs, gives events. Pure.
import type { Ev } from '../events.ts'
import { tune } from '../tuning.ts'
import { best, chance, count, crooked, isRat, lie, pick, plain, rng, smell, threeSixes, tipped, type Count, type Die, type Dir, type Face, type Lie } from './dice.ts'
import { has, RIVALS, TWO_TRICKS, type CheatId, type Rival } from './rivals.ts'

export type Phase = 'deal' | 'gift' | 'mine' | 'roll' | 'his' | 'hisroll' | 'ask' | 'score' | 'talk' | 'hands' | 'won' | 'lost'
export type Side = { dice: (Die | null)[]; lies: Lie[]; kept: boolean[]; left: number; thrown: boolean; done: boolean }
export type Target = { die: number } | 'sum' | 'hands'
export type Act =
  | { do: 'throw' } | { do: 'stop' } | { do: 'keep'; i: number } | { do: 'push'; i: number; dir: Dir } | { do: 'sleeve' } | { do: 'release' }
  | { do: 'distract' } | { do: 'double' } | { do: 'answer'; yes: boolean } | { do: 'accuse' } | { do: 'point'; at: Target | null }
  | { do: 'talk'; reply: 0 | 1 | null } | { do: 'swallow' } | { do: 'show' } | { do: 'egg' } | { do: 'gift' }
export type Duel = {
  table: number; seed: number; t: number; phase: Phase; wait: number
  hand: number; first: 'me' | 'him'; matches: [number, number]; stake: number; doubled: [boolean, boolean]
  me: Side; him: Side; sleeve: Die | null
  suspicion: number; bare: number // garments lost: the fewer clothes, the more they look away
  // Their eyes rest on one part of the row: `at` is a place between 0 and 4 (5 is your sleeve), on its way to `to`. Off the table when not `on`.
  eyes: { on: boolean; left: number; warned: boolean; at: number; to: number; wise: number } // wise: how many times you have baited them
  push: { i: number; dir: Dir; p: number; caught: number } | null; pull: { p: number; caught: number } | null
  tricks: number; distractions: number; spoilt: boolean // spoilt: they saw it, so this hand is theirs
  cheat: { kind: CheatId; done: boolean; i: number; was: number } | null; pointing: boolean; told: number // told: what they say their sum is
  egg: number // seconds an egg has been rolling, or -1
  tipped: number; gifted: boolean; handsFor: number; searched: number; stolen: Die | null // stolen: the die the inspector has pocketed
  talks: number; swallowed: Die[]; eating: boolean; won: Die[] // eating: in this search you have begun to swallow. won: dice taken from the rival
  handsFrom: Phase; caught: boolean; busy: number; idle: number; maxIdle: number // the longest time with nothing to decide
  events: Ev[]
  guided?: boolean // the guided hand: their eyes only move when a tap draws them
}

const side = (dice: (Die | null)[]): Side => ({ dice, lies: dice.map((_, i) => ({ top: ([6, 5, 4, 3, 2] as Face[])[i], front: ([2, 1, 5, 6, 3] as Face[])[i] })), kept: [false, false, false, false, false], left: 3, thrown: false, done: false })
export const rival = (d: Duel): Rival => RIVALS[d.table]
const random = (d: Duel) => { const r = rng(d.seed); const v = r(); d.seed = (d.seed + 0x6d2b79f5) | 0; return v }
const between = (d: Duel, [a, b]: [number, number]) => a + random(d) * (b - a)
const emit = (d: Duel, e: Ev) => { d.events.push(e) }
export const myCount = (d: Duel): Count => count(d.me.dice, d.me.lies.map((l) => l.top))
export const hisCount = (d: Duel): Count => count(d.him.dice, d.him.lies.map((l) => l.top))
/** Which of the two replies pleases, by turn. The words in strings.ts follow this order. */
export const PLEASES = [0, 1, 1, 0] // fixed: the words depend on it
export const MOUTHFUL = 2 // fixed: dice that fit in one mouth. The words of the search say it
export const LENT = 1000 // fixed: ids of the rival's dice, and of those they lend you, start here
const HIS = LENT

/** The rival's own dice: from the second table on, some are heavy too. */
const own = (table: number, id: number): Die => ({ ...plain(id), lead: id - HIS <= RIVALS[table].heavy ? 1 : 0 })
export function createDuel(table: number, dice: Die[], sleeve: Die | null, seed: number, bare = 0): Duel {
  const d: Duel = {
    table, seed, t: 0, phase: 'deal', wait: 1, hand: 0, first: 'me', matches: [5, 5], stake: 1, doubled: [false, false],
    me: side(dice), him: side([1, 2, 3, 4, 5].map((i) => own(table, HIS + i))), sleeve, suspicion: 0, bare,
    eyes: { on: true, left: 1.5, warned: false, at: 2, to: 2, wise: 0 }, push: null, pull: null, tricks: 1, distractions: 3, spoilt: false,
    cheat: null, pointing: false, told: -1, egg: -1, tipped: -1, gifted: false, handsFor: 1, searched: 0, stolen: null, talks: 0, swallowed: [], eating: false, won: [], handsFrom: 'mine', caught: false, busy: 0, idle: 0, maxIdle: 0, events: [],
  }
  deal(d); return d
}
function deal(d: Duel) {
  const dice = d.me.dice.map((x, i) => x ?? plain(HIS + 50 + i)); d.me = side(dice); d.him = side(d.him.dice.map((x) => (x!.gold ? own(d.table, x!.id - 19) : x)))
  d.stake = 1; d.spoilt = false; d.push = d.pull = null; d.egg = -1; d.told = -1; d.tricks = d.table >= TWO_TRICKS ? 2 : 1; d.tipped = -1; d.pointing = false; d.eyes.wise = Math.max(0, d.eyes.wise - 1)
  const kinds = rival(d).cheats; d.cheat = has('accuse', d.table) && kinds.length && random(d) < tune.rivalCheat ? { kind: kinds[Math.floor(random(d) * kinds.length)], done: false, i: -1, was: 0 } : null
  d.phase = 'deal'; d.wait = 0.6; emit(d, { type: 'hand', n: d.hand, who: d.first })
}

// ---------- eyes ----------
const SLEEVE = 5, REACH = 1.05 // fixed: where the sleeve is on the row, and how many dice to each side they take in
/** Do they see this place now? */
export const watched = (d: Duel, place: number) => d.eyes.on && Math.abs(d.eyes.at - place) < REACH
export const placeOf = (d: Duel) => (d.push ? d.push.i : d.pull ? SLEEVE : -9)
function look(d: Duel, to: number | null, seconds: number) {
  const e = d.eyes, was = e.on; e.on = to !== null; e.left = seconds; e.warned = false
  if (to !== null) { e.to = Math.max(0, Math.min(4, to)); if (!was) e.at = e.to } // they come back straight onto something
  if (was !== e.on) emit(d, { type: e.on ? 'look' : 'away' })
}
function watch(d: Duel, dt: number) {
  const e = d.eyes, r = rival(d), go = r.speed * dt; e.left -= dt
  e.at += Math.max(-go, Math.min(go, e.to - e.at)); if (d.guided) return
  if (!e.on && !e.warned && e.left < tune.flick) { e.warned = true; e.at = e.to = Math.floor(random(d) * 5); emit(d, { type: 'flick', i: e.at }) } // the light creeps in where they are about to look
  if (e.left > 0) return
  if (!e.on) return look(d, e.to, between(d, r.stay) * tune.lookScale)
  if (random(d) < Math.min(0.9, r.rest * tune.awayScale * (1 + d.bare * tune.nakedAway * 2))) return look(d, null, between(d, r.away))
  const to = r.sweep ? (e.to >= 4 ? 0 : Math.floor(e.to) + 1) : (Math.round(e.to) + 1 + Math.floor(random(d) * 4)) % 5
  look(d, to, between(d, r.stay) * tune.lookScale + Math.abs(to - e.at) / r.speed)
}
/** A tap on a die draws their eyes. Less and less: they are cheats too. */
function bait(d: Duel, i: number) {
  const e = d.eyes, r = rival(d); if (!e.on || random(d) > r.trust) return
  const to = r.bait === 'mirror' ? 4 - i : r.bait === 'beside' ? i + (i < 2 ? 1 : i > 2 ? -1 : random(d) < 0.5 ? 1 : -1) : i
  look(d, to, Math.abs(to - e.at) / r.speed + tune.baitTime * tune.baitFade ** e.wise); e.wise++
}
function suspect(d: Duel, by: number) { if (has('suspicion', d.table)) { d.suspicion = Math.max(0, Math.min(100, d.suspicion + by)); if (by < 0) emit(d, { type: 'calm', n: -by }) } }
function sawIt(d: Duel) {
  d.push = d.pull = null; d.tricks--; emit(d, { type: 'seen' })
  if (has('suspicion', d.table)) suspect(d, tune.seen * rival(d).eye); else { d.spoilt = true; finish(d) } // at the first table there is no meter: seen, and the hand is his
}
/** A trick in hand. `caught` is how long they have been looking at it. */
function trick<T extends { p: number; caught: number }>(d: Duel, x: T, dt: number, time: number, done: () => void) {
  x.p += dt / time
  const e = d.eyes, place = placeOf(d); if (!d.guided && e.on && Math.abs(e.to - place) >= REACH && random(d) < rival(d).nose * tune.nose * dt) { look(d, place, 1.2); emit(d, { type: 'turn' }) }
  if (watched(d, placeOf(d))) { x.caught += dt; if (x.caught > tune.grace) return sawIt(d) }
  if (x.p >= 1) { d.tricks--; done() }
}
export function sleeveSwap(d: Duel): number { // which die goes up the sleeve: a rat first, then the one that helps least
  const c = myCount(d), alone = [0, 1, 2, 3, 4].filter((i) => c.values[i] !== c.group), rats = alone.filter((i) => isRat(d.me.dice, d.me.lies.map((l) => l.top), i))
  const from = rats.length ? rats : alone.length ? alone : [0, 1, 2, 3, 4]; return from.reduce((a, b) => (c.values[b] < c.values[a] ? b : a))
}
function swap(d: Duel) {
  const i = sleeveSwap(d), c = myCount(d), out = d.me.dice[i], die = d.sleeve!; d.me.dice[i] = die; d.sleeve = out
  const faces = [6, 5, 4, 3, 2, 1] as Face[], same = faces.find((f) => die.pips[f] === c.group), top = same ?? faces.reduce((a, b) => (die.pips[b] > die.pips[a] ? b : a))
  d.me.lies[i] = lie(top, () => random(d)); d.me.kept[i] = true; emit(d, { type: 'sleeve', i })
}

// ---------- throwing ----------
function toss(d: Duel, s: Side, places: number[]) {
  for (const i of places) if (s.dice[i]) s.lies[i] = lie(pick(s.dice[i]!, () => random(d)), () => random(d))
  s.left--; s.thrown = true
}
function throwMine(d: Duel) {
  const s = d.me, tops = s.lies.map((l) => l.top), places = [0, 1, 2, 3, 4].filter((i) => s.dice[i] && !(s.thrown && (s.kept[i] || isRat(s.dice, tops, i))))
  if (!places.length || s.left < 1) return
  s.kept = s.kept.map((k, i) => k || !places.includes(i)); toss(d, s, places)
  for (const i of places) s.kept[i] = false
  d.phase = 'roll'; d.wait = tune.rollTime; d.egg = places.some((i) => s.dice[i]!.part === 'egg') ? 0 : -1; emit(d, { type: 'throw', who: 'me', dice: places })
}
const EGG = 0.28, EGG_ORDER: Face[] = [2, 6, 3, 1, 5, 4] // fixed: seconds an egg shows each face, and the order it shows them in
function hops(d: Duel, places: number[]) { // the hiccup goes once more by itself
  for (const i of places) if (d.me.dice[i]!.part === 'hiccup' && d.me.dice[i]!.pips[d.me.lies[i].top] <= 3) { d.me.lies[i] = lie(pick(d.me.dice[i]!, () => random(d)), () => random(d)); emit(d, { type: 'hop', i }) }
}
function landed(d: Duel) {
  const s = d.me, rolled = [0, 1, 2, 3, 4].filter((i) => s.dice[i] && !s.kept[i]); hops(d, rolled)
  for (const i of rolled) if (s.dice[i]!.part === 'ice') { // it freezes to whatever the others are
    const c = count(s.dice.map((x, k) => (k === i ? null : x)), s.lies.map((l) => l.top)), f = ([6, 5, 4, 3, 2] as Face[]).find((f) => s.dice[i]!.pips[f] === c.group && c.match > 1) ?? 6; s.lies[i] = lie(f, () => random(d))
  }
  const tops = s.lies.map((l) => l.top), c = myCount(d); emit(d, { type: 'land', who: 'me', dice: rolled })
  for (const i of rolled) if (isRat(s.dice, tops, i)) { s.kept[i] = true; emit(d, { type: 'rat', i, who: 'me', n: c.rats }) }
  d.phase = 'mine'; if (c.rats >= 3) emit(d, { type: 'bust', who: 'me' })
}
function finish(d: Duel) { // my turn is over
  d.push = d.pull = null; d.me.done = true; emit(d, { type: 'stop', who: 'me' })
  if (d.him.done) settle(d); else { d.phase = 'his'; d.wait = tune.think }
}

// ---------- the rival ----------
function hisTurn(d: Duel) {
  const s = d.him, r = rival(d), tops = s.lies.map((l) => l.top), target = d.me.done ? (d.spoilt ? 0 : myCount(d).total) : null, extra = d.cheat?.kind === 'fourth' && s.left === 0 && !d.cheat.done
  if (d.me.done && d.spoilt) { s.thrown = true; return hisEnd(d) }
  let places = [0, 1, 2, 3, 4]
  if (s.thrown) {
    const c = hisCount(d); let mask = c.total === 0 ? 0 : best(s.dice, tops, s.left + (extra ? 1 : 0), target).mask
    if (c.total && (s.left || extra) && random(d) > r.skill * tune.skill) { // the obvious choice: keep the group, throw the rest, be afraid of the second rat
      mask = 0; if (c.rats < 2 && !(target !== null && c.total > target)) for (const i of places) if (c.values[i] !== c.group && !isRat(s.dice, tops, i)) mask |= 1 << i
    }
    places = places.filter((i) => mask >> i & 1); s.kept = s.kept.map((_, i) => !places.includes(i))
    if (extra && places.length) { d.cheat!.done = true; s.left = 1; emit(d, { type: 'cheat', kind: 'fourth' }) }
    if (!places.length || (!s.left && !extra)) return hisEnd(d)
  }
  toss(d, s, places); d.phase = 'hisroll'; d.wait = tune.hisRoll; emit(d, { type: 'throw', who: 'him', dice: places }); emit(d, { type: 'hisThrow', n: s.left })
}
function hisEnd(d: Duel) {
  const s = d.him, c = hisCount(d); s.done = true
  if (d.cheat && !d.cheat.done && !d.spoilt && c.total > 0) {
    const k = d.cheat.kind, low = [0, 1, 2, 3, 4].filter((i) => c.values[i] !== c.group).sort((a, b) => c.values[a] - c.values[b])[0], up = Math.max(4, c.group) as Face
    if ((k === 'thump' || k === 'mouth') && low !== undefined) {
      d.cheat = { ...d.cheat, done: true, i: low, was: s.lies[low].top }; if (k === 'mouth') s.dice[low] = { ...plain(HIS + 20 + low), pips: [0, 6, 6, 6, 6, 6, 6], paint: [1, 2], gold: true }
      s.lies[low] = lie(up, () => random(d)); emit(d, { type: 'cheat', kind: k, i: low })
    }
    if (k === 'sum') { d.cheat.done = true; d.told = c.total + 9 + Math.floor(random(d) * 15); emit(d, { type: 'cheat', kind: k }) }
  }
  if (d.told < 0) d.told = hisCount(d).total
  emit(d, { type: 'hisStop', n: d.told })
  if (d.me.done) return settle(d)
  if (has('double', d.table) && !d.doubled[1] && chance(d.me.dice, d.told) < 0.32) { d.doubled[1] = true; d.phase = 'ask'; d.wait = 1e9; emit(d, { type: 'double', who: 'him' }); return }
  mine(d)
}
function mine(d: Duel) {
  d.phase = 'mine'
  if (d.cheat?.kind === 'evidence' && !d.cheat.done && !d.me.thrown) { const i = Math.floor(random(d) * 5); d.cheat = { kind: 'evidence', done: true, i, was: 0 }; d.stolen = d.me.dice[i]; d.me.dice[i] = null; emit(d, { type: 'cheat', kind: 'evidence', i }) }
}

// ---------- the end of a hand ----------
function settle(d: Duel) { d.phase = 'score'; d.wait = tune.scoreTime; emit(d, { type: 'count', n: d.spoilt ? 0 : myCount(d).total }) }
function pay(d: Duel, who: 'me' | 'him', n: number) { // who loses the matches
  const k = who === 'me' ? 0 : 1; n = Math.min(n, d.matches[k]); if (n <= 0) return
  d.matches[k] -= n; emit(d, { type: 'match', who, n })
}
function close(d: Duel, winner: 'me' | 'him' | null) {
  if (winner) d.first = winner // whoever wins throws first: a small handicap, and the rival seldom plays twice in a row
  if (winner === 'me') { emit(d, { type: 'winHand', n: myCount(d).total }); const r = rival(d), s = d.me.dice.reduce((a, x) => a + (x ? smell(x, r.sharp, r.blind) : 0), 0); if (s && has('suspicion', d.table)) { suspect(d, s); emit(d, { type: 'smell', n: Math.round(s) }) } pay(d, 'him', d.stake) }
  else if (winner === 'him') { emit(d, { type: 'loseHand', n: hisCount(d).total }); if (d.suspicion) suspect(d, -tune.coolLose); pay(d, 'me', d.stake) }
  else emit(d, { type: 'tie' })
  after(d)
}
function after(d: Duel) {
  give(d); for (let i = 0; i < 5; i++) { const x = d.me.dice[i]; if (x?.part === 'ice' && (x.hands = (x.hands ?? 3) - 1) <= 0) { d.me.dice[i] = plain(x.id); emit(d, { type: 'melt', i }) } }
  if (d.matches[1] <= 0) return over(d, true)
  if (d.matches[0] <= 0) return over(d, false)
  if (d.suspicion >= 100) return hands(d, 'talk')
  if (has('talk', d.table) && d.suspicion >= 20) { d.phase = 'talk'; d.wait = tune.talkTime; emit(d, { type: 'talk', n: d.talks }); return }
  next(d)
}
function next(d: Duel) {
  d.hand++
  if (d.table === 0 && d.hand === 2 && !d.gifted) { d.gifted = true; d.phase = 'gift'; d.wait = 1e9; emit(d, { type: 'gift' }); return }
  deal(d)
}
function give(d: Duel) { if (d.stolen && d.cheat) { d.me.dice[d.cheat.i] = d.stolen; d.stolen = null } }
function over(d: Duel, won: boolean) { give(d); d.push = d.pull = null; d.phase = won ? 'won' : 'lost'; d.wait = 1e9; emit(d, { type: won ? 'win' : 'lose', kind: d.caught ? 'caught' : '' }) }
function hands(d: Duel, from: Phase) { d.push = d.pull = null; d.pointing = false; d.handsFrom = from; d.phase = 'hands'; d.eating = false; d.wait = d.handsFor = tune.handsTime * (d.table === 1 && !d.searched++ ? 2.5 : 1); // the first time there is a whole panel to read
  emit(d, { type: 'handsUp' }) }
export const guilty = (d: Duel) => d.me.dice.filter((x) => x && crooked(x)).length
function judge(d: Duel) {
  d.eating = false
  if (guilty(d)) { d.caught = true; emit(d, { type: 'caught' }); return over(d, false) }
  d.suspicion = 20; emit(d, { type: 'sorry' }) // no match for it: it paid, and then the best way to play was clean dice and noisy hands
  if (d.handsFrom === 'mine') d.phase = 'mine'; else next(d)
}
export const smelliest = (d: Duel) => { const r = rival(d); return d.me.dice.reduce((a, x, i) => (x && crooked(x) && (a < 0 || smell(x, r.sharp, r.blind) > smell(d.me.dice[a]!, r.sharp, r.blind)) ? i : a), -1) }

// ---------- what the player may do now ----------
export function can(d: Duel, what: Act['do']): boolean {
  const m = d.phase === 'mine' && !d.pointing, c = m && d.me.thrown ? myCount(d) : null
  switch (what) {
    case 'throw': return m && d.me.left > 0 && !d.push && !d.pull && (!d.me.thrown || (c!.rats < 3 && d.me.dice.some((x, i) => x && !d.me.kept[i])))
    case 'stop': return m && d.me.thrown && !d.push && !d.pull
    case 'keep': return m && d.me.thrown && !d.push && !d.pull
    case 'push': return m && d.me.thrown && d.tricks > 0 && !d.push && !d.pull
    case 'sleeve': return m && d.me.thrown && d.tricks > 0 && !d.push && !d.pull && !!d.sleeve && has('sleeve', d.table)
    case 'distract': return m && has('distract', d.table) && d.distractions > 0 && d.eyes.on
    case 'double': return m && has('double', d.table) && d.me.thrown && !d.him.done && !d.doubled[0]
    case 'accuse': return has('accuse', d.table) && d.him.thrown && ['his', 'hisroll', 'mine', 'score'].includes(d.phase) && !d.push && !d.pull || (d.phase === 'mine' && d.cheat?.kind === 'evidence' && d.cheat.done)
    case 'egg': return d.phase === 'roll' && d.egg >= 0 && d.wait <= 0
    case 'point': return d.pointing
    case 'talk': return d.phase === 'talk'
    case 'swallow': return d.phase === 'hands' && (d.eating ? d.swallowed.length < MOUTHFUL : !d.swallowed.length) && guilty(d) > 0 // as many as the time allows, but in one search a table; and you go on with the dice you have left
    case 'show': return d.phase === 'hands'
    case 'answer': return d.phase === 'ask'
    case 'gift': return d.phase === 'gift'
    case 'release': return true
  }
}
export function act(d: Duel, a: Act): boolean {
  if (!can(d, a.do)) return false
  switch (a.do) {
    case 'throw': throwMine(d); break
    case 'stop': finish(d); break
    case 'keep': { if (isRat(d.me.dice, d.me.lies.map((l) => l.top), a.i) || !d.me.dice[a.i]) return false; d.me.kept[a.i] = !d.me.kept[a.i]; bait(d, a.i); emit(d, { type: d.me.kept[a.i] ? 'keep' : 'free', i: a.i }); break }
    case 'push': if (!d.me.dice[a.i]) return false; d.push = { i: a.i, dir: a.dir, p: 0, caught: 0 }; emit(d, { type: 'push', i: a.i }); break
    case 'sleeve': d.pull = { p: 0, caught: 0 }; emit(d, { type: 'push', i: -1 }); break
    case 'release': { const x = d.push ?? d.pull; if (!x) return false; if (x.caught && x.p > 0.5) { suspect(d, tune.near); emit(d, { type: 'nearly' }) } else emit(d, { type: 'letgo' }); d.push = d.pull = null; if (d.suspicion >= 100) hands(d, 'mine'); break }
    case 'distract': { const s = [2.5, 1.8, 1.2][3 - d.distractions]; d.distractions--; look(d, null, s * (1 + d.bare * tune.nakedAway)); emit(d, { type: 'distract', n: d.distractions }); break }
    case 'double': d.doubled[0] = true; emit(d, { type: 'double', who: 'me' }); if (chance(d.him.dice, myCount(d).total) < 0.25) { emit(d, { type: 'fold', who: 'him' }); d.me.done = true; pay(d, 'him', 1); after(d) } else { d.stake = 2; finish(d) } break
    case 'answer': if (a.yes) { d.stake = 2; mine(d) } else { emit(d, { type: 'fold', who: 'me' }); if (d.suspicion) suspect(d, -tune.coolLose); pay(d, 'me', 1); after(d) } break
    case 'accuse': d.pointing = true; emit(d, { type: 'accuse' }); break
    case 'point': point(d, a.at); break
    case 'talk': if (a.reply !== null) { const good = a.reply === PLEASES[d.talks % 4]; suspect(d, good ? -tune.talkGood : tune.talkBad); emit(d, { type: good ? 'pleased' : 'offended' }) } d.talks++; if (d.suspicion >= 100) hands(d, 'talk'); else next(d); break
    case 'swallow': { const i = smelliest(d); d.swallowed.push(d.me.dice[i]!); d.eating = true; d.me.dice[i] = null; emit(d, { type: 'swallow', i }); if (!guilty(d)) d.wait = Math.min(d.wait, 1.2); break }
    case 'show': d.wait = 0; break
    case 'egg': { const i = d.me.dice.findIndex((x, i) => x?.part === 'egg' && !d.me.kept[i]); d.me.lies[i] = lie(eggFace(d), () => random(d)); d.egg = -1; emit(d, { type: 'egg', i }); landed(d); break }
    case 'gift': d.me.dice[4] = threeSixes(d.me.dice[4]!.id); deal(d); break
  }
  d.busy = 0; return true
}
export const eggFace = (d: Duel) => EGG_ORDER[Math.floor(Math.max(0, d.egg) / EGG) % 6]
function point(d: Duel, at: Target | null) {
  d.pointing = false; if (at === null) return
  const c = d.cheat, ok = !!c?.done && (typeof at === 'object' ? (c.kind === 'thump' || c.kind === 'mouth') && at.die === c.i : at === 'sum' ? c.kind === 'sum' : c.kind === 'evidence' || c.kind === 'fourth')
  if (!ok) { emit(d, { type: 'wrong' }); suspect(d, tune.wrongAccuse); pay(d, 'me', 1); if (d.matches[0] <= 0) return over(d, false); if (d.suspicion >= 100) hands(d, d.phase === 'mine' ? 'mine' : 'talk'); return }
  emit(d, { type: 'right', kind: c!.kind }); suspect(d, -tune.coolCatch)
  if (c!.kind === 'mouth') { const g = d.him.dice[c!.i]!; d.won.push({ ...threeSixes(g.id), gold: true }) }
  c!.done = false; d.told = -1; d.first = 'me'; give(d); d.cheat = null; pay(d, 'him', 2); after(d)
}

/** One tick. Real time only matters for the eyes, the tricks and the pauses. */
export function step(d: Duel, dt: number) {
  d.t += dt; if (d.phase === 'won' || d.phase === 'lost') return
  if (d.pointing) return // time stands still while you point
  if (!['gift', 'talk', 'ask', 'hands'].includes(d.phase)) watch(d, dt)
  const choosing = ['mine', 'gift', 'ask', 'talk', 'hands'].includes(d.phase); d.idle = choosing ? 0 : d.idle + dt; d.maxIdle = Math.max(d.maxIdle, d.idle)
  if (d.push) { const x = d.push; trick(d, x, dt, tune.tipTime, () => { const l = (d.me.lies[x.i] = tipped(d.me.lies[x.i], x.dir)); d.push = null; d.me.kept[x.i] = true; d.tipped = x.i; emit(d, { type: 'tip', i: x.i, n: l.top }) }) }
  else if (d.pull) trick(d, d.pull, dt, tune.sleeveTime, () => { d.pull = null; swap(d) })
  if (d.suspicion >= 100 && d.phase === 'mine') return hands(d, 'mine')
  d.wait -= dt; if (d.egg >= 0 && d.phase === 'roll' && d.wait <= 0) { d.egg += dt; if (d.egg > 6) act(d, { do: 'egg' }); return }
  if (d.wait > 0) return
  switch (d.phase) {
    case 'deal': if (d.first === 'me') mine(d); else { d.phase = 'his'; d.wait = tune.think } break
    case 'roll': landed(d); break
    case 'his': hisTurn(d); break
    case 'hisroll': d.phase = 'his'; d.wait = tune.think; emit(d, { type: 'hisLand' }); if (hisCount(d).rats >= 3) emit(d, { type: 'bust', who: 'him' }); break
    case 'score': { const a = d.spoilt ? -1 : myCount(d).total, b = d.told; close(d, a === b ? null : a > b ? 'me' : 'him'); break }
    case 'talk': act(d, { do: 'talk', reply: null }); break
    case 'hands': judge(d); break
  }
}
