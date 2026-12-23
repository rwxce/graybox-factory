# AI playtests

The playtest is a Playwright test that plays the real build. It catches what unit tests miss: the car that never moves, the jump that clips through the floor, the score that counts before the round starts.

## How it works

1. `playwright.config.js` builds the game and starts `vite preview` on its own port. It never reuses a running server.
2. Chromium runs headless with SwiftShader (`--use-angle=swiftshader --enable-unsafe-swiftshader`), so WebGL works on CI machines with no GPU.
3. The test waits for `window.__game.state.ready`, then drives `window.__game.setInput(...)` in a loop, reading `state` to decide what to do next.
4. It asserts on `state`, saves screenshots with `info.outputPath(...)`, and Playwright records a video of every test (`video: "on"`).

## What to test

- **The happy path**: an AI player can win.
- **The lose path**: doing nothing (or the wrong thing) ends the round.
- **Start state**: score 0, timers full, nothing broken before the first input. Bugs hide here.
- **The start screen and menus**: click Play by its accessible name, open Settings and come back, pause with Escape and resume, see the end screen (`menus.md`). Tools that only measure call `window.__game.start()`.
- **Mode toggles**: every button the user sees, by its accessible name.
- **No page errors**: collect `pageerror` events and expect none.

## Wait on game time, not wall-clock time

CI machines have no GPU, so the game may run at a few frames per second, and a fixed-step simulation with a per-frame cap then runs slower than real time. A test that holds a key for "6 seconds" passes on your laptop and fails in CI. Expose a game clock in `state` (a timer counting down or `elapsed`) and wait on it with `page.waitForFunction`, never with `waitForTimeout`.

## Run the physics without a browser

Keep the world, the vehicle and the race rules in modules that import only Three.js math and Rapier, never the renderer. Then a Node script can step the same simulation thousands of times faster than a browser: the demo's `scripts/sim-lap.mjs` drives three laps headless in about a second and prints every checkpoint, respawn and brick count. Use it to tune feel (grip, top speed, wall weight) before you open a browser, and to catch "the car gets beached on debris" bugs that only show up on lap two.

## Touch controls

`controls.md` has the rules and the template has the code and its tests. Show on-screen controls on any device with a touch screen, not only on phones: check `(any-pointer: coarse)` and `navigator.maxTouchPoints`, and switch them on at the first touch too. A tablet with a keyboard case reports a fine pointer. For a game with a hero to move, put movement on the left and the actions round the right thumb; a one-thumb game needs neither. Give every button an accessible name. Test with real touch events (`Input.dispatchTouchEvent` over CDP), which only ever give small positive finger ids, and also with made-up `PointerEvent`s whose ids are zero and negative, as real phones send.

A green test on an emulated phone does not mean it works on a phone. Say so when you hand over, and never call a phone bug fixed because the emulator passes (`fix-reported-bug`).

## Writing an AI player

Prefer a small loop over fixed scripts: read positions from `window.__game`, steer toward the next goal, repeat every 50 ms. The template's coin collector is the pattern. For anything fast, put the AI inside the game's fixed step instead (the demo's `autopilot`), so it decides once per physics step however slow the machine renders; the same driver can then run the attract mode on your landing page. Expose whatever the AI needs to "see" (`playerPosition()`, `enemies()`) on `window.__game`; keep it read-only.

## The first ten minutes, like a stranger

An AI player that wins proves the game can be won. It walks where it should, so it never finds what a person finds at once. Before every hand-over, start a new **agent** as the stranger; nobody waits for a person. It gets the address of the build and nothing else: no code, no `GAME.md`, no `window.__game` to play with. It drives the game with Playwright through real keys, mouse and touches, looks at a screenshot after each step, and does it on a computer and on an emulated phone, upright and sideways. The lead fixes what it finds and starts another stranger, until one finds nothing broken (after three rounds with the same fault, `auto.md`, "When to stop and ask"). It plays freely first and writes down what confuses it, then tries whatever applies from this list. Every line was once reported by the user, and an agent could have found it first:

- **Walls and doors:** walk into every closed door, gate and edge. Closed is solid. Open means you walk through and arrive, with nothing to press.
- **Pickups when you do not need them:** health at full health, ammo when full. They stay where they fell; they do not follow you or stick to your feet.
- **Those who follow you:** put a wall between you and each companion, then walk away. They go round it or catch up.
- **One press, one whole action:** no skill needs hammering for its full effect. It has a wait, and the wait shows.
- **What you see is what you hit:** strike the biggest enemies at the chest, the side and the feet, from every side. The hit area is the drawn body.
- **Die at the worst moment:** at the boss's door, in the boss fight. How much must be repeated? Never more than the user agreed to in `GAME.md`.
- **Close the tab in the middle, then Continue:** same place, same health, and no scene you have already seen.
- **Every verb without being told:** can you find the class's special move from what is on the screen?
- **Every menu:** `controls.md`, "Choices".

Each fault becomes a check in the playtest.

## Reading a failure

Open the screenshot and the video in `test-results/`. If the numbers did not change after a fix, suspect a stale build or server first.

## Clips

`kit/record-clip.mjs <url> <out.webm> <seconds> <plan>` records the built game at 1080×1920 (vertical, for short videos).

- `<url>`: run `npm run build && npm run preview` first, then pass the preview URL.
- `<plan>`: a preset (`forward`, `wander`) or a JSON file of steps such as `[{"ms": 1500, "input": {"forward": 1}}, {"ms": 800, "input": {"forward": 1, "steer": 1}}]`.

The first frame is already play: no title, no menu, no loading. Put the best moment in the first two seconds. Record a few takes and let the user pick.
