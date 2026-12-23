# Our gotchas: game-ui-ux

What went wrong in our own games, to read with the `game-ui-ux` guide.

- **An option looks chosen before the player has touched anything.** Give the focus to the panel, not to an option; the first arrow or push of the stick lights one.
- **Letting go of the attack button picks a card** that has just opened. Count only a press and a release on the same option, both after it opened (`make-game/controls.md`).
