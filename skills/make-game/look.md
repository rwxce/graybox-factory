# The look

A game looks finished when every picture of it agrees with one decision about colour, light and mood, taken before the first model. Without that decision each piece is chosen alone, and the result is a pile of good assets that do not belong together. This file has two parts: the decision (in the creative phase) and the check (a gate before hand-over).

## Part 1. Decide the look, before the yes

Do this after `genre-research` and before you show `GAME.md`. The user approves the look with the same yes as the game.

### 1. Three target shots

Pick the three moments a player will remember and a stranger will see first: usually the opening view, the busiest moment of play, and the climax or the ending. Add a fourth, the **title screen**, designed with `menus.md`. For each, write one line: where the camera is, what is in frame, what is happening.

### 2. Reference pictures with Codex CLI

Make one picture per target shot. If [Codex CLI](https://github.com/openai/codex) is installed (`codex --version`), it draws them with its image tool. Run it in the folder the pictures go in, one shot per call, so calls can run in parallel:

```bash
mkdir -p design/look/refs
codex exec --skip-git-repo-check -s workspace-write -C design/look/refs \
  "Draw a 16:9 concept art frame for a browser game and save it as start.png in this folder. Do nothing else.
   Shot: third-person camera behind a small yellow submarine entering a dark sea trench.
   Light: one cold key light from the sub's lamp, deep blue fog, bioluminescent cyan accents.
   Palette: #0b1a2e #12385a #1fd1c9 #ffd23f #f25f5c. Style: stylised low-poly, soft bevels, no outlines.
   Must read at a glance: the sub, the path down. No text, no logos, no real people, no other games' characters."
```

- Use Codex's default model. Do not ask it to write game code; it only draws.
- Write the prompt from `GAME.md`: shot, light, palette, style, what must read. Never name a living artist, a film or another game.
- With the user's own drawings, pass them with `-i drawing.png` only after they say yes to sending them (`auto.md`, "When to stop and ask").
- Make two or three takes of each and keep the one that fits best. Throw away any with wrong counts (wheels, fingers, windows) or text.
- No Codex? Use any image tool the user has, or paint over a grey-box screenshot in Blender, or skip the pictures and write the shot in words. Say which.

These pictures are targets, not assets. Nothing from them ships in the game unless the user says so.

### 3. Write the look in `design/look/look.md`

| | |
|---|---|
| **Palette** | five or six colours with hex codes, and what each is for: ground, walls, the player, danger, reward, UI |
| **Value plan** | what is darkest and lightest on screen; the player and threats must stand out in a black-and-white screenshot |
| **Key light** | where it comes from, its colour, how hard the shadows are; the fill and the fog |
| **Materials** | how shiny, how rough, how detailed; flat colour, painted or PBR |
| **Effects** | the two or three effects that carry the mood (dust in the lamp, rain, embers), and which events get particles |
| **Camera** | lens, height, how it follows |
| **Never** | what breaks the look: pure black shadows, grey untextured floors, neon in a cosy village |

Put the palette into `src/tuning.json` as colour entries (`"#1fd1c9"`) so the panel can try them live.

### 4. The target shots file

`design/look/shots.json` names each shot and its picture. The `look.mjs` check reads it:

```json
{
  "size": [1280, 720],
  "pass": 4,
  "shots": [
    { "id": "start", "ref": "design/look/refs/start.png", "see": "the sub enters the trench, the path down is clear" },
    { "id": "chase", "ref": "design/look/refs/chase.png", "see": "eels close in, the lamp flickers" },
    { "id": "end", "ref": "design/look/refs/end.png", "see": "the leviathan's eye opens in the dark" },
    { "id": "title", "ref": "design/look/refs/title.png", "see": "the logo over the trench, Play is the first thing the eye finds" }
  ]
}
```

Show the pictures with `GAME.md`, under **Looks and sounds like**.

## Part 2. Check the look, before hand-over

### Give the game a way to stand in each shot

```js
// Put the camera, the player and the world in that shot's moment. No clock, no input.
window.__game.view = (id) => { views[id](); };
```

Write it with the grey boxes: the same three shots taken through the whole build show progress at a glance.

### Take the pictures on the real graphics card

```bash
cp <this skill>/kit/look.mjs dev/
npm run build && npm run preview          # in another terminal
node dev/look.mjs shots http://localhost:4174
```

It opens the built game in Chromium on the GPU (Metal, Direct3D or Vulkan), puts it in each shot, and saves the game picture, a side-by-side with the reference, and `sheet.png` with all of them in `design/look/check/`. The playtest's SwiftShader draws without a graphics card, so its screenshots are fine for rules and wrong for judging light. If only software drawing is available, `look.mjs` stops; `--software` goes on, and the critic must be told.

### The critic

A separate agent with fresh eyes (`team.md`), given only `sheet.png`, `design/look/look.md` and the scoring below. Never your opinion of it, never how it was made.

It scores each shot from 1 to 5 on:

| Criterion | 5 means |
|---|---|
| `reads` | the player, the goal and any danger are found in under a second; clear silhouettes |
| `palette` | only the look's colours, used for what they are for |
| `light` | a key light with a reason, readable shadows, the mood of the reference |
| `depth` | foreground, middle and background; no empty floors or blank walls, nothing floating |
| `finish` | no flat untextured surfaces, seams, z-fighting, stretched textures, black models or placeholder UI |

and writes `design/look/score.json`:

```json
{ "shots": { "start": { "reads": 4, "palette": 5, "light": 3, "depth": 4, "finish": 4,
  "faults": [{ "what": "the floor is one flat grey", "where": "bottom half", "serious": true }] } } }
```

A fault is serious when a player would notice it in the first ten seconds.

### The gate

```bash
node dev/look.mjs gate
```

Passes only when every shot scores at least `pass` (4 by default) on every criterion, no serious fault is left, and the scores are newer than the pictures. Fix the worst fault first, take the pictures again, ask a new critic. Stop after eight rounds and tell the user what is left.
