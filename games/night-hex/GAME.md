# NIGHT HEX

A thief who is also a witch, alone in a dark museum at night: hex the art so it terrifies the guards, then steal it.

**In your words** (voice note, 2026-12-20, Spanish): "un juego en primera persona, tipo miedo, que haya poca luz… con la luz de emergencia", "tú eres un ladrón y tienes que embrujar… obras de arte… para que cuando pasen los guardias asusten. Y entonces, una vez despejado el camino, tú puedes robar la obra", "hacer un hechizo con… un puzzle", "libros de hechizos nuevos", "combinaciones de teclas para embrujar algo rápido… el juego osu", "como eres mago… haces que tu dedo tenga luz", "los guardias te intentan perseguir, que cuando estén cerca salga un aviso, que haya sitio para esconderse o… ser invisible", "gatos que te ayuden… un gato que se te acerca y te dice un consejo… el típico gato negro, brujo", "un museo normal y corriente con los cuadros colgados y algunas estatuas… de noche, apagado". This replaces the earlier 2D monster comedy *Spook Heist* (user, 2026-12-20); the new title is the user's pick.

**Inspiration, not a model:** first-person stealth with light and shadow; setting traps on someone's routine and watching them go off; spell casting as a short skill test. The witch, the museum, the guards, the cat, every painting and every hex are our own. The invisibility cloak is our own design (a moth-wing shawl), not any book's or film's.

**The player:** a witch-thief with no weapon. You cannot fight a guard. You should feel small in the dark and clever when a whole gallery empties because of you.

**Every 10-60 seconds:**
1. **Read the guards.** Each walks a visible round with a torch. You learn where each one looks.
2. **Hex a piece** on a guard's route: a painting whose eyes follow, a statue that turns its head, a suit of armour that steps forward, a mummy case that knocks. Casting is a short minigame done in real time while the guards keep walking:
   - **Rune:** trace a glowing sigil over the piece with the mouse or finger.
   - **Incantation:** a key combination shown one rune at a time (fast hexes once learned).
   - **Rhythm:** circles that shrink to the beat; click or tap each one on time.
   A clean cast is quiet. A botched one backfires with a crack that every guard nearby walks towards.
3. **Watch it fire.** A hex only works when a guard looks at the piece. He screams, drops his torch, runs. He comes back after a while, more alert, and avoids that piece.
4. **Steal** while the way is clear: lift the piece (takes a few seconds), then carry it out. Carrying is slow and you cannot light your finger.

**What runs out: Dread.** Your magic. Every hex costs Dread; every guard you frighten refills it. Your fingertip light and the cloak drain it while they are on. Run dry and you are a thief in the dark with nothing.

**The rules you learn:**
- **Light:** guards see you in the green pools of the emergency lights, in their torch beam, and in your own fingertip light. A small eye on screen shows how visible you are.
- **Sound:** running, knocking things over and botched casts make noise; guards walk to it.
- **Skeptics:** some guards do not react to one kind of hex. The cat knows which.

**The warning, hiding and the cloak:** when a guard comes close your heartbeat rises and the screen edge darkens towards him. Hide in a display case, behind a curtain, inside a sarcophagus. The cloak makes you invisible for a few seconds: 3 charges a night, plus Dread while on.

**The black cat:** a witch's cat lives in the museum and walks up to you, rubs past your legs and speaks one hint in a whisper (which guard is a skeptic, where a spellbook is, which route comes next). It only helps if you follow it or feed it a little Dread. Ignore it and it may meow at the wrong moment. Its hiss means a guard is about to turn the corner: you have 2 seconds.

**Spellbooks:** hidden in the galleries. Each one teaches a new hex (and its minigame), so later nights have more tools.

**Win and lose:** a night is won when the target pieces are out through the loading dock. Caught by a guard = the night is lost: you have 3 nights' grace in a run; lose them all and the run is over. Each sighting raises the alarm; at full alarm the doors lock in 60 seconds. Taking the last piece kills the emergency lights and every guard starts hunting.

**The threat is only the guards** (user's choice, 2026-12-20): nothing supernatural hunts you. It plays as dark first-person stealth; the tension comes from the dark, the torches and being caught.

**Escalation:** 3 nights, 8-12 minutes each. Each night has more guards, fewer working lights and bigger pieces. Each run shuffles the targets, the spellbook spots, the routes and who is the skeptic.

**Scene transitions:** never a cut to black. The camera flies through the museum floor plan from the dock to the next gallery; between nights the city at dawn turns back to night through the skylight.

**Looks and sounds like:** realistic 3D, very dark: a normal museum at night, paintings on walls, statues, display cases, green emergency lights and exit signs, torch beams in dust. Guards look like real people with texture, half in shadow, never primitive shapes. Paintings, textures and the cat made with GPT 6.3 Astra (Codex CLI) where I cannot reach that quality myself; Astra is for game assets only. The icon is made with the Codex CLI's default image generation. All the code is written by Claude, not Codex. Low hum of the building, footsteps on marble, distant radios; the hexes whisper; the screams are real.

**Plays on:** desktop (WASD + mouse, E to use, F finger light, Q cloak, mouse/keys for the minigames) and mobile (stick, drag to look, buttons; minigames by touch). 3 nights per run, saved after each night. Catalan, Spanish, English.

**First version:** riskiest first.
1. One gallery, one guard, one painting: the rune hex in real time while he walks, and him screaming and fleeing.
2. Light and sound detection, hiding, being caught.
3. Dread, finger light, cloak, the alarm.
4. The three minigames and spellbooks.
5. Carrying the loot out, the lights going off, the hunt.
6. The cat.
7. Three nights, random layouts, saves, three languages.
8. Art with Astra, sound, transitions.

**Not in it:** combat, killing, an open city, multiplayer, recorded voices.

**The first grey box must answer:** is it tense and fun to trace a hex on a painting while a guard walks towards you, and then watch him run from it?

**We stop or rethink if:** players hex one piece and wait, or the minigames feel like a chore.

**Goal of the fun pass:** a scripted player clears night 1 in 8 to 12 minutes, the longest stretch with no decision is under 45 s, and a careless player is caught at least once. *(my guess)*

**State for tests:** `window.__game.state` with `night`, `phase` (sneak / cast / carry / hunt / caught / won), `player` (x, z, visible, hidden, cloak), `dread`, `alarm`, `guards` (id, state, fear, sees), `pieces` (id, hexed, stolen), `cast` (kind, progress), `cat`, `errors`. *(my guess)*

**Source:** voice note from the user, research in `design/research.md`, chat on 2026-12-20. Approved by the user on 2026-12-20, except the two items marked *(my guess)*.

## Decisions

- **Goal changed (Claude, 2026-12-20):** the scripted player plays perfect casts and never hesitates, so 8-12 minutes for a person means about 4-7 for the bot. The goal in `dev/goal.json` is a median of 4-7 minutes on night 1 over three seeds, won, with no gap over 45 s between decisions and no errors. Reached at 4.3 minutes (seeds: 3.0, 8.4 with one capture, 4.3).
- **Every target has a guard posted on it (Claude):** with only patrols, the bot stole everything without one hex. Each target now has a guard pacing a short beat in front of it, and a display spotlight lights the floor in front of it. You have to hex something he will look at to clear him.
- **The cloak breaks when you cast or lift (Claude):** otherwise the cloak alone won a night in 2 minutes.
- **Dread comes back slowly in the dark, up to 30 (Claude):** at zero Dread the night could not be won.
- **A frightened guard ignores that piece for 120 s, not forever (Claude):** with a permanent immunity the posted guards could end up unscareable.
- **You can hex while carrying (Claude):** otherwise a thief with a painting in her arms had no way past a guard.
- **The hunt searches where you were last heard or seen, with a 9 m guess (Claude):** guards that always knew where she was felt unfair.
- **Night 3 has two patrols, not three (Claude):** with six guards in a 24×14 museum there was nowhere to stand.
- **Reach 3.2 m and lifting 5 s (Claude):** paintings on the far side of a tile were out of reach; a 3 s lift was too safe.
- **A frightened guard runs for 20 s, not 30 (Claude, tuning):** once the scripted player could reach the floor statues, night 1 took it only 3.2 minutes; with 20 s it takes 5.7 (seeds: 5.7, 7.4, 3.2), and nights 2 and 3 take 5-12 with every seed won.
- **The first patrol starts looking into gallery A, not at the entrance (Claude):** he used to start 4 m from the witch facing her, so lighting the finger in the first second got you caught.
- **The pieces in the museum are fixed and the run picks which are targets (Claude):** the layout is one floor plan; seeds shuffle targets, book spots, skeptics and the cat's start.
- **Who made what (user, 2026-12-20):** Claude writes all the code; GPT 6.3 Astra only makes game assets (the paintings, wallpaper and coffin lid); the icon is from the Codex CLI's default model. The guards, the cat and the glove are built in code from textured parts; the statues, frames and torch are Poly Haven CC0.
- **The guards are a real rigged model by Astra (user, 2026-12-20):** the hand-built guards looked too simple up close. GPT 6.3 Astra made one guard with six animations; each guard in the game plays the one that fits what he is doing, and screams for a moment before he runs.
- **A lighter museum (user, 2026-12-20):** more moonlight, emergency lights that reach further, less fog, and each guard's torch lights his own body, so you see the man and not only the beam. The rules did not change.
- **The light is on the witch's middle finger (user, 2026-12-20):** "deixa-ho així, que és graciós".

- **Mouse look is not inverted (user, 2026-12-20):** moving the mouse up looked down. Now up looks up, and dragging on touch works the same way.
- **Quieter footsteps and a background score (user, 2026-12-20):** the witch's own steps were a loud hiss on every stride; they are now a soft tap. Underneath plays a quiet synthesised sneaking score in D minor: a plucked walking bass, a brushed off-beat and a few music-box notes. The music-box notes fade as a guard comes close, so the heartbeat carries the fear.
- **Hiding looks like hiding (user, 2026-12-20):** slipping behind a curtain used to only lower the camera. Now, as in Brisa's lockers, you crouch behind it: velvet folds close in from both sides, the view narrows to the gap, you turn to face out and can only peek so far each way, the hand and crosshair go away, and the cloth rustles.
- **Why you frighten guards, said plainly (user, 2026-12-20):** players could not tell what to steal or why scaring helped. Each piece to steal has a gold diamond over it, seen through walls. The top bar says whether its guard is "guarded", "free · N s" (he ran, with the seconds until he is back) or "guard coming back". Scaring the posted guard says "he fled his post, take it"; scaring a patrol says the one at your piece is still there; when a frightened guard comes back the game says it is the same man, warier. The title text and a line at the start of night 1 explain the loop.
- **Where to carry a stolen piece, said plainly (user, 2026-12-20):** after lifting a painting it was not clear where to take it. Now a line at the top says "Get the painting out through the loading dock", where the dock is (east end of the long corridor, under the green exit sign) and, in words, which way the next stretch of the path turns from where you look (straight ahead, to your left, to your right, behind you) and how many metres are left. Lifting says the same in a subtitle. While you carry, the dock calls you: the exit sign breathes, street light spills in through the open door, and a pale green diamond hangs over the door, seen through walls like the gold ones over the targets. No arrow on the screen. Each delivery says "Out. Into the van." and, if more are left, "Now the next one".
- **The shake can be turned down (user, 2026-12-28):** the camera shook on a scare, a cracked hex and being seen, with no way to lower it. The pause menu, where the sound already was, has a second switch: full (as before, and still the default), less (40 %) and none. With none the camera stays still and each event keeps its words and its sound; being seen also keeps the red picture.
