# SEVEN EYES

*En Fumera ho sap.* You are en Fumera, the sooty spirit with seven eyes who watches children from inside the chimney and tells the Three Kings how they behaved. They swear they were good. They lie terribly. You saw everything.

A comedy of lies and proofs in a painted paper theatre, for desktop and mobile browsers. Four nights, fourteen cases, about 25 minutes. In Catalan, Spanish and English.

## Play

Use a current browser with sound on. From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/SevenEyes.html`; everything is inside the file.

A child makes a claim. Move through what your eyes saw, point at the thing that does not fit, and say **Look at this!** Their excuse breaks and a worse one comes. When you know enough, hold a lever: present or coal.

| Action | Mouse and keys | Touch |
| --- | --- | --- |
| Move through time | Drag the scene or the film strip, or the arrows left and right | Drag |
| Run, stop | Space, or the button by the strip | Button |
| Look from another eye | Click it, or 1 to 4 | Tap it |
| Look closer | Wheel, pinch, + and -, or the magnifier | Pinch, or the magnifier |
| Point | Click a thing, or the arrows up and down | Tap a thing |
| Look at this! | The big button, or Enter | The big button |
| Present, coal | Hold the lever, or hold P or C | Hold the lever |
| Tonight's orders | The paper on the nail, or O | Tap the paper |
| Pause, go back a step | Escape | Button |

## How it works

- **Seven eyes are all you have.** Showing something that proves nothing fills one with soot; a wrong verdict, two. A case solved to the end washes one clean.
- **Orders change every night,** and arrive as pictures: some lies are allowed.
- **Faces tell.** The closer you are, the more they sweat. Most of them.
- **Losing a night** brings back only the cases you got wrong.
- **Saving** is automatic, after every case.

## Build notes

The rules are in `src/sim.ts`, without browser code; the cases in `src/cases/` are data. `src/scene/` draws the theatre, `src/ui/` the menus, `src/audio/` makes the sound. Numbers to tune are in `src/tuning.json`.

- `npm test` checks the tuning values, proves every case fair and solvable in three languages (`tools/rules.mjs`), then plays in a browser: the four nights, menus, a phone, saving, the magnifier. `node tools/play.mjs phone` runs one part.
- `node tools/built.mjs` plays the one-file build in Chromium and WebKit.
- `npm run measure` plays in Node against `dev/goal.json`.
- `dev/hold.html` and `dev/people.html` show everybody from close.

The design is in `GAME.md`; credits are in `CREDITS.md`.
