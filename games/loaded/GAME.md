# LOADED

You bet Grandma's house on a throw of the dice and lost it. Win it back in a cellar full of cheats, by cheating better.

Status: **approved on 2026-12-23** ("sí, endavant amb LOADED"), with one change: the rules arrive one at a time. Lines marked *(my guess)* were the lead's and were shown with the page.

**In your words** (approved through the coordinator, 2026-12-23): "mola molt sembla molt graciós". The idea: Balatro meets Buckshot Roulette; dice in a cellar against cheats, and you cheat too: file faces, swap dice, load weights; each trick raises suspicion, and if they catch you, you lose. 3D dice with real physics; rivals half hidden in shadow.

## The road *(my guess)*

Seven tables, always in this order, each one further down the cellar. The next opens only when this one is beaten. At each you win back something of Grandma's.

| # | Rival | Sharp for | Blind to | How they cheat, and the tell | Prize |
|---|---|---|---|---|---|
| 1 | **Pim**, the apprentice, sweats | hands | paint, lead and filing | pushes a die over with a little finger; whistles first | the doorbell |
| 2 | **Madame Odile**, a seer who cannot see | lead (hears it) | paint | announces a sum that is too high; strokes her crystal ball | the teapot |
| 3 | **Brother Anselm**, vow of silence, talks all the time | paint | lead | takes a fourth throw; shuts his eyes to pray | the armchair |
| 4 | **Dolores**, the butcher | lead (she knows weights) | filing | thumps the table so her dice hop; breathes in first | the stove |
| 5 | **Doctor Quill**, the dentist | filing | paint | keeps a die in his mouth and swaps it in; mumbles while it is there | the front door |
| 6 | **Inspector Bray**, off duty, stares | everything, a little | nothing, but he writes long notes | takes one of your dice "as evidence"; twirls his moustache | the roof |
| 7 | **Grandma** | hands, and she knows you | nothing | all of the above. She owns the cellar and taught everyone in it | the house |

The last rival is a surprise in the game: nobody names her before the door opens.

## One new thing at each table

Shown by playing it, never by a page of rules. The numbers are balanced per table with only what is open there.

| Table | New there | Bench before it |
|---|---|---|
| 1 Pim | throw, keep, **tip**, the eyes. If he sees you, the hand is his. A die with three sixes is handed over in a scene | - |
| 2 Odile | **suspicion**, "Hands on the table!" and swallowing | 1 job: paint |
| 3 Anselm | **the sleeve** (the die with three sixes starts in it) | 2 jobs: + lead |
| 4 Dolores | **rivals cheat, you accuse** | 3 jobs: + strange parts |
| 5 Quill | **small talk**, and two tricks a hand | + filing |
| 6 Bray | **"Look, behind you!"** | |
| 7 Grandma | **double or quits**. Everything at once | |

## Coming back *(my guess)*

- **Lose a table** and you play that same table again, 5 matches each. Never an earlier one. The last table returns you to the last table.
- **It costs a piece of clothing**: hat, scarf, coat, left shoe, trousers; after that you wear a barrel. Each piece lost makes the rivals look away 10% longer, out of embarrassment. So the game helps you while it laughs at you, and there is no game over.
- Beating a table gives one piece back. The ending changes with what you are still wearing.
- **If you are caught**, the rival also nails your smelliest die to the wall. You get it back when you beat them. Before the rematch you have one job in the workshop.
- **Saved** after every hand, on every workshop change and on leaving. Continue puts you at the same table, with the same matches and suspicion, at the start of the hand.

## The dice game: "Rats"

1. Five dice, **three throws**. After each throw, keep the ones you like and throw the rest, or stop.
2. **Add the pips and multiply by how many match.** 6·6·6·4·2 = 24 x 3 = **72**.
3. **A 1 is a rat**: it cannot be thrown again. **Three rats and the hand is worth nothing.**

The higher score takes a match from the other. You have five matches each; with none left, you lose. Whoever wins a hand throws first in the next, which is a small handicap. A tie: nobody pays.

**Double:** after your last throw, once a table, you can say "double". The rival folds and pays 1, or plays for 2. They can do it to you.

Exact odds (`design/sums.mjs`), throwing first against a perfect honest rival, never caught:

| Your dice | Hand won | Mean score |
|---|---|---|
| honest | 45% (50% when you alternate) | 46 |
| one die with lead | 51% | 51 |
| one die with three sixes | 53% | 54 |
| three dice with three sixes | 80% | 83 |
| five dice with three sixes | 96% | 125 |
| honest, tipping one die every hand | 73% | 71 |

So honest play is alive, one crooked die is an edge, and a whole crooked set is a joke that works until someone looks.

## Cheating

**One trick a hand** at the start, two after table 4. Only where they are not looking.

**The eyes are a pool of light** that rests on two or three of your dice, and **it goes where you tap**: tap one die, tip another. Each rival looks in their own way: Pim follows everything, Odile looks at the die beside, Anselm shuts his eyes to pray, Dolores is slow, Quill is quick, Bray checks the row from left to right, Grandma looks at the other side. In the middle of a trick they may turn to your hand: let go in time, or finish it and pray.

| Trick | How | |
|---|---|---|
| **Tip** | swipe a die: hold until it rolls onto the face you see at its side; let go and it falls back | 0.9 s |
| **Sleeve** | hold: swaps a die for the one up your sleeve | 1.1 s |
| **"Look, behind you!"** | makes them look away 2.5 s, then 1.8, then 1.2 | 3 a table |

At table 1 you already have a die with three sixes up your sleeve. The first big laugh has to come in the first minute.

**Suspicion**, 0 to 100, is the rival's eyebrow plus a bar beside it.
- Up: seen tricking +40; nearly seen +15; each crooked die in a hand you win, its *smell* (lead 3, filed 4, repainted 5, a seven 12, all x1.5), double for the rival's sharp sense, zero for the blind spot; a wrong accusation +15.
- Down: lose or fold a hand -15; catch the rival -30; **small talk**, once between hands: two answers, one pleases this rival (-15) and one offends (+10).
- **At 100: "Hands on the table!"** Four seconds. If there is a crooked die on it, you lose the table. You can **swallow up to two dice** to destroy the evidence, in one search a table, and you go on with the ones you have left (they come back at the next table; nobody asks how). The very first search lasts ten seconds, so that it can be read. If every die left is clean, they apologise.

**Accusing**, a spice and not the main loop: a rival cheats once or twice a table, and you can win without ever accusing. Press Accuse, then touch what was wrong: a die, the sum, or the throws. Right: you win the hand, a second match, and keep the crooked die if there was one. Wrong: you pay a match and +15.

## The workshop

Between tables, by candlelight: **three jobs**, and one strange part chosen from three.
- **File** an edge: the die falls more on the side you choose. The corner is visibly missing.
- **Lead**: 2.5 times as likely to show the face opposite. It lands heavy and lurches at the end.
- **Repaint** a pip: a 5 becomes a 6, a rat becomes a 2. The paint is a little crooked.
- **Strange parts**, 8: a **seven**; **twins** on a string (one copies the other); a **mirror** face (copies its neighbour); **hiccup** (hops again by itself if it shows 3 or less); **soap** (its rat can be thrown again); **ice** (shows what you want, melts after three hands); **cat's tooth** (its rat is worth 9); **egg** (rolls until you stop it with a tap).
- A tray to throw a die 20 times and see what it really does. The odds shown are the ones used: the rules pick the face by weight and the physics throw is chosen to end on it.

**Every 30 seconds:** throw, keep, watch their eyes, tip or do not, stop or go on, with your nerve and their eyebrow as the limit. Now and then, catch them at it. **Every 5 minutes:** beat someone, win something absurd, and make your dice worse. "One more" because the next strange part may break everything.

**Like these, and why they work:** Balatro (a sum you blow up), Buckshot Roulette (one table, one face), Liar's Bar (accusing has a price), Card Shark (a meter that watches your hands, but ours takes one gesture). Sources in `design/research.md`.

**What makes it funny:** people, and getting away with it. Short lines, never two in a row, never over a decision:
- Pim: "I never cheat. I only started on Monday."
- Madame Odile: "I see a great victory. Or a coat stand."
- Brother Anselm: "I have taken a vow of silence. Let me tell you about it."
- Doctor Quill: "Mmf mmf." / "Is there a die in your mouth?" / "Mmno."
- Inspector Bray: "I'm off duty. That's why it's only a small arrest."
- After swallowing a die: *hic*, and a rattle, for the rest of the table.

## Controls

| Verb | Computer | Phone, one thumb |
|---|---|---|
| Throw | Space, or the button | the big button, bottom right |
| Keep / let go | click a die, or 1-5 | tap a die |
| Stop | S | the button left of Throw |
| Tip | drag a die sideways, or its number + arrow | swipe a die |
| Sleeve | hold Q | hold the sleeve button |
| "Behind you!" | B | its button |
| Accuse | A, then click what was wrong | its button, then tap |
| Double, small talk | their buttons | same |
| Pause | Esc or P | top corner |

Phone upright is the main layout; sideways, the buttons go to the right edge.

## Looks and sounds like

`design/look/look.md`; the style picture is `design/look/refs/style.png`. Bone, wood and lead sounds for the dice, a low cellar hum, a limping little waltz in Web Audio that gets faster with suspicion.

**Plays on:** phone upright first, sideways, and computer. Catalan, Spanish, English. A table is 4-6 minutes; the whole road about 40-55 *(my guess)*.

**First version, riskiest first**
1. The dice: throw, weight, sound, last wobble, with a thumb
2. Rats, against a rival who looks at your hands
3. Tip, sleeve, suspicion, "Hands on the table!"
4. The workshop: three jobs and eight strange parts
5. Rivals who cheat now and then, and accusing
6. Seven rivals, small talk, the clothes, the ending
7. Title, menus, sound, saving, three languages

**Not in it:** money, chips, cards, purchases, multiplayer, recorded voices (the rivals say only the vowels of their lines), gore, filmed cinematics, endless mode.
**The first grey box must answer:** is it fun to tip a die while a box with two eyes looks away?
**We rethink if:** waiting for the eyes to move feels like waiting, or a crooked set wins without nerves.

**Goal of the fun pass:** over thousands of simulated tables, first try at each: honest player 35-50%, careful cheat 65-80%, reckless cheat under 40%; no single part or trick above 85%; no stretch over 60 s without a decision (target 10 s).
**State for tests:** `ready, screen, table, hand, turn, throwsLeft, dice[], sleeve, kept[], score, rivalScore, matches, rivalMatches, suspicion, eyes, tricksLeft, distractions, clothes, jobs, parts, caught, won`

## Decisions

- **The mouse is not captured.** This is a game of pointing at dice, turning them and working on them; a free cursor is plainly better, and it also works through remote desktop. Nothing here aims or steers.
- Grandma as the last rival, the lost house, the clothes and all names *(my guess)*.
- "You lose if caught" means the table, not the run *(my guess)*.
- The style picture shows red stains on Dolores's apron and an open collar. Neither goes into the game: clean apron, buttoned shirt.
- No key art for the title: it is the live table, with seven crooked silhouettes in the dark.
- The sister game SEVEN EYES is about catching liars, so here accusing stays small: the game is your own cheating, nerve and dice (coordinator, 2026-12-23).
- **The eyes changed after the grey box.** At first they looked at the whole table or away. The scripted careful player waited 1.4 s for the green light and was then never in danger: waiting, not nerve. Now the look is a place, a tap moves it, and rivals can turn to your hand halfway. Waiting fell to 0.05-0.35 s.
- Whoever wins throws first: with strict turns the rival played twice in a row, 22 s of watching.
- Odile, Anselm and Pim do not cheat: accusing opens at table 4. Their tricks (the false sum, the fourth throw) come back at the last table.
- Rivals' own dice carry lead from table 2 on (1 to 3 of them), so honest play gets harder as you go down.
- **The workshop has to pay.** Measured late: a careful player who only tipped dice won 91% of table 5, and 65% once he worked on his own dice, because every crooked die added smell and "Hands on the table!" cost him the table. Now crooked dice smell far less, lead and filing pull more, tipping is slower, rivals further down roll heavier dice, and an apology no longer pays a match. `dev/measure.mjs` plays that second player too (`clean`), and `benchPays` in `dev/goal.json` keeps the difference.
- **What two strangers changed** (computer and phone, 8/10 for fun both): the first search gives time to read, two dice fit in the mouth instead of one, the pause has the rules (only those already in play), a second trick in a hand and a tap on the sleeve say why not, each crooked die shows its own smell when it wins, a die just tipped cannot be let go by mistake, a twin or a mirror says what it counts as, the lead plug is square, and the gift is told once.
- **What the second pair of strangers changed** (phone and computer, 8/10 both): an arrow marks the first die to tip; Double says that it ends your throws; ties, rats and copying dice explain themselves; the workshop words give the face's real numbers before and after, and warn when there are more crooked dice than fit in the mouth.
- Continue gives back the hand from its beginning, on purpose (a save in the middle of a throw would be fragile). It lets a patient player throw a bad hand again.
- The control panel is not in the built game, so `dev/` stays: it holds the measures, the look check and what `npm test` needs (as in the other games).
- **The guided hand** (asked for after publishing, 2026-12-23: "no s'acaba d'entendre els controls"). One line of help at the bottom was not enough, although four strangers had managed. Now two hands with prepared dice teach throw, keep, rats, the sum, stop, the matches, the light, drawing the eyes and tipping: do it to go on, and each step says why. It can be skipped and repeated, and saves nothing.
- Holding a finger on the table hurries the rival's turn.
