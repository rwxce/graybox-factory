<div align="center">

<img src="docs/media/banner.jpg" width="100%" alt="Graybox Factory. Grey boxes in, finished games out. One moment of the same race: grey boxes on the left, the finished game with colourful brick cars crashing through a wall on the right">

**Make browser games with your coding agent, the way studios do.**
Grey boxes first. An AI that plays every build. Art that fits.

**[Play the games](https://rwxce.github.io/graybox-factory/#games)** · **[Install](#install)** · **[How it works](#how-it-works)** · **[The skills](#the-skills)**

</div>

## Install

Paste this into your coding agent (Claude Code, Codex CLI, Cursor, OpenCode, or any agent that reads `SKILL.md` folders):

```
Install the Graybox Factory skills by following https://github.com/rwxce/graybox-factory/blob/main/INSTALL.md
```

Then ask for a game: *"Make me a rally game round an island."*

<details>
<summary>What the install does, requirements, and the Claude Code plugin</summary>

<br>

[`INSTALL.md`](INSTALL.md) is written for the agent: it asks one question (every project, or only this repository), picks your tool's skills folder, copies the twelve skill folders and nothing else, and never runs a script from this repo.

You need Node 22+ and pnpm (or npm). The first playtest installs Playwright's Chromium, about 150 MB, once. Blender MCP and godot-mcp are optional; `INSTALL.md` shows how to connect them to each agent, with the security warning first.

Claude Code alternative: `/plugin marketplace add rwxce/graybox-factory`, then `/plugin install graybox-factory@graybox-factory`.

</details>

## How it works

You decide what the game is and how it looks, and say yes once. Then your agent leads a team of agents that build it in parallel, with critics that did not make the work, and comes back when it is ready to play. Ask for "step by step" if you would rather approve each stage.

| | Step | What happens |
|---|---|---|
| 1 | **Describe it** | An idea and a few questions, or a full design sheet in PDF with its drawings. Research into the hits of the same kind, and one style picture of the look drawn with Codex CLI. All of it becomes one page, `GAME.md`, and you say yes before anything is built. |
| 2 | **Grey boxes** | A roadmap, then a playable level with plain shapes from a Three.js + Rapier + Vite starter, built by parallel workers. Every event already answers with sound, particles and shake. |
| 3 | **Make it fun** | Drag sliders in the control panel while you play: speed, timing, camera. Or your agent works towards one measurable goal: one change, play, keep it or undo it. |
| 4 | **An AI plays it** | Playwright drives the controls through `window.__game`, checks the score and saves screenshots and video. A broken build never reaches you. |
| 5 | **Art that fits** | Free Kenney or Quaternius models, scaled to the player. Blender for anything no pack has, built part by part [from your pictures](skills/make-game/model-from-images.md). |
| 6 | **Polish and film** | Effects, light and sound by default, and a title screen with menus dressed to the look. Generated art, 3D, audio and cinematics only if you ask. The target shots are rendered on the real GPU next to the references, and a fresh critic must score each 4 of 5 or more. Then vertical clips of the AI playing. |

| Grey boxes | With art |
|---|---|
| <img src="docs/media/greybox.jpg" alt="Brick Rally in grey boxes: four grey cars on a grey road between grey trees"> | <img src="docs/media/art.jpg" alt="The same instant with art: four colourful brick cars on an asphalt road at sunset"> |

Both pictures are the same instant of the same race. Only the art changes; the physics never does.

## Made with it

<!-- games: written by pnpm add-game from site/cards -->

| [Brick Rally](https://rwxce.github.io/graybox-factory/play.html) | [Brisa](https://rwxce.github.io/graybox-factory/brisa/) | [Fosca](https://rwxce.github.io/graybox-factory/fosca/) | [Night Hex](https://rwxce.github.io/graybox-factory/night-hex/) | [Open Channel](https://rwxce.github.io/graybox-factory/open-channel/) | [Seven Days Owed](https://rwxce.github.io/graybox-factory/seven-days-owed/) | [Seven Eyes](https://rwxce.github.io/graybox-factory/seven-eyes/) | [Loaded](https://rwxce.github.io/graybox-factory/loaded/) | [The Thirteenth Bell](https://rwxce.github.io/graybox-factory/thirteenth-bell/) |
|---|---|---|---|---|---|---|---|---|
| <a href="https://rwxce.github.io/graybox-factory/play.html"><img src="site/public/games/rally.jpg" alt="Brick Rally: a brick car racing round a sunset island"></a> | <a href="https://rwxce.github.io/graybox-factory/brisa/"><img src="site/public/games/brisa.jpg" alt="Brisa: an astronaut hunted through a dark research ship"></a> | <a href="https://rwxce.github.io/graybox-factory/fosca/"><img src="site/public/games/fosca.jpg" alt="Fosca: a small yellow submarine among jellyfish and kelp under a stone arch"></a> | <a href="https://rwxce.github.io/graybox-factory/night-hex/"><img src="site/public/games/night-hex.jpg" alt="Night Hex: a uniformed museum guard with a torch walks away down a dark gallery, past a statue, under a green emergency light"></a> | <a href="https://rwxce.github.io/graybox-factory/open-channel/"><img src="site/public/games/open-channel.jpg" alt="Open Channel: an old radio dial on channel 7, seen through videotape grain"></a> | <a href="https://rwxce.github.io/graybox-factory/seven-days-owed/"><img src="site/public/games/seven-days-owed.jpg" alt="Seven Days Owed: a pixel-art archer rolls away from a huge antlered stag in a ruined court"></a> | <a href="https://rwxce.github.io/graybox-factory/seven-eyes/"><img src="site/public/games/seven-eyes.jpg" alt="Seven Eyes: a sooty spirit with seven eyes leans over a brick chimney"></a> | <a href="https://rwxce.github.io/graybox-factory/loaded/"><img src="site/public/games/loaded.jpg" alt="Loaded: a broad woman looks away from a table of bone dice in a cellar lit by an oil lamp"></a> | <a href="https://rwxce.github.io/graybox-factory/thirteenth-bell/"><img src="site/public/games/thirteenth-bell.jpg" alt="The Thirteenth Bell: a hand holds up a lantern in a flooded street at night, before one of the Drowned in a helmet grown over with coral"></a> |
| Three laps against three rivals round an island. [Source](demo/src) | Three decks, a seventh heartbeat and something that follows you. [Source](games/brisa) | Carry light down a trench, past lantern eels, to what sleeps at the bottom. [Source](games/fosca) | A witch-thief hexes paintings to terrify the guards, then steals them in the dark. [Source](games/night-hex) | A night shift alone at a mountain radio relay, where channel 7 knows you. [Source](games/open-channel) | Death lends you seven days and wants seven great monsters back. Four classes, sixteen weapons. [Source](games/seven-days-owed) | Children swear they were good. You saw everything from the chimney. [Source](games/seven-eyes) | Dice in a cellar where everybody cheats, you too. [Source](games/loaded) | A bell of thirteen strokes holds the sea open over a drowned city: one more ember, or home? [Source](games/thirteenth-bell) |

<!-- /games -->

<details>
<summary>What's inside Brick Rally</summary>

<br>

It is a three-lap rally against three rivals round a 1.16 km island track: Rapier's ray-cast vehicle (four wheels on springs, handbrake drift), a heightfield island shaped around the road, a brick wall to smash, a jump and boost pads. Rivals drive the same car with the autopilot and use a Recast navmesh to steer round fallen bricks; Effekseer plays the wall burst; the ground textures are Material Maker graphs shipped as KTX2. All of that loads after the first frame. The sound is synthesized in the browser with the Web Audio API, no audio files: an engine that revs through the gears, rivals you hear pass, tyre squeal, the wall crashing, turbo, splashes, the reverse gear whine, 5-4-3-2-1-GO and a looping chiptune track (M mutes; hold the speaker button for music and effects volume). On a tablet or phone, on-screen keys appear on both sides. The car in the art pass was modelled by an AI agent (Claude) in Blender through Blender MCP (`site/public/models/brick-car.glb`, 490 KB after gltfpack; rivals use a 130 KB LOD), with each wheel its own node so it spins and steers; the grey-box car is the same size, so the physics never changes.

</details>

## The skills

Twelve [Agent Skills](https://agentskills.io/), plain folders any agent can read:

| Skill | Use it for |
|---|---|
| [`make-game`](skills/make-game/SKILL.md) | The whole method: a lead agent with parallel workers and critics, the starter, the playtests, the feel and look gates, and the clips |
| [`genre-research`](skills/genre-research/SKILL.md) | Before designing, and when a game is boring: the hits of the same kind, what players do in them every minute, and checks our game must pass |
| [`plan-codex-art`](skills/plan-codex-art/SKILL.md) | Before any picture from Codex CLI: which ones the game needs, at what size and who makes them, one sample approved in the game, and a script that checks and logs every call |
| [`fix-reported-bug`](skills/fix-reported-bug/SKILL.md) | When someone who plays says it does not work: see it fail, compare, ask their device, and leave a check behind |
| [`orchestrate-work`](skills/orchestrate-work/SKILL.md) | From the first request to the last: each piece in its own worktree, and at the end a report from the whole chats on what went wrong, why, and what to change. You choose what is applied |
| [`learn-from-games`](skills/learn-from-games/SKILL.md) | At the end of a game: what it taught becomes a reminder, a check or better starter code for the next one |
| [`build-exploration-game`](skills/build-exploration-game/SKILL.md) | Adventures: rooms, pursuit, hiding and mobile controls |
| [`rig-modular-characters`](skills/rig-modular-characters/SKILL.md) | Full character production (by Meng To, MIT) |
| [`game-music`](skills/game-music/SKILL.md) | Original music loops, made on your own computer |
| [`talking-characters`](skills/talking-characters/SKILL.md) | Faces that lip-sync to a voice recording |
| [`game-cinematics`](skills/game-cinematics/SKILL.md) | Cutscenes and trailers: shot list, frames from the game or Blender, a video generator only with your yes, and the edit |
| [`game-library`](skills/game-library/SKILL.md) | 83 specialist guides, opened one at a time: Godot, Unity, Unreal, Phaser and more, genres, game feel, level design, and detailed [Blender models from pictures](skills/game-library/INDEX.md#blender) |

<img src="docs/media/site.jpg" width="100%" alt="The Graybox Factory site, a factory at dusk: grey boxes ride in on a belt and come out as a brick car and an island, under the headline 'Grey boxes go in. Games come out.'">

## The stack

| Library | Job |
|---|---|
| [Three.js](https://threejs.org/) | Draws the 3D world |
| [Rapier](https://rapier.rs/) | Physics |
| [postprocessing](https://github.com/pmndrs/postprocessing) | Glow and screen effects |
| [Vite](https://vite.dev/) | Instant reload and static builds |
| [Playwright](https://playwright.dev/) | AI playtests and clips |
| [meshoptimizer](https://meshoptimizer.org/) | Smaller models (optional) |
| [Transformers.js](https://huggingface.co/docs/transformers.js) | On-device AI models (optional) |
| [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) | Navmesh pathfinding for enemies and rivals (optional) |
| [EffekseerForWebGL](https://github.com/effekseer/EffekseerForWebGL) | Explosions, fire and smoke from the Effekseer editor (optional) |

Two optional tools run on the developer's side, never on the player's:

| Tool | Job | Skill |
|---|---|---|
| [ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) | Original music from a description, made on your own computer | [`game-music`](skills/game-music/SKILL.md) |
| [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) and [Pixal3D](https://github.com/TencentARC/Pixal3D) | A textured 3D model from one or several pictures, cleaned up in Blender; only when you ask, needs an NVIDIA GPU with 24 GB | [`make-game`](skills/make-game/generate.md) |
| [Audio2Face-3D](https://github.com/NVIDIA/Audio2Face-3D) | A voice recording into facial animation, on an NVIDIA GPU or NVIDIA's hosted service | [`talking-characters`](skills/talking-characters/SKILL.md) |

Details, versions and gotchas: [`stack.md`](skills/make-game/stack.md).

## Other routes

Want a full engine instead of the browser? The same method works in two engines, as guides rather than starters:

- **Godot** ([`godot.md`](skills/make-game/godot.md)): free and open source. Tools picked by feature: Jolt physics (built in), navmesh enemies (built in, Recast inside), Terrain3D for big worlds, Voxel Tools for ground you can dig, Effekseer for effects, Material Maker for textures. Playtests run headless, one GDScript test per rule.
- **Unreal Engine** ([`unreal.md`](skills/make-game/unreal.md)): the Arena Shooter template and Unreal's built-in MCP server, which any MCP client can use (Epic's companion skills are packaged for Claude Code).

## What's in the repo

```
INSTALL.md        install steps for any coding agent (the agent reads them)
skills/make-game/
  SKILL.md        the six-step method the agent follows
  intake.md       the creative phase: questions, or reading a design sheet
  stack.md        libraries, pinned versions, physics gotchas
  greybox.md      grey-box rules and the fun checklist
  auto.md         building without check-ins: gates, one goal, the critic
  panel.md        the control panel: what goes in it, and how to remove it
  playtest.md     AI playtests and clip recording
  controls.md     mouse, phones and choices: the rules players taught us
  assets.md       Kenney / Quaternius licenses, Material Maker textures, scaling models
  blender-mcp.md  missing models with Blender's official MCP server
  model-from-images.md  detailed models from pictures, part by part, with a critic
  characters.md   animated characters, from a capsule to a 100 m giant
  godot.md        the Godot route: tools by feature, headless playtests
  unreal.md       the Unreal Engine route through Unreal's MCP server
  template/       the starter the agent copies (passes its own playtest)
  kit/            mouse.js, scale-fit.js, record-clip.mjs, look.mjs, play.mjs, vowels.js, read-sheet.mjs
skills/genre-research/
                  research the hits of the same kind and check the design against them
skills/plan-codex-art/
                  few Codex drawings that stay: the plan, the samples, and the kit that draws and logs
skills/fix-reported-bug/
                  from "it doesn't work" to a fix that stays fixed
skills/orchestrate-work/
                  one worktree for each piece, then a review of the whole chats for you to decide on
skills/learn-from-games/
                  each game improves the way the next one is made
skills/game-music/  music loops: kit to generate, cut on the bar and play without a gap
skills/talking-characters/
                  lip-sync: kit to bake a voice and play it on morph targets
skills/game-cinematics/
                  cutscenes: kit to price a shot list, film it from the game and join the takes
skills/rig-modular-characters/
                  full character production (Meng To, MIT, vendored unchanged)
skills/game-library/
                  83 guides from two other collections, vendored unchanged;
                  ours/ adds what our own games taught about a guide
vendor.json       where they come from, and the exact version
.claude-plugin/   optional Claude Code plugin manifest (points at skills/)
demo/             Brick Rally, the demo on the site
scripts/sim-lap.mjs  three laps of the demo's physics, headless, in about a second
site/             the GitHub Pages site: the factory, the panel you can touch, the games and the list
                  of every skill, which scripts/build-catalog.mjs writes from the skills themselves
site/cards/       one card for each public game: its place, texts in three languages, film and icons
tests/            the demo's playtests
```

## Develop

```bash
pnpm install
pnpm install:games     # the libraries of the games on the site
pnpm dev               # site + demo with hot reload; /en/play.html has the control panel
pnpm sim               # three laps of the physics, headless, in about a second
pnpm playtest          # build, then let the AI play the demo
pnpm check:template    # fresh copy of the starter: install, build, playtest
pnpm check:vendor      # the copied skills are exactly what their authors published
pnpm media             # after pnpm build:site: redraw the icons, the logo on the banner and the site's pictures (--race: the race too)
```

`pnpm build:game <slug>` refreshes only that game; its controls and test commands are in `games/<slug>/README.md`. `pnpm add-game <slug>` puts a public game on the site and says what is missing. A folder in `games/` without a card in `site/cards/` never reaches the site.

Checks run on your computer, not on GitHub: commit, push, and `pnpm ci:local` runs what the branch can have broken and marks the commit `ci-local` (`--merge` also merges its pull request if all passes; `pnpm ci:all` runs everything). It needs `gh`, signed in, and `ffmpeg`. Merging to `main` publishes the site.

Every Monday, [a workflow](.github/workflows/skill-updates.yml) looks for new versions of the copied skills and proposes them with a report of what changed. It never merges: a skill is a set of orders your agent obeys, so a person reads them first.

## Licenses

Code: MIT. The demo uses no third-party art; the Blender car is part of this repo under the same license. Art packs are never bundled: Kenney is CC0; Quaternius uses the [Quaternius Asset License](https://quaternius.com/license.html), which allows use in games but not redistributing the models. See [THIRD_PARTY.md](THIRD_PARTY.md).

Part of [rwxce](https://rwxce.github.io/rwxce/), small tools built on the side.
