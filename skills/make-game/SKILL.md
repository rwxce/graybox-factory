---
name: make-game
description: Build a browser game with the user, the way studios do. Grey boxes first, fun before pretty, an AI that playtests every build with Playwright, then free art scaled to fit, Blender MCP for missing models, and clips filmed by the playtest. Use when the user wants to make, prototype or polish a game ("make me a game where…", "build the game in this PDF", "turn my grey boxes into real art", "playtest my game", "record a clip of my game"). Also covers the Godot route (Jolt physics, navmesh enemies, Terrain3D worlds, Voxel Tools destructible ground, Effekseer effects, headless GDScript playtests) and the Unreal Engine route through Unreal's built-in MCP server.
---

# make-game

The user decides what the game is at the start. Then you build it on your own, in small steps that each have to pass a playtest, until it is ready for them to play. Code is the rules; art comes later. Your edge is the AI playtest: you never hand over a build you have not played.

## Ground rules

- **Grey boxes until it works.** No models, textures or post-processing before the grey-box version reaches its goal (`auto.md`), or before the user says it is fun if you are going step by step.
- **Every step ends with a playtest.** Run `npm run playtest`; it builds from scratch, plays the game through `window.__game`, and saves screenshots and a video under `test-results/`. A red playtest is fixed before anything else.
- **The game exposes `window.__game`.** At least `state` (plain numbers and booleans: score, lives, timers, won/over) and `setInput(partial)`, which drives the same input the keyboard and touch controls drive. Tests and clips use only this, never pixel guessing.
- **Numbers someone may adjust go in the control panel.** Add each one to `src/tuning.json` as you write it, not later. The rule for what goes in is in `panel.md`; the playtest checks it.
- **Pin exact versions** and prefer releases at least 7 days old. The template's versions are already pinned.
- **Never serve a stale build to a test.** The Playwright config builds and starts its own server (`reuseExistingServer: false`). If a test result does not change after a fix, check for an old server on the port before you debug the game.
- **Auto mode is the default** once the user says yes to `GAME.md`: read `auto.md`. If they ask to go step by step, end each step with a screenshot, what changed, the playtest result and the question for the next one, and wait.

## Step 1. The creative phase

Read `intake.md` and follow it. There are two ways in, and both end in the same one-page `GAME.md`:

- **Simple**: the user has an idea. Ask what it is about, the world, what makes it fun and so on, one question at a time, with examples.
- **Detailed**: the user has a sheet (a PDF or Markdown from a game factory, with drawings). Read it all, then ask only about what is missing or undecided.

Before you show the page, load the sibling skill `genre-research`: find the hits of the same kind, what the player does in them every 10 to 60 seconds, and check our design against them. A game with mood but no decision, rule or way to lose is boring however good it looks; this step is not optional.

Show the page and get a clear yes before you build anything. Then read `auto.md`: from here on you build without check-ins.

## Step 2. Grey boxes

1. Copy `template/` from this skill into an empty folder (ask for the folder if it is not obvious) and run `npm install`, then `npx playwright install chromium` once.
2. Replace the coin demo in `src/main.js` with the user's rules, using only boxes, spheres and capsules in greys. Physics with Rapier when things collide, fall or get pushed; plain math when they don't.
3. Rewrite `tests/playtest.spec.js` so an AI player does what a real player would: reach the goal, lose on purpose, hit the edge cases in `GAME.md`. Assert on `window.__game.state`.
4. Run `npm run playtest` and look at the screenshot yourself.

Read `greybox.md` and `panel.md` before writing the level.

## Step 3. Make it fun

Tune while changes are cheap: speed, acceleration, jump height, timers, spawn rates, camera distance. In auto mode, set one goal and work towards it with `npm run tune` (`auto.md`). With the user, they drag the sliders in the control panel (`npm run dev`) and press Save; you change the same values with `window.__game.tuning` (`panel.md`). Re-run the playtest after each round of tuning; add an assertion for every bug the user reports so it stays fixed.

Stop when the goal is reached, or when the user says it is fun if they are tuning with you.

If the user says it is boring, slow or not scary, do not start with numbers: load `genre-research` and follow "When the user says it is boring".

## Step 4. Art that fits

Read `assets.md`. In short: find a pack on Kenney (CC0) or Quaternius (Quaternius Asset License: free in games, no reselling the models), download it into `public/models/` of the user's game, load with `GLTFLoader`, and scale every model with `kit/scale-fit.js` relative to the player (`fitToReference`), so nothing arrives the size of a house. Keep the grey-box mesh as the physics collider; the art is only a visual child.

If no pack has the piece, offer Blender MCP (`blender-mcp.md`) or a blocky in-code model. For the pieces everyone will look at, or when the user brings pictures, follow `model-from-images.md`: every part listed, built and checked against the pictures.

For characters, from a player avatar to a 100 m giant, read `characters.md`. It picks the cheapest route: a capsule, a rigged pack, a Blender MCP rig, or the full-production `rig-modular-characters` skill. That last one uses paid services, so ask before any paid call. For voiced dialogue and lip-sync, load the sibling skill `talking-characters`.

## Step 5. Polish

- Glow and mood with `postprocessing` (bloom, vignette); keep a toggle back to grey boxes, it doubles as a debug view.
- Shrink heavy models with `gltfpack` from meshoptimizer (`stack.md`).
- Sound only if the user or `GAME.md` asks for it. For a music loop, load the sibling skill `game-music`.
- Re-run the playtest, then check the game on a phone-sized viewport (375 px wide) if phones are in scope.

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
| `kit/record-clip.mjs` | recording a clip |
| `kit/read-sheet.mjs` | turning a PDF game sheet into text and named drawings |

## Research before design

The sibling skill `genre-research` finds the successful games of the same kind, takes their gameplay apart, and turns what they share into checks for `GAME.md` and the playtest. Run it in the creative phase and whenever a build is called boring.

## Music, talking faces and cinematics

Three sibling skills, only when the user or `GAME.md` asks for them: `game-music` makes an original loop on the user's computer, and `talking-characters` turns a voice recording into facial animation, and `game-cinematics` makes cutscenes and trailers. All have large or paid options; say what they cost and wait for a yes.

## When you need more depth

The sibling skill `game-library` holds 83 specialist guides: other engines, genres, game feel, level design, enemy AI, saving, shaders, publishing. Open its `INDEX.md`, read the one guide you need, and come back. You still lead: the order of work and the gates are the ones here.

## Room-based adventures

When a game calls for connected decks, joystick navigation, moving doors or a pursuer, load the sibling skill `build-exploration-game` for the spatial contract and playtest checklist.
