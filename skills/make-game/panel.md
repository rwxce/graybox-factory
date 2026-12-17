# The control panel

A panel for the development phase. The user drags sliders while they play; you change the same values through `window.__game.tuning`. When the game is finished it is removed. Players never get it.

## The rule: when to add an item

**Add it the moment you write it, if someone may want to adjust it.** That means a number, colour or switch that changes how the game:

- **feels**: speed, jump, gravity, acceleration, camera;
- **challenges**: timers, lives, damage, spawn rates, enemy speed, prices;
- **looks**: glow, fog, main colours, sizes picked by eye;
- **sounds**: how loud the engine is against the music;
- **performs**: how many particles, how far you can see.

**Do not add it** when it is a fact (a texture is 256 px), the result of other values, or something the rest is built around (the road's width). Then keep it as a constant and say why on the same line:

```js
const ROAD_HALF = 5.5; // fixed: the island is shaped round the road
```

Not sure? Add it. Removing one is cheap, and a missing one costs the user a round trip to you.

**Remove it** when the game no longer uses it, or when it was settled long ago and nobody touches it.

`npm run playtest` checks this first and fails on a capitalised constant holding a loose number with no `// fixed:` reason, on an item the game does not use, and on a value outside its range. It cannot see a bare number in the middle of a formula: look for those yourself before each check-in.

## Adding one

One line in `src/tuning.json`, then read it as `tune.jump`:

```json
"jump": { "group": "Player", "label": "Jump height", "value": 2.2, "min": 0.5, "max": 6, "step": 0.1, "unit": "m" }
```

- `label`: words the user would say, in their language. `group`: the folder it goes in.
- `min` and `max`: wide enough to find the fun, narrow enough not to break the game.
- `step`: how far one nudge goes. The value must land on a step counted from `min`.
- A colour is `"value": "#ff5a1f"` and a switch is `"value": true`; neither needs a range.
- `"reload": true`: only used when the game starts (level size, number of enemies). The panel marks it ↻.

Read `tune.jump` where you use it, every frame. `const jump = tune.jump` at the top of a file stops following the slider.

## Using it

`npm run dev` shows the panel; a build never does. The key left of `1` hides it.

- **Live**: frames per second and every number in `window.__game.state`. To draw one as a graph, pass `controlPanel({ graphs: { speed: [0, 40] } })` in `vite.config.js`.
- **Compare with saved**: switch between the saved values and the new ones while playing.
- **Save** writes the new values to `tuning.json`. Until then they last as long as the browser tab.

For you, on the dev server only (add `?panel=0` to hide the panel and keep this):

```js
window.__game.tuning.list()               // every item, with its range
window.__game.tuning.set({ jump: 3 })     // throws if out of range
window.__game.tuning.changed()            // what is not saved yet
window.__game.tuning.reset()
await window.__game.tuning.save()
```

Change one thing at a time, play, and keep it only if it got better. The user's saved values are theirs: do not overwrite them without saying so.

## Removing it

When the user says the game is finished, commit, then:

```bash
npm run finish
npm run playtest
```

This freezes the values, deletes `dev/`, removes its lines from `vite.config.js` and `package.json`, builds, and checks that nothing is left. To bring it back, revert that commit.

You do not need it to publish a test version: no build contains the panel, and one that tries to include it fails.
