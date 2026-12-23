---
name: genre-research
description: Before designing a game, and again whenever a build feels boring, find the games of the same kind that became hits and work out what they do minute to minute, then check our design against it. Uses web search for real numbers (Steam reviews, sales estimates, streamer reach), writes design/research.md, and turns the shared patterns into a checklist that GAME.md and the playtest must pass. Use when starting a new game with make-game, when the user says a game is boring, dull, slow or not scary, or when they ask what similar games do or why they succeeded.
---

# genre-research

Mood is not gameplay. A game can have the right place, the right sound and the right story and still be boring, because the player has nothing to decide. That happened with *Open Channel*: a night shift at a radio relay with good fear ideas, all of them passive. You walked, listened and pressed E; the room changed behind you and nothing happened if you did not notice; nothing could catch you. The user called it "the most boring game I have ever played". Every successful game of that kind gives the player a job, a rule and a way to lose. Nobody had checked.

This skill is that check. It runs in two places:

1. **In the creative phase**, after the user has said what the game is about and before `GAME.md` is shown (`make-game/intake.md`).
2. **Whenever a build is called boring**, slow or not scary, before changing anything.

## 1. Name the kind of game

Write two or three labels that a player would search for, from the general to the specific: *first-person horror · night-shift job · anomaly spotting*. Add the player's fantasy in one line: *"alone on night duty, and something is wrong"*. If you cannot name it, ask the user which games it is like (question 8 in `intake.md`).

## 2. Find the hits

Search the web. Never trust memory for numbers or dates. Prefer the last eight years, plus one or two classics that started the kind.

- Look for 8 to 12 games of the same kind that clearly succeeded: Steam review count and score (store page or SteamDB), sales or owner estimates (press, Gamalytic, VG Insights), and whether streamers made it spread.
- Include at least two small games made by one to five people. They are the ones a browser game can learn from.
- Write the source URL next to every number. Mark third-party estimates as estimates.
- If one search comes back thin, search again with other words: the genre name, "games like X", "why X went viral", the developer's postmortem.

If a research subagent is available, give it the labels, the fantasy, our current design in a few lines, and these questions. Keep the scope narrow and ask for sources.

## 3. Take each one apart

For each game, one short block:

| | |
|---|---|
| **Core loop** | one line: what you repeat |
| **Every 10 to 60 seconds** | the verbs: what the hands and eyes are actually doing |
| **The rule** | what the player learns and then has to apply under pressure |
| **Losing** | how you fail, and what it costs you (restart, a bad ending, a reset to zero) |
| **What runs out** | power, battery, time, sanity, ammo, shells |
| **How it escalates** | nights, levels, a speed-up, new rules |
| **The threat or reward** | how it is shown: seen, half-seen, heard, through a camera or a photo |
| **Length** | of one session and of the whole game |
| **Why it spread** | the moment people clip and share, and what chat shouts |

## 4. What they have in common

Make a table: each pattern, and which of the games have it. A pattern that most of the hits share is a requirement, not a suggestion. Typical ones:

- a job or verb repeated every 10 to 60 seconds, so the hands are never idle;
- a rule the player can learn, and doubt;
- a real fail state with a cost;
- something limited to spend;
- clear escalation;
- randomness, so two runs differ;
- short sessions;
- moments made for a streamer;
- for horror: the threat is real and can reach you, and is mostly heard, half-seen or seen through something.

## 5. Check our game

Answer each line with yes, or with what is missing. Every "no" becomes a change in `GAME.md`, or a question for the user if it changes what the game is.

| Check | Our game |
|---|---|
| What does the player **decide** every 10 to 60 seconds? (Walking somewhere and pressing a button is not a decision.) | |
| Which **rule** do they learn, and how does the game test it? | |
| How can they **lose**, and what does it cost? If the game is meant to be gentle: what is **at stake** instead? | |
| What **runs out**? | |
| How does it **escalate** from the first five minutes to the last? | |
| What is **different** on a second run? | |
| What is the longest stretch with **no decision**? (over 60 seconds is a fault) | |
| Which **moment** would someone clip? One every five minutes at least. | |
| Does every fear, reward or story idea **ask the player to do something**, or does it only happen to them? | |

The last line is the one that caught *Open Channel*: five good fear ideas, none of which the player could act on or fail.

## 6. Write it down

- `design/research.md` in the game's folder: the labels, the games with their blocks and sources, the pattern table, and the check with its answers.
- In `GAME.md`: fill **Every 30 seconds / 5 minutes** from the check, add a line **Like these, and why they work:** with three or four of the games and the pattern taken from each, and make sure **Win and lose** has a real way to lose.
- In the playtest: one assertion per rule (the player can fail it), and the scripted player has to apply each rule to win. Log the longest stretch without a decision; over 60 seconds fails the fun pass.

## Taking without copying

Take patterns: a loop, a kind of rule, a way of pacing. Never names, characters, monsters, levels, story beats or the look of a game. "A room you memorise and then spot changes in" is a pattern; one game's corridor, posters and exit sign are that game.

## When the user says it is boring

1. Do not tune numbers first. Boring is almost always a missing decision, rule or loss, not a speed.
2. Run steps 2 to 5 against the build as it is, with the playtest's timeline if there is one: where the player had nothing to decide, and for how long.
3. Show the user the three or four biggest gaps, each with the game it comes from and the change it suggests, then build them in the order that removes the longest dead time first.
4. Add the checks that failed to the playtest, so the game cannot drift back.
