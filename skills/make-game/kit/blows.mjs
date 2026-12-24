// Is there time to answer a danger? Plays each one at real speed on the real graphics card with nothing pressed, and measures from the
// first drawn frame of its sign to the last moment an answer still saves you. Under 0.4 s is red: a person cannot.
//   node <this skill>/kit/blows.mjs [pc side phone] [--only name]      from the game's folder; the sheets go to design/blows/
//
// The game says its dangers in dev/checks.js:
//   export const threats = () => [{
//     name: "heavy blow",
//     start() {},         // you stand where it will come, and it is about to begin
//     sign: () => true,   // the sign is in the picture NOW, from its first frame to its last: ask what is drawn (visible, on the screen), not the rules
//     answer: () => true, // an answer pressed now would still save you
//     landed: () => true, // it struck
//   }];
// The numbers believe `sign`. The sheet does not: look at it, and see the sign with your own eyes in the picture that says so.
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { SCREENS, sheet, stage } from "./stage.mjs";

const ENOUGH = 0.4, PATIENCE = 12; // seconds
const { values: { only }, positionals } = parseArgs({ allowPositionals: true, options: { only: { type: "string" } } });
const screens = positionals.length ? positionals : ["pc"];
for (const s of screens) if (!SCREENS[s]) throw new Error(`${s}? One of ${Object.keys(SCREENS).join(", ")}`);
const out = resolve("design/blows");
mkdirSync(out, { recursive: true });

/** Runs in the page: the moment of each thing, in ms of the wall clock, as the frames of the film are. */
const watch = async ({ name, patience }) => {
  const t = (await window.__checks.threats()).find((x) => x.name === name), at = {}, wall = () => performance.timeOrigin + performance.now();
  await t.start();
  const from = wall();
  let frames = 0, shown = false;
  await new Promise((done) => {
    const look = () => {
      const now = wall();
      frames += 1;
      // The sign of the blow that lands: one that missed before it had another.
      const sign = Boolean(t.sign());
      if (sign && !shown) { at.sign = now; delete at.last; }
      shown = sign;
      if (at.sign !== undefined && t.answer()) at.last = now;
      if (t.landed()) at.lands = now;
      if (at.lands !== undefined || now - from > patience * 1000) return done();
      return requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const fps = frames / ((wall() - from) / 1000);
  await new Promise((ok) => setTimeout(ok, 350)); // the film sees it land
  return { from, at, fps };
};

const game = await stage(["threats"]);
let bad = 0, seen = 0;
try {
  const first = await game.open(screens[0]);
  const names = (await first.page.evaluate(async () => (await window.__checks.threats()).map((t) => t.name))).filter((n) => !only || n === only);
  await first.context.close();
  for (const screen of screens) for (const name of names) {
    // A page of its own: nothing of the one before is left, and no other is drawing at the same time.
    const { page, context, errors } = await game.open(screen), film = [];
    const cdp = await context.newCDPSession(page);
    cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { film.push({ data, at: metadata.timestamp * 1000 }); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 70, maxWidth: 900, maxHeight: 900 });
    const { at, fps } = await page.evaluate(watch, { name, patience: PATIENCE });
    await cdp.send("Page.stopScreencast");
    const s = (a, b) => (at[a] === undefined || at[b] === undefined ? null : (at[b] - at[a]) / 1000), time = s("sign", "last") ?? 0;
    const why = at.lands === undefined ? `IT NEVER STRUCK in ${PATIENCE} s: start() does not bring it` : at.sign === undefined ? "NO SIGN" : at.last === undefined ? "THE SIGN COMES WHEN IT IS TOO LATE" : time < ENOUGH ? "TOO SHORT" : fps < 30 ? "too few frames a second to believe it: run it alone" : "";
    seen += 1;
    if (why) bad += 1;
    console.log(`${why ? "RED " : "ok  "} ${screen.padEnd(5)} ${name.padEnd(22)} sign to last moment ${time.toFixed(2)} s   sign to blow ${(s("sign", "lands") ?? 0).toFixed(2)} s   ${fps.toFixed(0)} fps${why ? `   ${why}` : ""}`);
    if (at.lands !== undefined && film.length) {
      const zero = at.sign ?? at.lands, near = (t) => film.reduce((a, b) => (Math.abs(b.at - t) < Math.abs(a.at - t) ? b : a));
      const before = film.findLast((f) => f.at < zero - 20) ?? film[0], after = film.find((f) => f.at >= zero + 70) ?? film.at(-1);
      const marks = [[before, "before the sign"], [after, "the SIGN is in this one"], ...(at.last === undefined ? [] : [[near(at.last), "last moment to answer"]]), [near(at.lands), "it strikes"]];
      const steps = Array.from({ length: 8 }, (_, i) => [near(zero + ((at.lands - zero) * i) / 7), "on the way"]);
      const file = join(out, `${screen}-${name.replace(/[^\p{L}\p{N}]+/gu, "-")}.png`);
      await sheet(page, [...marks, ...steps].map(([f, says]) => ({ data: f.data, type: "jpeg", says: `${says} · ${((f.at - zero) / 1000).toFixed(2)} s` })), file, screen === "phone" ? 205 : 418);
      console.log(`     ${file}`);
    }
    for (const e of errors) console.log(`     ! ${e}`);
    await context.close();
  }
} finally { await game.close(); }
if (!seen) console.error("no danger with that name");
console.log("Time enough is not the same as understood: a stranger says in its own words how it knew when (playtest.md).");
process.exitCode = bad || !seen ? 1 : 0;
