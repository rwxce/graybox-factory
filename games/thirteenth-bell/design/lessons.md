# Lessons for the next game

Only what would help a completely different game. For `skills/learn-from-games`. No guide was changed.

| What happened | Why the way of working let it | Suggestion |
|---|---|---|
| On a phone the game could be played but not looked around: every finger was reported at 0, 0 | the shared mouse code asks to hold the pointer on any click, also after a tap. While a page holds the pointer, the browser gives fingers no place. The template's phone test only pressed buttons | the shared mouse never asks for the pointer after a touch. **The other first-person games and the template probably have it.** The phone test drags the look and checks that the angle changed |
| A guard tapped on the phone was over before the blow landed | the press lasted as long as the finger; a tap is 60 to 80 ms | a tapped action that has to meet a moment lasts at least as long as its window. Test each timed verb with a 70 ms tap |
| The second night crashed; the first was perfect | everything had been tried from the start of the first | before calling a loop done, play it twice in the same page, through the menu |
| Enemies stopped at door frames, or two waited for each other for ever | the path was checked with a thinner body than the one that walks it; the turn to attack had nobody to take it back | one body size for both. A measure "seconds with somebody hunting and nothing happening", which has to be 0 |
| The length on the approved page was twice the real one (45 to 55 minutes against 20) | it was guessed from the list of contents | write "a guess" beside a length until a scripted player has walked the grey boxes, and tell the person at that moment |
| A goal was missed, and then how it is counted was changed | the first night cannot be lost, and nobody had said whether it counts | write in `goal.json` which rounds count before the first try. If it changes later, keep both numbers |
| Simulated players won 97% by reading, and that proved nothing about the screen | they read the state, not the picture | a stranger says in its own words how it knew *when*. That is the test of a tell |
| The sign of a blow could not be answered and nobody knew: 0.35 s, and away from the blade | the critic judged still pictures, the bots read the state; the words "wait for the glint on the sword" were written without looking for the glint | **film each threat at real speed and measure from the first drawn frame of the sign to the last moment to answer** (`dev/blows.mjs`); under 0.4 s it is a guess. The sign goes on the thing one is told to look at, and is drawn over everything |
| Two signs of danger could not be told apart by *when* | the pose said what was coming, and was held still | pose for *what*, a flash for *when*. Two colours, two shapes, two sounds |
| One lost fight ended the story, and going back led to the same hopeless morning | the tests played people who win, or finished the night by hand | a player who loses everything from the real start, twice running, and then uses each way back |
| The first enemy did nothing and was walked through | it was there for mood | whatever has a body answers to being touched and struck. A figure who only watches is the best teacher: it can show the fight without hurting |
| The map was mirrored | it was turned to fit the page by hand | a test that moves the player to the left and looks where the mark goes |
| No tool could play a first-person game by hand | `play.mjs` cannot hold the mouse, and an agent needs seconds to think where a person has half a one | a tool of our own, now part of the kit's `play.mjs` (`--freeze`): a real held mouse, keys and fingers, **time stands still between commands** |
| The look check kept things of the shot before | all its shots run in the same page | each shot starts by leaving whatever was on, or loads the page again |
| Measures cut at 64 KB | the script left with `process.exit` before the pipe was empty | set `process.exitCode`, or wait for the write |
| One fault three looks in a row: coral "like pieces laid on cloth" | repairs moved and trimmed the pieces; the way of making them was the fault | the second time a critic repeats a fault, change the method and not the numbers. That is what turned the sea from a flat panel into a waterfall |

**Worth repeating**

- **One street with its final look before any other model.** Three rounds on one picture settled ink, light, water and colour for everything that came after.
- **Two hearts tried at once**: the fight in grey boxes by one agent, the look in one street by others. Neither waited.
- **The rules in Node, without a screen**: 60 whole stories in a minute. The numbers told that greed cost nothing, and gave the best rule of the game: a wound knocks out an ember.
- **Players that guess, beside players that read**: if guessing wins, the fight is wrong.
- **The brief for the next makers written while the critic looks**, so that they start the minute the gate opens.
- **The icon is a picture of the game's own model.**

## From the second strangers

- **A sign on the blade needs a second sign for the blade you cannot see.** The same star at the edge of the picture was read as "in front". Off the picture it needs another shape, words the first time, and time to turn.
- **Measure a clumsy player too.** The careful, the greedy and the timid were all fine, and two real strangers lost the whole story at the third dawn. The measure should always have one who fails about half the time and still sees the end.
- **What teaches must also say what comes next.** The teacher worked at once; both strangers were then lost, because the one they had just learned to trust walked to a dead end. Now he walks to the next thing to do.
- **A held action needs a bar.** Both let go at 2.9 of 3 seconds, several times.
- **A picture for a phone gate must be taken with touch on.** Ours showed the words for a mouse and no buttons, and a gate could have passed it.
- **Stage the target shots and look at them once before calling a critic.** One looked the wrong way and hid both figures behind a hand.
- **A gesture that ends one thing must not begin another.** The tap still running from the fight answered "kill or spare".
- **The tool that stops time for a stranger must stop it while it works, too.** Ours let the game run unseen while it put a film together: one light was never seen, and it may be behind two "I dodged and was hit". A strange report is checked against the tool before the game is blamed, and the other way round.

## From strangers 3 and 4

- **A thing that lives in the rules, the map and the words may still not be drawn.** The rope out was in all three and nowhere in the street; the simulated players climbed it happily. Look for every point the hand can use in a picture taken from fifteen metres.
- **Whoever is no longer an enemy must stop looking like one**: no sword, head down, a warm light in the hands. The same knight standing still was waited for as an enemy.
- **Measure the best player too.** Careful, greedy, clumsy and timid players were measured, and all of them had something to choose in the morning. The first two people who played well had nothing to choose. A tax on everybody hurt the weak; a tax on the full lantern did not.
- **The mouse after a menu.** The first movement after the pointer is locked again can carry the whole way it went while free, at any moment later and not only in the first 150 ms. 370 degrees from a move of ten pixels. `tools/mousejump.mjs` shows it with trusted events; the template may have the same.
- **One button for many things needs a new press for each thing.** A long hold ran on from sparing into giving an ember away.
- **An edge under dark water is a wall that nobody sees.** Posts taller than the highest water, a rope, foam, and lamps where one can cross.
- **An ending is a picture first.** Words over it hide what the player chose; the choice "break the bell" has to break the bell.
- **Things of one scene left in the next.** Coral that shrank to almost nothing kept its ink outline and looked like dirt on the hands. Hide what is nearly gone.
- **`npm run build` changes the game under whoever plays it.** The browser tests build too. Give each player a copy of the built file.
- **Say that a gate is green after reading its answer.** A commit here said it one round too early.

## From strangers 5, the hand-over players

- **What is drawn solid must be solid in the plan.** Four strangers stood before a fireplace that one could walk into; the fifth was blind inside it and lost two ribbons, and the save point brought them back there. Walk and push a body into everything drawn, in small steps: big steps slid round it, and the first version of the rule passed on the broken game.
- **Try a new rule on the old code first.** The rule about chimneys said "fine" to both. Only one that fails before and holds after says anything.
- **A second finger makes no click.** The pause did nothing while a thumb was on the stick. The template's `touch.js` has the same button. Test every button on the glass with the stick held, too.
- **A hand answers from where a person sees the thing**, not from where the simulated player stands: a flame, a rope. Just beyond it says "closer". The simulated players walked to 1.5 m before pressing, so no measure could notice.
- **An answer to what was just done must not be covered by general advice.** One line of words needs an order: danger, what the hand can do, an answer, advice.
- **What ends in a square corner looks like an error.** Mist and foam were flat sheets cut off at the width of the street. The gate's pictures never looked at a closed street: photograph also what is not a target shot.

## From the opening and the lantern

- **Two pictures of each shot, side by side, show the ones where nothing happens.** "One ember, one district" was only said: no district changed. Mother Oda stood still through a whole shot. A line of the story needs its event in the picture.
- **Two hooked hands are not a grip.** The first clasp was one hand turned round. A wrist held in a closed hand, his arm across her palm at 45 degrees, is read at once. Turn the model and look from eight sides before placing the camera.
- **A body tested on four sides lets the corner of a frame reach her eyes.** The four diagonals too. Then measure doors with whoever does not steer: they lost 3 points in 100, and one more step of help at the frame gave them back.
- **What is on a raised floor may hang over its edge** into where one walks. The plan was right, the furniture was not.
- **`solid.mjs` takes about 1.2 s a place** in a city of 60,000 triangles: 291 places were six minutes without a word. In five parts at once it took one and a half. It should print as it goes, and take a part of the list.
- **A film that hands over the control must already be the game**: the last shot is drawn by the game's own view with the night that waits. Two things still jumped: the water, which the rules only set on their first step, and the hints, hidden until then behind a dark veil.
- **The seam of an angle is wherever the camera did not look before.** The painted sea was drawn by the angle round the eye, and its seam stood straight ahead as soon as a shot looked south.

## From "you never quite understand what is happening"

Asked for by the person after playing the published game. What I would change in the guides, for whoever chooses:

- **A stranger's report about faults does not say what they understood.** Seven strangers had played this game and nobody had been asked who the enemy was. Ask the same few questions every time, after they have played and without telling them before: who are you, what for, who is that and why does he come, what follows from each choice, what do you do now, what changed because of you. A diary written at the moment keeps them honest. (`design/strangers/brief-understanding.md`; it could go in the stranger's brief of the kit.)
- **A choice says what follows, not only which button.** "Finish it · lower the blade" was two buttons and no choice. And a choice that arrives during a fight is answered by the hand that was striking: the first one needs time held still.
- **The clock of a game must be seen as well as heard.** Two strangers did not know that eight strokes had rung.
- **Mood lines and plain lines are two jobs.** The allusive ones were liked and quoted; what was missing was one plain sentence for each: aim, enemy, choice, result. Nobody missed the lines that were replaced.
- **Name somebody when he is in the picture**, not when the rules notice him.
- **Two men with the same armour are one man for a stranger.** Say which one it is.
- **What a choice changed has to be met again**: the spared one who steps aside was worth more than the line on the dawn card ("this made me happy, and it answers my doubt").
- **A guard against a stray press has to be seen.** 0.8 s without listening kept the striking hand from choosing, and made a quick person think that the button was broken. What does not listen yet looks faint. The template's menus ignore the first 0.4 s of a screen in the same way.
- **Every way out has the same name everywhere.** The rope was on the map, and all the words said "the steps": a stranger obeyed the words and drowned.
- **A number says what it counts.** "3 left" came after the ribbons and was about embers.
