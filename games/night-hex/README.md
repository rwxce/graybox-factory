# NIGHT HEX

A museum at night. You are a thief, and a witch. You cannot fight the guards, so you hex the art: a painting whose eyes follow, a statue that turns its head, armour that knocks from inside. When a guard looks at a hexed piece he screams, drops his torch and runs, and while the way is clear you lift the piece off the wall and carry it out through the loading dock.

NIGHT HEX is a single-player first-person stealth game for desktop and mobile browsers. There are three nights in a run. The scripted player, which never fumbles a spell, clears each night in about 3 to 12 minutes; a person takes longer. Only the guards hunt you: there are no monsters.

## Play

Use a WebGL 2 browser with sound on. From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/NightHex.html`; the art, fonts and icon are inside the file.

The game follows the language chosen on the Graybox Factory home page (Catalan, Spanish or English), then the browser's.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | WASD | Left stick |
| Run (loud) | Hold Shift | Push the stick far |
| Look | Mouse (click to capture it) | Drag on the right half |
| Use, hide, listen to the cat | E | E button |
| Lift a piece | Hold E | Hold the E button |
| Hex the piece you look at | R | R button |
| Choose a hex | 1, 2, 3, Tab or wheel | The button with the hex name |
| Fingertip light | F | F button |
| Cloak | Q | Q button |
| Pause | Escape | Pause button |

The pause menu also has the sound and the **shake** of the camera when a guard screams, a hex cracks or you are seen: full, less or none. With none, the words, the sounds and the red picture still tell you.

While casting: **Gaze** is a rune you trace over the piece with the mouse or a finger; **Knock** is a combination of arrows (WASD or arrow keys, or the pads); **Wail** is a rhythm: tap Space, J, K or click as each ring closes. R or Escape lets the spell go.

## How it works

- **Dread** is your magic. Every hex costs it, every guard you frighten refills it, and the fingertip light and the cloak drain it. In the dark it creeps back to 30.
- **Light** gives you away: the green emergency lights, the guards' torches, the display lights on the targets and your own finger. The eye at the bottom of the screen shows how visible you are.
- **Sound** too: running, carrying, and a botched cast, which cracks loudly enough to bring every guard near.
- **The guards.** One guard watches each target; others walk rounds. A hex fires when a guard looks at the piece. A frightened guard comes back after 20 s, more alert, and ignores that piece for two minutes. Some guards don't believe in one kind of hex.
- **Hiding.** Step behind one of the red curtains (E) to hide. The cloak makes you invisible for 6 s, three times a night; casting or lifting a piece breaks it.
- **The black cat** walks up to you. Listen to it (costs a little Dread) and it tells you who is a skeptic, where a spellbook is, or how to use the cloak. Ignore it and it meows. If it hisses, a guard is about to turn the corner.
- **Spellbooks** teach Knock and Wail.
- **Carrying out.** With a piece in your arms a line at the top says where it goes (the loading dock, at the east end of the long corridor under the green exit sign), which way to turn and how far; a pale green diamond over the dock door shows through walls.
- **The night.** Each time a guard sees you the alarm rises; at three the doors lock in 60 s. Lift the last target and the emergency lights die and every guard hunts you, searching where you were last heard. Caught is a lost night; you have three graces per run. Progress is saved after each night.

## Build notes

All rules are in `src/sim.ts`, a fixed-step simulation with plain data, so the scripted player in `src/autopilot.ts` can copy the world and play its plans forward to see whether a guard would notice. `src/view.ts` and `src/art.ts` draw the museum with three.js. The guard is a rigged, animated model made by GPT 6.3 Astra (`node tools/pack-guard.mjs <guard.glb>` packs a new one); the cat and the gloved hand are built in code. Every number to tune is in `src/tuning.json` (`?panel=1` on the dev server shows them).

- `npm test` checks the tuning values, checks about 50 rules of the simulation, then plays in a browser: tracing a rune, losing and retrying, the scripted player winning night 1, a phone in Spanish, and the camera's shake at full, less and none.
- `npm run measure` plays night 1 over three seeds in Node and prints the median length; `dev/goal.json` is the goal (4 to 7 minutes, won, no stretch over 45 s without a decision).
- `node tools/shot.mjs` takes the art screenshots; `node tools/clip.mjs` records the home page film in `art/`.
- `node tools/fetch-art.mjs` downloads and packs the Poly Haven models and textures.

The design and every change to it are in `GAME.md`; credits for the art are in `CREDITS.md`.
