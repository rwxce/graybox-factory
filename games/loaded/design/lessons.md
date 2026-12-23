# What our way of working let through

For `skills/learn-from-games`. Each line: what happened, why our guides or starter let it, and where a light reminder could live. Nothing outside this game was changed.

## Worth bringing to the guides

1. **The main idea of the game did not pay, and every goal was green.** The scripted players were honest, careful and reckless, and all their numbers were right. Nobody had measured a careful player who *ignores the workshop*: that player won 91% of table 5, against 65% with crooked dice. *Where:* the balance guide. For every system the game is about, add a scripted player who does everything else well and never touches it, and ask for a difference in `goal.json`.
2. **A fallback that "always works" stopped the game.** When no simulated throw ended well a drawn one took over, and that one threw an error with some sets of kept dice, about one throw in 370. The workers' tests used an empty table. *Where:* playtest guide. Whatever can say "impossible" gets tried with every combination of its input, without a browser.
3. **A chain of commands committed over a red playtest** (`play; git commit` instead of `play && git commit`), and I nearly reported it green. *Where:* `team.md`, by "commit at every gate".
4. **Pictures of an old build.** A type error stopped the build, the preview went on serving the old one, and a critic judged that. *Where:* `dev/look.mjs` could refuse when `dist` is older than `src`.
5. **A staged picture that the game undid.** The moment "caught" is set by hand, but a "new hand" event was still waiting in the queue, so the camera never leaned in and the critic was right to say so. *Where:* `look.md`: empty the queue of events before staging a moment.
6. **Two workers, one class name.** `.mark` was a target to touch in one file and a pin on a die in another. It drew a red dot on the dice for several builds. *Where:* briefs in `team.md`: each worker gets a prefix for classes and keys.
7. **The state nobody photographed.** Upright, sideways, title, table and menus were all checked; pointing at a cheat with the phone sideways was not, and its words covered the dice. *Where:* playtest guide: list the states of the HUD, not the screens, and go through all of them at the narrowest and the lowest size.
8. **Critics and strangers need a build that stands still.** Vite 8 refuses a second preview of the same project. Build to another folder and serve it with any static server; the lead can go on working.
9. **Ask for more sleeve than you need.** A drawn hand that ends at the edge of its picture looks cut off as soon as it moves up the screen. *Where:* art briefs: anything that comes in from the edge of the screen is drawn long.
10. **Emoji in the HUD** change with every system. The rat is a drawing now.
11. **Every refusal says why.** Both strangers met a button or a slide that did nothing (one trick a hand, a tap where a hold is needed) and thought the game was broken. *Where:* `controls.md`: a dead press answers with three words, in the place where hints already appear.
12. **Jumping to a level has to arrive like a player does.** `start(5)` gave table six with new dice and an empty sleeve, so nobody who jumped there saw the game as it is. *Where:* the starter's `start(n)`: play the earlier levels with a script first; a bare start is an option for tests.
13. **`finish.mjs` does not fit the repository.** It deletes `dev/`, which `npm test` needs, and expects a script called `playtest`. The normal build already leaves the panel out (searched: 0 files). *Where:* `auto.md`, last gate: check that the build has no panel, and keep `dev/`.
14. **Tests with fixed waits fail when nine run at once.** Wait for the picture to stand still for six frames, not for 190 ms.
15. **Five rounds on one fault, because each repair answered the critic's words and not the cause.** Lip, patch, shell, plate: every time the edge was painted differently, and the edge was the fault. It moved when somebody read the code and listed the causes (a line of even width, a light painted on, pips under a film). The look check ran eleven rounds and not eight: the coordinator authorised three more, each after a real change, and it is still red (`design/look/history.md`). *Where:* `look.md`: when the same fault comes back twice, stop fixing the picture and write down what in the code draws it.
16. **Critics differ by a point.** The hands in "caught", untouched, had 4 in four rounds and 3 in the fifth. A gate at exactly 4 with a new judge each time is partly luck. *Where:* `look.md`: note which shots were unchanged between rounds.
17. **"Pressed" moved the button away.** `button.down { transform: ... }` replaced the `transform` that centred the accuse targets: 66 px of jump. Chromium forgave it, WebKit gave the release to whatever was underneath, so on an iPhone accusing with a finger could have done nothing. Found only by running the playtest in WebKit. *Where:* `controls.md`: a pressed state uses `translate:`, never `transform:`. Playtest guide: run WebKit two parts at a time, ten at once only shows a slow computer.

## What went well

- The question asked of the grey box was the right one ("is it fun to wait for the eyes to leave?"). The answer was no, and the eyes changed before there was any art.
- Two independent sums of the same odds disagreed by one point, and it was a real fault in the solver.
- Rivals as one body and six heads with blank eyes, the pupils drawn by a shader: seven living faces from fourteen drawings.
- Rules, throws and balance run without a browser in seconds, so they were run after every change.
