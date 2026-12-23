# Contract

What everybody builds against. Read `GAME.md`, `design/look/look.md` and its picture `design/look/refs/style.png`, `design/cases.md` (the script), this file, then `src/types.ts`, `src/sim.ts`, `src/cases/canelons.ts` (the model case) and the module you touch.

## For everybody
- One shared working tree. **Edit only the files you own.** Need a change elsewhere: work round it and say so in your report. Never run git. Never touch `package.json`. No new packages. Do not start other agents.
- TypeScript with erasable syntax only (Node runs `src/sim.ts`, `src/track.ts` and `src/cases/**` straight, so those import nothing from the page). Imports end in `.ts`. Yours must be clean: `npx tsc --noEmit | grep <your files>`; errors elsewhere are somebody mid-edit.
- Comments short, saying why. A capitalised constant with a loose number ends in `// fixed: why`.
- **Ember `#d8452e` is only for the finger and what it points at.** No pure red on props or clothes; use browns, plums, mustards, greens.
- No real brands or people, no uploads, nothing paid, no Codex.
- See your work: run your own server, `npx vite --port <yours> --strictPort` in the background, then
  `GAME_URL='http://localhost:<yours>/?case=<id>&v=0&fast' node tools/peek.mjs <out folder> 1280x720 '<js>'` where the js may use `shot(name)`, `wait(ms)`, `look()` (waits until the child has finished talking) and `g(fn)` (runs in the page; `__game.table` has `go(room)`, `seek(second)`, `choose(thing)`, `show()`, `verdict(v)`). Use `390x780` for a phone. **Read the pictures you take.** Stop your server when you finish. The computer is shared: one browser at a time.
- `LOCALE=ca-ES|es-ES|en-GB` chooses the language.
- Report in at most twelve lines: what you did, the output that proves it, what is weak.

## Cases (`src/cases/<id>.ts`)
A case is data: `rooms`, `things` with tracks over time, and `rungs`. The words come from `design/cases.md`: keep the Catalan as written, one array item per bubble (`/` separates bubbles). **Spanish and English are adapted so that the joke works**, not translated word by word; at most 14 words each. Typographic apostrophe ’ in Catalan and English.
- **It is solved by looking.** Somebody who cannot read the bubbles understands from the scene what happened. Act it: anticipation, the deed, a look round, a consequence. Something funny happens in every room even when it proves nothing.
- `seconds` 12 to 16. The world is 16 units wide; people enter at x 0.4 or 15.6; walking speed 2 to 3.5 units a second; the middle of the action between x 3 and 13. A child is about 5.6 tall, an adult 7.6. z: 0 wall, 1-2 furniture, 2.5-3.5 people, 4+ in front of everything. y is up from the floor: sitting on a chair or a sofa, y 0.75.
- **Every rung has a proof of its own**: a different thing from the other rungs, or the same person in another room or at a clearly different deed (then the windows must not overlap). Each proof window lasts at least 1.5 s and is fully in view, not hidden behind anything.
- Whatever else could fairly disprove the claim must be a proof too (with its own `answer` if the usual one does not fit), and whatever only looks suspicious is a `decoy` with a funny answer. A rung may be marked `backs: true` when the proof confirms what was said.
- What a puppet holds or wears can be pointed at as `person:hand`, `person:hat`, `person:back`. Its name goes in `HELD` (`src/art/names.ts`: append only your lines, at the end).
- Scenery the finger should ignore: `tap: false`. Everything else tappable has a real name in three languages. 5 to 9 tappable things in all.
- `picture`: the claim without words, two or three sprites or heads; `'no'` first crosses it out.
- `so`: three answers for pointing at nothing, in that child's voice. `blind`: how they wriggle out when judged rightly without proof. `ending`: one line for Epiphany morning, for each gift.
- Line fields: `mood` (see `MOODS` in `src/scene/face.ts`), `wait` (silence before it: use it, comedy is timing), `marks` on the big face, `peek` for a head that looks in from the side, `up` for a head that sinks (0.4 = only the eyes).
- Twin versions (`variants: 2`): `make(1)` has a **visibly different scene** and the opposite truth, and at first sight looks the same.
- Clothes: keep each child's from `src/cases/cast.ts` unless the story changes them.
- A clock: `room.clock = { from, to }` in minutes since midnight; any set.
- `order`: `truth` (default), `llufa`, `protect`, `expired`, `free`.

## Sprites (`src/art/<your file>.ts`)
`def('name', { w, h, draw: (state) => svg })`, 100 drawing units = 1 unit of the theatre, the foot of the thing at the bottom edge, centred. The machine adds grain and the cream paper edge. Look at the style picture: painted card with **light and shade inside each shape** (a darker side, a lighter top, a few brush marks and details: seams, patterns, handles), never one flat fill, no thin black outline all round. Leave 6 units of margin inside the box. Names are global: prefix yours with your case if they are not of general use. Reuse what exists (`src/art/props.ts` and others').

## Events (`src/events.ts`)
Everything that happens is `emit`ted by name; sound and effects listen with `on`. New event: ask the lead.

## Case ids
canelons, gat, ovelles, junts, torronet, advocada, joguines, nassos, marti, raim, bruna, queralt, camells, reis.
