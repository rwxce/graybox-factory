// The rules of the little game in "Fun is a dial you can turn": a runner that jumps by itself.
// No drawing and no page in here, so the search below can play hundreds of laps in a blink.
export const RANGE = { speed: [3, 14], jump: [4, 18], gravity: [10, 60] };
// [from, to, height] in metres; what no block covers is a hole.
export const GROUND = [[0, 13, 0], [16, 23, 0], [23, 24.2, 1.2], [24.2, 31.5, 0], [36.5, 43, 1.2], [43, 56, 0]];
export const SPIKES = [[21.5, 26.5, 3.5]]; // hanging: anything above this height is caught
export const LENGTH = 56;
export const SIZE = 0.9;

export const heightAt = (x) => GROUND.find(([a, b]) => x >= a && x < b)?.[2] ?? -Infinity;
export const start = () => ({ x: 2, y: 0, vy: 0, grounded: true, over: "" });

export function step(s, { speed, jump, gravity }, dt) {
  if (s.over) return s;
  const front = s.x + SIZE / 2;
  // It jumps when the ground changes just ahead, the way a player would.
  const here = heightAt(front), ahead = heightAt(front + 0.25 + speed * 0.06);
  if (s.grounded && (ahead > here || (ahead === -Infinity && here > ahead))) {
    s.vy = jump;
    s.grounded = false;
  }
  s.x += speed * dt;
  if (!s.grounded) {
    s.vy -= gravity * dt;
    s.y += s.vy * dt;
  }
  const under = Math.max(heightAt(s.x - SIZE / 2), heightAt(s.x + SIZE / 2));
  if (s.grounded && under < s.y) s.grounded = false;
  if (s.y < under) {
    // Landing from above, or running into the side of a block?
    if (under - s.y > 0.35) s.over = "hit";
    else Object.assign(s, { y: under, vy: 0, grounded: true });
  }
  if (s.y < -1.2) s.over = "fall";
  if (SPIKES.some(([a, b, h]) => s.x > a && s.x < b && s.y + SIZE > h)) s.over = "spikes";
  if (s.x > LENGTH - 3) s.over = "clean";
  return s;
}

/** How much of the course these numbers clear, from 0 to 1. */
export function lap(tuning) {
  const s = start();
  for (let t = 0; t < 40 && !s.over; t += 1 / 120) step(s, tuning, 1 / 120);
  return s.over === "clean" ? 1 : Math.min(0.99, s.x / LENGTH);
}

/** Play, keep the best numbers so far, nudge them, play again. Yields every try. */
export function* search(from, random = Math.random) {
  let best = { tuning: from, score: lap(from) };
  for (let n = 1; n <= 400; n++) {
    // Mostly small nudges; sometimes a fresh guess, so it cannot get stuck.
    const fresh = random() < 0.25;
    const tuning = Object.fromEntries(Object.entries(RANGE).map(([key, [lo, hi]]) => {
      const value = fresh ? lo + random() * (hi - lo) : best.tuning[key] + (random() - 0.5) * (hi - lo) * 0.45;
      return [key, Math.round(Math.min(hi, Math.max(lo, value)) * 10) / 10];
    }));
    const score = lap(tuning);
    if (score >= best.score) best = { tuning, score };
    yield { n, tuning, score };
    if (score === 1) return;
  }
}
