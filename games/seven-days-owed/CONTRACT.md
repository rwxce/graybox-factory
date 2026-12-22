# Contract

What every worker builds against. Read `GAME.md`, `design/look/look.md`, this, then `src/sim/core.ts` and `src/sim/content.ts` in full, and `src/sim/sim.ts`.

## Rules for everybody

- One shared working tree. **Edit only the files you own.** Need a change in another file: work round it and say so in your report. Never run git, never reformat other files. `package.json` stays as it is: no new packages.
- Type errors in files you do not own are someone else mid-edit. Yours must be clean: `npx tsc --noEmit | grep <your files>`.
- `src/sim/**` is pure: no DOM, no `Math.random` (use `w.rnd()`), no clock. TypeScript with erasable syntax only (no enums, no parameter properties): Node runs it straight. Imports end in `.ts`.
- Numbers someone would adjust for the whole game are in `src/tuning.json` (lead's file). Per-item numbers live in the item's own table. A capitalised constant holding a loose number needs a `// fixed: why` comment.
- Comments are short and say why. No dead code, no TODOs.
- Units: native pixels, 480x270 on screen, tile 16, hero about 46 px tall with `r` 6 at the feet. x, y of every body = its feet.
- **Ember (#ff8a3d) means danger and nothing else.** Teal (#6ff2d6) is the hero's side.
- Anything that costs money or uploads the user's files: stop and report. (Codex CLI pictures are approved.)
- Report in at most ten lines: what you did, command output that proves it, what is weak.

## Ids (all fixed; strings, art and code use exactly these)

| | |
|---|---|
| Weapons, warrior | sword greatsword axes hammer |
| mage | firestaff frostwand stormorb tome |
| archer | longbow crossbow daggers traplauncher |
| necromancer | scythe lantern bell blooddagger |
| Skills, warrior | whirl leap warcry charge groundsplit bulwark |
| mage | meteor blizzard lightning blink ward rift |
| archer | volley trapfield shadowstep mark piercer hawk |
| necromancer | raise detonate command boneprison drain plague |
| Cards, any | might vigour quick keen leech swift thorns greed |
| warrior | rage ironhide cleave momentum secondwind |
| mage | ember2 deepfrost conductor wellspring glasscannon |
| archer | steady barbed fleet doubleshot trapper |
| necromancer | legion bonelord gravecold bloodpact exhume |
| Monsters | ghoul hound bowbones bloat wisp shieldbones stalker cultist crawler knight · raised: thrall |
| Great monsters, day 1 to 7 | miller drowned ossuary moth twins hollowking stag |
| Places | wilds cave smith rescue shrine `lair:<boss>` |
| Biomes | village graveyard marsh wood crypt moor court |
| Traits | burn chain leech swift keen heavy frost fuel |

First met: ghoul crawler day 1; hound bowbones 2; bloat wisp 3; shieldbones 4; stalker 5; cultist 5; knight 6. `ghoul*` = elite.

## How things connect

- `Input` in, `World` changes, `w.events` out. The clock, blows, loot and levelling are in `sim.ts` (lead).
- `w.choice` open = time stands still until `inp.choose` answers. `days.ts` handles every answer. Labels are string keys.
- `src/events.ts` lists the events. New visuals or sounds hang on an event and its `kind`.
- Telegraphs are `Zone`s with `warn`; `t / warn` is how full they are. Player attacks are zones and shots with `team: 'hero'`.
- Content registers itself by being imported (`defWeapon`, `defSkill`, `defCard`, `defFoe`).
- `h.attack.move` names what the hands do, `<weapon><step>` (`sword0`, `sword2`); guard moves show as `h.guarding`.
- A class resource is `h.fuel`: rage, mana, focus 0-100; necromancer 0-5 (souls from kills).

## Art files

PNG, transparent background, **true pixels** (one art pixel = one image pixel, never upscaled), palette of `look.md` plus darker and lighter steps of it. Every sheet has an entry in the `sheets.json` of its folder:

```json
"warrior": { "file": "warrior.png", "cell": [80, 80], "foot": [40, 64],
  "anims": { "idle": { "row": 0, "from": 0, "n": 4, "fps": 5 }, "run": { "row": 1, "from": 0, "n": 6, "fps": 12 } } }
```

`foot` = the pixel in the cell that stands on x, y. Side views face **right**; the view flips them.

| Folder | Sheets |
|---|---|
| `assets/heroes/` | `warrior mage archer necromancer`: idle (4, side), hurt (2, side), run (6, side), down (6), up (6). Empty hands. `weapons`: cell 48x48, 16 rows in the id order above, 5 columns: forge 0,1,2,3, great. Each drawn pointing right; `"grip": {"sword": [12, 24], …}`. `icons`: 24x24, one per weapon, skill, card and trait, with `"index": {"whirl": [col,row], …}`. `portraits`: 64x64 for the four classes, death, smith, captive |
| `assets/foes/` | one per monster, raised and great monster: move (4), attack (3: wind-up, blow, recover), hurt (1), die (3). Common cell 64x64 (knight 80x80), great monsters 160x160 or 192x192, with `rage` (2) for their second half |
| `assets/world/` | `tiles`: 16x16, one row per biome in the order above: columns 0-5 ground variants (0 plain, used most), 6-7 path, 8-11 wall top variants, 12-15 wall front. `props`: any cell sizes in one atlas, `"index": {"tree": {"x":0,"y":0,"w":64,"h":96,"foot":[32,90],"solid":7,"light":0}}`. `things`: chest (closed, open), exit gate (shut, open), smith's forge, captive, shrine, pickups. `title` (480x270 background, layers if useful), `logo` |

Until a sheet exists the view draws a grey shape of the same size, so nobody waits.

## Who owns what

See `design/roadmap.md`.
