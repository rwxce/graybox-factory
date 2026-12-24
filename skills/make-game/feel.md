# Feel, effects and sound

Feel is not art. It goes in with the grey boxes, because a game that answers every action is already more fun in grey than a silent one with models. Every event the player causes, or that happens to them, gets an answer they **see**, **hear** and, when it matters, **feel** in the camera. An event that happens in silence is a bug, and the playtest fails it.

Read the `game-feel` guide in the `game-library` skill (`gamedev/skills/disciplines/game-feel/SKILL.md`) before you write the first answer: trauma-based shake, hit-stop, squash and stretch, and the mistakes. Its code is Godot; the patterns carry over line for line to Three.js.

## 1. The event table

List every event in `design/feel.md`, from the verbs in `GAME.md` and its win and lose:

| Event | See | Hear | Camera | Size |
|---|---|---|---|---|
| pick up a coin | yellow burst, the coin pops | two rising notes | small shake | small |
| get hit | red flash, the player squashes | low thud | shake, 60 ms hit-stop | big |
| win | white burst, slow motion | arpeggio | wide shot | biggest |

Size the answers: the more an event matters, the bigger its answer. If everything shakes, nothing does.

Always on the list: every verb, every pickup or reward, taking damage, dying or getting caught, near misses, the start, a new stage or wave, the win, and every button in the menus (`menus.md`): hover, press, back.

## 2. Wire it with `src/feel.js`

The template has it. Describe each event once, then emit it where it happens:

```js
feel.define("hit", { sound: { notes: [140], type: "square", ms: 180, slide: 0.5 }, burst: { color: 0xff3344, count: 40 }, shake: 0.5, stop: 0.06 });
feel.emit("hit", player.position);
```

- `feel.update(dt)` once per frame before the world steps; when it returns false, the world holds still (hit-stop).
- `feel.shakeCamera()` after the camera is placed. Shake shrinks to a fifth with reduced motion on.
- `window.__game.feel` gives the playtest `counts` and `missing()`.

The template's playtest fails if any event fired without a sound and something to see, or if an event in the table never fired. Add each new event to the AI player's path so it fires.

`src/feel.js` is a start, not the ceiling. Grow it per game: squash and stretch on a visual child (never the collider), flashes on hit, trails, slow motion at the win, a zoom on a near miss.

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
- [ ] Reduced motion cuts shake and flashes.
- [ ] Still 60 fps with every effect on at once, measured on the real graphics card, not in the playtest's SwiftShader.
