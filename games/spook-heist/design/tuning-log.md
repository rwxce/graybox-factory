# Tuning journal

Goal (from GAME.md, a guess): the scripted player clears each room in 5–8 minutes of game time, with no errors,
two ways to win per room and three stars everywhere; and waiting for a patrol must not be most of the play
(`waitShare`, the share of time the bot spends waiting, at most 0.5). Measured by `node dev/measure.mjs`.

| # | Change | Result | Verdict | Why |
|---|---|---|---|---|
| 0 | start | fastest 2.9 (Egypt), slowest 4.62, waitShare 0.55 | — | rooms over far too soon, and too much standing about |
| 1 | prepScale 1 → 1.5 (tune tool) | fastest 4.24, slowest 5.65, waitShare 0.59 | kept | each prop should take a moment of work; but waiting got worse |
| 2 | prepScale 1.6, sneak 1.5 (tried in Node) | bot stuck at the dinosaur and at one modern-art prop | undone | a long prep in light cannot fit between two patrols |
| 3 | rules: Egypt and Natural History get a third floor and a third guard (normal; torch) | Egypt 2.2 → 2.9, Natural 3.5 → 4.4 | kept | two-floor rooms had too little to do; a number cannot fix that |
| 4 | dinosaur prep 12 → 8 s | natural clears again with long preps | kept | the big trap was impossible to prepare unseen |
| 5 | rules: half-done preparing is kept when you stop | waitShare 0.59 → 0.49 | kept | the player works in bursts between patrols instead of waiting a whole round per prop |
| 6 | prepScale 1.5 → 2.5 | fastest 5.57, slowest 7.68, waitShare 0.55 (modern) | kept | rooms now 5.6–7.7 min |
| 7 | rules: two more hiding plinths in Modern Art (floors 0 and 1, x 21–22.5) | slowest 6.92, waitShare 0.50 | kept | somewhere to hide next to the work |

**GOAL REACHED**: fastest 5.57, slowest 6.92, wins 8/8, three stars in 4/4 rooms, 2 ways in 4/4 rooms, 0 errors,
waitShare 0.50. The goal measures time and difficulty for a bot that forecasts the patrols perfectly; it does not
measure fun.
