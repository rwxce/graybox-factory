# The team: one lead, many workers

A game is too much work for one agent in one session: by the time it works, there is no attention left for how it looks, sounds and feels. So the agent that talks to the user is the **lead**. It plans, writes the contracts, hands every task it can to a **worker**, judges the results with **critics** that did not make them, and merges. It writes code itself only for the core loop and the joins.

When the job has an orchestrator (the sibling skill `orchestrate-work`), the lead is its worker for this game, in the game's own worktree, and asks it what it would have asked the user.

Use this whenever your tool can start other agents: subagents (Claude Code's Agent tool, with `isolation: "worktree"` for code), Orca workers, or any agent you can run in the background. With none, do the same lanes one after another; the roadmap and the gates do not change.

## Who does what

| Role | Does | Never |
|---|---|---|
| **Lead** (you) | `GAME.md`, the roadmap, contracts, the core loop, wiring modules into `main.js`, running gates, merging | hand a task without a done-when; merge without the playtest |
| **Coder** workers | one module or feature, in its own files and its own git worktree | edit files another worker owns, or `main.js` |
| **Research** workers | `genre-research` for three or four hits each, with sources | design the game |
| **Artist**, one per game | the style picture and `design/look/look.md` (`look.md`), then every Codex picture: it owns the art plan, the log and the quota (`plan-codex-art`) | write game code; draw what the plan does not have |
| **Asset** workers | one model each, as a Blender script (`model-from-images.md`), or a sound patch | touch the collider or the rules; call Codex on their own |
| **Critics** | judge with fresh eyes: one model, the look, the fun, the code | see how it was made, or the maker's opinion |

Codex CLI only draws pictures in this skill; the coding agents write the code.

## The roadmap

Right after the yes, write `design/roadmap.md`: every task from the yes to the hand-over, with what it needs and who owns which files.

```markdown
| id | task | lane | needs | owns | done when | state |
|----|------|------|-------|------|-----------|-------|
| C1 | contract: window.__game, module interfaces, events list | lead | — | src/main.js, src/contract.md | playtest skeleton runs | done |
| G1 | core loop in grey boxes | lead | C1 | src/main.js | playtest wins and loses | doing |
| G2 | AI player and edge-case tests | coder | C1 | tests/ | runs against a stub | ready |
| G3 | level layout from GAME.md | coder | C1 | src/level.js | every goal reachable (test) | ready |
| F1 | events table and answers | coder | G1 | src/feel.js, design/feel.md | missing() empty | waiting |
| P1 | art plan, sizes tried with grey boxes | artist | G1 | design/art-plan.json, design/art-log.md | `draw.mjs plan` says it is ready | waiting |
| P2 | one sample per family | artist | P1, the fun goal reached | design/art/ | approved in the running game | waiting |
| P3 | the rest of the pictures | artist | P2 | design/art/, public/art/ | nothing left to draw, or stand-ins and the list | waiting |
| A1 | hero model | asset | G1 | assets-src/hero.build.py, public/models/hero.glb | model critic: taste only | waiting |
| S1 | ambience and music | coder | C1 | src/audio/ | plays after first input, M mutes | ready |
| M1 | title screen and menus to the look | coder | C1 | src/menu.js, index.html styles | playtest clicks through; title shot in the look gate | ready |
| L1 | look check | critic | A*, F1 | design/look/score.json | look.mjs gate passes | waiting |
```

**Contracts first.** Before any fan-out, the lead writes what workers build against: the `window.__game` fields, each module's exports, the event names in `design/feel.md`, the scale of the player, the palette. A worker who has to guess an interface builds the wrong one.

If the contract sets a budget (frame time, draw calls, triangles, megabytes of models), read the `performance-optimization` guide in `game-library` (`gamedev/skills/disciplines/performance-optimization/SKILL.md`) before you write the numbers, and its `references/profiling-and-budgets.md` for how to choose them.

**Ownership.** Every file has one owner at a time. Workers write modules (`src/level.js`, `src/fx/`, `src/audio/`, `src/ui/`); the lead wires them into `main.js`. Two workers who need the same file are one task, or two in a row.

## The loop

Repeat until the hand-over gate in `auto.md` passes:

1. **Pick** every task whose `needs` are done.
2. **Brief and start them all at once**, in the background. One brief per worker (below).
3. **While they work**, do the lead's own tasks: the core loop, the joins.
4. **For each result**: read the diff, run `npm run playtest` on its branch, and give it to a critic if the task has one. Merge when it passes; otherwise send it back once with the faults, worst first. Twice failed: rethink the task, do not retry it a third time.
5. **Update the roadmap**: states, what was learnt, new tasks that came out of the work. Commit.

Keep about four to six workers at a time: more than that and the merging costs more than it saves. Blender MCP drives one Blender window, so live-Blender tasks go one at a time; `blender --background` scripts can run side by side.

## A brief

A worker knows only what the brief says. Each one has:

```
Goal: <one sentence, the player-facing result>
Game: <path>. Read GAME.md, design/look/look.md, src/contract.md first.
You own: <files>. Read-only: everything else. Do not edit main.js.
Contract: <the exports or window.__game fields you must provide or may use>
Done when: <the command that passes, e.g. npm run playtest, node dev/look.mjs gate>
Skills: <the guides to read, e.g. make-game/feel.md, game-library game-feel; plan-codex-art if the task needs pictures, with who owns the plan; always controls.md for input, menus or a HUD; with each library guide, its game-library/ours/ note>
The user has said: <if your own brief came from `orchestrate-work/kit/brief.mjs`, its path: "read What the person has said there". If not, make this one with it, or copy every preference and past complaint whole from memory and CLAUDE.md; the worker cannot see them>
Tools: `node dev/play.mjs` to play the build, with `--freeze` if it does not wait, take pictures, put them in one sheet and enlarge a piece (`playtest.md`, "Play it by hand"); no need to write another. A second Vite server on the same project refuses to start: play a build, or add `--bypass-lock` and a port of your own.
Start from: <the code that already does this well: copy how it works, and say in the report where you left it and why>
Beside others: your scratch folder is <tmp>/<task>-<your name>: write nowhere else in /tmp, and delete only what you made. In a file somebody else also edits, change your lines. Never write the whole file back from a copy.
Do not: <what is out of scope>; call `codex` directly, or draw pictures that are not in the plan; anything that costs money or uploads the user's files: stop and report.
Report: at most ten lines: what you did, the files, the command output, what is weak.
```

## Critics

A critic gets the result, the reference and the rules, and nothing about how it was made. It gives an opinion; you keep the opinions together and see when two of them name the same fault. After a repair the same critic looks again at what failed, and at the end a new one judges the whole once, because one that saw the repairs judges the change and not the thing (`look.md`, "The rounds"). A stranger is new every time.

| Critic | Gets | Gives |
|---|---|---|
| Model | renders and pictures of one piece, its parts list | faults worst first (`model-from-images.md`) |
| Look | the `sheet.png` of each list of shots, `look.md` rules | its score file (`look.md`) |
| Fun | the playtest video, the decision timeline, `design/research.md` checks | the longest dead stretch, missing decisions, worst first (`genre-research`) |
| Stranger | the published build and nothing else | what breaks or confuses in the first ten minutes, on a computer and on a phone (`playtest.md`) |
| Code | the diff and the contract | bugs that break a rule or the contract |

## What runs in parallel, by stage

| Stage | Lead | Workers at the same time |
|---|---|---|
| Creative | questions to the user, `GAME.md` | research ×2–3, artist (one style picture) |
| Grey boxes | contract, core loop | artist: the art plan and stand-ins at their real size; AI player and tests, level layout, sound and ambience, feel answers once events exist |
| Fun | one tuning goal (`auto.md`) | fun critic on each build, edge-case tests |
| Art | joins, scale, colliders | one asset worker per model, effects, title screen and menus; the artist: samples, then the rest; generated 3D and audio one worker each, only if asked (`generate.md`) |
| Polish | merges, frame time | look critic rounds, code critic, the stranger on a computer and on a phone |
| Film | — | clips, cinematics shot list |

Tell the user, with the yes, roughly how many agent runs the plan needs, and how many Codex drawings if it has any. Paid services still wait for their own yes (`auto.md`).

## Gotchas

- **A preference the user had already given gets lost on the way to a worker.** The brief carries it, or it does not exist.
