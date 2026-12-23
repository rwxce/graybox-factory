---
name: game-library
description: A library of 83 specialist game development guides, for when a game needs depth that make-game does not have. Covers Godot, Unity, Unreal, Phaser, PixiJS, three.js, Ebitengine, Bevy, Defold, LÖVE, pygame and Roblox; genres such as platformer, roguelike, RPG, card game and tower defense; and techniques such as game feel, level design, enemy AI, dialogue, saving, shaders and audio. Also covers building detailed Blender models from pictures, and publishing on Steam or itch.io.
---

# game-library

Other people's guides, copied unchanged. You look one up, use it, and come back to what you were doing.

## How to use it

1. Open `INDEX.md` and pick the guide that fits the problem in front of you. Usually one, at most two: the engine's guide and the technique's.
2. Read only that `SKILL.md`, and the files it points to when you need them. Never load the whole library. If there is an `ours/<guide>.md`, read it too: a few lines on what went wrong with that subject in our own games.
3. Apply it to the game. `GAME.md` decides what the game is, and the user's words beat any guide.

| You need | Start with |
|---|---|
| A detailed model from pictures | `blender/skills/blender-image-to-3d` |
| The main action to feel better | `game-feel`, `camera-systems`, `input-systems` |
| A genre's usual structure and numbers | the guide in `genres` |
| A better look without new models | `game-visuals`, `threejs-materials-lighting` |
| An engine other than Three.js | that engine's folder |
| Publishing | `steam-publish`, `itch-publish` |

## Who decides

When `make-game` is building a game, **it leads**. These guides fill in the detail:

- The order of work, the gates and when to ask the user come from `make-game` (`auto.md`). Do not start `game-loop` or the `router` inside it: they are other ways to run a whole project, and two of them at once pull in different directions.
- Any number a guide gives goes in the control panel, like every other number.
- If a guide disagrees with a playtest of this game, the playtest wins.

Used on its own, without `make-game`, follow the guide as it is written. For a whole game in an engine `make-game` does not cover, `gamedev/skills/workflows/game-loop` can lead.

## Our tools in place of theirs

Some guides here, and the repositories they come from, call cloud services. In Graybox Factory use these instead, and leave the guides unchanged:

| A guide says | Use |
|---|---|
| Gemini, `imagegen` or another image API | Codex CLI image generation (`make-game/look.md`, `make-game/generate.md`) |
| Tripo, Meshy, Hyper3D, Hunyuan3D or another image-to-3D service | TRELLIS.2 or Pixal3D, then Blender to clean and fit it, or Blender alone (`make-game/generate.md`, `make-game/model-from-images.md`) |
| ElevenLabs or another music or ambience service | ACE-Step 1.5 (`game-music`) |
| A sound-effects service | Web Audio synthesis (`make-game/feel.md`) |

Generated assets are only made when the user asks for them (`make-game/generate.md`).

## Care

- Do not edit the copies. They are compared with the original, and an update would erase your change. What we learn about a guide's subject goes in `ours/<guide>.md`, which updates never touch; then run `node scripts/vendor.mjs index`.
- Read a script before you run it. Never run one that asks for a key, a password or an upload without the user's yes.
- Version numbers in a guide may be old: check the project's own.

## Where they come from

- `gamedev/`: [awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), Apache-2.0, by Abhishek Barali and contributors.
- `blender/`: [blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills), MIT, by Majid Manzarpour.

Each folder keeps its licence. Keep it if you copy a guide somewhere else.
