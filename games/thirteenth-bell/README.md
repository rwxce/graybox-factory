# THE THIRTEENTH BELL

Each night the sea draws back for thirteen strokes of a bell, and you go down to a drowned city to steal the light that keeps yours alive.

A first-person story with the look of an anime film, for desktop and mobile browsers. Five nights, a last bell and three endings; about 20 minutes. In Catalan, Spanish and English.

## Play

A new story begins with an opening of 76 seconds; Space, Enter, Esc or its button skips it, and the title shows it again.

Use a current browser with sound on. From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/ThirteenthBell.html`; everything is inside the file.

Go down when the sea opens. Every home with a lit window holds an ember: take it, and count the strokes. From the ninth the water rises; at the thirteenth the sea closes. A full lantern lights the street and calls those who guard it. At dawn, share what you brought among five districts. You rarely have enough.

| Action | Mouse and keys | Touch |
| --- | --- | --- |
| Walk | WASD | Left thumb |
| Look | Mouse, held by the game | Drag on the right |
| Run | Shift | Push the stick to its edge |
| Strike | Left button | Strike |
| Guard, as the blow lands | Right button | Guard |
| Dodge, the blow that cannot be guarded | Space and a direction | Dodge |
| Use the hand: take, open, give back, spare | Hold E | Hold Hand |
| Light and raise the lantern, or lower it and put it out | Q | Lantern |
| Pause and map | Escape | Top corner |

## How it works

- **The bell is the clock.** There is no timer on the screen: thirteen strokes, eighteen seconds each.
- **The lantern is lit by hand.** Lit, it shows you the street and shows you to them. Down, they do not see you from afar, and you hardly see at all.
- **Five embers fit in the lantern.** Each one makes you slower and easier to see, and those you fight harder. A wound knocks one out.
- **Guard late, not early.** A guard at the right moment opens them. Two or three openings bring them to their knees; then finish, or hold the hand and spare them.
- **A fall goes back to the last ember** you took or gave, or you can let the night go: the story then goes on with fewer lights. Five empty districts end it; you can go back to any evening.
- **Saving** is automatic, at every dawn and every descent.

## Build notes

The rules are in `src/sim/`, without browser code; `src/view/` only draws them. Words are in `src/script.js` and `src/strings.js`, numbers to tune in `src/tuning.json`.

- `npm run playtest` checks the tuning values and the fingers, weighs the models against the budget in `design/contract.md` (`tools/budget.mjs`; `npm run build` does it too and stops when they are over), proves the rules in Node (`tools/rules.mjs`) and plays in Chromium. `npm run test:webkit` plays the same in Safari's engine.
- `node dev/hands-on.mjs` wins a fight with a real held mouse, and with fingers.
- `node tools/fight.mjs` compares players who read the blows with players who guess. `npm run measure` plays whole stories against `dev/goal.json`. `node tools/length.mjs` says how long the story is.
- `node tools/fear.mjs` says whether a full lantern still frightens; `node tools/dodge.mjs` tries every dodge at the light; `node tools/mousejump.mjs` checks that the view stays still when the mouse is caught again; `node dev/blows.mjs` films the blows in real time.
- `node dev/look.mjs shots <url>` takes the pictures of the look gate.
- `node ../../skills/make-game/kit/play.mjs open --pc --freeze` plays from the shell, with time standing still between commands.
- `node dev/film.mjs <out.png>` puts the shots of the opening in one sheet; `src/film.js` is its list of shots. `node ../../skills/make-game/kit/solid.mjs` walks into everything that is drawn.
- `npm run models` builds the models again from their scripts in `models/`, with Blender, and packs them with `gltfpack`. A script run by hand leaves its model unpacked: three to four times bigger. `drowned-lite.glb`, the light body for phones, and `drowned-least.glb`, for the last of a crowd and whoever is far, come out with `drowned`.

The design is in `GAME.md`; credits are in `CREDITS.md`.
