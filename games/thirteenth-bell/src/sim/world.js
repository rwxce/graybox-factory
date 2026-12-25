// One night below, as plain numbers. No renderer: Node plays thousands of these. The view and the sound read it and its events.
import { tune } from "../tuning.js";
import { BODY, EXIT, HOMES, ROPES, START, distance, ground, homeAt, sees, slide, toward } from "./map.js";
import { LANTERN, boons } from "./run.js";

export const STROKES = 13; // fixed: it is the name of the game
const REACH = 2.95; // fixed: metres a sword and a blade reach; the clips and the hands are made for it
const STAND = 2.35; // fixed: where a Drowned stops to fight, inside that reach
const TOUCH = 1.05; // fixed: how close two bodies can be
const STEP_BACK = 4; // fixed: where the ones who wait their turn stand
const IMPACT = 0.05; // fixed: seconds into the blow when it lands, the second frame of the clip
const BLOW = { light: 0.4, heavy: 0.5 }; // the lengths of the clips
export const SWING_SECONDS = 0.36; // fixed: a strike, whole
const SWING = SWING_SECONDS;
const SWING_HIT = 0.1; // fixed: when the blade arrives

/** Lighting the lantern, seconds from the press: the match is struck, the flame catches, the light is whole. The first time of a story is seen slowly; after that she knows how. */
export const LAMP = { full: { strike: 1, catch: 2, end: 3.1 }, quick: { strike: 0.18, catch: 0.52, end: 0.9 } }; // fixed: drawings of the hands
export const lampTimes = (l) => (l.full ? LAMP.full : LAMP.quick);
const LIT = { on: true, lit: true, t: 9, full: false, struck: true }, DARK = { on: false, lit: false, t: 9, full: false, struck: false };

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The yaw that looks from a to b. 0 is north. */
export const yawTo = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Where each Drowned stands guard: the street they defend, the night they first appear, how many openings they need with the Forge dark (one less with it lit). */
export const POSTS = [
  { id: "warden", night: 2, need: 3, armour: 0, at: [[0, -66], [0, -44]] },
  { id: "weigher", night: 2, need: 3, armour: 1, at: [[-20, -76], [-12, -63]] },
  { id: "father", night: 2, need: 3, armour: 0, at: [[-41, -66], [-37, -75]] },
  { id: "ferryman", night: 3, need: 3, armour: 1, at: [[20, -64], [44, -64]] },
  { id: "groom", night: 3, need: 4, armour: 2, at: [[46, -72], [30, -72]] },
  { id: "cantor", night: 4, need: 3, armour: 2, at: [[-10, -94], [8, -96]] },
  { id: "sergeant", night: 4, need: 4, armour: 0, at: [[13, -116], [13, -100]] },
  { id: "widower", night: 4, need: 4, armour: 1, at: [[-14, -116], [-8, -112]] },
  { id: "porter", night: 5, need: 4, armour: 1, at: [[1.5, -130], [1.5, -146]] },
  { id: "beadle", night: 5, need: 4, armour: 2, at: [[-1, -156], [0, -140]] },
];
const HARD = { 1: 0, 2: 0, 3: 0.35, 4: 0.65, 5: 0.8, tower: 1 };

const foe = (o) => ({ x: 0, z: 0, yaw: 0, state: "idle", t: 0, length: 1, kind: "light", blow: 0, breaks: 0, need: 2, armour: 0, spared: false, captain: false, notice: 0, lost: 0, goal: null, leg: 0, combo: 0, hit: false, at: [], step: 0, ...o });

/** run: see run.js. night: 1 to 5, or "tower" for the duel. */
const LEARNT = { guard: 2, dodge: 1, tries: 0 };
/** Guard and dodge are learned from somebody who does not want to hurt: two good guards, one dodge. Until then nobody's blow wounds, for a few blows at most. */
export const learnt = (w) => w.lesson.guard >= LEARNT.guard && w.lesson.dodge >= LEARNT.dodge;
const gentle = (w, f) => !f.captain && !learnt(w) && (f.teacher || w.lesson.tries < 5);

/** Beside a lit door, clear of the doorway: who follows him finds the first fire. */
const byDoor = (id) => { const h = HOMES.find((q) => q.id === id); return [h.door.x + h.out.x * 1.3, h.door.z + 2.3]; };

export function createNight(run, night, rnd) {
  const give = boons(run), tower = night === "tower", start = tower ? { x: 0, z: 5, yaw: 0 } : night >= 3 ? { ...START, z: -22 } : START; // from the third night the dead street she knows is behind her
  const w = {
    night, time: 0, stroke: 0, water: 0, outcome: null, hard: HARD[night], give,
    player: { x: start.x, z: start.z, y: ground(start.x, start.z, night), yaw: start.yaw, pitch: 0, vx: 0, vz: 0, stride: 0 },
    wounds: 0, maxWounds: 3 + (give.infirmary ? 1 : 0), breath: 100, embers: tower ? 0 : run.carried, beam: !!run.kept, lamp: { ...(tower ? LIT : DARK) }, seen: false, // every night begins at the steps with the lantern down; on the tower it is up already
    guard: { up: false, since: 9, down: 9 }, dodge: { t: 9, x: 0, z: 0, next: 0 }, swing: { t: 9, hit: true, side: 1, stun: 0 }, hurt: 9,
    hand: { kind: null, id: null, t: 0, need: 1 }, can: null, broken: 0, spared: 0, finished: 0, foes: [], turnOf: null, wait: 0,
    homes: Object.fromEntries(Object.entries(run.homes).map(([id, h]) => [id, { ...h }])), taken: 0, given: 0, captain: "", captainAt: null, calm: 0, risen: 0, sealed: night === 4, tales: [...run.tales], lesson: { ...(run.lesson ?? LEARNT) }, slow: false, events: [], was: { strike: false, dodge: false, guard: false, lamp: false }, decisions: 0,
  };
  if (tower) w.foes.push(foe({ id: "nil", captain: true, need: 5, x: 0, z: -4, yaw: Math.PI, state: "circle", length: 2.2, at: [[0, -4]] }));
  else {
    for (const p of POSTS) if (p.night <= night) {
      const spared = run.spared.includes(p.id), again = run.finished.includes(p.id), [x, z] = p.at[0];
      // Where one was ended another stands, harder. A spared one is still there, and lets you by.
      w.foes.push(foe({ ...p, need: p.need + (again ? 1 : 0), armour: again ? (p.armour + 1) % 3 : p.armour, spared, again: again && !spared, before: spared, state: spared ? "spared" : "idle", length: 2 + rnd() * 4, x, z, yaw: rnd() * 6.28 }));
    }
    if (night === 1) w.foes.push(foe({ id: "watcher", teacher: true, need: 99, spared: learnt(w), state: learnt(w) ? "spared" : "wait", x: 0, z: -74.6, yaw: Math.PI, at: [byDoor("wax")] })); // somebody looks at you from the end of the street, and then comes
  }
  return w;
}

/** Night 4 goes on: the bell has turned and the other city is alive. Nobody fights. They hide from you, and your own door is in the market. */
export function createAlive(run, rnd) {
  const w = createNight(run, 4, rnd);
  Object.assign(w, { alive: true, sealed: false, foes: [], water: 0, wounds: 0, breath: 100, embers: 0, maxWounds: 3 });
  Object.assign(w.player, { x: 0, z: -92, yaw: 0, y: ground(0, -92, 4) }); w.player.yaw = Math.PI; // the square behind her, the market ahead to the left
  const spots = [[-6, -98], [7, -95], [3, -112], [-13, -101], [1, -80], [-3, -70], [6, -66], [-14, -71], [-20, -62], [-28, -69], [-35, -74], [-38, -63], [14, -63], [0, -52]];
  w.folk = spots.map(([x, z], i) => ({ id: i, x, z, yaw: rnd() * 6.28, home: { x, z }, afraid: 0, kind: i % 4, phase: rnd() * 6 })); return w;
}
function stepAlive(w, input, dt) {
  const p = w.player, was = { x: p.x, z: p.z }; w.time += dt; w.guard.up = false; lamp(w, input, dt); move(w, input, dt, 0); w.breath = 100;
  if (homeAt(p.x, p.z)) { if (homeAt(was.x, p.z)) p.z = was.z; if (homeAt(p.x, p.z)) Object.assign(p, was); } // people live here: one knocks
  for (const f of w.folk) {
    const d = far(p, f), scared = d < 7.5 && sees(f, p, 4); f.afraid = clamp(f.afraid + (scared ? dt * 3 : -dt * 0.5));
    if (scared && f.afraid > 0.6 && !f.told) { f.told = true; say(w, "stirs", { ...f, y: 1.5 }, { folk: true }); if (!w.shunned) { w.shunned = true; w.says = "shut"; } }
    if (f.afraid > 0.3) { look(f, yawTo(f, p), 6 * dt); if (d < 6) { const a = yawTo(f, p); slide(f, Math.sin(a) * 2.1 * dt, Math.cos(a) * 2.1 * dt, 4); } } else look(f, f.yaw + 1, 0.2 * dt);
  }
  const own = HOMES.find((h) => h.id === "own"), at = homeAt(p.x, p.z)?.id === "own" || Math.hypot(p.x - own.door.x, p.z - own.door.z) < 1.6;
  w.can = at ? { kind: "knock", id: "own", need: 0.7 } : null;
  if (input.hand && at) { w.hand.kind = "knock"; w.hand.need = 0.7; w.hand.t += dt; if (w.hand.t >= 0.7) w.outcome = "met"; } else { w.hand.kind = null; w.hand.t = 0; }
}

const say = (w, name, at, more) => w.events.push({ name, x: at?.x ?? w.player.x, z: at?.z ?? w.player.z, y: at?.y ?? 1.2, ...more });
const go = (f, state, length = 1) => { f.state = state; f.t = 0; f.length = length; f.hit = false; };
const HUNTING = new Set(["come", "circle", "wind", "blow", "rest", "open"]);
export const hunting = (f) => HUNTING.has(f.state);
const EYE = 0.65, EDGE = 0.1, GLIMPSE = 0.5; // fixed: half of what a computer shows, in radians, for players without a screen; how far in he has to be for the words to let go of him, or they flicker at the edge; and the seconds she has to have had him in sight before he may strike
/** Is somebody in the picture? p.eye: half of what this screen shows, which on an upright phone is half as much. */
export const inView = (p, f) => Math.abs(turn(yawTo(p, f) - p.yaw)) < (p.eye ?? EYE) - (f.told > 0 ? EDGE : 0);
/**
 * The one behind her whom she has to know of: the words point at him, and only the time they do counts before he may raise the sword. One at a time.
 * Whoever strikes from out of the picture goes first; while somebody in it has the turn or stands open, that one is what there is to look at.
 */
export function behind(w) {
  const p = w.player, out = (q) => hunting(q) && !inView(p, q), blow = w.foes.find((q) => out(q) && ["wind", "blow"].includes(q.state)); if (blow) return blow;
  if (w.foes.some((q) => hunting(q) && inView(p, q) && sees(q, p, w.night) && ((w.turnOf === q.id && far(p, q) < 4.5) || (exposed(q) && far(p, q) < 3.2)))) return null;
  const near = w.foes.filter((q) => out(q) && far(p, q) < 9 && sees(q, p, w.night) && !(q.state === "come" && w.can)); // one still on his way does not hide what is in her hand
  return near.find((q) => q.id === w.turnOf) ?? near.sort((a, b) => far(p, a) - far(p, b))[0] ?? null;
}
/** A foe who can be struck to some effect right now. */
export const exposed = (f) => f.state === "open" || (f.state === "rest" && f.missed);

export function waterAt(time) {
  const s = tune.strokeSeconds, from = (tune.riseFrom - 1) * s, to = (STROKES - 1) * s, t = clamp((time - from) / (to - from));
  return 0.07 + (tune.waterTop - 0.07) * t ** 1.25 + Math.max(0, time - to) / s * 0.7;
}
/** A lantern as it was before it could be lowered, or as a saved night left it: up and lit. */
export const lampOf = (w) => (w.lamp ??= { ...LIT });
/** How far away the light gives you away. */
export const sight = (w) => (!w.lamp.lit ? tune.sightDark : tune.sightBase + tune.sightEmber * w.embers);

/** One fixed step. input: see the contract. */
export function step(w, input, dt) {
  if (w.slow) dt *= 0.4; // the first blow of each kind waits for you
  w.events.length = 0;
  if (w.outcome) return;
  if (w.alive) return stepAlive(w, input, dt);
  const p = w.player, tower = w.night === "tower";
  w.time += dt;
  if (!tower) {
    const stroke = Math.min(STROKES, Math.floor(w.time / tune.strokeSeconds) + 1); // the first rings as you go down
    if (stroke !== w.stroke) { w.stroke = stroke; say(w, stroke >= tune.riseFrom ? "strokeLate" : "stroke", { x: 0, z: -164, y: 20 }, { stroke }); }
    w.water = waterAt(w.time);
    if (w.time >= STROKES * tune.strokeSeconds) return finish(w, w.sealed ? "below" : "sea");
  }
  const depth = Math.max(0, w.water - p.y); p.depth = depth;
  lamp(w, input, dt); move(w, input, dt, depth);
  fight(w, input, dt);
  hands(w, input, dt);
  captainComes(w); surface(w, dt);
  const back = behind(w); for (const f of w.foes) { f.seen = inView(p, f) && sees(p, f, w.night) ? (f.seen ?? 0) + dt : 0; f.told = back === f && ["circle", "wind", "blow"].includes(f.state) ? (f.told ?? 0) + dt : 0; if (f.told > 0 && f.state === "circle" && !(w.time < f.breathed)) { f.breathed = w.time + 6; say(w, "behind", { x: f.x, z: f.z, y: 1.6 }, { id: f.id }); } } // his breath on her neck
  for (const f of w.foes) think(w, f, dt);
  bodies(w);
  w.slow = w.foes.some((f) => f.teacher && f.state === "wind" && f.cued && (f.kind === "heavy" ? !w.lesson.dodge && w.dodge.t > 0.6 : !w.lesson.guard && !w.guard.up));
  w.seen = w.foes.some((f) => hunting(f));
  // The steps are right behind her when she comes down: nobody ends a night by stepping back. With something done, or once the water rises, they are open.
  if (!tower && p.z > EXIT.z && !w.outcome && !w.taken && !w.given && w.stroke < tune.riseFrom) { p.z = EXIT.z; if (!w.was.early) say(w, "early"); w.was.early = true; } else if (p.z < EXIT.z - 1) w.was.early = false;
  if (!tower && p.z > EXIT.z && !w.outcome) { finish(w, w.sealed ? "below" : "home"); }
}
function finish(w, outcome) { w.outcome = outcome; say(w, { sea: "drowned", fallen: "fallen", won: "nilKneels" }[outcome] ?? "out"); }

/** Nobody walks through anybody. Whoever has laid down the sword gives way; the others push back. */
function bodies(w) {
  const p = w.player;
  for (const f of w.foes) {
    if (f.state === "gone" || (f.state === "ending" && f.t > 1) || (f.sunk ?? 0) > 0.6) continue;
    const d = far(p, f), lack = TOUCH - d; if (lack <= 0) continue;
    const x = d > 0.01 ? (p.x - f.x) / d : Math.sin(p.yaw), z = d > 0.01 ? (p.z - f.z) / d : Math.cos(p.yaw), me = f.spared ? 0.35 : 0.75;
    slide(p, x * lack * me, z * lack * me, w.night); slide(f, -x * lack * (1 - me), -z * lack * (1 - me), w.night, BODY);
    if (!f.touched) { f.touched = true; say(w, "bump", { x: f.x, z: f.z, y: 1.2 }, { id: f.id }); if (!f.spared && ["idle", "walk", "search"].includes(f.state)) f.notice = 1; }
  }
  const up = w.foes.filter((f) => !f.spared && !["gone", "ending"].includes(f.state)); // nor stands inside another: the one further from her gives way, so two never jam a door
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) { const [a, b] = far(p, up[i]) < far(p, up[j]) ? [up[i], up[j]] : [up[j], up[i]], d = far(a, b), lack = TOUCH - d; if (lack <= 0) continue; const x = d > 0.01 ? (b.x - a.x) / d : 1, z = d > 0.01 ? (b.z - a.z) / d : 0; slide(b, x * lack * 0.6, z * lack * 0.6, w.night, BODY); }
  // Whoever has laid down the sword steps out of the way of one who has not: he hid the next blow, and they walked through each other.
  for (const c of w.foes) if (c.spared && c.state !== "gone") for (const f of up) { const d = far(c, f), lack = TOUCH - d; if (lack <= 0) continue; const x = d > 0.01 ? (c.x - f.x) / d : 1, z = d > 0.01 ? (c.z - f.z) / d : 0, x0 = c.x, z0 = c.z; slide(c, x * lack * 0.5 - z * 0.02, z * lack * 0.5 + x * 0.02, w.night, BODY); if (Math.hypot(c.x - x0, c.z - z0) < lack * 0.2) slide(f, -x * lack * 0.5, -z * lack * 0.5, w.night, BODY); }
  for (const f of w.foes) if (f.touched && far(p, f) > TOUCH + 0.4) f.touched = false;
}

// ---- the lantern ----
/** One press lights and raises it, another lowers it and puts it out. Whatever the right hand is asked to do comes first: the match goes out, and she strikes another when the hand is free. */
function lamp(w, input, dt) {
  const l = w.lamp, press = input.lamp && !w.was.lamp; w.was.lamp = !!input.lamp; l.t += dt;
  if (press && w.alive) { if (l.t > 1.2) { l.t = 0; say(w, "lampNo"); } return; } // all the light of that city is theirs
  if (press) { Object.assign(l, { on: !l.on, t: 0, struck: false, full: !l.on && !w.lesson.lamp }); if (!l.on) l.lit = false; say(w, l.on ? "lampUp" : "lampDown", null, { full: l.full }); }
  if (!l.on || l.lit) return;
  if (w.guard.up || w.dodge.t < tune.dodgeSafe || w.swing.t < SWING || w.hand.kind || w.hurt < 0.4) { Object.assign(l, { t: 0, struck: false, full: false }); return; }
  const at = lampTimes(l); if (!l.struck && l.t >= at.strike) { l.struck = true; say(w, "match", null, { full: l.full }); }
  if (l.t >= at.catch) { l.lit = true; w.lesson.lamp = 1; say(w, "lampLit", null, { full: l.full }); }
}

// ---- the body ----
function move(w, input, dt, depth) {
  const p = w.player, busy = w.hand.kind !== null, len = Math.hypot(input.mx, input.mz), k = len > 1 ? 1 / len : 1;
  if (!input.look || !busy) { p.yaw = input.yaw ?? p.yaw; p.pitch = input.pitch ?? p.pitch; }
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), mx = input.mx * k, mz = input.mz * k;
  let x = mx * c - mz * s, z = -mx * s - mz * c; // mz forward, mx right
  const wantsRun = input.run && len > 0.1 && mz > -0.2, runs = wantsRun && w.breath > 3 && !w.guard.up && !w.winded;
  if (w.breath <= 3) w.winded = true; else if (w.breath > 28) w.winded = false;
  let speed = tune.walk * (1 - tune.emberWeight * w.embers) * (1 - tune.waterSlow * clamp((depth - 0.12) / 0.9)) * (runs ? tune.run : 1) * (w.guard.up ? 0.55 : 1) * (busy ? 0 : 1) * (w.swing.t < SWING ? 0.6 : 1) * (w.lamp.lit || w.alive ? 1 : w.lamp.on ? 0.7 : 0.85);
  if (ground(p.x, p.z, w.night) > 0.02) speed *= 0.8;
  w.running = runs && !busy;
  w.dodge.t += dt; w.dodge.next -= dt;
  if (w.dodge.t < tune.dodgeSafe) { const v = (tune.dodgeFar / tune.dodgeSafe) * (1.6 - 1.2 * (w.dodge.t / tune.dodgeSafe)) * (1 - 0.35 * tune.waterSlow * clamp(depth)); x = w.dodge.x; z = w.dodge.z; speed = v; }
  const went = slide(p, x * speed * dt, z * speed * dt, w.night);
  p.vx = x * speed; p.vz = z * speed; p.y = ground(p.x, p.z, w.night);
  p.stride += went; if (p.stride > (w.running ? 1.5 : 1.05)) { p.stride = 0; say(w, w.running ? "run" : "step", p, { depth }); }
  if (w.running) w.breath -= tune.breathRun * dt; else if (!w.guard.up && w.dodge.t > 0.5 && w.swing.t > 0.5) w.breath += tune.breathBack * dt * (depth > 0.6 ? 0.75 : 1);
  w.breath = clamp(w.breath, 0, 100); w.hurt += dt;
  // How loud you are, in metres.
  w.noise = w.dodge.t < 0.3 || w.swing.t < 0.3 ? 8 : went < 0.002 ? 0 : w.running ? 12 : (depth > 0.35 ? 6 : 3.2) * (w.lamp.on ? 1 : 0.5); // in the dark she goes softly too
}

function spend(w, cost) { if (w.breath < cost) { say(w, "winded"); return false; } w.breath -= cost; return true; }

function fight(w, input, dt) {
  const p = w.player, was = w.was, g = w.guard, s = w.swing, d = w.dodge;
  g.since += dt; g.down += dt; s.t += dt; s.stun -= dt;
  const press = (k) => input[k] && !was[k], free = s.stun <= 0 && w.hand.kind === null;
  if (press("dodge") && d.next <= 0 && free && spend(w, tune.breathDodge)) {
    const len = Math.hypot(input.mx, input.mz), mx = len > 0.2 ? input.mx / len : 0, mz = len > 0.2 ? input.mz / len : -1, sn = Math.sin(p.yaw), c = Math.cos(p.yaw);
    Object.assign(d, { t: 0, x: mx * c - mz * sn, z: -mx * sn - mz * c, side: mx, next: 0.6 }); g.up = false; say(w, "dodge", p);
  }
  // A guard thrown up again and again is not a guard: it has to rest a moment before it can be good.
  const up = !!input.guard && !(s.want > 0 && !g.up && s.t < 0.5) && free && d.t > tune.dodgeSafe * 0.7 && s.t > 0.2;
  if (up && !g.up) { g.good = g.down > 0.3; g.since = 0; say(w, "guard", p); }
  if (!up && g.up) g.down = 0;
  g.up = up;
  // A cut asked for while the arm is busy comes as soon as it can; at somebody who is open it lowers the guard.
  const falls = w.foes.some((q) => q.state === "kneel" && !q.captain && q.t < 0.9 && far(p, q) < REACH + 0.5); // the tap that opened the coral does not kill him
  s.want = falls ? 0 : press("strike") ? 0.3 : (s.want ?? 0) - dt; const wide = s.want > 0 && g.up && g.since > 0.12 && w.foes.some((q) => exposed(q) && far(p, q) < REACH + 0.5 && facing(p, q) < 0.8); if (wide) { g.up = false; g.down = 0; }
  if (s.want > 0 && free && !g.up && s.t > SWING && d.t > 0.15 && spend(w, tune.breathStrike)) { s.want = 0; Object.assign(s, { t: 0, hit: false, side: -s.side }); say(w, "swing", p);
    s.at = w.foes.filter((q) => exposed(q) && far(p, q) < REACH + 1.5 && facing(p, q) < 0.8).sort((a, b) => far(p, a) - far(p, b))[0] ?? null; }
  if (s.at && s.t < SWING_HIT && far(p, s.at) > REACH - 0.5) { const away = far(p, s.at), by = Math.min(away - REACH + 0.5, 16 * dt); slide(p, ((s.at.x - p.x) / away) * by, ((s.at.z - p.z) / away) * by, w.night); } // she throws herself at an opening: a dodge carried her off
  if (!s.hit && s.t >= SWING_HIT) { s.hit = true; land(w); }
  Object.assign(was, { strike: !!input.strike, dodge: !!input.dodge });
}

/** Whether her guard, held as she looks now, covers that one. */
export const guards = (p, f) => facing(p, f) < 1.15;
const facing = (a, b) => Math.abs(turn(yawTo(a, b) - a.yaw));
function land(w) {
  const p = w.player, f = w.foes.find((q) => q.id === w.swing.sure && q.state === "kneel") ?? w.foes.filter((q) => !q.spared && !["gone", "ending", "spared"].includes(q.state) && far(p, q) < REACH && facing(p, q) < 0.75).sort((a, b) => (b.state !== "kneel") - (a.state !== "kneel") || facing(p, a) - facing(p, b))[0]; // while another stands, no cut falls on the one who kneels
  if (!f) {
    const calm = w.foes.find((q) => q.spared && !["gone", "ending"].includes(q.state) && far(p, q) < REACH && facing(p, q) < 0.75);
    if (calm) { w.swing.stun = 0.35; say(w, "clang", { x: calm.x - (calm.x - p.x) * 0.25, z: calm.z - (calm.z - p.z) * 0.25, y: 1.25 }, { peace: true }); } return;
  }
  w.swing.sure = null; const at = { x: f.x - (f.x - p.x) * 0.25, z: f.z - (f.z - p.z) * 0.25, y: 1.25 };
  if (f.state === "kneel" && f.t < 0.9) return;
  if (f.state === "kneel") { const mends = !f.risen && w.wounds > 0; go(f, "ending", 1.6); w.finished++; if (!f.risen) w.wounds = Math.max(0, w.wounds - 1); w.decisions++; say(w, "finish", at, { id: f.id, mends }); return; }
  if (exposed(f) || !hunting(f)) return crack(w, f, at);
  // Coral that is not open turns the blade.
  w.swing.stun = 0.35; w.breath = Math.max(0, w.breath - 8); say(w, "clang", at);
}
function crack(w, f, at) {
  f.breaks++; f.chain = 0; w.broken++; f.missed = false; w.turnOf = null; w.wait = 0.7;
  const need = Math.max(1, f.need - (w.give.forge && !f.captain && !f.teacher ? 1 : 0));
  say(w, "break", at, { id: f.id, breaks: f.breaks, need });
  if (f.breaks < need) { go(f, "rest", 1.1); f.push = 1; return; }
  if (f.captain && w.night !== "tower") { f.spared = true; w.captain = "met"; go(f, "spared", 5); say(w, "captainStops", f); return; }
  go(f, "kneel", f.captain ? 999 : tune.kneelSeconds); say(w, "kneel", f, { id: f.id });
  if (f.captain) finish(w, "won");
}

/** A blow arrives. What you did in the last third of a second decides. */
function arrive(w, f) {
  const p = w.player, d = far(p, f), heavy = f.kind === "heavy", at = { x: p.x + (f.x - p.x) * 0.35, z: p.z + (f.z - p.z) * 0.35, y: 1.35 };
  if (d > REACH + 0.25 || facing(f, p) > 0.9 || !sees(f, p, w.night)) { f.missed = heavy || d > REACH + 0.25; if (heavy && w.dodge.t < 1) w.lesson.dodge++; say(w, "whiff", f, { kind: f.kind }); return; }
  if (w.dodge.t < tune.dodgeSafe + tune.dodgeGrace) { f.missed = heavy; if (heavy) w.lesson.dodge++; say(w, "slip", at, { kind: f.kind }); return; }
  const g = w.guard, faces = guards(p, f);
  if (!heavy && g.up && faces) {
    if (g.good && g.since <= tune.parryWindow) { w.breath = Math.min(100, w.breath + 12); f.combo = 0; w.lesson.guard++;
      // On the tower one good guard is not enough: the more coral he loses, the longer he goes on before he opens, and the last of it cannot be guarded.
      const goesOn = f.captain && w.night === "tower" ? Math.min(2, f.breaks) : 0;
      if ((f.chain ?? 0) < goesOn) { f.chain = (f.chain ?? 0) + 1; f.kind = f.breaks >= 3 && f.chain === goesOn ? "heavy" : "light"; f.blow++; f.cued = false; say(w, "parry", at, { id: f.id, on: true }); go(f, "wind", (f.kind === "heavy" ? tune.windHeavy * 0.8 : tune.windLight * 0.85)); say(w, f.kind === "heavy" ? "windHeavy" : "windLight", { x: f.x, z: f.z, y: 1.6 }, { id: f.id }); return; }
      go(f, "open", tune.openSeconds * (f.teacher ? 1.5 : 1)); say(w, "parry", at, { id: f.id }); return; }
    if (w.breath >= tune.breathBlock) { w.breath -= tune.breathBlock; say(w, "block", at); return; }
    w.breath = 0; say(w, "guardBroken", at);
  }
  if (gentle(w, f)) { w.lesson.tries++; w.hand.kind = null; w.swing.stun = 0.25; slide(p, ((p.x - f.x) / (d || 1)) * 0.8, ((p.z - f.z) / (d || 1)) * 0.8, w.night); say(w, "shove", at, { kind: f.kind }); return; }
  if (w.hurt < 0.9) return;
  w.hurt = 0; w.wounds++; w.hand.kind = null; w.swing.stun = 0.25; w.hurtFrom = turn(yawTo(p, f) - p.yaw);
  slide(p, ((p.x - f.x) / (d || 1)) * 0.7, ((p.z - f.z) / (d || 1)) * 0.7, w.night);
  say(w, "wound", at, { kind: f.kind, unguardable: heavy && g.up });
  if (w.embers > 0 && w.night !== "tower") { w.embers--; w.spilt = (w.spilt ?? 0) + 1; say(w, "spill", { x: p.x, z: p.z, y: 0.2 }, { left: w.embers }); } // a wound knows where it hurts: one light falls in the water and goes out
  if (w.wounds >= w.maxWounds) finish(w, "fallen");
}

// ---- the hand: take, give back, spare, climb the rope ----
/** The rope answers from where a person sees it: a long step away and looking at it, or from under it. */
const ropeNear = (p, r, reach) => { const d = Math.hypot(p.x - r.x, p.z - r.z); return d < 1.5 || (d < reach && facing(p, r) < 0.9); };
export function handFor(w) {
  const p = w.player;
  const k = w.foes.find((f) => f.state === "kneel" && !f.captain && far(p, f) < 2.6 && facing(p, f) < 1.1);
  if (k) return { kind: "spare", id: k.id, need: 0.9 };
  if (w.night === "tower") return null;
  const h = homeAt(p.x, p.z);
  if (h && Math.hypot(p.x - h.hearth.x, p.z - h.hearth.z) < 3.9) {
    const q = w.homes[h.id];
    if (q.left > 0) return w.embers < LANTERN ? { kind: "take", id: h.id, need: tune.takeSeconds } : { kind: "full", id: h.id, need: 0 };
    if (w.night >= 5 && w.embers > 0 && ["taken", "cold"].includes(q.state)) return { kind: "give", id: h.id, need: tune.giveSeconds };
  }
  const r = ROPES[w.night];
  if (w.give.ropewalk && !w.sealed && ropeNear(p, r, 3.2)) return { kind: "rope", id: "rope", need: 1.6 };
  return null;
}
function spare(w, f) { f.spared = true; w.spared++; w.decisions++; go(f, "spared", 2.4); say(w, "spare", f, { id: f.id }); }
/** The first one on his knees is decided on a card, with time held still (main.js). What is chosen there is done here with the same hand. */
export function decide(w, id, kill) {
  const f = w.foes.find((q) => q.id === id); if (f?.state !== "kneel") return;
  w.events.length = 0; w.can = null; /* the choice is over: the words of it must not come back for a frame */ if (!kill) return spare(w, f);
  f.t = Math.max(f.t, 0.9); Object.assign(w.swing, { t: 0, hit: false, side: -w.swing.side, sure: id, at: null, stun: 0 }); w.guard.up = false; say(w, "swing", w.player);
}
function hands(w, input, dt) {
  const h = w.hand, can = handFor(w); w.can = can;
  const here = homeAt(w.player.x, w.player.z);
  if (here && !w.tales.includes(here.id)) { w.tales.push(here.id); say(w, "tale", here.hearth, { id: here.id }); }
  if (!input.hand) h.done = null; // one hold goes on taking from a bowl, but never runs into something else: that needs a new press
  if (!input.hand || !can || can.kind === "full" || (h.done && h.done !== can.kind) || w.swing.t < SWING || w.guard.up || w.dodge.t < tune.dodgeSafe) {
    if (input.hand && can?.kind === "full" && !w.was.full) say(w, "full");
    if (input.hand && !can && !w.was.short && w.night !== "tower" && !w.alive && HOMES.some((q) => w.homes[q.id]?.left > 0 && (here ? here.id === q.id : far(w.player, q.hearth) < 5.6 && facing(w.player, q.hearth) < 0.6))) say(w, "short"); if (input.hand && !can && !here && w.give.ropewalk && !w.sealed && !w.was.short && w.night !== "tower" && ropeNear(w.player, ROPES[w.night], 6)) say(w, "short", w.player, { id: "rope" }); if (input.hand && !can && !w.was.short && !w.alive && w.foes.some((f) => f.spared && f.state !== "gone" && far(w.player, f) < 2.8 && facing(w.player, f) < 0.7)) say(w, "his"); // the light he holds is not an ember to take
    w.was.short = !!input.hand && !can;
    w.was.full = !!input.hand && can?.kind === "full";
    if (h.kind) { h.kept = { kind: h.kind, id: h.id, t: h.t }; h.kind = null; h.t = 0; } else if (h.kept) { h.kept.t -= dt * 0.35; if (h.kept.t <= 0) h.kept = null; } return;
  }
  // A hand that let go too soon finds most of its work done.
  if (h.kind !== can.kind || h.id !== can.id) { const k = h.kept; Object.assign(h, { kind: can.kind, id: can.id, t: k && k.kind === can.kind && k.id === can.id ? k.t : 0, need: can.need, kept: null }); say(w, "reach"); }
  h.t += dt; if (h.t < h.need) return; h.done = can.kind; w.can = null; // done: nothing to offer until the next look
  const kind = h.kind, id = h.id; h.kind = null; h.t = 0;
  if (kind === "spare") return spare(w, w.foes.find((q) => q.id === id));
  if (kind === "rope") return finish(w, "rope");
  const q = w.homes[id], home = HOMES.find((x) => x.id === id), at = { ...home.hearth, y: 1 };
  w.decisions++;
  if (kind === "give") { w.embers--; w.given++; q.state = "given"; q.left = 0; say(w, "give", at, { id }); return; }
  w.embers++; w.taken++; q.left--; say(w, "take", at, { id });
  if (q.left <= 0) { q.state = "taken"; say(w, "dark", { ...home.door, y: 2 }, { id }); }
  // They know their own windows. Whoever is near comes to see.
  for (const f of w.foes) if (!f.spared && !hunting(f) && distance(f, home.door, w.night) < 24) { f.goal = { ...home.door }; go(f, "search", 9); }
  if (w.night === 3 && !w.captainAt && (w.taken >= 2 || w.stroke >= 5)) w.captainAt = w.time + 3;
}

// ---- the Drowned ----
/** The light calls them. When nothing has happened for a while somebody rises from the water, between you and the way out: sooner with a fuller lantern, much later with it down. */
function surface(w, dt) {
  if (w.night === "tower" || (w.night < 2 && (!learnt(w) || w.embers < 3 || w.risen))) return; // the first night only greed calls one, and only one
  const p = w.player, busy = w.hand.kind || w.foes.some((f) => hunting(f) || ["surface", "kneel", "search"].includes(f.state));
  if (busy) { w.calm = 0; return; }
  w.calm += dt * (w.lamp.lit ? 1 : 0.3);
  if (w.calm < tune.surfaceAfter + (w.beam ? tune.beamCalm : 0) - tune.surfaceEmber * w.embers || homeAt(p.x, p.z) || p.z > -14) return;
  w.calm = 0; const many = w.embers >= 5 ? 2 : 1;
  for (let k = 0; k < many; k++) rise(w, 11 + (w.risen % 3) * 1.5 + k * 2.5);
}
function rise(w, away) {
  const p = w.player, at = { x: p.x, z: p.z };
  for (let i = 0; i < away * 2; i++) { const d = toward(at, { x: 0, z: EXIT.z }, w.night); slide(at, d.x * 0.5, d.z * 0.5, w.night); }
  if (far(at, p) < 6) return;
  w.risen++;
  const f = foe({ id: `risen${w.night}${w.risen}`, risen: true, need: w.night > 3 ? 3 : 2, armour: w.risen % 3, x: at.x, z: at.z, yaw: yawTo(at, p), sunk: 1, at: [[at.x, at.z]] });
  go(f, "surface", 2.4); w.foes.push(f); say(w, "surfaces", { x: at.x, z: at.z, y: 0.2 }, { id: f.id });
}
function walkTo(w, f, goal, speed, dt, face = true) {
  const dir = toward(f, goal, w.night), slow = 1 - 0.25 * clamp(w.water - 0.3);
  slide(f, dir.x * speed * slow * dt, dir.z * speed * slow * dt, w.night, BODY);
  if (face) look(f, Math.atan2(-dir.x, -dir.z), 5 * dt);
  f.step += speed * slow * dt; if (f.step > 1.05) { f.step = 0; say(w, "foeStep", { x: f.x, z: f.z, y: 0 }, { id: f.id }); }
}
const look = (f, yaw, by) => { const d = turn(yaw - f.yaw); f.yaw += clamp(d, -by, by); };

function senses(w, f, dt) {
  const p = w.player, d = far(p, f), clearly = d < sight(w) && sees(f, p, w.night) && (d < 3 || facing(f, p) < 1.25);
  const heard = d < w.noise && (d < 4 || distance(f, p, w.night) < w.noise * 1.3);
  if (clearly || heard) { f.goal = { x: p.x, z: p.z }; f.lost = 0; } else f.lost += dt;
  f.notice = clamp(f.notice + (clearly ? dt * (2.4 - (1.6 * d) / Math.max(1, sight(w))) : heard ? dt * 1.2 : -dt * 0.4), 0, 1);
  return clearly;
}

function think(w, f, dt) {
  f.t += dt;
  const p = w.player, d = far(p, f), tower = w.night === "tower";
  switch (f.state) {
    case "gone": return;
    case "wait": // night 1: he lets you look at him, and comes when you are in the street
      if (d < 26) look(f, yawTo(f, p), 1.5 * dt);
      if ((w.lamp.lit || w.time > 45) && (w.time > 11 || d < 14) && !homeAt(p.x, p.z) && p.z < -6 && w.time < STROKES * tune.strokeSeconds * 0.6) { f.notice = 1; go(f, "come"); w.decisions++; say(w, "noticed", f, { id: f.id }); } return;
    case "surface": f.sunk = 1 - clamp(f.t / f.length); look(f, yawTo(f, p), 3 * dt); if (f.t > f.length) { f.sunk = 0; f.notice = 1; go(f, "come"); } return;
    case "spared":
      if (f.captain && f.t > f.length) go(f, "gone");
      if (f.teacher && f.t > 1.2) { const to = { x: f.at[0][0], z: f.at[0][1] }; f.leaves = far(f, to) > 1; if (f.leaves) { walkTo(w, f, to, tune.foeWalk * 1.15, dt); return; } } // he goes and stands by a lit door
      if (d < 9) look(f, yawTo(f, p), 1.2 * dt);
      if (f.before && !f.passed && d < 7 && inView(p, f) && sees(f, p, w.night)) { const right = turn(yawTo(p, f) - p.yaw) <= 0 ? 1 : -1; f.passed = true; f.aside = 0; f.off = { x: Math.cos(p.yaw) * right, z: -Math.sin(p.yaw) * right }; say(w, "passes", f, { id: f.id }); } // spared on an earlier night: he makes way, and is seen to
      if (f.passed && f.aside < 1.1) { f.aside += dt; slide(f, f.off.x * dt, f.off.z * dt, w.night, BODY); } return;
    case "ending": if (f.t > f.length + 3) go(f, "gone"); return;
    case "kneel": if (f.t > f.length) { f.breaks = Math.max(0, f.breaks - 1); go(f, "rest", 0.8); say(w, "rises", f); } return;
    case "open": if (f.t > f.length) go(f, "circle", 0.5); return;
    default:
  }
  if (["idle", "walk", "search"].includes(f.state)) {
    senses(w, f, dt);
    if (f.notice >= 1) { go(f, "come"); f.lost = 0; w.decisions++; say(w, "noticed", f, { id: f.id }); return; }
    if (f.notice > 0.35 && f.state !== "search" && f.goal) { go(f, "search", 6); say(w, "stirs", f); }
    if (f.state === "search") { if (!f.goal || far(f, f.goal) < 1.2) look(f, f.yaw + 1, 0.9 * dt); else walkTo(w, f, f.goal, tune.foeWalk * 1.35, dt); if (f.t > f.length) { f.goal = null; go(f, "walk"); } return; }
    const post = f.at[f.leg % f.at.length], to = { x: post[0], z: post[1] };
    if (f.state === "idle") { if (f.t > f.length) { f.leg++; go(f, "walk"); } return; }
    if (far(f, to) < 0.8) { go(f, "idle", 3 + ((f.leg * 7 + f.id.length) % 4)); return; }
    walkTo(w, f, to, tune.foeWalk, dt); return;
  }
  if (f.teacher) {
    f.lost = 0; f.notice = 1; f.goal = { x: p.x, z: p.z };
    if (learnt(w) && ["come", "circle"].includes(f.state)) { f.spared = true; w.turnOf = null; go(f, "spared", 5); say(w, "yields", f, { id: f.id }); return; }
    const home = homeAt(p.x, p.z);
    if (home && ["come", "circle"].includes(f.state) && far(f, home.door) < 5.5) { // he waits outside, clear of the door
      look(f, yawTo(f, home.door), 4 * dt); if (far(f, home.door) < 4) slide(f, home.out.x * 1.6 * dt, home.out.z * 1.6 * dt, w.night, BODY); if (w.turnOf === f.id) w.turnOf = null; return;
    }
  } else senses(w, f, dt);
  const hot = f.teacher ? 0 : Math.min(1.25, w.hard + tune.emberFury * w.embers), mine = w.turnOf === f.id;
  switch (f.state) {
    case "come": {
      if (f.lost > 4 && !tower) { f.notice = 0.3; if (mine) w.turnOf = null; go(f, "search", 7); say(w, "lost", f); return; }
      const others = w.foes.some((q) => q !== f && ["wind", "blow", "circle", "rest"].includes(q.state)), stop = others && !mine ? STEP_BACK : STAND;
      if (d < stop + 0.15) { go(f, "circle", 0.35 + (f.leg++ % 3) * 0.25 * (1.4 - hot)); return; }
      walkTo(w, f, f.lost > 0.6 && f.goal ? f.goal : p, tune.foeHunt * (d < 5 ? 0.72 : 1) * (0.94 + 0.1 * hot), dt); return;
    }
    case "circle": {
      look(f, yawTo(f, p), 4 * dt); w.wait -= dt / Math.max(1, w.foes.filter((q) => q.state === "circle").length);
      const free = !w.turnOf || !w.foes.some((q) => q.id === w.turnOf && (["wind", "blow", "circle"].includes(q.state) || (q.state === "come" && far(p, q) < d + 0.2))); // one who cannot get past loses the turn
      const shown = inView(p, f), better = !shown && w.foes.some((q) => q !== f && q.state === "circle" && inView(p, q));
      if (better && w.turnOf === f.id) w.turnOf = null; else if (free && !better && w.wait <= 0) w.turnOf = f.id; // whoever she is looking at goes first
      const near = w.turnOf === f.id ? STAND : STEP_BACK;
      if (d > near + 0.9) { go(f, "come"); return; }
      if (w.turnOf === f.id && (d > STAND + 0.45 || !sees(f, p, w.night))) { walkTo(w, f, p, tune.foeWalk * 1.2, dt, false); return; } // round the door, not into its frame
      const side = f.id.length % 2 ? 1 : -1, a = yawTo(f, p), push = clamp((d - near) * 2, -1, 1); // forward is (−sin, −cos)
      slide(f, (-Math.sin(a) * push + Math.cos(a) * side * 0.35) * dt * 1.2, (-Math.cos(a) * push - Math.sin(a) * side * 0.35) * dt * 1.2, w.night);
      if (tower && w.time < 2.6) return; // she has just stopped listening: a breath before the first blow
      if (f.t > f.length && (f.seen > GLIMPSE || f.told > tune.behindWait) && w.turnOf === f.id && d < STAND + 0.6 && sees(f, p, w.night)) {
        // Never two heavies running, and the first blow of anybody is a light one: that is how it is learned.
        const heavy = gentle(w, f) ? w.lesson.guard >= LEARNT.guard : f.blow > 0 && f.kind !== "heavy" && pick(w, f) < tune.heavyChance + 0.1 * hot;
        f.kind = heavy ? "heavy" : "light"; f.blow++; f.missed = false; f.cued = false;
        go(f, "wind", (heavy ? tune.windHeavy : tune.windLight) * (1 - 0.16 * hot) * (0.88 + 0.36 * pick(w, { ...f, blow: f.blow + 50 })) * (shown ? 1 : 1.35)); say(w, heavy ? "windHeavy" : "windLight", { x: f.x, z: f.z, y: 1.6 }, { id: f.id });
      } return;
    }
    case "wind":
      look(f, yawTo(f, p), (f.t < f.length * 0.8 ? 3 : 0.6) * dt);
      if (d > STAND + 0.1 && f.t > f.length * 0.5) slide(f, -Math.sin(f.yaw) * 1.5 * dt, -Math.cos(f.yaw) * 1.5 * dt, w.night);
      if (!f.cued && f.t > f.length + IMPACT - tune.signSeconds) { f.cued = true; say(w, "now", { x: f.x, z: f.z, y: 1.7 }, { kind: f.kind, id: f.id }); }
      if (f.t >= f.length) { go(f, "blow", BLOW[f.kind]); say(w, "blow", { x: f.x, z: f.z, y: 1.3 }, { kind: f.kind }); } return;
    case "blow":
      if (!f.hit && f.t >= IMPACT) { f.hit = true; arrive(w, f); if (f.state !== "blow") return; }
      if (f.t >= f.length) {
        if (f.kind === "light" && !f.missed && !gentle(w, f) && hot > 0.3 && f.combo < (hot > 0.6 ? 2 : 1) && pick(w, f) < 0.45 && d < REACH) { f.combo++; f.blow++; f.cued = false; go(f, "wind", tune.windLight * (0.72 + 0.14 * pick(w, { ...f, blow: f.blow + 50 })) * (inView(p, f) ? 1 : 1.35)); say(w, "windLight", { x: f.x, z: f.z, y: 1.6 }, { id: f.id }); return; }
        f.combo = 0; go(f, "rest", f.missed ? 1.7 : 0.75); w.turnOf = null; w.wait = 0.25;
      } return;
    case "rest": {
      if (f.push > 0) { f.push -= dt * 2; slide(f, Math.sin(f.yaw) * 2 * dt, Math.cos(f.yaw) * 2 * dt, w.night); }
      if (f.t > f.length) { f.missed = false; go(f, d < STEP_BACK ? "circle" : "come", 0.45 + 0.4 * (1 - hot)); } return;
    }
    default:
  }
}
// Its own small chance, from its name and how many blows it has given: the same fight can be replayed exactly.
function pick(w, f) { let h = 2166136261; for (const c of `${w.seed ?? 1}${f.id}${f.blow}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }

/** Night 3: the Captain comes for you, once. */
export function captainComes(w) {
  if (w.night !== 3 || w.captain || !w.captainAt || w.time < w.captainAt) return false;
  const p = w.player, spots = [[12, -63.5], [0, -70], [40, -72.5], [0, -40], [-20, -70]].map(([x, z]) => ({ x, z })).filter((q) => far(p, q) > 11 && far(p, q) < 45).sort((a, b) => distance(p, a, 3) - distance(p, b, 3));
  if (!spots.length) return false;
  w.captain = "comes"; const f = foe({ id: "nil", captain: true, need: 3, ...spots[0], state: "come", at: [[spots[0].x, spots[0].z]] }); f.goal = { x: p.x, z: p.z }; f.lost = -12; w.foes.push(f); say(w, "captain", f); return true;
}
