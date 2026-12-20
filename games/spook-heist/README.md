# SPOOK HEIST · A museum job done with fright

Four galleries at night, four pieces to steal. You are a small monster who cannot touch anyone and must never be seen. Your only weapon is fear.

SPOOK HEIST is a single-player 2D stealth game for desktop and mobile browsers, drawn like a doll's house cut open. Creep through the lilac shadow, rig the exhibits, then set them off one after another. A guard who gets three frights in a row runs out of the building and drops his keys. The keys open the case, and the vent takes you home.

## Play

From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/SpookHeist.html`; fonts and the icon are inside the file.

The game follows the language chosen on the Graybox Factory home page (Catalan, Spanish or English), then the browser's.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | A D or ← → | Tap where to go |
| Stairs and ducts | W S or ↑ ↓ | Tap the other floor |
| Walk to a prop and prepare it, or climb inside | Click it, or E next to it | Tap it, or Prepare |
| Open the case, get out of a prop | E | The same button |
| Set off the next prepared trap | Space | Fire |
| Pause | Escape | Pause button |

## How it works

- **Prepare, then scare.** Each prop takes a moment of work: loosen a painting, wind up a toy, wet the floor, unscrew a bulb, climb into a suit of armour. Stop halfway and the work stays done. Prepared props go into a numbered queue, and Space fires them in that order.
- **Chains.** A scare that comes within a few seconds of the last one adds to the chain. One fright puts a guard on alert and he radios his partner to come and look. Three in a row and he flees, leaving his keys on the floor.
- **Light and shadow.** In the lilac shadow you are safe unless someone walks right into you. In the yellow light, any guard facing you sees you. Being seen turns all the lights on and the room starts again. An unscrewed bulb makes new shadow.
- **The guards.** The normal guard takes three frights. The brave one takes five. The one with headphones hears nothing, so only things he can see will work. The torch guard melts the shadow in front of him. The dog is never scared and smells you even in the dark, but a toy keeps him busy.
- **The rooms.** The Egyptian Hall, Arms and Armour, Natural History (the dinosaur skeleton frightens two floors at once) and Modern Art (where you can stand on an empty plinth and be the art). Guards walk their rounds like clockwork, so you can learn the rhythm.
- **Stars.** One for never being seen, one if every guard fled, and one if it all happened in a single chain.

The first time you play, a short manual with a film on each card explains this; it comes back from the title screen and from Pause. Night 1 then guides you one step at a time, with an arrow over the next thing to use, until you win it. On a phone held upright, a small map of the whole building sits above a close view that follows the monster; guards outside the close view show as tabs on its edges.

Progress and stars are saved in the browser after every room.

## Build notes

Everything is drawn in code with a wobbly pen (`src/pen.ts`, `src/art.ts`, `src/chars.ts`, `src/scenes.ts`): there are no image files apart from the icon and the manual's short films. Music and sound are synthesised in `src/audio.ts`. The rules live in `src/sim.ts`, a fixed-step simulation that the game, the tests and the measuring tools share.

`npm test` checks every rule in `GAME.md` directly on the simulation, then opens the game in a browser, loses on purpose, and lets a scripted player (`tools/bot.mjs`) clear all four rooms two ways each using only the inputs a player has. `npm run measure` plays the same in Node and prints how long each room takes. The playtest also plays the guided first night on a 390 × 844 touch screen and checks that no HUD element covers another, the building or the monster, at four phone sizes and on a desktop. `tools/shot.mjs` takes screenshots, `tools/clip.mjs` records the short clip in `art/`, and `tools/manual-clips.mjs` films the manual's cards into `src/manual/` (all three need `npm run dev -- --port 5233`).

The icon in `art/icon-source.png` was generated with the Codex CLI.
