# SPOOK HEIST

A small monster robs a museum at night by setting up scares in the shadows and frightening the guards out of the room.

**In your words:** "un tipo Monstruos SA que has de preparar al museu o qualsevol sala sustos sense que et pillin i espantar els guàrdies per poder robar", "rollo més dibuix", "ok dibuix 2D", "sobretot fes animacions de les transicions entre escena i escena, així dona sensació de continuïtat".

**Inspiration, not a model:** the idea of scaring as a job. The monster, the gang, the museum, the guards and every drawing are our own. Do not copy any existing film's or game's characters, names, designs or look.

**The player:** a small, unimpressive monster from a gang that robs museums. You cannot touch a guard and must never be seen. Your only weapon is fear. You should feel clever while preparing, and delighted when the chain goes off.

**Every 30 seconds / 5 minutes:** each night has two beats.

1. **Prepare.** You move only through shadow and set traps: loosen a painting, climb inside a suit of armour, wind up an antique toy, leave wet footprints, unscrew a bulb (which also makes new shadow).
2. **Scare.** You trigger the traps at the right moment. Each guard has a fear bar: one scare alone puts him on alert and he calls his partner; three chained in quick succession send him running, and he drops his keys.

A room takes 5 to 8 minutes. "One more" comes from the stars and from wanting the whole room to go off as one chain.

**The guards are the puzzle:**

- The brave one needs five scares.
- The one with headphones does not hear sounds; he must be made to see things.
- The one with the torch dissolves your shadows as he walks.
- The dog is never scared, but can be distracted.

**Win and lose:** you win a room by leaving with the piece. If a guard sees you, the lights come on and the room restarts. Three stars per room: never seen, every guard fled, everything in one unbroken chain.

**Rooms:** Egypt; arms and armour; natural history, with the dinosaur skeleton as the final trap; modern art, where nothing looks like a trap and anything can be one.

**Scene transitions:** never a cut to black. The camera slides through the wall of the doll's house from one room to the next; the monster squeezes through a ventilation duct into the next hall; between nights the museum floor plan draws itself in pencil with the next target circled.

**Looks and sounds like:** hand-drawn 2D, the museum cut open like a doll's house so several rooms show at once. Thick line, few colours, lilac shadow where you may be and yellow light where you may not. Guards are frightened with big exaggerated animations (hair on end, legs spinning before they move). Sneaky pizzicato-style music that swells when a chain is running; comic synthesised yelps, no words.

**Plays on:** desktop (mouse or WASD, click or E on a prop to prepare it, space to trigger) and mobile (tap to move, tap a prop, a trigger button). 5 to 8 minutes a room, saved after each. Catalan, Spanish, English.

**First version:** riskiest first.

1. Prepare then trigger: one room, one guard, three traps, the fear bar and the chain.
2. Shadow-only movement with light cones, and being seen.
3. The four guard types with their patrols.
4. Four rooms, each with its own traps and stolen piece.
5. Stars, saves, three languages.
6. Animated transitions: wall slide, duct crawl, pencil floor plan.
7. Drawn art and exaggerated animation for the monster, guards and traps.

**Not in it:** combat, an open museum to wander, a level editor, multiplayer, voices.

**The first grey box must answer:** is it satisfying to set three traps and fire them in a chain at one guard, with boxes for art?

**We stop or rethink if:** rooms have one obvious solution, or waiting for a patrol is most of the time played.

**Goal of the fun pass:** a scripted player clears each of the four rooms in 5 to 8 minutes of game time with zero errors, each room can be won in at least two different ways, and three stars are reachable in every room. *(my guess)*

**State for tests:** `window.__game.state` with `room`, `phase` (prepare / scare / escape), `monster` (x, y, inShadow, hidden), `traps` (id, armed, fired), `guards` (type, fear, state, sees), `chain` (length, timer), `hasPiece`, `seen`, `stars`, `won`, `errors`. *(my guess)*

**Source:** chat with the user on 2026-12-19. Everything above is approved except the two items marked *(my guess)*.

## Decisions

- Every room is three floors high with one human guard per floor; Natural History and Modern Art add the dog. Egypt and Natural History started with two floors and were over in two to three minutes.
- Guards walk their rounds like clockwork: every round in a room takes the same time, so a player can learn the rhythm and line up a chain.
- Preparing a prop is a few seconds of work, and stopping halfway keeps the work done. Without that, most of the time went on waiting for a whole patrol per prop.
- The guard who is scared once radios the nearest partner when his fright turns to alert, not at the first scare, so a chain is not broken by the partner walking off.
- The dinosaur scares two floors at once (power 2); the brave guard needs five frights in a row, the others three.
- A fled guard's keys open the case; any guard's keys will do, so a room can be won by scaring only one guard (one star) or all of them in one chain (three stars).
- The goal was measured with a scripted player that forecasts the patrols perfectly: 5.6 to 6.9 minutes per room, three stars everywhere, two ways to win in every room, no errors, waiting at most half the time. A human will take longer.
- A manual of six cards opens before the first night: shadow only, prepare a prop, the queue and Fire, three scares in a row, keys–case–vent, the stars. Each card has a few silent seconds filmed from the real game (`tools/manual-clips.mjs`), inlined in the build. It can be skipped and reopened from the title screen and from Pause.
- Night 1 also guides in play: one short instruction at a time in a band outside the building, with an arrow over the thing to use, and it waits for the player to do it. It only points at a prop the monster can prepare without a guard walking into it (it forecasts the patrol), and says to wait when there is none. It ends for good once night 1 is won, or with its × button.
- On a desktop and on a phone on its side the whole building fits the space the HUD leaves. On a phone in portrait that would be tiny, so the stage splits: a small map of the whole building on top (guards, light, the monster and the target as simple marks, to time the patrols; tap it to look there for a moment) and below it a main view where the three floors fill the height, following the monster sideways and leaning towards a frightened guard during a chain. A guard outside the main view shows as a tab on the nearer edge at his floor, pointing the way he walks, ringed red when he is coming in. No text is ever drawn over either view.
- Night 1's guidance also checks the spot where the monster stands: if a guard would walk into it there, it says to get out of the way and points at the nearest safe shadow.
