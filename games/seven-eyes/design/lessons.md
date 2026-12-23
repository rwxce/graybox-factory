# Lessons for the next game

Only what would help a completely different game. For `skills/learn-from-games`.

| What happened | Why the way of working let it | Suggestion |
|---|---|---|
| Playtests failed on "button not clickable" for an hour | The developer panel covers the corner where a game puts its menu button, also in tests | the template hides the panel when a test drives the page, or folds it |
| Pictures and tests of others broke halfway | Vite reloads the page whenever anybody saves a file | give the look check and critics a built copy; stub `WebSocket` in test pages (`tools/peek.mjs`) |
| The control panel rule was satisfied by moving numbers around | it looks for capitalised constants | fine as it is; the `// fixed: why` comment was the useful half |
| Sweat looked like tears, twice | nobody asked "what else could this be?" of an effect on a face | look critic's list: *does anybody look as if they are crying, hurt or sick who should not be?* |
| The person saw what the look gate did not: missing hands, no neck, a card over the bust | our target shots were wide views. Nobody looked close, and then the game got a magnifying glass | if a game can zoom, one target shot is zoomed. A contact sheet of **every** character doing **every** thing (`dev/hold.html`) shows in one picture what takes an hour to find by playing |
| "What is this bar for?" | we knew what a timeline was | **ask a fresh agent who only gets a screenshot what every control does.** Ten seconds, one agent, and it found the two words that were unclear. Worth making a fixed step before any hand-over |
| The wheel moved time; people expected it to zoom | taken from video editors | the wheel does what it does everywhere else |
| Three critics each found different things | one looked at pictures, one at words, one at the screen without context | keep them apart: a critic with one job finds more |
| Repeated complaints from the critic on what code drew over painted art | a flat shape shows only when it lies on paint | anything that touches painted art gets painted, or grain and a shaded edge. One drawing with several small parts (hand, lids, sauce) fixed four faults |
| Fairness was never argued about | `tools/rules.mjs` proves for every case, version and language that a proof is visible, big enough and long enough | copy the idea to any game where the player must find things |

**Worth repeating:** a pure function of time for every scene (running back is free, tests can jump anywhere); one blank head per character with the face in code; `window.__game.at(...)` straight into any moment, which served tests, critics, pictures and the film.
