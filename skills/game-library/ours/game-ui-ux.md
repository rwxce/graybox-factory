# Our gotchas: game-ui-ux

What went wrong in our own games, to read with the `game-ui-ux` guide.

- **An option looks chosen before the player has touched anything.** Give the focus to the panel, not to an option; the first arrow or push of the stick lights one.
- **Letting go of the attack button picks a card** that has just opened. Count only a press and a release on the same option, both after it opened (`make-game/controls.md`).
- **On a phone the messages cover the game.** Boxes laid out for a wide screen stack up: goal, gauges, radio, card and prompt took half of it, one hiding another. Give what is said one slim strip, say each thing once (a prompt that repeats the goal can go), and measure the worst moment, with everything on at once: *Fosca*'s phone test in `tests/fosca.spec.js` does it.
