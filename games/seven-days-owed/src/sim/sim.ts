// The rules of a run: the hero, the monsters, blows, loot, levels and the seven days.
import { tune } from '../tuning.ts'
import {
  STEP, TAU, addShot, addZone, angle, baseMods, clamp, decided, dist, drop, emit, enemiesOf, gainFuel, heal, hurtFoe, hurtHero, inZone, meets, nearest, pick, rng, solidAt, walk,
  type Choice, type ClassId, type Foe, type Hero, type Input, type Team, type Vec, type Weapon, type World,
} from './core.ts'
import { away, bodyCentre, facing, feet } from './body.ts'
import { CARDS, FOES, SKILLS, WEAPONS, shotEnds } from './content.ts'
import { answer, arrive, dawn, further } from './days.ts'
import { makeLevel } from './levels.ts'
import { fell, prey, stepAim } from './roads.ts'
import './classes/warrior.ts'
import './classes/mage.ts'
import './classes/archer.ts'
import './classes/necromancer.ts'
import './cards.ts'
import './foes.ts'
import './bosses.ts'

export { STEP } from './core.ts'
export const CLASSES: Record<ClassId, { hp: number; maxFuel: number; start: string; weapons: string[]; skill: string }> = {
  warrior: { hp: 112, maxFuel: 100, start: 'sword', weapons: ['sword', 'greatsword', 'axes', 'hammer'], skill: 'whirl' },
  mage: { hp: 76, maxFuel: 100, start: 'firestaff', weapons: ['firestaff', 'frostwand', 'stormorb', 'tome'], skill: 'meteor' },
  archer: { hp: 106, maxFuel: 100, start: 'longbow', weapons: ['longbow', 'crossbow', 'daggers', 'traplauncher'], skill: 'volley' },
  necromancer: { hp: 94, maxFuel: 5, start: 'scythe', weapons: ['scythe', 'lantern', 'bell', 'blooddagger'], skill: 'raise' },
}
export const newWeapon = (id: string): Weapon => ({ id, forge: 0, traits: [], great: false })
export const xpFor = (level: number) => tune.xpNeed + tune.xpStep * (level - 1)

// varied: every road has a rule of its own (roads.ts), as the game is played now. Without it, the week as it was. It stays with the week, in its save too.
export function createWorld(cls: ClassId, seed = 1, varied = false): World {
  const c = CLASSES[cls]
  const hero: Hero = {
    cls, x: 0, y: 0, vx: 0, vy: 0, r: 6, aim: 0, hp: c.hp, maxHp: c.hp, fuel: cls === 'mage' ? c.maxFuel : 0, maxFuel: c.maxFuel,
    level: 1, xp: 0, gold: 0, ore: 0, relics: 0, weapons: [newWeapon(c.start)], slot: 0, stash: [], skills: [c.skill], cds: [0, 0, 0, 0], cards: {},
    mods: baseMods(), buffs: {}, attack: null, combo: 0, comboT: 0, guarding: 0, roll: 0, rollCd: 0, rollAim: 0, safe: 0, hurtT: 0, stepT: 0,
  }
  const rnd = rng(seed)
  const w: World = {
    rnd, seed, time: 0, nextId: 1, day: 1, step: 0, phase: 'play', ending: '', mode: 'place', hero, foes: [], shots: [], zones: [], corpses: [], pickups: [],
    level: makeLevel('wilds', 1, rnd), choice: null, queue: [], souls: [], places: [], flags: varied ? { varied: 1 } : {}, events: [], slow: 0, cleared: false,
    stats: { kills: 0, deaths: 0, damage: 0, taken: 0, lastDecision: 0, maxIdle: 0, minutes: 0 },
  }
  enter(w); recalc(w); dawn(w)
  return w
}

// Everything that changes the hero's numbers, added up again from scratch.
export function recalc(w: World) {
  const h = w.hero, m = baseMods()
  for (const [id, n] of Object.entries(h.cards)) CARDS[id]?.apply(m, n)
  if (h.cls === 'archer') { m.speed *= 1.08; m.rollCd *= 0.75 } // fast rather than tough
  const wp = h.weapons[h.slot]
  m.dmg *= 1 + wp.forge * 0.16 + (wp.great ? 0.22 : 0)
  for (const t of wp.traits) {
    if (t === 'burn') m.burn = Math.max(m.burn, 2)
    if (t === 'frost') m.frost = Math.max(m.frost, 1.5)
    if (t === 'chain') m.chain += 0.25
    if (t === 'leech') m.leech += 0.02
    if (t === 'swift') m.haste *= 1.12
    if (t === 'keen') m.crit += 0.1
    if (t === 'heavy') { m.dmg *= 1.1; m.knock += 0.5 }
    if (t === 'fuel') m.fuelGain *= 1.35
  }
  if (w.flags['saved.guillem']) m.speed *= 1.08 // he knows where to put his feet
  h.mods = m
  const max = CLASSES[h.cls].hp + (h.level - 1) * 6 + m.maxHp
  if (max > h.maxHp) h.hp += max - h.maxHp
  h.maxHp = max; h.hp = Math.min(h.hp, max)
}

// Puts the hero at the start of the level in w.level and fills it with its packs.
export function enter(w: World) {
  const h = w.hero, l = w.level
  h.x = l.start.x; h.y = l.start.y; h.vx = h.vy = 0; h.attack = null; h.roll = 0; h.guarding = 0; h.safe = 1
  const kept = w.foes.filter((f) => f.team === 'hero' && f.life === Infinity)
  w.foes = []; w.shots = []; w.zones = []; w.corpses = []; w.pickups = []; w.cleared = false; w.slow = 0
  for (const k of kept) { k.x = h.x - 14 + w.rnd() * 28; k.y = h.y + w.rnd() * 14; w.foes.push(k) }
  for (const wave of l.waves) for (const kind of wave.foes) {
    const a = w.rnd() * TAU, d = w.rnd() * 40
    let x = wave.at.x + Math.cos(a) * d, y = wave.at.y + Math.sin(a) * d
    if (solidAt(l, x, y)) { x = wave.at.x; y = wave.at.y }
    spawn(w, kind, { x, y })
  }
  decided(w)
}

// Every fall on the same map makes its monsters hit a little softer, so nobody stays shut in one for ever.
const mercy = (w: World) => 1 - 0.125 * clamp(w.stats.deaths - (w.flags.deathsAtDawn ?? 0), 0, w.mode === 'lair' ? 5.6 : 4)
// You come back to the door of the lair, not to the map where you would have grown: the great monster is worn down instead.
const worn = (w: World) => 1 - 0.08 * Math.min(w.flags.lairFalls ?? 0, 7)
export function spawn(w: World, kind: string, at: Vec, opts: { team?: Team; elite?: boolean; awake?: boolean; summoned?: boolean; life?: number; hp?: number } = {}): Foe {
  const base = kind.replace(/\*$/, ''), d = FOES[base]
  if (!d) throw new Error(`no monster called ${base}`)
  const elite = opts.elite ?? kind.endsWith('*'), grow = 1 + tune.dayGrowth * (w.day - 1)
  const hp = Math.round((opts.hp ?? d.hp) * grow * (d.boss ? tune.bossHealth * worn(w) : tune.foeHealth) * (elite ? 2 : 1))
  const f: Foe = {
    id: w.nextId++, kind: base, team: opts.team ?? 'foe', x: at.x, y: at.y, vx: 0, vy: 0, r: d.r * (elite ? 1.25 : 1), aim: Math.PI, hp, maxHp: hp,
    dmg: d.dmg * (1 + (grow - 1) * 0.6) * (elite ? 1.4 : 1) * mercy(w), speed: d.speed, elite, boss: !!d.boss, phase: 1, state: 'idle', t: w.rnd() * 0.5, n: 0,
    burn: 0, chill: 0, stun: 0, root: 0, curse: 0, hurtT: 0, awake: opts.awake ?? !!d.boss, summoned: opts.summoned ?? false, life: opts.life ?? Infinity, data: {},
  }
  w.foes.push(f); return f
}

export function ask(w: World, c: Choice) { if (w.choice) w.queue.push(c); else w.choice = c }

export function step(w: World, inp: Input) {
  if (w.phase !== 'play') return
  if (w.choice) {
    if (inp.choose >= 0) {
      const c = w.choice, o = c.options[inp.choose]
      if (o && !o.off) { w.choice = w.queue.shift() ?? null; decided(w); emit(w, 'choose', w.hero, { kind: c.kind }); answer(w, c, o) }
    }
    clearPresses(inp); return // time stands still
  }
  const dt = w.slow > 0 ? STEP * 0.35 : STEP
  w.slow = Math.max(0, w.slow - STEP); w.time += STEP; w.stats.minutes = w.time / 60
  stepHero(w, inp, dt); stepFoes(w, dt); stepShots(w, dt); stepZones(w, dt); stepLoot(w, inp, dt); if (!w.choice) stepAim(w)
  clearPresses(inp)
  if (w.hero.hp <= 0) died(w)
}
const clearPresses = (inp: Input) => { inp.roll = inp.swap = inp.use = false; inp.skill = -1; inp.choose = -1 }

function died(w: World) {
  const h = w.hero
  if (w.flags['saved.nina'] && w.flags.sewn !== w.day) { w.flags.sewn = w.day; h.hp = Math.round(h.maxHp * 0.35); h.safe = 1.5; emit(w, 'parry', h, { kind: 'nina' }); return } // her stitches hold once on each map
  w.stats.deaths++; emit(w, 'die', h)
  h.hp = h.maxHp; h.fuel = h.cls === 'mage' ? h.maxFuel : 0; h.buffs = {}
  arrive(w, 'death')
}

// ---------- the hero ----------
function stepHero(w: World, inp: Input, dt: number) {
  const h = w.hero, m = h.mods, wp = h.weapons[h.slot], def = WEAPONS[wp.id]
  for (const k of Object.keys(h.buffs)) if ((h.buffs[k] -= dt) <= 0) delete h.buffs[k]
  for (let i = 0; i < 4; i++) h.cds[i] = Math.max(0, h.cds[i] - dt)
  h.rollCd = Math.max(0, h.rollCd - dt); h.safe = Math.max(0, h.safe - dt); h.hurtT = Math.max(0, h.hurtT - dt)
  if (!h.attack && (h.comboT -= dt) <= 0) h.combo = 0
  if (h.cls === 'mage') gainFuel(w, 9 * dt)
  if (h.cls === 'warrior' && !w.foes.some((f) => f.team === 'foe' && f.awake)) gainFuel(w, -4 * dt)
  if (h.cls === 'archer') { const n = nearest(w, h, 'hero', 60); gainFuel(w, (n ? 2 : 8) * dt) }

  let mx = inp.mx, my = inp.my; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l }
  if (!h.attack && h.roll <= 0) h.aim = inp.aim
  if (inp.roll && h.roll <= 0 && h.rollCd <= 0) {
    h.roll = tune.rollTime; h.rollCd = tune.rollWait * m.rollCd; h.rollAim = l > 0.1 ? Math.atan2(my, mx) : inp.aim; h.attack = null; h.guarding = 0
    emit(w, 'roll', h); decided(w)
  }
  if (h.roll > 0) {
    h.roll -= dt
    walk(w.level, h, Math.cos(h.rollAim) * tune.rollSpeed * dt, Math.sin(h.rollAim) * tune.rollSpeed * dt)
    if (h.roll <= 0 && m.rollHaste) h.buffs.haste = Math.max(h.buffs.haste ?? 0, m.rollHaste)
  } else {
    if (inp.swap && h.weapons.length > 1) { h.slot = h.slot ? 0 : 1; h.attack = null; h.combo = 0; h.guarding = 0; recalc(w); emit(w, 'swap', h, { kind: h.weapons[h.slot].id }); decided(w); return }
    // a skill pressed during a wind-up waits for the blow, then cuts the recovery short
    if (inp.skill >= 0) { w.flags.skill = inp.skill; w.flags.skillT = 0.3 }
    if (w.flags.skillT > 0) { w.flags.skillT -= dt; if (!h.attack || h.attack.fired) { w.flags.skillT = 0; castSkill(w, w.flags.skill) } }
    if (inp.guard && !h.attack) { h.guarding += dt; def.guard(w, h, wp, false) }
    else if (w.flags.guard && h.guarding > 0) { def.guard(w, h, wp, true); h.guarding = 0 }
    else h.guarding = 0
    if (inp.attack && !h.guarding) def.attack(w, h, wp)
    if (h.attack) {
      h.attack.t += dt * m.haste * (h.buffs.haste ? 1.35 : 1)
      def.tick(w, h, wp)
      if (h.attack && h.attack.t >= h.attack.dur) { h.attack = null; h.comboT = 0.45 }
    }
    const slow = h.guarding ? 0.45 : h.attack ? 0.5 : 1
    const v = tune.walk * m.speed * slow * (h.buffs.speed ? 1.35 : 1)
    walk(w.level, h, mx * v * dt, my * v * dt)
    if (l > 0.1 && (h.stepT -= dt) <= 0) { h.stepT = 0.3; emit(w, 'step', h) }
  }
  w.flags.guard = inp.guard ? 1 : 0
  if (h.vx || h.vy) { walk(w.level, h, h.vx * dt, h.vy * dt); const k = Math.exp(-dt * 9); h.vx *= k; h.vy *= k; if (Math.hypot(h.vx, h.vy) < 2) h.vx = h.vy = 0 }
  const shut = w.level.things.find((o) => o.kind === 'exit' && !o.open && !o.used) // a shut gate is a wall
  if (shut) { const at = { x: shut.x, y: shut.y - 6 }, d = dist(at, h), far = GATE + h.r - d, a = d > 0.1 ? angle(at, h) : Math.PI / 2; if (far > 0) walk(w.level, h, Math.cos(a) * far, Math.sin(a) * far) }
}
export function castSkill(w: World, i: number) {
  const h = w.hero, id = h.skills[i], s = SKILLS[id]
  if (!s || h.cds[i] > 0) return
  if (h.fuel < s.cost) { emit(w, 'nofuel', h); return }
  if (!s.cast(w, h)) { emit(w, 'nofuel', h); return }
  if (h.attack) h.guarding = 0 // letting go of a charged blow must not replace the skill
  h.fuel -= s.cost; h.cds[i] = s.cd * h.mods.cdr; emit(w, 'skill', h, { kind: id }); decided(w)
}

// ---------- monsters and the raised dead ----------
function stepFoes(w: World, dt: number) {
  const h = w.hero
  for (const wave of w.level.waves) if (!wave.woken && dist(h, wave.at) < wave.r) {
    wave.woken = true; decided(w)
    for (const f of w.foes) if (f.team === 'foe' && dist(f, wave.at) < 90) { if (!f.awake) emit(w, 'notice', f, { kind: f.kind }); f.awake = true }
  }
  for (const f of [...w.foes]) {
    if (f.hp <= 0 && f.data.struck === w.time) continue // a blow straight from the hands comes before this in the same step: it is buried in the next one, like any other, so the view can show it
    if (f.hp <= 0) { if (f.data.dead === undefined) { f.data.dead = 1; killed(w, f) } continue }
    f.life -= dt; if (f.life <= 0) { f.hp = 0; continue }
    f.hurtT = Math.max(0, f.hurtT - dt)
    if (f.burn > 0) { f.burn -= dt; f.data.tick = (f.data.tick ?? 0) + dt; if (f.data.tick > 0.5) { f.data.tick = 0; const n = Math.max(1, Math.round((3 + w.day * 0.4) * h.mods.dmg)); f.hp -= n; w.stats.damage += n; emit(w, 'burn', f, { n, kind: f.kind, by: 'burn' }) } }
    f.curse = Math.max(0, f.curse - dt); f.chill = Math.max(0, f.chill - dt); f.root = Math.max(0, f.root - dt)
    if (!f.awake && f.team === 'foe') { if (dist(h, f) < 75) { f.awake = true; emit(w, 'notice', f, { kind: f.kind }) } else { f.t += dt; continue } }
    if (f.stun > 0) f.stun -= dt
    else if (f.data.led) f.t += dt // the rule of the road moves this one (roads.ts)
    else {
      f.t += dt
      const target = f.team === 'foe' ? prey(w, f) ?? closestTarget(w, f) : nearest(w, f, 'hero', 160) ?? h
      FOES[f.kind].think(w, f, target, dt)
    }
    const slow = f.chill > 0 ? 0.55 : 1
    if (f.vx || f.vy) walk(w.level, f, f.vx * dt * slow, f.vy * dt * slow)
    const k = Math.exp(-dt * 7); f.vx *= k; f.vy *= k
    facing(f); if (f.boss) shove(w, f)
    if (!f.boss) for (const o of w.foes) if (o !== f && o.hp > 0 && o.team === f.team) { // do not stand on each other
      const d = dist(f, o), min = f.r + o.r
      if (d < min && d > 0.1) walk(w.level, f, ((f.x - o.x) / d) * (min - d) * 0.3, ((f.y - o.y) / d) * (min - d) * 0.3)
    }
  }
  w.foes = w.foes.filter((f) => f.hp > 0 || f.data.dead === undefined)
}
// Nobody stands inside a great monster's feet: it shoves the hero aside, unless he is rolling or flying past, or it is in the air or under water.
function shove(w: World, f: Foe) {
  const h = w.hero; if (h.roll > 0 || /^(leap|charge)$/.test(h.attack?.move ?? '') || f.data.hidden || f.data.z > 8) return
  for (const p of feet(f)) { const d = dist(p, h), far = p.r + h.r - d, a = d > 0.1 ? angle(p, h) : f.aim; if (far > 0) walk(w.level, h, Math.cos(a) * far, Math.sin(a) * far) }
}
function closestTarget(w: World, f: Foe): Vec & { r: number } {
  const h = w.hero; let best: Vec & { r: number } = h, bd = dist(f, h)
  for (const o of w.foes) if (o.team === 'hero' && o.hp > 0) { const d = dist(f, o) + 12; if (d < bd) { bd = d; best = o } }
  return best
}
const GATE = 18 // fixed: half the width of the gate's picture
// How brains move: push towards an angle. Call every step.
export function steer(f: Foe, aim: number, speed = f.speed) {
  f.aim = aim; if (f.root > 0) return
  const v = speed * tune.foeSpeed, k = 0.12
  f.vx += (Math.cos(aim) * v - f.vx) * k + Math.cos(aim) * v * 0.1; f.vy += (Math.sin(aim) * v - f.vy) * k + Math.sin(aim) * v * 0.1
}
function killed(w: World, f: Foe) {
  emit(w, f.team === 'hero' ? 'allydie' : f.boss ? 'bossdie' : 'kill', f, { kind: f.kind })
  if (f.team === 'hero') return
  const d = FOES[f.kind], h = w.hero
  w.stats.kills++
  if (!f.boss) w.corpses.push({ id: w.nextId++, kind: f.kind, x: f.x, y: f.y, t: 0 })
  if (h.cls === 'necromancer' && !f.boss) gainFuel(w, 1)
  if (!f.summoned) {
    gainXp(w, d.xp * (f.elite ? 3 : 1))
    const gold = Math.round(d.gold * tune.goldGain * (1 + 0.3 * (h.cards.greed ?? 0)) * (f.elite ? 3 : 1) * (0.7 + w.rnd() * 0.6)); if (gold > 0) drop(w, 'gold', f, gold)
    if ((f.elite && w.rnd() < 0.6) || w.rnd() < 0.015) drop(w, 'ore', f, 1)
    if (w.rnd() < 0.09) drop(w, 'heart', f, 18)
    if (f.elite && w.rnd() < 0.5) drop(w, 'weapon', f, 1, rollWeapon(w))
  }
  if (f.boss) {
    w.slow = 1.2; w.zones = w.zones.filter((z) => z.team !== 'foe'); w.shots = w.shots.filter((s) => s.team !== 'foe')
    for (const o of w.foes) if (o.team === 'foe' && o !== f) o.hp = 0
    drop(w, 'relic', f, 1); gainXp(w, d.xp); w.souls.push(f.kind); w.flags.soul = 1 // days.ts goes on once the relic is picked up
  }
  if (w.level.aim) return fell(w, f)
  if (w.cleared || w.foes.some((o) => o.team === 'foe' && o.hp > 0)) return
  if (w.flags.more > 0) further(w)
  if (!w.foes.some((o) => o.team === 'foe' && o.hp > 0)) { w.cleared = true; for (const t of w.level.things) t.open = true; emit(w, 'clear', h) }
}
// A weapon of the hero's class, better on later days: one trait, then two.
export function rollWeapon(w: World): Weapon {
  const wp = newWeapon(pick(w, CLASSES[w.hero.cls].weapons)), all = ['burn', 'chain', 'leech', 'swift', 'keen', 'heavy', 'frost', 'fuel'] as const
  wp.forge = w.day >= 5 && w.rnd() < 0.4 ? 2 : w.day >= 3 && w.rnd() < 0.5 ? 1 : 0
  const n = w.rnd() < 0.15 + w.day * 0.08 ? 2 : 1
  while (wp.traits.length < n) { const t = pick(w, all); if (!wp.traits.includes(t)) wp.traits.push(t) }
  return wp
}
export function gainXp(w: World, n: number) {
  const h = w.hero; h.xp += n
  while (h.xp >= xpFor(h.level)) {
    h.xp -= xpFor(h.level); h.level++; recalc(w); heal(w, h.maxHp * 0.25); emit(w, 'levelup', h, { n: h.level })
    const pool = Object.values(CARDS).filter((c) => (c.cls === h.cls || c.cls === 'any') && (h.cards[c.id] ?? 0) < c.max), options = []
    while (options.length < 3 && pool.length) { const c = pool.splice(Math.floor(w.rnd() * pool.length), 1)[0]; options.push({ id: c.id, label: `card.${c.id}`, sub: `card.${c.id}.d`, icon: c.id }) }
    if (options.length) ask(w, { kind: 'card', title: 'levelup', args: { n: h.level }, options })
  }
}

// ---------- blows in flight and on the ground ----------
function stepShots(w: World, dt: number) {
  for (const s of w.shots) {
    s.t += dt; s.life -= dt
    if (s.home) { const t = w.foes.find((f) => f.id === s.home && f.hp > 0); if (t) { const v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), b = angle(s, bodyCentre(t)), n = a + clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -6 * dt, 6 * dt); s.vx = Math.cos(n) * v; s.vy = Math.sin(n) * v } }
    s.x += s.vx * dt; s.y += s.vy * dt
    if (solidAt(w.level, s.x, s.y)) { s.life = 0; emit(w, 'shotwall', s, { kind: s.kind }) }
    const from = { x: s.x - s.vx * 0.1, y: s.y - s.vy * 0.1 }
    for (const f of w.foes) if (s.life > 0 && f.hp > 0 && f.team !== s.team && !s.hit.includes(f.id) && (s.team === 'hero' ? away(s, f) : dist(s, f)) < s.r + f.r) {
      s.hit.push(f.id)
      if (s.team === 'hero') hurtFoe(w, f, s.dmg, from, { ...s.opts, by: s.kind }, s.knock); else { f.hp -= s.dmg; f.hurtT = 0.12; emit(w, 'allyhit', f) }
      if (s.pierce-- <= 0) s.life = 0
    }
    const h = w.hero
    if (s.life > 0 && s.team === 'foe' && dist(s, h) < s.r + h.r) { if (h.roll > 0 || h.safe > 0) { if (h.roll > 0 && !s.hit.includes(0)) { s.hit.push(0); emit(w, 'dodge', h) } } else { hurtHero(w, s.dmg, from); s.life = 0 } }
  }
  for (const s of w.shots) if (s.life <= 0 && s.onEnd) shotEnds[s.onEnd]?.(w, s)
  w.shots = w.shots.filter((s) => s.life > 0)
}
function stepZones(w: World, dt: number) {
  for (const z of w.zones) {
    const was = z.t; z.t += dt
    if (z.follow) { const f = w.foes.find((o) => o.id === z.follow); if (f && f.hp > 0) { z.x = f.x; z.y = f.y } else { z.live = 0; z.warn = 0; continue } }
    if (z.t < z.warn) { if (z.by && w.foes.some((f) => f.id === z.by && f.stun > 0)) z.warn = z.live = 0; continue } // a stunned foe loses the blow it was winding up
    if (was < z.warn || (z.warn === 0 && was === 0)) emit(w, 'blow', z, { kind: z.kind, n: z.r })
    if (z.every > 0) { if (z.t < z.warn + z.next) continue; z.next += z.every; z.hit = [] }
    const from = z.shape === 'line' || z.shape === 'cone' ? { x: z.x - Math.cos(z.aim) * 4, y: z.y - Math.sin(z.aim) * 4 } : z
    for (const f of w.foes) if (f.hp > 0 && f.team !== z.team && !z.hit.includes(f.id) && (z.team === 'hero' ? meets(z, f) : inZone(z, f))) { z.hit.push(f.id); if (z.team === 'hero') hurtFoe(w, f, z.dmg, from, { ...z.opts, by: z.kind }, z.knock); else { f.hp -= z.dmg; f.hurtT = 0.12; emit(w, 'allyhit', f) } }
    if (z.team === 'foe' && z.dmg > 0 && !z.hit.includes(0) && inZone(z, w.hero)) { if (hurtHero(w, z.dmg, from, w.foes.find((f) => f.id === z.by)) || w.hero.roll > 0) z.hit.push(0) }
  }
  w.zones = w.zones.filter((z) => z.t < z.warn + z.live)
}

// ---------- loot, chests, doors ----------
function stepLoot(w: World, inp: Input, dt: number) {
  const h = w.hero
  for (const c of w.corpses) c.t += dt
  if (w.corpses.length > 30) w.corpses.shift()
  for (const p of w.pickups) {
    p.t += dt; const d = dist(p, h)
    if (p.kind === 'weapon') { if (d < 16 && inp.use) { inp.use = false; p.n = 0; takeWeapon(w, p.weapon!); emit(w, 'pickup', p, { kind: p.kind }) } continue }
    if (p.kind === 'heart' && h.hp >= h.maxHp) continue // it waits where it fell until it is needed
    if (p.t > 0.4 && d < 46) { const a = angle(p, h), v = (60 - d) * 5; p.x += Math.cos(a) * v * dt; p.y += Math.sin(a) * v * dt }
    if (p.t > 0.3 && d < 10) {
      if (p.kind === 'gold') h.gold += p.n; if (p.kind === 'ore') h.ore += p.n; if (p.kind === 'relic') h.relics += p.n; if (p.kind === 'heart') heal(w, p.n)
      emit(w, 'pickup', p, { kind: p.kind, n: p.n }); p.n = 0
    }
  }
  w.pickups = w.pickups.filter((p) => p.n > 0)
  if (w.flags.soul && !w.pickups.some((p) => p.kind === 'relic')) { delete w.flags.soul; arrive(w, 'soul'); return }
  const gate = w.level.things.find((o) => o.kind === 'exit' && !o.used)
  if (gate?.open && dist(gate, h) < 15 && !w.choice) { gate.used = true; decided(w); emit(w, 'use', gate, { kind: 'exit' }); arrive(w, 'exit'); return } // walk through it: nothing to press
  if (inp.use) { const t = w.level.things.find((o) => o.open && !o.used && dist(o, h) < 26); if (t) { t.used = t.kind !== 'smith'; decided(w); emit(w, 'use', t, { kind: t.kind }); arrive(w, t.kind) } }
}
export function takeWeapon(w: World, wp: Weapon) {
  const h = w.hero
  if (h.weapons.length < 2) h.weapons.push(wp)
  else { drop(w, 'weapon', h, 1, h.weapons[h.slot]); h.weapons[h.slot] = wp }
  h.attack = null; recalc(w); decided(w)
}

export function snapshot(w: World) {
  const h = w.hero, b = w.foes.find((f) => f.boss)
  return {
    day: w.day, step: w.step, steps: w.places.length, souls: w.souls.length, class: h.cls, level: h.level, xp: h.xp, hp: Math.max(0, h.hp), maxHp: h.maxHp, fuel: Math.round(h.fuel),
    weapons: h.weapons.map((x) => x.id + '+' + x.forge), skills: [...h.skills], enemies: enemiesOf(w, 'hero').length, boss: b ? b.hp / b.maxHp : 0, gold: h.gold, ore: h.ore, relics: h.relics,
    choice: w.choice?.kind ?? null, mode: w.mode, place: w.level.place, over: w.phase !== 'play', won: w.phase === 'won', ending: w.ending, elapsed: +w.time.toFixed(2), deaths: w.stats.deaths, maxIdle: +w.stats.maxIdle.toFixed(1),
  }
}
