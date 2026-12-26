# Our gotchas: game-feel

What went wrong in our own games, to read with the `game-feel` guide.

- **A skill that needs many presses for its full effect** feels broken. One press, one whole action, with a wait that shows.
- **Only the feet of a big enemy can be hit.** Seen from above, the ground point is not the body: the hit area follows what is drawn.
- **A pickup that is not needed sticks to the hero's feet.** At full health, let the heart stay where it fell.
- **A made-up voice that sounds like noise, or the same in every language.** Consonants made of hiss, dropped syllables and vowels picked at random hide the words. Let it say all the vowels of each word of the line on screen, as that language says them (*que* is "e", *make* is "ei"), and change with the subtitle: `make-game/feel.md`, part 4.
- **The one who dies flashes white.** The world stands still just then, so what you look at longest is a white blob. Keep its colours, with a thin rim and darker ground, in front of the weapon's trail.
- **Only the sword kills well.** The other classes keep the old burst and feel like an older game. One kill per kind of weapon, made from the monster's own picture, and a check that fails when a blow has none.
- **Some weapons make the monster vanish at once.** Blows straight from the hands, with no shot or zone, took another path in the code. Only a film of each weapon, frame by frame, showed it.
- **Hit-stop makes crowds slower to beat.** Each stop is short, but they add up. Give them a budget, give the time back by running a little faster, never during an enemy's warning, and measure seconds to win for each weapon.
- **Five small monsters die at once and nobody can tell what happened.** Each brings its flash, ring and number. Treat them as one event: bodies pushed apart, one outline, one total. Always test an effect with a pile, not only with one.

The recipe and its numbers: `make-game/feel.md`, part 2, "A hit that weighs".
