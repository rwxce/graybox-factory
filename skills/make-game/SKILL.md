---
name: make-game
description: Build a browser game with the user, the way studios do. A lead agent plans a roadmap and hands tasks to parallel workers and fresh-eyed critics. Grey boxes first, fun before pretty, the look decided up front with one style picture drawn by Codex CLI, every event answered with sound and effects, an AI that playtests every build with Playwright, a look gate scored on the real GPU, then free art scaled to fit, Blender MCP for missing models, and clips filmed by the playtest. Use when the user wants to make, prototype or polish a game ("make me a game where…", "build the game in this PDF", "turn my grey boxes into real art", "playtest my game", "record a clip of my game"). Also covers the Godot route (Jolt physics, navmesh enemies, Terrain3D worlds, Voxel Tools destructible ground, Effekseer effects, headless GDScript playtests) and the Unreal Engine route through Unreal's built-in MCP server.
---

# make-game

The user decides what the game is and how it looks at the start. Then you build it on your own, in small steps that each have to pass a gate, until it is ready for them to play. Code is the rules; art comes later. Your edges are the AI playtest and the team: you never hand over a build you have not played, and you never do alone what a worker can do in parallel.

## Ground rules

- **Grey boxes until it works.** No models, textures or post-processing before the grey-box version reaches its goal (`auto.md`), or before the user says it is fun if you are going step by step.
- **Every step ends with a playtest.** Run `npm run playtest`; it builds from scratch, plays the game through `window.__game`, and saves screenshots and a video under `test-results/`. A red playtest is fixed before anything else.
- **The game exposes `window.__game`.** At least `state` (plain numbers and booleans: score, lives, timers, won/over) and `setInput(partial)`, which drives the same input the keyboard and touch controls drive. Tests and clips use only this, never pixel guessing.
- **Numbers someone may adjust go in the control panel.** Add each one to `src/tuning.json` as you write it, not later. The rule for what goes in is in `panel.md`; the playtest checks it.
- **Pin exact versions** and prefer releases at least 7 days old. The template's versions are already pinned.
- **Never serve a stale build to a test.** The Playwright config builds and starts its own server (`reuseExistingServer: false`). If a test result does not change after a fix, check for an old server on the port before you debug the game.
- **Lead a team** whenever your tool can start other agents: read `team.md`. You plan, write the contracts, hand out tasks, judge with critics and merge.
- **Working is not finished.** A build is ready only when it passes the feel gate (`feel.md`) and the look gate (`look.md`) as well as the playtest. Sound, effects, the look and a real start screen (`menus.md`) are part of every game, not extras. Generated assets and cinematics are extras: only when the user asks (`generate.md`, `game-cinematics`).
- **Controls start from the code that works** (`controls.md`): the mouse, the thumbs and the choices are where players find most faults.
- **Pictures from Codex are planned, never improvised.** Load the sibling skill `plan-codex-art` before the first one and before repeating any; its script makes the calls. They spend the user's quota.
- **When the user reports a fault**, load the sibling skill `fix-reported-bug` before the first edit. Never say "fixed" for something you did not see fail.
- **Auto mode is the default** once the user says yes to `GAME.md`: read `auto.md`. If they ask to go step by step, end each step with a screenshot, what changed, the playtest result and the question for the next one, and wait.

## Step 1. The creative phase

Read `intake.md` and follow it. There are two ways in, and both end in the same one-page `GAME.md`:

- **Simple**: the user has an idea. Ask what it is about, the world, what makes it fun and so on, one question at a time, with examples.
- **Detailed**: the user has a sheet (a PDF or Markdown from a game factory, with drawings). Read it all, then ask only about what is missing or undecided.

Before you show the page, load the sibling skill `genre-research`: find the hits of the same kind, what the player does in them every 10 to 60 seconds, and check our design against them. A game with mood but no decision, rule or way to lose is boring however good it looks; this step is not optional.

Then decide the look with `look.md`, part 1: three target shots, one style picture (drawn through the sibling skill `plan-codex-art`), the palette, the light and the effects. A game whose look was never decided looks like a pile of assets; this step is not optional either. Research and the picture run as parallel workers (`team.md`).

Show the page and the picture and get a clear yes before you build anything. Then read `auto.md` and `team.md`: write the roadmap, and from here on you build without check-ins.

## Step 2. Grey boxes

1. Copy `template/` from this skill into an empty folder (ask for the folder if it is not obvious) and run `npm install`, then `npx playwright install chromium webkit` once.
2. Replace the coin demo in `src/main.js` with the user's rules, using only boxes, spheres and capsules in greys. Physics with Rapier when things collide, fall or get pushed; plain math when they don't.
3. Rewrite `tests/playtest.spec.js` so an AI player does what a real player would: reach the goal, lose on purpose, hit the edge cases in `GAME.md`. Assert on `window.__game.state`.
4. Run `npm run playtest` and look at the screenshot yourself.

5. Keep the template's start screen and menus (`menus.md`): title, settings, pause and end. Rename the game in `index.html` and the settings key in `src/settings.js`.
6. Wire the feel from the start (`feel.md`): every event in `design/feel.md` answers with a sound and something to see through `src/feel.js`, and the playtest fails any that does not. Add `window.__game.view(id)` for the target shots, the title screen among them.

Read `greybox.md` and `panel.md` before writing the level.

## Step 3. Make it fun

Tune while changes are cheap: speed, acceleration, jump height, timers, spawn rates, camera distance. In auto mode, set one goal and work towards it with `npm run tune` (`auto.md`). With the user, they drag the sliders in the control panel (`npm run dev`) and press Save; you change the same values with `window.__game.tuning` (`panel.md`). Re-run the playtest after each round of tuning; add an assertion for every bug the user reports so it stays fixed (`fix-reported-bug`).

Stop when the goal is reached, or when the user says it is fun if they are tuning with you.

If the user says it is boring, slow or not scary, do not start with numbers: load `genre-research` and follow "When the user says it is boring".

## Step 4. Art that fits

Read `assets.md` and `design/look/look.md` first: every piece is chosen or built for the palette, the light and the materials written there, and the effects follow `feel.md`, part 3. In short: find a pack on Kenney (CC0) or Quaternius (Quaternius Asset License: free in games, no reselling the models), download it into `public/models/` of the user's game, load with `GLTFLoader`, and scale every model with `kit/scale-fit.js` relative to the player (`fitToReference`), so nothing arrives the size of a house. Keep the grey-box mesh as the physics collider; the art is only a visual child.

If the user asked for generated assets (sprites, painted skies, PBR textures, hero models from pictures, real sound effects), follow `generate.md`, with `plan-codex-art` for the pictures; it is off unless they ask, and it asks before anything is paid.

If no pack has the piece, offer Blender MCP (`blender-mcp.md`) or a blocky in-code model. For the pieces everyone will look at, or when the user brings pictures, follow `model-from-images.md`: every part listed, built and checked against the pictures.

For characters, from a player avatar to a 100 m giant, read `characters.md`. It picks the cheapest route: a capsule, a rigged pack, a Blender MCP rig, or the full-production `rig-modular-characters` skill. That last one uses paid services, so ask before any paid call. For voiced dialogue and lip-sync, load the sibling skill `talking-characters`.

## Step 5. Polish

Read the `game-visuals` and `game-feel` guides in `game-library` (`gamedev/skills/disciplines/`) before you start; they are required here, not optional depth.

- The title screen dressed to the look: logo, what is behind it, buttons in the game's own style, one thing moving, music from the first input (`menus.md`).
- Effects that carry the mood, a burst or flash for every event, and light that moves with them (`feel.md`, part 3).
- Light and grade towards the look: key light, fog, bloom only on what glows, vignette, a colour grade to the palette (`postprocessing`). Keep a toggle back to grey boxes; it doubles as a debug view.
- Sound is on by default: effects on every event, an ambience loop, music (`feel.md`, part 4; the sibling skill `game-music` for a generated loop). Only leave it out if the user says so.
- Shrink heavy models with `gltfpack` from meshoptimizer (`stack.md`).
- Pass the feel gate (`feel.md`, part 5), then the look gate (`look.md`, part 2): target shots on the real graphics card, scored by a fresh critic, every criterion 4 of 5 or more.
- Re-run the playtest, then have a new agent play the first ten minutes like a stranger, on a computer and, if phones are in scope, on a phone both ways up (`playtest.md`).

## Step 6. Film it

Read `playtest.md` → "Clips". `kit/record-clip.mjs` opens the built game in a 1080×1920 browser, drives it with an input plan, and saves a WebM. Write a plan per game (a JSON list of `{ms, input}` steps) that shows the best moment in the first two seconds.

For a scene inside the game (an intro, a cutscene, an ending) or a trailer with a story, load the sibling skill `game-cinematics`: shot list, renders, references, video, edit.

## Shipping

When the user says the game is finished, remove the control panel with `npm run finish` and run the playtest again (`panel.md`).

The template builds static files to `dist/` with relative paths, so it runs on GitHub Pages, Netlify or any static host. Offer a GitHub Pages workflow only if the user wants to publish.

## The Godot route

If the user wants a bigger 3D world than the browser holds comfortably (streamed terrain, ground they can dig, many enemies) and a free, open-source engine, read `godot.md`. It is a guide, not a template: it picks Godot's built-in tools and plugins by feature (physics, enemies, world, destructible ground, noise, effects, textures, lighter meshes) and replaces the Playwright playtest with one headless GDScript test per rule. Web export is possible but limited; if the browser is the main target, stay on the browser route.

## The Unreal route

If the user wants a full engine, read `unreal.md`; the same method applies through Unreal's built-in MCP server (any MCP client), with Epic's companion skills packaged for Claude Code.

## Files in this skill

| File | Read it when |
|---|---|
| `intake.md` | starting: the questions, reading a game sheet, `GAME.md` |
| `stack.md` | choosing or adding a library |
| `greybox.md` | building the first level |
| `auto.md` | building without check-ins: gates, one goal, the critic, when to ask |
| `team.md` | leading workers and critics: the roadmap, contracts, briefs, the loop |
| `look.md` | deciding the look with one style picture, and the look gate |
| `feel.md` | events that answer, effects, sound by default, and the feel gate |
| `controls.md` | before any input code: the mouse, phones, and choices nobody takes by accident |
| `menus.md` | the title screen and the menus: what every game has, designing it, references |
| `generate.md` | only when the user asks: generated images, 3D, audio and video, priced first |
| `panel.md` | adding, using or removing the control panel |
| `playtest.md` | writing playtests or filming clips |
| `assets.md` | swapping boxes for models |
| `blender-mcp.md` | a model does not exist in any pack |
| `model-from-images.md` | a piece must be detailed, or the user brings pictures of it |
| `characters.md` | adding animated characters, especially big ones |
| `godot.md` | the user chooses Godot |
| `unreal.md` | the user chooses Unreal |
| `template/` | starting a new game (copy it) |
| `kit/scale-fit.js` | fitting any model next to the player |
| `kit/mouse.js` | holding the mouse inside the game, Safari included |
| `kit/record-clip.mjs` | recording a clip |
| `kit/look.mjs` | target shots on the real GPU, side by side with the references, and the look gate for the computer and the phone |
| `kit/blows.mjs` | is there time to answer each danger, measured on the screen (`playtest.md`) |
| `kit/solid.mjs` | what looks solid is, and what can be used is drawn and answers (`playtest.md`) |
| `kit/play.mjs` | playing a build by hand from the shell, first person too, with a picture after each step; new games have it as `dev/play.mjs` |
| `kit/vowels.js` | voices without recordings: what each word sounds like, in three languages (`feel.md`, part 4) |
| `kit/read-sheet.mjs` | turning a PDF game sheet into text and named drawings |

## Research before design

The sibling skill `genre-research` finds the successful games of the same kind, takes their gameplay apart, and turns what they share into checks for `GAME.md` and the playtest. Run it in the creative phase and whenever a build is called boring.

## Pictures

The sibling skill `plan-codex-art` decides which pictures the game needs, their size and who makes them, and draws them with few calls to Codex CLI.

## Music, talking faces and cinematics

Sound is part of every game (`feel.md`); `game-music` makes an original loop on the user's computer when the game wants more than a Web Audio sequencer. Two sibling skills only when the user or `GAME.md` asks for them: `talking-characters` turns a voice recording into facial animation, and `game-cinematics` makes cutscenes and trailers. All three have large or paid options; say what they cost and wait for a yes.

## When you need more depth

The sibling skill `game-library` holds 83 specialist guides: other engines, genres, game feel, level design, enemy AI, saving, shaders, publishing. `game-feel` and `game-visuals` are required reading in steps 2 and 5; for the rest, open its `INDEX.md`, read the one guide you need with its `ours/` note if it has one (what went wrong in our own games), and come back. Gotchas, there and at the end of the files here, are reminders: do otherwise when the game has a reason. Give workers the guide their task needs in their brief. You still lead: the order of work and the gates are the ones here.

## Room-based adventures

When a game calls for connected decks, joystick navigation, moving doors or a pursuer, load the sibling skill `build-exploration-game` for the spatial contract and playtest checklist.
