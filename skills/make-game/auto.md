# Auto mode

This is a factory: the person is at the start, with the idea and the yes, and gets a finished game at the end. No gate in between waits for them. Whatever they would notice in the first ten minutes, an agent has to notice before.

After the user says yes to `GAME.md`, you build the game on your own until it is ready for them to play, leading workers and critics as `team.md` says. Write `design/roadmap.md` first. No check-in between steps. They can still say "step by step" at any time, and then you stop at the end of each step of `SKILL.md` and wait.

## The size of the job

Fit the method to the game. A three-minute game does not need the team of a week-long one: fewer pictures (the art plan says how many), one critic, one stranger on the device it is for. What stays is the order: fun first, the look decided early, played before it is handed over.

## The line

Each stage starts only when the one before passes its gate.

| Stage | Gate to move on |
|---|---|
| 0. **Roadmap and contracts** (`team.md`) | every task has an owner, its files and a done-when; `window.__game` and the event names are written down |
| 1. **Grey boxes**, the riskiest part first, with the control panel, the feel wiring and `window.__game.view` | the playtest, in Chromium and with `npm run test:webkit`, goes through the title screen, wins, loses (if the game can be lost), passes every rule in `GAME.md`, and `feel.missing()` is empty |
| 2. **One goal** (below), with a fun critic on each build | the goal is reached inside its limits, and no stretch over 60 s without a decision |
| 3. **Models and art**, one worker per model and one artist for the pictures, to the look in `design/look/look.md` | with Codex pictures, the art plan is ready and each family's sample is approved in the running game before the rest is drawn (`plan-codex-art`); each piece passes the critic in `model-from-images.md`, and the playtest still passes |
| 4. **Effects and sound** (`feel.md`) | the feel gate passes, at 60 fps on the real graphics card |
| 5. **The look** (`look.md`, part 2, and the critic below), title screen included (`menus.md`) | `node dev/look.mjs gate`, without a name, passes: every criterion of every shot 4 of 5 or more, on the computer and on the phone, no serious fault |
| 6. **Generated assets and cinematics**, only if the user asked for them (`generate.md`, `game-cinematics`) | the shot list passes its check, and the game's own shots are in. Paid shots wait for the user's yes |
| 7. **Hand over** | a new agent, not a person, plays the first ten minutes like a stranger, on a computer and on a phone (`playtest.md`), and finds nothing broken; then a clean build without the panel, played once more from the start |

Stages run in this order, but not one task at a time: everything inside a stage whose inputs are ready runs in parallel (`team.md`). Commit at every gate, so any stage can be undone alone. If the game folder is not in git, run `git init` there first.

## One goal

Never tune "until it is good". Take the goal from `GAME.md` and write it in `dev/goal.json` as numbers the game can measure:

```json
{
  "goal": { "seconds": [60, 70] },
  "limits": { "won": [1, 1], "errors": [0, 0], "mainPays": [10, 100], "clumsyReachesEnd": [1, 1], "expertChooses": [30, 100] },
  "measure": "node dev/measure.mjs",
  "runs": 3,
  "passes": 12
}
```

- `goal`: one number is best. `limits`: what must not break on the way.
- Rewrite the players in `dev/measure.mjs` for your game. One of them, `without`, plays well and never uses the main mechanic; `mainPays` is how much more often you win by using it. If it does not pay, the players will be right to ignore the best idea in the game.
- Measure the worst and the best player too: the first must see the end, the second must still have something to give up. Loosen `clumsyReachesEnd` when the game is meant to be lost; you say what counts for `expertChooses` (0 in the template: the coins ask for nothing).
- If the physics runs without a browser, measure there: it is far faster.
- `runs`: use 3 or more if two runs of the same game give different numbers. The middle one counts.

Then, one change at a time:

```bash
npm run tune -- start
npm run tune -- try speed=8 "the coins feel far apart"
```

It changes one value, plays, and keeps it only if the game got closer to the goal without breaking a limit. Otherwise it puts the old value back. Every try goes in `design/tuning-log.md`, with your reason.

- **Two undone in a row:** stop pushing the same number. The idea is wrong, or the rules need changing in the code.
- **GOAL REACHED** or **OUT OF PASSES:** stop. Do not edit the goal or the limits to get there; if the goal was wrong, tell the user and propose another. If the way of measuring changes, `start` again: the journal then carries both numbers, and so does what you tell the user. Players that live outside `dev/` go in `"measureFiles"`.

A goal measures time, crashes and difficulty. **It does not measure fun.** Say so when you hand over. What a playtest can measure is the longest stretch with no decision for the player: log it, and treat more than 60 seconds as a fault (`genre-research`).

## The critic

Judge the art with fresh eyes, because whoever made it sees what they meant and not what is there. For the whole scene this is the look check in `look.md`; for one piece it is `model-from-images.md`.

1. Take screenshots of the same moments every time, through `window.__game.view(id)`, on the real graphics card (`kit/look.mjs`).
2. Put each one next to its reference: the user's drawing, the style picture, or the words in `GAME.md`.
3. Give a critic agent only the pictures, the art rules and the scoring in `look.md`, never your own opinion. Who looks again after a repair, and what to do with a fault that comes back, is in `look.md`, "The rounds". If your tool cannot start agents, write the faults down before you fix any.
4. Ask for the three worst faults, each with where it is. Fix the first, take the picture again, and compare with the previous one. Keep it only if it is better.
5. Stop when only matters of taste are left, or after eight rounds.

## When to stop and ask

Only for these:

- it **costs money**, uploads the user's files or voice, or publishes something;
- it **contradicts `GAME.md`**, or needs something the user never decided;
- you are **out of passes**, or the same problem has beaten you three times;
- it would delete or replace something the user made.

Ask with the facts and one recommendation, and carry on with whatever does not depend on the answer.

For everything else, choose, and write the choice in one line under "Decisions" in `GAME.md`.

## Hand over

Before you write it, go once more through the Gotchas of the guides this game used. After it, load the sibling skill `learn-from-games` and write what this game taught in `design/lessons.md`, whether or not it is published. The orchestrator takes it from there into its report (`orchestrate-work`), and the person chooses what changes for the next game.

Before you hand over, measure the finished build against the budget the game wrote for itself, with the `performance-optimization` guide in `game-library` (`gamedev/skills/disciplines/performance-optimization/SKILL.md`) open: art and effects arrive after the budget, and a game can go over it without anyone noticing.

Show a screenshot, a clip if there is one, and these five things in a few lines:

1. how to play it;
2. the goal, what it measured at the start and what it measures now, and the look scores;
3. what you decided for them;
4. what is missing or weak, plainly;
5. the panel values worth trying first.

Then they play, and what they report comes first:

- **Something is wrong:** load the sibling skill `fix-reported-bug` before the first edit.
- **Do not make them ask.** Tell them when a thing is live, with the link; show new pictures as soon as they are in; when a wait ends (a quota, a check), carry on. If they have to ask "how is it going?" or "tell me when it's ready", you told them too little.
- **A fix never waits** for tuning or art. Work that takes long goes on its own branch.
- **When the Codex quota ends**, the game goes on with stand-ins and the list of what is left; finish the list when the window opens (`plan-codex-art`).
- **Pictures and covers for sharing** carry the game's title and text in English, unless they ask for another language.

Their changes go back into the line at the stage they touch. When they say it is finished, remove the panel (`panel.md`) and offer to publish, unless they said it stays with them.

On this repository's site, only a **public** game: `pnpm add-game <slug>` writes its card, `site/cards/<slug>.json`, and says what is missing (texts in three languages, icon, film). Run it until nothing is, then look at the real home page on a computer and at the size of a phone. A game to be sold needs a private repository: this one is public, so its code can be read here even without a card.
