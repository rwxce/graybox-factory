---
name: learn-from-games
description: Make the way of building games better with each game. Turns what went wrong or surprisingly well (a user's correction, a fault an agent found late, work done twice) into a short reminder, a check or better starter code for the next game made from scratch, published or not. Use at the end of every game, after a round of corrections, or when the user says "that this doesn't happen again", "que no torni a passar", "learn from this" or "improve the flow".
---

# learn-from-games

Fixing a game helps that game. This skill helps the next one, which will be another kind, started from nothing, perhaps by another agent, and perhaps never published.

**The person chooses what changes in the way of working.** An agent gathers, finds the cause and prepares the change alone; it goes to them in the report of the sibling skill `orchestrate-work`, and is applied when they say yes. When you are a worker, or a game was made alone, parts 1 and 2 are yours: write what you found in `design/lessons.md` and edit no guide.

The aim is support, not a cage. The model that reads this is good at making games. It needs to know where others tripped, and be free to find a better way.

## When

- **At the hand-over** of every game, published or not.
- **After the user corrects something**, once it is fixed (`fix-reported-bug`).
- **When a gate or a critic catches late** what an earlier step could have seen.

## 1. Gather

- What the user corrected or had to ask for twice. Their messages are the best source; in Claude Code: `node kit/corrections.mjs <project folder>` lists what the person wrote in that folder's chats. It reads this computer only and sends nothing.
- The critics' and the stranger's findings, `design/tuning-log.md`, tasks sent back twice, fixes in the git log.
- **What went well** and is worth repeating: a piece of code, an order of work, a question that saved a day.

## 2. Find the cause in the way of working

Ask of each one: **what in our guides, starter or order of work let this happen?** Stop at the first that is true:

1. a guide **asked for it**: correct the guide;
2. the starter **lacked it** or had it wrong: improve the code;
3. the lesson was **known but did not arrive**: fix where it is read, do not write it again;
4. nobody knew: it is a new lesson;
5. it was only this game's taste: leave it in the game's `GAME.md`. Most things end here.

Test for keeping it: **would it help someone making a completely different game?** A gate that did not close is this game's bug; "walk into every edge" helps them all.

## 3. Put it in the lightest place that works

From here on, for what the person has accepted.

| Choose | When |
|---|---|
| **Better starter code** (`make-game/template`, `kit`) | everyone needs it and it is easy to get wrong. Best of all: nobody has to remember anything |
| **A check that fails by itself** | it is always wrong, in any game, and a machine can see it. Few things are |
| **A gotcha in the guide of its subject** | it depends on the game. The usual place |
| **A paragraph in the guide of the subject** | the line needs a how |

**Which guide.** There is no page of lessons: each one waits where the next agent will already be reading.

- The subject has a guide in `game-library` (saving, enemy AI, level design, an engine, a genre): `game-library/ours/<name of the guide>.md`. The copies themselves are never edited. Run `node scripts/vendor.mjs index` and the index links it.
- The subject is ours (controls, the look, briefs, playtests): the `## Gotchas` at the end of that file.
- It fits in none: look again for the closest one. A new guide is for a subject that needs a how, not for one gotcha.

**How to write it**, as the library does: the symptom in bold, as someone would see it, then the cause or what to look at, in one or two lines. "Never" and "always" are for what is broken in every game. Do not turn one user's taste about one game into a law for all.

## 4. Keep it light

- **Five gotchas of ours at most per guide.** Past that, join two, or take out what the starter code or a check already covers.
- A gotcha has to make sense alone, to someone who never saw the game it came from.
- The same thing is said in one place; elsewhere, a link.
- A lesson that got in the way of a good idea is wrong or too wide: loosen it or remove it. Taking out counts as improving.
- No private things: no names, no messages copied from a chat that say more than the fault.

## 5. Where it is saved

- **Working inside the graybox-factory repository:** once accepted, edit the skills in a child worktree, apart from any game.
- **Anywhere else** (the skills were copied into a project): write the lessons in the game's `design/lessons.md`, and, once accepted, in the installed guides so the next game here has them. Tell the user in one line that they can be brought to the repository; do not send them yourself.

## 6. See that it helps

Give a new agent the changed guide and a small task of **another kind of game** that touches the lesson, without mentioning the lesson. Did it avoid the fault? Did it still make its own choices? If it only obeys, or copies the old game, the text is too tight. For a one-line reminder, reading it once with that question is enough.

End with three lines for the user: what was learnt, where it was put, what was taken out.
