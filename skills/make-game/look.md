# The look

A game looks finished when every picture of it agrees with one decision about colour, light and mood, taken before the first model. Without that decision each piece is chosen alone, and the result is a pile of good assets that do not belong together. This file has two parts: the decision (in the creative phase) and the check (a gate before hand-over).

## Part 1. Decide the look, before the yes

Do this after `genre-research` and before you show `GAME.md`. The user approves the look with the same yes as the game.

### 1. Three target shots

Pick the three moments a player will remember and a stranger will see first: usually the opening view, the busiest moment of play, and the climax or the ending. Add a fourth, the **title screen**, designed with `menus.md`. For each, write one line: where the camera is, what is in frame, what is happening.

Each ending is a target shot, judged as soon as it can be reached. So is the title with a saved game.

### 2. One style picture

Draw **one** picture before the yes: the target shot that decides most, usually the busiest moment of play. Describe the other shots in words, in the same `look.md`: light, colours, what is in frame. One picture is enough to say "yes, like this" or "no", and the others would repeat its answer. Draw a second only when it settles something the first cannot, such as a second world with another light, and say which.

Load the sibling skill `plan-codex-art` first. It starts the game's art plan with this picture and draws it with its script, on [Codex CLI](https://github.com/openai/codex)'s default model.

- Write it from `GAME.md`: shot, light, palette, style, what must read. Say where the camera is and how big the player is in the frame. Never name a living artist, a film or another game.
- Attach the user's own drawings only after they say yes to sending them (`auto.md`, "When to stop and ask").
- If the user does not like it, ask what is wrong in one line and edit the same picture.
- No Codex? Use any image tool the user has, or paint over a grey-box screenshot in Blender, or write the shot in words. Say which.

Copy the take you keep to `design/look/refs/<shot>.png`. It is a target, not an asset, unless the page the user approves gives it a second use, such as the background or the title picture.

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

`design/look/shots.json` names each shot. The `look.mjs` check reads it. A shot without `ref` is judged by its words in `see`, next to the `style` picture:

```json
{
  "size": [1280, 720],
  "pass": 4,
  "style": "design/look/refs/chase.png",
  "shots": [
    { "id": "start", "see": "the sub enters the trench, the path down is clear" },
    { "id": "chase", "ref": "design/look/refs/chase.png", "see": "eels close in, the lamp flickers" },
    { "id": "end", "see": "the leviathan's eye opens in the dark" },
    { "id": "title", "see": "the logo over the trench, Play is the first thing the eye finds" }
  ]
}
```

Show the picture with `GAME.md`, under **Looks and sounds like**.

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

A game for phones too has a second list, `design/look/shots-phone.json`, with its own `size`. Name it at the end of the command that takes the pictures. They go to `check/phone/` and its scores to `score-phone.json`, so both lists can run at the same time.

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

and writes `design/look/score.json` (`score-phone.json` for the phone's list):

```json
{ "shots": { "start": { "reads": 4, "palette": 5, "light": 3, "depth": 4, "finish": 4,
  "faults": [{ "what": "the floor is one flat grey", "where": "bottom half", "serious": true }] } } }
```

A fault is serious when a player would notice it in the first ten seconds.

### The gate

```bash
node dev/look.mjs gate                                   # the computer's list and, if there is one, the phone's
```

Say "it passes" only of this command, without a name, and after reading its answer. It passes only when every shot of both lists scores at least `pass` (4 by default) on every criterion, no serious fault is left, and the scores are newer than the pictures.

### The rounds

Critics give opinions, each with a clean context. One reader, the lead or whoever runs the look, keeps the opinions together in `design/look/faults.md`: for each fault, where it is, the words of each critic, and what was changed. The critics never see that file.

- **Before a repair, look there for the same place.** "A sticker", "a stuck-on stone" and "paper" on one corner are one fault in the words of three critics.
- **A fault named twice is not retouched on the surface again.** Another tone, border or size will come back a third time. Open what draws it and make it another way, or do without it, and look at it in the running game before anyone judges it.
- **After a repair, the same critic looks again**, only at the `<shot>.side.png` of the shots that failed, and changes only their scores. It is not told what you did. If your tool cannot wake it, a new one gets those shots alone.
- **Before the last look, ten pictures from places nobody chose**: a closed street, a door from the side, a corner. Look for what floats, ends in a cut or was never finished.
- **When all of them pass, one critic with a clean context judges everything, once**, and writes the scores from nothing, `score.json` and the phone's if it has its own list: those are the ones that count. What it fails is repaired and goes back to it alone, not to another new one. If only its taste is left, stop there: note it in `faults.md` and leave its scores as they are.
- **If the art changes after the gate is green**, a new critic with a clean context judges the shots that changed and writes their scores. One that had scored them before does not.

Repair the worst first, and several shots in one round when you can. Stop after eight rounds, counting every time a critic looks. If the gate is still red, tell the user what is left.
