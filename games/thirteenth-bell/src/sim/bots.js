// Players made of code. They press the same input as a person and see only what a person could: a pose, a sound, a window.
import { tune } from "../tuning.js";
import { EXIT, HOMES, ROPES, distance, homeAt, sees, toward } from "./map.js";
import { STROKES, exposed, hunting, yawTo } from "./world.js";

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * reads: how well blows are read: 1 always in time, 0 presses by chance. slip: seconds of error either way. dither: seconds lost before each choice.
 * greed: embers wanted before going home. margin: seconds kept in hand for the way back. covers: lowers the lantern when somebody is near who has not seen her. dark: never lights it.
 * sees(w, foe): whether this player knows of somebody. Without it, it knows of everybody near, picture or not.
 * spares, runsAway: as they say. fights: false never strikes nor guards.
 */
export function bot({ reads = 0.9, slip = 0.09, greed = 3, margin = 45, covers = true, spares = true, fights = true, dark = false, react = 0.22, maxDeep = Infinity, dither = 2.2, sees: eyes = null } = {}, rnd = Math.random) {
  let plan = null, blowKey = "", answer = null, turnSpeed = 5.2, still = 0, giveUp = new Set(), yaw = 0, idle = 0, low = false, since = 0;
  const out = { mx: 0, mz: 0, yaw: 0, pitch: 0, run: false, strike: false, guard: false, dodge: false, hand: false, lamp: false };
  return function decide(w, dt) {
    const p = w.player; Object.assign(out, { mx: 0, mz: 0, strike: false, dodge: false, guard: false, hand: false, run: false, lamp: false }); since += dt;
    if (w.lamp.on === (low || dark) && since > 1) { since = 0; out.lamp = true; } if (w.seen) low = false;
    if (!w.time || w.time <= dt * 1.5) { yaw = p.yaw; plan = null; blowKey = ""; answer = null; still = 0; giveUp = new Set(); low = false; since = 0.4; }
    const aim = (to) => { const d = turn(to - yaw); yaw += Math.max(-turnSpeed * dt, Math.min(turnSpeed * dt, d)); out.yaw = yaw; return Math.abs(d); };
    const walk = (goal, run) => { const dir = toward(p, goal, w.night), a = Math.atan2(-dir.x, -dir.z); aim(a); const r = turn(a - yaw); out.mz = Math.cos(r); out.mx = -Math.sin(r); out.run = run && w.breath > 25; };
    out.yaw = yaw;
    const near = w.foes.filter((f) => (hunting(f) || f.state === "kneel") && (!eyes || eyes(w, f))).sort((a, b) => far(p, a) - far(p, b)), f = near.find((q) => w.turnOf === q.id && ["wind", "blow"].includes(q.state)) ?? near[0], tower = w.night === "tower";
    const left = STROKES * tune.strokeSeconds - w.time, speed = tune.walk * (1 - tune.emberWeight * w.embers) * 0.82, rope = w.give.ropewalk && !w.sealed ? ROPES[w.night] : null;
    const steps = { x: 0, z: EXIT.z + 1 }, exit = tower ? null : rope && distance(p, rope, w.night) < distance(p, steps, w.night) ? rope : steps, wayBack = tower ? 0 : distance(p, exit, w.night) / speed;
    const hurry = !tower && left < wayBack + margin * 0.5;
    if (f && far(p, f) < 6 && (tower || sees(p, f, w.night)) && fights && !(f.teacher && homeAt(p.x, p.z)) && !(hurry && far(p, f) > 3.2)) {
      const off = aim(yawTo(p, f)), d = far(p, f);
      if (f.state === "kneel") {
        if (spares && w.wounds < 2) { if (d > 2) { out.mz = 1; } else out.hand = true; } else { if (d > 2) out.mz = 1; else out.strike = f.t > 1 && off < 0.4 && w.swing.t > 0.4; }
        return out;
      }
      if (["wind", "blow"].includes(f.state)) {
        const key = `${f.id}${f.blow}`;
        if (key !== blowKey) { blowKey = key; const knows = rnd() < reads * (w.lamp.lit ? 1 : 0.6); /* a blow is badly read in the dark */ answer = { kind: knows ? f.kind : rnd() < 0.5 ? "light" : "heavy", at: knows ? (f.kind === "heavy" ? -0.24 : -0.27) + (rnd() * 2 - 1) * slip : -rnd() * f.length, done: false }; }
        const land = f.state === "wind" ? f.t - f.length : f.t;
        if (f.state === "wind" && f.t < react) return out;
        if (answer.kind === "light") out.guard = land >= answer.at && f.state !== "rest";
        else if (!answer.done && land >= answer.at) { out.dodge = true; out.mx = rnd() < 0.5 ? 1 : -1; answer.done = true; }
        return out;
      }
      if (exposed(f) && d < 2.85 && off < 0.5 && f.t > react * 0.8) { out.strike = w.swing.t > 0.45; return out; }
      if (exposed(f) && d >= 2.7) out.mz = 1; else if (d < 1.8) out.mz = -1;
      return out;
    }
    if (tower) { if (f) { aim(yawTo(p, f)); out.mz = far(p, f) > 2.7 ? 1 : 0; } return out; }
    // Is it time to go?
    if (!plan || plan.kind !== "home") {
      if (w.embers >= greed || left < wayBack + margin || w.embers >= 5) plan = { kind: "home" };
      else if (!plan || w.homes[plan.id].left <= 0) {
        const open = HOMES.filter((h) => h.night <= w.night && w.homes[h.id].left > 0 && !giveUp.has(h.id) && distance({ x: 0, z: 0 }, h.hearth, w.night) < maxDeep);
        const cost = (h) => (distance(p, h.hearth, w.night) + distance(h.hearth, exit, w.night) * 0.6) / Math.min(h.embers, 5 - w.embers) + rnd() * 6;
        const best = open.map((h) => [cost(h), h]).sort((a, b) => a[0] - b[0])[0]?.[1];
        still = dither * (0.5 + rnd()); // a person stops, looks round and chooses
        plan = best ? { kind: "take", id: best.id, home: best } : { kind: "home" };
      }
    }
    const danger = w.foes.some((q) => !q.spared && !hunting(q) && q.state !== "gone" && far(p, q) < 17 && far(p, q) > 3);
    low = covers && danger && !hurry && !w.seen;
    if (still > 0 && !w.seen && !hurry) { still -= dt; yaw += Math.sin(still * 4) * 1.1 * dt; return out; }
    if (plan.kind === "home") {
      if (exit === rope && far(p, rope) < 1.2) { out.hand = true; return out; }
      walk(exit, hurry || w.seen); return out;
    }
    const h = plan.home; if (Math.hypot(p.x - h.hearth.x, p.z - h.hearth.z) < 1.5) { out.hand = true; aim(yawTo(p, h.hearth)); idle += dt; if (idle > 20) { giveUp.add(h.id); plan = null; idle = 0; } return out; }
    idle = 0; walk(h.hearth, w.seen && !fights); return out;
  };
}
