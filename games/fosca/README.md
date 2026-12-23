# FOSCA · The Light Below

Four dead beacons between the surface and the bottom of a trench. You pilot the Fanal, a one-seat research sub, and carry light down to them.

FOSCA is a single-player 3D descent for desktop and mobile browsers. Gather light pearls, spend them to light each beacon, and each lit beacon lets the hull go deeper: reef, twilight, midnight, abyss. Scan the creatures you meet to fill the logbook. Something at the bottom has been waiting for the light to come back.

## Play

Use a WebGL 2 browser. From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/Fosca.html`; fonts and the icon are inside the file.

On a computer the pointer is captured when you dive, so the mouse steers without clicking.

The game follows the language chosen on the Graybox Factory home page (Catalan, Spanish or English), then the browser's.

| Action | Keyboard | Mouse | Touch |
| --- | --- | --- | --- |
| Forward and back, turn | WASD or arrow keys | Move the mouse sideways to turn | Drag the left stick |
| Rise and sink | Space and C | Move the mouse down to rise, up to sink (inverted) | ▲ and ▼ |
| Boost | Hold Shift | — | Hold Boost |
| Lamp on or off | L | — | Lamp |
| Throw a flare | F | — | Flare |
| Sonar | R | — | Sonar |
| Light a beacon | Hold E next to it | — | Get close with enough pearls: it lights by itself |
| Pause | Escape | Escape frees the pointer and pauses | Pause button |

## How it works

- **Pearls and beacons.** Pearls hang in strings along the canyon, in rings inside the stone arches and in spirals round the vents. Collect them quickly and the chime climbs. The next beacon shows how many it needs. A lit beacon repairs the hull, recharges the battery, refills flares and is where you return if the sub is lost.
- **Depth limit.** The red line on the depth gauge is as deep as the hull holds. Below it the hull takes damage and the sub is pushed back up. Each beacon moves the line down.
- **Battery.** It drains slowly, faster with the lamp on and much faster with boost. Pearls, lit beacons and hot vents recharge it.
- **Scanning.** Keep the lamp on an unknown creature until the ring closes. There are seven entries in the logbook.
- **Jellyfish** sting on contact. Go round them.
- **Lantern eels** live from the midnight zone down. They chase light: a lamp pointed at one draws it from far away. Switch the lamp off and it loses you after a few seconds, or throw a flare and it goes for that instead.
- **Sonar** marks nearby pearls, the three lost probe capsules hidden in each zone, and any eel in range.
- **Capsules** give pearls, repair the hull and refill flares.

Progress is saved in the browser at every beacon and capsule.

## Build notes

Everything is generated when the game loads: there are no texture or model files. `src/textures.ts` paints each material from a height field and derives colour, normals and roughness from it. `src/terrain.ts` holds the one height function that shapes the canyon, collides the sub and places everything else. Sound is synthesised in `src/audio.ts`.

`npm test` (with `npm run dev -- --port 5199` running) lets a simple pilot play from the first dive to the surface using only key presses, and fails if it cannot finish or the page logs an error.

The icon in `art/icon-source.png` was generated with the Codex CLI.
