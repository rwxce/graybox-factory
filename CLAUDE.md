# Graybox Factory

Skills for making browser games, and the games made with them. The skills are plain folders in `skills/`: nothing loads them for you, so open the `SKILL.md` that fits before you start.

| When | Read first |
|---|---|
| Any request that changes files (a game, a skill, a feature, a fix), and again when the whole job is over | `skills/orchestrate-work/SKILL.md`, if you are the one the person talks to |
| A new game, or a change to one | `skills/make-game/SKILL.md` |
| Someone says a thing does not work, still does not work, or feels wrong | `skills/fix-reported-bug/SKILL.md`, before the first edit |
| Input, menus, cards, a HUD or a phone | `skills/make-game/controls.md` |
| A game is handed over, or a round of corrections ends | `skills/learn-from-games/SKILL.md` |
| Any picture from Codex CLI: before the first one of a game, and before repeating one | `skills/plan-codex-art/SKILL.md` |
| A build is boring, slow or not scary | `skills/genre-research/SKILL.md` |

## The way we work

The repository itself has to get better with each game, and the person chooses how from the report of `orchestrate-work`: what goes wrong today should not happen tomorrow in another game made from scratch. The guides support your judgement, they do not replace it. Do otherwise when the game asks for it, and write why.

- This is a factory: the person decides at the start, then agents build, play, judge and fix until it is ready. A step called "play it" or "review it" is for an agent. Stop only for what `skills/make-game/auto.md` lists.
- Each piece of work has its own child worktree. At the end the orchestrator reads the whole chats and sends the report; no guide, hook or rule changes until the person has chosen.
- Start the mouse, the touch controls and the menus from the code that works, and change what the game needs.
- "Fixed" means you saw it fail and now it does not. Otherwise say it is a guess. An emulated phone is not a phone.
- When a game is wrong, look for the same mistake in the other games, the template and the guides. Fix the games; what the guides need goes in the report.
- Workers do not see the memory or the chat: make their brief with `skills/orchestrate-work/kit/brief.mjs`, which carries every preference whole.
- Fixes are published alone, without waiting for tuning or pictures. Say when it is live without being asked.
- Checks run here, not on GitHub: push, open the pull request with `gh pr create --assignee @me`, then `pnpm ci:local --merge` merges it only if everything passes. Never merge without a green `ci-local`.
- Changing a shared control or menu: run `pnpm check:tuning`, `pnpm check:template` and `tests/controls-kit.spec.js`.
