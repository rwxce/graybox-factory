// What the checks on this computer leave out, and that two of them never run at once.
import { expect, test } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { ownTest, published, unpublished } from "../scripts/games.mjs";
import { plan } from "../scripts/ci.mjs";
import { tryLock, unlock } from "../scripts/ci-local.mjs";

test("a change runs what it can break, and a path nobody knows runs everything", () => {
  const all = plan(["something/new.js"]);
  expect(all.specs).toContain("playtest");
  expect(all).toMatchObject({ template: true, sim: true, brisa: true, games: unpublished() });
  for (const f of ["package.json", "pnpm-lock.yaml", "playwright.config.js", "site/home.js", "demo/src/main.js", "games/a-new-game/src/main.ts"]) expect(plan([f]), f).toEqual(all);

  expect(plan(["games/loaded/src/main.ts"])).toMatchObject({ specs: expect.arrayContaining(["home", "loaded"]), template: false, sim: false });
  expect(plan(["games/loaded/src/main.ts"]).specs).not.toContain("playtest");
  for (const f of ["games/loaded/dev/look.mjs", "scripts/film.mjs"]) expect(plan([f]).specs, f).toContain("quiet"); // it may open a browser without quiet.mjs
  expect(plan(["scripts/film-seven-eyes.mjs", "games/open-channel/art/icon-source.png"]).specs).toEqual(expect.arrayContaining(["home", "open-channel", "seven-eyes"]));
  expect(plan(["games/brisa/src/x.ts"]).brisa).toBe(true);
  expect(plan(["games/loaded/GAME.md", "games/loaded/design/look/score.json", "CLAUDE.md"])).toEqual({ specs: [], template: false, sim: false, brisa: false, games: [], own: [] });
  // A game that changes plays its own playtest too, also when another change asks for everything.
  expect(plan(["games/seven-days-owed/src/view.ts"]).own).toEqual(["seven-days-owed"]);
  expect(plan(["games/loaded/tools/play.mjs", "something/new.js"])).toEqual({ ...all, own: ["loaded"] });
  expect(plan(["everything"]).own).toEqual(published().filter(ownTest));
  // Its card and its film, which has another name.
  for (const f of ["site/cards/loaded.json", "site/public/games/dice.mp4"]) expect(plan([f]).specs, f).toEqual(["games", "home", "loaded"]);
  expect(plan(["site/cards/a-new-game.json"])).toEqual(all);
  const template = plan(["skills/make-game/template/src/touch.js"]);
  expect(template.template).toBe(true);
  expect(template.specs).toEqual(expect.arrayContaining(["controls-kit", "tune", "control-panel"]));
  expect(plan(["skills/make-game/controls.md"]).specs).toContain("home"); // the page lists the skills
  expect(plan(["games/loaded/GAME.md", "demo/src/main.js"])).toEqual(all);
});

test("one local CI at a time, and a dead one does not block the next", ({}, info) => {
  const file = info.outputPath("ci.lock"), other = process.ppid;
  expect(tryLock(file, other)).toBe(true);
  expect(tryLock(file)).toBe(false);
  unlock(file); // not mine
  expect(existsSync(file)).toBe(true);
  unlock(file, other);
  expect(tryLock(file)).toBe(true);
  unlock(file);
  const dead = spawnSync(process.execPath, ["-e", ""]).pid;
  writeFileSync(file, String(dead));
  expect(tryLock(file)).toBe(true);
});
