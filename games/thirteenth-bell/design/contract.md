# The contract

What every part can count on. The lead changes it; nobody else does. Read `GAME.md` and `design/look/look.md` first.

## Rules for all
- Plain JavaScript modules, no TypeScript. One unit is one metre; x east, y up, z **south**; yaw 0 looks north (−z), growing turns left. Eye height 1.6 m.
- `src/sim/` never imports three.js: it runs in Node. The view reads the sim and never writes to it.
- **Colours are display colours**, exactly the hex you write, no tone mapping. `src/view/ink.js` is the only way to shade; its header explains `ink()`, `dress()`, `outline()` and `air`. A shader of your own starts from `AIR` and ends with `put(color with glow in alpha, viewNormal, viewDepth, id)`, or the ink lines break.
- **Orange is somebody's light.** Never decoration.
- A loose number in a constant goes in `src/tuning.json`, or ends with `// fixed: why` (`npm run check:tuning`).
- Budget for the whole frame on a computer: 250 draw calls, 600,000 triangles, 60 fps at 1280x720 on this Mac with room to spare; `quality: 1` (phones) half of that.
- Nothing is created per frame. Files that ship: under 6 MB in all for models.

## Tools
- `node dev/shot.mjs <out.png> "stage.html?model=hands&near=1&..."` pictures of one model in the real shading (parameters at the top of `dev/stage.js`), on the real graphics card. Several pairs of out and page in one command. Own scenes: make `dev/<you>.html` + `.js`.
- Blender: `/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python models/<name>.build.py -- src/assets/models/<name>.glb`. The script draws the model from nothing and stays in the repository. Keep each script under a minute. Never use the live Blender window.
- In Blender: one material per surface with a plain Base Colour (the display hex converted to linear), or a corner colour attribute named `Color`. No image textures from Blender. Export glTF, +Y up. A model that faces the player faces **+z** in the game (−y in Blender).

## The city below: `src/view/city.js` (street worker)
`createCity({ quality })` → `{ group, update(dt, view), home(id, state), sea(night), pull(), lamps }`
- Built only from `src/sim/map.js`: walls stand on the edges of `SPACES`, homes are the rooms in `HOMES` with an open doorway and a window on the street, `BLOCKS` are what stands on the floor, `MOUTHS` get a wall of water while `night` is lower than the night their space opens.
- `home(id, "lit" | "cold" | "taken" | "given")`: lit and given have a warm window and hearth; taken goes dark over half a second.
- `update(dt, { x, z, water, night, stroke, alive })`: `water` is the height of the sea in the streets, 0 to 1.5 m over ground 0; the ground is always wet. `alive` true is night 4's other city: no water, no weed, every window lit.
- `lamps`: a list of `{ x, y, z, reach }`, all the lit windows; the lead copies the nearest into `air.uLamps`.

## Models
| File | Nodes and clips | |
|---|---|---|
| `hands.glb` | `ArmL` (fist up, holding a ring), `Lantern` (origin where the fist holds its ring) with `Ember1`…`Ember5`, `ArmR` (grip) with `Blade`, `ArmROpen` (the same arm, open palm up, no blade), `CoralL`, `CoralR` (growths on the back of the hands, hidden until night 4) | origin of every arm: the wrist. Materials by name: `skin`, `sleeve`, `sash`, `iron`, `glass`, `ember`, `steel`, `leather`, `coral` |
| `drowned.glb` | one skeleton (`Rig`), `Body` (cloth, helmet, limbs), `ArmourA` `ArmourB` `ArmourC` (coral sets, one shown at a time), `Sword`; clips below | 1.95 m tall, feet at the origin |

Clips of `drowned.glb`, all at 24 fps, **held poses**: long wind-up that arrives early and holds, a blow of 2 or 3 frames, then a hold. Lengths in seconds; the sim decides the time and the view sets the clip's clock, so the last frame of a wind-up is the first of its blow.
`Idle` 3 loop · `Walk` 1.6 loop, 1.3 m/s, heavy · `Search` 2.4 loop · `LightWind` 1 (sword drawn back to its right shoulder) · `LightBlow` 0.4 (cut across) · `HeavyWind` 1 (both hands, sword straight over the head: another silhouette altogether) · `HeavyBlow` 0.5 (down to the ground) · `Open` 1.2 (thrown back, chest open, sword arm wide) · `Kneel` 1 (falls to its knees and stays, head down, on the sword) · `End` 1.6 (from the knees, falls to one side) · `Spared` 2.4 (from the knees, looks up, stands).

## The sim: `src/sim/world.js` (lead)
`createNight(run, night, rng)` → a plain object: `{ time, stroke, water, player: { x, z, yaw, pitch, y }, wounds, maxWounds, breath, embers, lamp: { on, lit, t, full, struck }, seen, guard, dodge, swing, foes: [{ id, x, z, yaw, state, t, length, kind, blow, breaks, need, armour, spared }], homes: { id: { state, left } }, events: [] }`; `step(world, input, dt)`. 
Foe states: `idle walk search come circle wind blow rest open kneel ending spared gone`; `t` counts seconds in the state and `length` is how long it lasts.
Input: `{ mx, mz, yaw, pitch, run, strike, guard, dodge, hand, lamp }`; strike and dodge are true for one step, the others while held. `lamp` is a press: only its edge counts.
Events are `{ name, x, y, z, ... }`; the list with its answers is `design/feel.md`.

## `window.__game`
`state` as in `GAME.md` (`ready screen night stroke water wounds breath embers lit lamp seen foes broken spared finished homesDark districts captain ending over`), `start(night?)`, `setInput(partial)`, `view(id)` for the target shots, `menu`, `feel`, `world`, `run`.
