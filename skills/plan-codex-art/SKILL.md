---
name: plan-codex-art
description: Plan the pictures a game needs before asking Codex CLI for any, so that few calls give art that stays. Decides what each piece is for, its size on screen and who makes it (code, a free pack, Blender or Codex), approves one sample per family inside the running game, and draws through a script that checks and logs every call. Use before the first Codex drawing of a game (style picture, sprites, textures, icons, logo, key art, concept for a 3D model), before drawing any picture again, and when the Codex quota is low or spent.
---

# plan-codex-art

A drawing costs quota that the whole day's work shares, and most waste is decided before the call: the size was not known, the prompt left something open, the family was drawn before its first piece had been seen in the game. One game made 81 calls and emptied the short quota window in 50 minutes; 34 of those pictures were not even drawn by the image tool, and eleven pieces were done twice.

There is **no fixed number of calls**. A short game may need three, a long one many. The number comes from this game's plan, and grows with the game when the plan says why.

## 1. Write the plan

Copy `kit/draw.mjs` from this skill into the game's `dev/` folder, and write `design/art-plan.json`, most valuable piece first. If the quota ends halfway, what is missing is what matters least.

```json
{
  "style": {
    "words": "chunky pixel art, thin near-black outline, light from the upper left, never glossy",
    "palette": ["#14101f night", "#c9b48a bone", "#6ff2d6 magic"],
    "picture": "design/look/refs/start.png"
  },
  "sizesSeen": "design/art/seen/sizes.png",
  "families": { "foes": { "sample": "ghoul" } },
  "reserve": { "calls": 2, "why": "the boss changes shape, which often needs an edit" },
  "changes": [],
  "pieces": [
    { "id": "start", "role": "style", "maker": "codex", "size": [1280, 720], "for": "the look everything else follows", "why": "it is the decision itself", "draw": "…" },
    { "id": "ghoul", "role": "game", "maker": "codex", "family": "foes", "size": [64, 64], "frames": [4, 3], "empty": [12], "background": "#ff00ff", "for": "the common enemy: seen ten at a time, must read as slow", "why": "needs anatomy no pack has in this style", "draw": "…" },
    { "id": "crate", "maker": "pack", "size": [32, 32], "for": "cover" }
  ]
}
```

| Field | |
|---|---|
| `size` | width and height **on screen**, in pixels, of one cell. The picture arrives much larger: cut it at double for dense screens |
| `frames` | columns and rows of a sheet; `empty` lists the cells left blank. No picture can be longer than 3:1 |
| `background` | `scene` (a full picture, the default), `transparent`, or a flat `#rrggbb` that code removes |
| `role` | `style`, `icon` and `title` use Codex's default model; `game`, what ships in play, uses `gameModel` (`gpt-6.3-astra` unless the plan names another) |
| `refs`, `text`, `calls` | pictures to attach; the only words allowed in the picture; calls expected, if more than one |

**Who makes it.** Take the first that gives the look: **code** (shapes, particles, gradients, plain icons, bars, recolours, mirrored or turned copies), a **CC0 pack** (`make-game/assets.md`), **Blender** (anything seen from several angles, or many frames of one thing), and then **Codex**, for what needs a hand: characters, painted surfaces, key art. In 3D, Codex usually draws only the style picture and a concept or two.

A background or a title picture can also be the style picture, if the page the user approves says so: one call, two uses.

**The estimate** is the planned calls plus a reserve with its reason. Tell it to the user with the page they approve; when they asked for drawn art, that is the yes, and nobody waits for another. `node dev/draw.mjs plan` adds it up and lists what is not ready. When the game grows, add the pieces and a line in `changes`.

## 2. Size first

One style picture may come before anything is built (`make-game/look.md`). Everything else waits for the grey box: put a flat stand-in of the planned size in the running game, at the real camera and on the smallest screen, and look. Is it found at a glance? Does it collide as it looks? Change the number now, when it is free. `sizesSeen` is the screenshot where you looked.

## 3. One sample per family

Pieces that share a hand (the monsters, the weapon icons, the grounds) are a family. Draw **one** (a piece, or a whole sheet if that is how it is drawn), the most demanding of the usual ones, take it all the way into the game, and look at it moving, at its real size, over the real ground. If the size, the outline or the prompt was wrong, it was wrong once.

```bash
node dev/draw.mjs draw ghoul --dry-run     # read the prompt; free
node dev/draw.mjs draw ghoul
node dev/draw.mjs approve foes --shot design/art/seen/ghoul.png
```

An agent approves it, preferably not the one that drew it. From then on the sample goes attached to every drawing of the family.

**An icon or a logo the person picks** starts as one sheet: four to six different ideas in one call, equal cells, no lines between them. Show it numbered, with each idea also at 64 and 32 pixels, and draw alone and large only the one they choose.

## 4. The prompt

You write `draw`; the script adds the style, palette, sheet, size, background and the order to use the image tool. Good words say what is seen and leave nothing open:

- one subject, its parts and **their count** ("one millstone, in the right hand"), the view and which way it faces;
- for a sheet, what is in each cell, by row;
- what must read first, and what may be plain;
- for a texture: seamless, flat light, and **no objects in it**. Anything that stands on the ground is another piece.

**Before each call**, read the dry run as someone who knows nothing of the game. Could it be drawn two ways? Do two sentences disagree? Is there more detail than the size can show? Do all frames keep one scale, the blow included? That minute is the cheapest repeat.

## 5. Draw, and repeat only with a reason

`node dev/draw.mjs draw <id> <id>…` draws in order. It keeps every take in `design/art/takes/` with its prompt, looks at shape, background and cells, and says whether the image tool was really used.

When something is wrong, first try code: crop, scale, recolour, remove the background, move a cell, mirror, take a good cell from an older take. If it cannot, repeat naming **the fault**, one that can be pointed at or measured:

```bash
node dev/draw.mjs draw ghoul --fault "two lanterns in the blow frame; there must be one, in the left hand"
```

That edits the last take and keeps the rest. "Could be better" is not a fault. After two repeats, the approach is wrong: simplify the piece, split it, change its maker, or start from a new sample.

The script refuses the usual mistakes. With a good reason, `--because "…"` goes ahead and the log keeps it.

For the finished file at its exact size, `asset_report.py` and `build_preview_sheet.py` in `game-library` (`create-game-assets`) check colours, alpha and a whole set side by side.

## 6. When the quota is low

`node dev/draw.mjs status` shows what is left to draw and the quota as Codex last reported it; other work on the same account spends it too. If it will not reach the end:

- draw in the order of the plan, and leave the repeats for last;
- keep a decent stand-in for each missing piece, made with code or a pack, so the game can be played and published;
- when it ends, the script stops and prints the list to go on with. Carry on with other work, and go back to the list when the window opens, without being asked.

## With several agents

One worker owns the plan, the log and the calls of a game (`make-game/team.md`); the others ask for pieces and use stand-ins. Two artists at once draw before seeing each other's sample.

## At the end

Read `design/art-log.md`: calls against the estimate, each repeat and its fault, each override. What would have avoided the repeats in another game goes through `learn-from-games`. The takes are heavy: keep `design/art/takes/*.png` out of git except the approved samples, which later drawings start from. Commit the plan, the log (it is what remembers what is drawn), the prompts and the finished files, with their line in `CREDITS.md`.

## Gotchas

- **The picture looks like clip art made of polygons.** Codex drew it with a script. The usual cause is asking for an exact size in small pixels or a very long strip, which its image tool cannot give. Ask for the shape, and scale it with code.
- **An object is baked into the ground** and repeats everywhere. The texture prompt named it. Draw it apart.
- **A thing changes size when it acts.** The pose with the raised weapon was squeezed into its cell. Give the sheet a larger cell and say that the body keeps its height.
- **It is lovely at full size and mud in the game.** Nobody had looked at it at 16 pixels. At that size a plain icon made with code often wins.
