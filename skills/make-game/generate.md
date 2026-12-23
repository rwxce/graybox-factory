# Generated assets: only when the user asks

Packs and code-made sound give a good game quickly. A full asset pass (painted skies, PBR textures, hero models built from concept art, key art, real music and ambience, cinematics) raises it much further, and takes hours of agent and computer time, gigabytes of models, and sometimes money. So this route is **off unless the user asks for it**: "make it look premium", "generate the assets", "make a cinematic". At the `GAME.md` yes you may offer it in one line with what it takes; never start it on your own.

The idea comes from [threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) and [3AGameFactory](https://github.com/OpenDCAI/GameFactory-3A), which generate every kind of asset with its own checks. They use cloud services (Gemini, Tripo, ElevenLabs and others); this skill uses tools that run on the user's computer or plan instead:

| Asset | Our tool | Instead of |
|---|---|---|
| Pictures: concept art, textures and their maps, skies, icons, logos, key art | **Codex CLI** image generation, planned and drawn with `plan-codex-art` | Gemini image API |
| 3D models | **TRELLIS.2 or Pixal3D, then Blender**: the concept picture becomes a textured mesh, and Blender cleans, rigs and fits it (section 3); or Blender alone, a build script per piece (`model-from-images.md`) | Tripo, Meshy and other image-to-3D services |
| Music and ambience loops | **ACE-Step 1.5**, locally (`game-music`) | ElevenLabs music |
| Sound effects | **Web Audio** synthesis (`feel.md`, part 4) | ElevenLabs sound effects |
| Talking faces | `talking-characters` | |
| Video | `game-cinematics`: HappyWan or Seedance, the only paid step | |

When a guide in `game-library` or a linked repository says to call one of the services on the right, use ours on the left.

## 1. The asset list

From `GAME.md`, `design/look/look.md` and the event table in `design/feel.md`, list in `design/assets.md` what would gain most from generation, highest value first. Typical order:

| Asset | Generator | What it replaces |
|---|---|---|
| Title key art and logo (`menus.md`) | image | the live world behind the title |
| Sky, horizon, backdrop plates | image | a gradient or a fog colour |
| Ground, wall and prop textures, with normal and roughness maps | image | Material Maker graphs or flat colour |
| Icons, decals, signs, UI panels | image | CSS shapes |
| Hero character, vehicle, creature, landmark | image → 3D | a pack model or a Blender script |
| Sound effects, ambience, music, stingers | audio | Web Audio synthesis |
| Intro, ending, trailer | video (`game-cinematics`) | in-game shots |

Leave out what the game does not need. Five well-chosen assets beat forty. The pictures of this list go into the art plan of the sibling skill `plan-codex-art`: what each is for, its size in the game, and who makes it.

## 2. Ask once, with what it takes

Show the list, the tool for each line, the Codex calls the art plan expects (they spend the user's quota), roughly how long it takes, what has to be downloaded (ACE-Step's models are about 11 GB) and anything paid (only video) with its price from the service's page that day, retries included. Only a yes to that counts. If the user already asked for drawn pictures, the yes to `GAME.md`, with the number of drawings in it, is enough for those. Keys for a paid service go in environment variables, never in the chat, the code or the repository.

## 3. Generate

One worker per 3D model, sound or video (`team.md`), and a single one for all the pictures, because they share a look, a plan and a quota. Each starts with **one representative item** before the rest of its kind.

- **Images.** Follow `plan-codex-art`: size first, one sample per family approved in the running game, and its script for every call. Style and palette come from `look.md`. Textures: seamless, top-down, flat light; then make the normal and roughness maps from that picture with code or Material Maker, and ask Codex for them only if those are not good enough. Cut-outs: transparent PNG, checked for fake checkerboards.
- **3D.** Codex draws a clean concept of the piece, as one more line of the art plan: one object, centred, plain background, full silhouette, even light, no text. Then one of two routes:
  - **TRELLIS.2 or Pixal3D, then Blender**, for organic or detailed pieces (creatures, characters, statues, props with many shapes). The chain is: concept picture → textured mesh → Blender → game asset.
    - [TRELLIS.2](https://github.com/microsoft/TRELLIS.2) (Microsoft, MIT, 4B parameters) turns one picture into a textured PBR mesh as `.glb` (its `example.py`: `Trellis2ImageTo3DPipeline.from_pretrained("microsoft/TRELLIS.2-4B")`, then `o_voxel.postprocess.to_glb`). Ask for a modest `decimation_target` and `texture_size` (2048).
    - [Pixal3D](https://github.com/TencentARC/Pixal3D) (Tencent ARC, MIT) installs on top of TRELLIS.2 and keeps the mesh aligned with the picture. It also takes **several views** (`inference_mv.py --views_dir`), so the front, side and back concepts from Codex all count, and it has a `--low_vram` mode. Try it first when the views agree.
    - Then a Blender worker makes it game-ready in the order reference → retopology → UVs → bake → texture → rig, with a check at each step: remesh or retopologise to the triangle budget, check the normals and the base, split moving parts, set the origin at the feet, rig and animate if it moves (`characters.md`), and export with a far-away version. The [YoruSkills](https://github.com/yorusd1/yoruskills) collection has Blender guides for these steps (`use-3d-software`, `sculpt-models`, `model-characters`, `uv-guided-texturing`, and animation from a video reference); read the one the step needs. Licences differ per folder there: check each before copying anything.
  - **Blender alone**, for hard-surface pieces (vehicles, buildings, machines): a build script part by part (`model-from-images.md`).

  Before using TRELLIS.2 or Pixal3D, check this and tell the user:
  - **Where it runs.** Both need Linux and an NVIDIA GPU with at least 24 GB of memory (TRELLIS.2 was tested on A100 and H100); they do not run on a Mac yet (Apple Silicon support for TRELLIS.2 is an open pull request). So: the user's own Linux PC with such a card, a rented GPU (paid, and the picture is uploaded: ask), or the public demo on Hugging Face (the picture is uploaded: ask).

  Either route ends the same way: `fitToReference` to the player, under the triangle budget in `model-from-images.md`, `gltfpack`, the grey-box collider unchanged, and a model critic against the concept.
- **Music and ambience.** ACE-Step with `game-music`: a title theme, a play loop, an ambience bed (wind, hum, water, drones), and short stingers for win and lose, all cut into clean loops. Keep the Web Audio version as the fallback.
- **Sound effects.** Grow the Web Audio patches in `feel.js` per event: filtered noise for impacts and wind, layered oscillators for engines and magic, a short reverb for the place.
- **Video.** Cinematics through `game-cinematics` (HappyWan or Seedance), with its own ask. A generated clip can also be a **reference** for things that must stay real-time: take frames from it to guide an effect or a motion, then build that effect with particles (`feel.md`) or the animation in Blender. A video is never shipped in place of an effect or an animation.

## 4. Check every asset in the game

A generated file is not done until it looks right in play:

- the look gate still passes (`look.md`), and the asset scores no worse than what it replaced;
- no text, logos or real people that were not asked for, and counts (fingers, wheels, windows) right;
- sizes in budget: textures 2048 px or less and compressed to KTX2, models through `gltfpack`;
- the playtest still passes: art never changes a collider or a rule.

## 5. Record where it came from

In `CREDITS.md`, for each generated asset: the service and model, the date, the prompt file (`design/art/takes/` keeps one per picture), and the service's terms for commercial use. Stores such as Steam ask about generated content that ships; this list is the answer.
