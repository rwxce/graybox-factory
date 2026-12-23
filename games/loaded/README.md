# LOADED

Dice in a cellar, against cheats. You cheat too.

LOADED is a single-player dice game for desktop and mobile browsers. You bet a house that was not yours, and lost it. Seven tables, each a little further down, sit between you and getting it back. Everybody down there cheats, so between tables you file, paint and load your own dice, and at the table you tip one over with a finger while they look the other way.

## Play

Use a current browser with sound on. From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/Loaded.html`; everything is inside the file.

The game opens in Catalan, Spanish or English, as your browser does. You can change it in the settings.

| Action | Mouse | Touch |
| --- | --- | --- |
| Throw, throw again | The big button | The big button |
| Keep a die, or let it go | Click it | Tap it |
| Tip a die onto another side | Press it, drag up, down, left or right, hold until it falls | The same with a finger |
| Give up on a trick | Drag back or let go early | The same |
| Draw their eyes | Click a die far from the one you want | Tap it |
| Stop with what you have | Button | Button |
| Swap in the die up your sleeve (from table 3) | Hold the button | Hold the button |
| Say they are cheating (from table 4) | Button, then click what is wrong | Button, then tap it |
| Make them look away (from table 6) | Button | Button |
| Hurry the rival | Hold the table | Hold the table |
| Menu | Escape or P, or the button in the corner | Button |

## The dice game

- Five dice, three throws. Keep what you like and throw the rest, or stop.
- Add the pips and multiply by how many match: 6 6 6 4 2 is 24 x 3 = 72.
- A 1 is a rat and cannot be thrown again. Three rats, and the hand is worth nothing.
- The higher sum takes a match. Five matches each. No matches left, no table.

## How it works

- **The eyes are the game.** They look at one spot of the table at a time, and follow what you touch. A trick anywhere else goes unseen.
- **Suspicion.** Being seen fills it, and so do crooked dice that win. At the top: "Hands on the table!" One crooked die in sight and the table is lost. Two fit in your mouth.
- **The workshop.** Paint adds a pip, lead and a file change what comes up, and the jars hold stranger things. Every rival has a nose for one trick and none for another; the cellar talks about it.
- **Losing** costs a piece of clothing and you play the same table again. There is no game over.
- **Saving.** After every hand, in the workshop and on leaving. Continue puts you back at the same table.

There is no money in the game, real or pretend, and nothing to buy.

## Learning it

The first Play opens with a guided hand against Pim (also under "Learn to play"): thirteen short steps, each with the page dark but for the one thing to touch, and it goes on when you have done it. Every later table shows its one new thing the same way. `src/ui/coach.ts`.

## Build notes

The rules are in `src/sim/` and run without a browser, so the scripted players (`src/sim/bot.ts`) play whole roads in Node. `src/view/` draws, `src/ui/` holds the menus, the workshop and the HUD, `src/audio/` makes the sound. Numbers to tune are in `src/tuning.json`.

- `npm test` checks the tuning values, about seventy rules and a hundred throws, then plays in a browser with real touches.
- `npm run measure` plays 150 roads with four kinds of player and measures them against `dev/goal.json`; `node tools/parts.mjs` compares the strange parts.
- `node tools/clip.mjs` records an eleven second film that opens on play (needs ffmpeg).
- `window.__game.start(n)` opens table `n`, 0 to 6.

The design is in `GAME.md`; credits are in `CREDITS.md`.
