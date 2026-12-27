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
- **What the author did not think of.** A test that plays the author's answer proves that the answer works. For each puzzle or rule, write down what else a reasonable person would try, and check what the game says to it.
- **The main idea pays**, a clumsy player sees the end and an expert still has to choose: `dev/measure.mjs` plays them all (`auto.md`, "One goal").
- **What looks solid is, and what can be used is seen and answers.** `node <this skill>/kit/solid.mjs` pushes a body against everything drawn, and takes a picture of each thing for the hand from 15 m and from 3 m. The game says its places in `dev/checks.js`; the top of the tool shows how. Run a new check first on a game that has the fault: one that passes there says nothing.

The template's playtest already slides a press off every button, with a finger and with a mouse, and opens every panel at three phone sizes. It also compares the shape of everything drawn with the place it is shown in, at five sizes (`tests/squashed.js`; a game that lacks it can copy the file). It knows the menus. Give it the panels your game opens by itself, what its buttons change, what the player has to see while choosing, and the moments when the page changes shape. If a control is meant to act on the press, or to cover the scene, leave it out and say why beside it.

`npm run test:webkit` plays the same tests in Safari's engine. Run it from the first version and at every gate: what only breaks there is cheap to find with ten lines of code and dear with ten thousand. It runs two tests at a time, because more made each other fail. It has no real finger and it is not an iPhone.

## Wait on game time, not wall-clock time

CI machines have no GPU, so the game may run at a few frames per second, and a fixed-step simulation with a per-frame cap then runs slower than real time. A test that holds a key for "6 seconds" passes on your laptop and fails in CI. Expose a game clock in `state` (a timer counting down or `elapsed`) and wait on it with `page.waitForFunction`, never with `waitForTimeout`.

## Run the physics without a browser

Keep the world, the vehicle and the race rules in modules that import only Three.js math and Rapier, never the renderer. Then a Node script can step the same simulation thousands of times faster than a browser: the demo's `scripts/sim-lap.mjs` drives three laps headless in about a second and prints every checkpoint, respawn and brick count. Use it to tune feel (grip, top speed, wall weight) before you open a browser, and to catch "the car gets beached on debris" bugs that only show up on lap two.

## Touch controls

`controls.md` has the rules and the template has the code and its tests. Show on-screen controls on any device with a touch screen, not only on phones: check `(any-pointer: coarse)` and `navigator.maxTouchPoints`, and switch them on at the first touch too. A tablet with a keyboard case reports a fine pointer. For a game with a hero to move, put movement on the left and the actions round the right thumb; a one-thumb game needs neither. Give every button an accessible name. Test with real touch events (`Input.dispatchTouchEvent` over CDP), which only ever give small positive finger ids, and also with made-up `PointerEvent`s whose ids are zero and negative, as real phones send.

A green test on an emulated phone does not mean it works on a phone. Say so when you hand over, and never call a phone bug fixed because the emulator passes (`fix-reported-bug`).

## Writing an AI player

Prefer a small loop over fixed scripts: read positions from `window.__game`, steer toward the next goal, repeat every 50 ms. The template's coin collector is the pattern. For anything fast, put the AI inside the game's fixed step instead (the demo's `autopilot`), so it decides once per physics step however slow the machine renders; the same driver can then run the attract mode on your landing page. Expose whatever the AI needs to "see" (`playerPosition()`, `enemies()`) on `window.__game`; keep it read-only.

## Can a danger be answered?

A simulated player reads the state, not the picture, so a fight it wins may be one that nobody can follow. For a game with blows, traps or anything else to answer in time, `node <this skill>/kit/blows.mjs` plays each danger at real speed and measures from the first drawn frame of its sign to the last moment to answer: under 0.4 s is red. Look at the sheet it makes, too. Say that a fight can be read only when a stranger tells, in its own words, how it knew *when*.

## Count over whole stretches of play

Triangles and draw calls are counted in every picture of a played stretch (a whole night, level or fight), not in a few chosen views, and the number to report is the worst picture, with the moment it happened. In The Thirteenth Bell the hand-picked views missed a picture of 712,000 triangles, over a budget of 600,000.

## Play it by hand

`dev/play.mjs` plays a build from the shell, one step after another, on the real graphics card. An older game that lacks it uses `kit/play.mjs` of this skill, run from the game's folder.

```bash
node dev/play.mjs open --phone .            # or --side, --pc, --size 360x640, --lang ca, --freeze; a folder, a page or an address
node dev/play.mjs do phone-3f2a press "Play" wait 1500 slide 268,523 268,463 200 2500
node dev/play.mjs do pc-81c0 lookby 750 0 right 400 film 12 150 --until "__game.state.lives"     # first person, opened with --pc --freeze
node dev/play.mjs sheet <pictures or folder>          # several in one picture; `crop` enlarges a piece
node dev/play.mjs close phone-3f2a
```

`open` prints the session's name, and each action prints the picture it saved. A place in the picture is the same place on the page: read it there and press it. `press` finds a button by its words, even one that never stands still; what is drawn in the canvas needs `tap x,y`. Each session has its own port, its own browser and its own copy of the build, so a phone and a computer play at the same time while someone builds again.

- **`--freeze` stops the game while you think** and while a picture is made. Use it for anything that does not wait: a fight, a chase, first person. Without it, put what goes together in one command. A person has no such pause: what you had time to answer with it says nothing about them (`blows.mjs` does).
- **`film` shows movement**: many moments in one numbered sheet. It ends as soon as something changes, by default the lives, and leaves undone what came after. `wait` can do the same with `--until`.
- **The mouse held by the game** moves with `lookby right down`, and `left` and `right` are its buttons. Over the game's own pointer, `press` works as always.
- **Each picture says the seconds played and the build.** Give both with every fault you report. It tells you when there is a newer build.
- **What only your game has** goes in `dev/moves.mjs`, if it helps: a name for a move or a jump, such as `throw`, `tip:4:up` or `table:3`, used in `do` like the rest. The top of `play.mjs` shows how, and `games/loaded/dev/moves.mjs` in the graybox-factory repository is a real one.
- It is Chromium: what only Safari breaks goes in the playtest.

## The first ten minutes, like a stranger

An AI player that wins proves the game can be won. It walks where it should, so it never finds what a person finds at once. Before every hand-over, start a new **agent** as the stranger; nobody waits for a person. It gets the address of the build and nothing else: no code, no `GAME.md`, no `window.__game` to play with. It drives the game with `play.mjs`, opened on that address, through real keys, mouse and touches, looks at the picture after each step, and does it on a computer and on an emulated phone, upright and sideways. The lead fixes what it finds and starts another stranger, until one finds nothing broken (after three rounds with the same fault, `auto.md`, "When to stop and ask").

- **Two at once, from different places**: one from the title, the other from the middle to the ending. The second gets a jump from you (`__game.start(n)`, or one in `dev/moves.mjs`) and what a player would have by then. The worst faults tend to wait where nobody has played yet.
- **News on the way.** Each writes a serious fault in its report file when it meets it, and stops at about fifteen minutes. Read the file while they play and start repairing. They go on with the build they opened, so a fault you have already repaired may come up again.
- **After the repairs**, the next stranger plays the parts that changed.
- **One picture, one question.** Show someone who has seen nothing else a single screenshot: "what does each thing here do, and what would you press?" It takes seconds.
- An agent reads every line, so its 8 out of 10 says that the game can be understood, not that a person will understand it.

A stranger plays freely first and writes down what confuses it, then tries whatever applies from this list. Every line was once reported by the user, and an agent could have found it first:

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
