# Feel, effects and sound

Feel is not art. It goes in with the grey boxes, because a game that answers every action is already more fun in grey than a silent one with models. Every event the player causes, or that happens to them, gets an answer they **see**, **hear** and, when it matters, **feel** in the body it happens to. An event that happens in silence is a bug, and the playtest fails it.

Read the `game-feel` guide in the `game-library` skill (`gamedev/skills/disciplines/game-feel/SKILL.md`) before you write the first answer: trauma-based shake, hit-stop, squash and stretch, and the mistakes. Its code is Godot; the patterns carry over line for line to Three.js.

## 1. The event table

List every event in `design/feel.md`, from the verbs in `GAME.md` and its win and lose:

| Event | See | Hear | Body and camera | Size |
|---|---|---|---|---|
| pick up a coin | yellow burst, the coin pops | two rising notes | — | small |
| get hit | red flash, the player squashes | low thud | the player shudders, 60 ms hit-stop | big |
| win | white burst, slow motion | arpeggio | wide shot | biggest |

Size the answers: the more an event matters, the bigger its answer. If everything shakes, nothing does.

**What is hit shakes, not the map.** Anything that happens many times a minute (a shot, a blow, a kill, a pickup) never moves the camera nor changes the light or the colour of the whole picture: its light stays round the place it lands. In Seven Days Owed every fireball shook the screen and every kill darkened it; it looked strong in a film of one blow and made the player dizzy in a fight. Keep the camera for the few events of a whole game, such as the ground opening or the end, and even then small. A wash of colour over everything is for the hours, dying and the end. In the first person the whole picture is the player's head: keep it for being caught or badly hurt.

Always on the list: every verb, every pickup or reward, taking damage, dying or getting caught, near misses, the start, a new stage or wave, the win, and every button in the menus (`menus.md`): hover, press, back.

## 2. Wire it with `src/feel.js`

The template has it. Describe each event once, then emit it where it happens:

```js
feel.define("hit", { sound: { notes: [140], type: "square", ms: 180, slide: 0.5 }, burst: { color: 0xff3344, count: 40 }, shake: 0.5, stop: 0.06 });
feel.emit("hit", player.position);
```

- `feel.update(dt)` once per frame before the world steps; when it returns false, the world holds still (hit-stop).
- `feel.shakeCamera()` after the camera is placed, for the few events that deserve it (part 1). Shake shrinks to a fifth with reduced motion on.
- `window.__game.feel` gives the playtest `counts` and `missing()`.

The template's playtest fails if any event fired without a sound and something to see, or if an event in the table never fired. Add each new event to the AI player's path so it fires.

`src/feel.js` is a start, not the ceiling. Grow it per game: squash and stretch on a visual child (never the collider), flashes on hit, trails, slow motion at the win, a zoom on a near miss.

### A hit that weighs, and a kill you can read

For any game with blows. The working example is Seven Days Owed: [`weight.ts`](https://github.com/rwxce/graybox-factory/blob/main/games/seven-days-owed/src/weight.ts) has the numbers and the clock, [`cleave.ts`](https://github.com/rwxce/graybox-factory/blob/main/games/seven-days-owed/src/view/cleave.ts) and [`deaths.ts`](https://github.com/rwxce/graybox-factory/blob/main/games/seven-days-owed/src/view/deaths.ts) draw the kills. Its numbers are a place to start from, for a fast game seen from above in a 480 × 270 picture; keep the steps between them and tune the rest by eye.

| Blow | World still | White | Squash | The body shudders |
|---|---|---|---|---|
| normal | 50 ms | 50 ms | 0.14 | 2 px |
| heavy | 67 ms | 67 ms | 0.2 | 3 px |
| critical | 100 ms | 83 ms | 0.26 | 4 px |
| killing | 117 ms | never on the one who dies | 0.3 | 4 px |

The shudder goes to and fro along the blow, thirty times a second, and dies away in about 0.3 s. The camera stays still. With reduced motion on, nothing shudders.

- **One kill per kind of weapon.** The death tells which weapon did it, so choosing another one changes what you see. A sword cuts along the line of that very swing, a hammer squashes flat, an arrow stays in the body, fire leaves ash, ice breaks, a lantern pulls the soul out. No new drawings are needed: take the monster's own picture and move, split or recolour its pixels, and it works with every monster. In 3D, the same idea with its own mesh. Give each kind its own sound too.
- **A table from "what hit it" to "how it dies"**, and a check that fails when a blow has no death. Without it the sword gets all the care and the other classes are forgotten, as happened to us.
- **The one who dies keeps its colours.** The instant the world stands still is the one the eye gets to look at, and a white shape says nothing. A thin white rim, and the body in front of the hero and of the weapon's trail. Do not darken the picture to make it stand out: at one kill a second, the map flickers.
- **Stops have a budget.** Many small stops make a crowd slower to beat. Leave 0.25 s between the stops of normal blows and 0.35 s between whole big ones; two bodies hit at once share one stop. Afterwards the world gives the time back by running up to 25 % faster, never while an enemy announces a blow. If it still owes more than 0.1 s, a normal blow stops it 17 ms and a big one 0.7 of its time. The `feel.js` of the template only holds the world still: the rest is the class `Clock` in `weight.ts`.
- **At most three flashes in any second**, all together, because more can harm people with photosensitive epilepsy. Count them in one place, and let the blow keep its stop and its sound when it loses its flash.
- **Several killed by one blow are one event.** Push the bodies apart, in the picture only (there, about 34 px between them and 24 px at most each), with one outline round the group, 0.05 s between one fall and the next, one number with the total, and the effects of the ground and the air once.

Before saying it is done, look and measure:

- **Film a killing blow of every weapon frame by frame** and ask: can you tell who died in every frame? That is how we found a white blob, and monsters that vanished at once with some weapons. [`kills.mjs`](https://github.com/rwxce/graybox-factory/blob/main/games/seven-days-owed/dev/hit/kills.mjs) makes the strips, old beside new.
- **Look at the corners of the picture during a blow**, frame by frame: far from it nothing moves and the light stays. The part "the map stays still" of [`play.mjs`](https://github.com/rwxce/graybox-factory/blob/main/games/seven-days-owed/tools/play.mjs) does it for sixteen weapons and skills.
- **Kill several small monsters with one blow** and look again. Effects that suit one kill add up to a white patch.
- **Seconds to win, for each weapon**, with the same scripted player before and after: no fight slower. There, all 36 pairs came out as quick or quicker, 5.9 % on average, and no warning was cut short.

## 3. Effects

Effects carry the look (`look.md`): the two or three that make the mood, plus a burst or flash for every event in the table.

- **Own particles** in Three.js for most things: one `Points` or instanced mesh per pool, additive for light, normal blending for smoke. Brick Rally's [`fx.js`](https://github.com/rwxce/graybox-factory/blob/main/demo/src/fx.js) has drift smoke, flame and splashes in one draw call each.
- **[Effekseer](https://effekseer.github.io/)** (MIT) for authored bursts: Brick Rally's wall burst. Load it after the first frame.
- **Light that moves**: a point light that flares with the burst does more than twice the particles.
- **Post-processing** (`postprocessing`): bloom only on what glows, vignette, a colour grade towards the palette. Keep the toggle back to grey boxes.
- Read the `game-visuals` guide in `game-library` for weather, glow, reflections and "make it cinematic".

Budget: the game still runs at 60 fps on the weakest device in `GAME.md`. Pool everything, never create geometry per frame.

## 4. Sound is on by default

Every game ships with sound, unless the user says no.

- **Effects**: synthesized with the Web Audio API, no files to license or download. `feel.js` plays short notes; grow it into real patches per game (noise through a filter for wind and impacts, detuned oscillators for engines). Brick Rally's [`audio.js`](https://github.com/rwxce/graybox-factory/blob/main/demo/src/audio.js) is the full example: an engine, tyres, one-shots on game events and offline rendering for tests.
- **Voices without recordings**: a buzz through two or three moving filters that says the vowels of each word and nothing else, over the subtitle: "vamos a jugar" is "ao a ua". `kit/vowels.js` gives them from the line on screen, in Catalan, Spanish and English. Join the vowels inside a word, leave a short silence between words and a longer one at a comma, and give each about 0.085 s or more. Who speaks is in the pitch, the size of the mouth and the pace. [`voice.ts`](https://github.com/rwxce/graybox-factory/blob/main/games/seven-eyes/src/audio/voice.ts) of Seven Eyes is a full example. For recorded voices and lips, `talking-characters`.
- **Ambience**: one loop that sets the place (hum, wind, water), quiet under everything.
- **Music**: a loop from the `game-music` skill if the user's computer can run it, or a small step sequencer in Web Audio like Brick Rally's. It ducks under big effects.
- Start the `AudioContext` on the first key, click or tap. **M** mutes, and a speaker button does the same on touch screens; remember the choice.
- Playtests cannot hear. They check that every event has a sound (`missing()`); for the mix, render the event log offline to a WAV as Brick Rally's `audio.js` does, and listen once.

## 5. The feel gate

Before the look check (`auto.md`), all of these pass:

- [ ] Every event in `design/feel.md` is wired, fires in a playtest, and `missing()` is empty.
- [ ] The biggest answer goes to the event that matters most.
- [ ] Every input answers within one frame, even if the action itself takes time.
- [ ] Sound on by default, mute works, nothing plays before the first input.
- [ ] Two minutes of the busiest fight: the camera never shakes, and the map keeps its light and its colours.
- [ ] Reduced motion cuts shake and flashes.
- [ ] With blows: every weapon kills in its own way, and in every frame of the kill you can tell who died, alone and in a pile (part 2).
- [ ] Still 60 fps with every effect on at once, measured on the real graphics card, not in the playtest's SwiftShader.
