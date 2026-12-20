# OPEN CHANNEL

One night shift alone at a radio relay in the Pyrenees, in January. You are Aleix, covering for Jan, the missing operator. You keep the log, answer the calls on channels 1 to 6, and keep the generator running until dawn.

OPEN CHANNEL is a single-player, first-person psychological horror game for desktop and mobile browsers, recorded as if on an old VHS tape. The scripted playthrough takes about 19 minutes. Exploring and reading at your own pace can take longer. The radio is how you hear the night: a lorry driver stuck below the barrier, a boy asking for his father, a hiker lost by the bridge, and, after midnight, a voice on channel 7 that knows what your window looks like. There are no monsters to fight and nothing to shoot. There are six chapters and three endings.

## Play

Use a WebGL 2 browser, with sound on (headphones are better). From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/OpenChannel.html`; fonts and the icon are inside the file.

The game follows the language chosen on the Graybox Factory home page (Catalan, Spanish or English), then the browser's. Every spoken line has a subtitle.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | WASD or arrow keys | Drag the left stick |
| Hurry | Hold Shift | Drag the stick farther |
| Look round | Mouse (click to capture it) | Drag on the right half |
| Use, sit down, read | E, Enter or Space | Use button, or tap |
| Torch on or off | F | Torch button |
| Phone | Q or Tab | Phone button |
| Tune the radio | A and D, or drag | Drag |
| Look up from the dial | W or E | ▲ button |
| Answer on the radio | 1, 2, 3 | Tap the answer |
| Volume, hiding under the desk | W and S, or drag | Drag up and down |
| Pause | Escape or P | Pause button |

## How it works

- **The radio.** Hold the needle on a channel until the signal meter fills, and the voice comes through. Stations drift, so keep it there. A weak signal breaks up the subtitle as well as the voice. The voices are synthesised in the browser and pushed through a radio: you hear the shape of the words, the subtitle tells you what they say.
- **Look or listen.** While you are leaning over the dial you cannot see the room. Each time you look up, something may have moved: a chair, a coat, the shed door, a light between the trees.
- **The rules.** A sheet on the wall has three procedures and three handwritten rules. You will break them, because the night makes you. Each broken rule makes the rest of the night worse.
- **The logbook.** Each hour you write the weather log. The page before yours is in Jan's hand, dated tonight, and it describes your night, a little ahead of you.
- **Your phone.** Teresa, your boss, answers your messages before you send them.
- **Outside.** The weather station, the shed, the generator, the tower and the forest. Take the handheld radio. If you see someone standing at the edge of your torch, they will not move while you watch.
- **Under the desk.** At the end someone comes in. Keep the radio quiet enough by feel; if you are heard, the tape rewinds and you try again.
- **Endings.** What you answer on channel 7 and whether you go out after the hiker decide how the night ends.

Progress is saved in the browser at the start of each chapter; the title screen offers Continue.

## Build notes

The offline build embeds its artwork, material maps and fonts. The gloves, vehicle, forest and station equipment use runtime geometry. `src/world.ts` builds the cabin, the shed, the forest and the paths, and `src/looks.ts` paints the textures, the radio dial and the clock in code. `src/post.ts` is the tape: subtle colour bleed, grain, tracking lines, and the dissolves between scenes. `src/audio.ts` synthesises the static, the wind, the generator and every voice. The story is in `src/story.ts`, one generator per chapter; all text is in `src/lines.ts` and `src/strings.ts`, in three languages.

`npm test` builds the game and lets a scripted player play from the car to each of the three endings using only the inputs a person has. It reads at a normal pace and fails if a run misses its ending, any of the five fears, or logs an error. A run takes about 31–33 game minutes. `node tools/shot.mjs` takes screenshots and `node tools/clip.mjs` records the clip in `art/` (both need `npm run dev -- --port 5205`).

The icon in `art/icon-source.png` was generated with the Codex CLI.

## Material credits

The diffuse, normal and branch opacity maps in `src/materials` are WebP encodings of [Poly Haven CC0 assets](https://polyhaven.com/license).

- [Fir Tree 01](https://polyhaven.com/a/fir_tree_01)
- [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding)
- [Snow 02](https://polyhaven.com/a/snow_02)
- [Pine Bark](https://polyhaven.com/a/pine_bark)
- [Wood Table Worn](https://polyhaven.com/a/wood_table_worn)
- [Rusty Painted Metal](https://polyhaven.com/a/rusty_painted_metal)
- [Brown Leather](https://polyhaven.com/a/brown_leather)
- [Denim Fabric 03](https://polyhaven.com/a/denim_fabric_03)
- [Old Wooden Floor 02](https://polyhaven.com/a/old_wooden_floor_02)
