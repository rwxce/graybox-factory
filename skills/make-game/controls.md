# Controls: mouse, fingers and choices

Read this before writing any input, and name it in the brief of whoever writes it. It gathers what players reported, some of it five times. Take it as a good starting point: a game with its own idea of control can do otherwise, with the reason in one line under "Decisions" in `GAME.md`. Only two things are broken in every game: a finger id compared with a number, and an option taken without a whole click. For the rest, start from the code that already works and change what your game needs.

| Need | Start from |
|---|---|
| Mouse that aims, steers or looks | copy `kit/mouse.js` |
| Phones and tablets | `src/touch.js`, already wired in the template |
| A bug that only the player sees | open the game with `?probe` (`src/probe.js`) |

In another language or engine, keep the behaviour and port the checks with it.

## Mouse

- **Held by the game** from the click on Play until Escape. Escape gives it back and pauses; Resume takes it again. Moving it aims, steers or looks, with no button held. Mouse up looks up, unless the user asks otherwise.
- **Asked for once, inside that click**, and never let go of for a dialogue, a card, a shop or a map. Safari refuses a request that does not come from a click. While a choice is open the game moves its own pointer over it: `createMouse` does it.
- **Never after a touch**: while a page holds the mouse, every finger is told at 0, 0. `createMouse` sees to it.
- **The first movement after the mouse is caught**, however late, can carry the whole way the hand went while it was free, and turns the view by it. `createMouse` drops it if it is over 30 px; an input of your own has to do the same.
- **Remote desktop** sends positions and no movement, so no game that holds the mouse works through it. Say so; it is not a bug.
- No headless browser grants the mouse. `tests/controls-kit.spec.js` in the graybox-factory repository shows how to stand in for Safari's rule.

## Phones

- **Decide the phone in the creative phase** and build it with the grey boxes. If `GAME.md` says it plays on phones, the phone is played at every gate, upright and sideways, not at the end.
- **How it gets to the phone**, if it is not published: decide it early. Over the home network the browser keeps saves per address, so a new address starts from zero.
- **Every verb has a place under a thumb**: a button, or a gesture anywhere on the screen in a one-thumb game. Walk down the list of verbs in `GAME.md`: each one has its key, its button on the phone, and a place where the player is told about both. The basic attack and the class's special move are the ones that get forgotten.
- **Try one stick first.** In an action game seen from above, the hero looking where it walks and the attack helping itself to the nearest enemy in front was easier than a second stick to aim. A game that lives on aiming may need the second one.
- **The most used button is the big one**, where the right thumb rests; the others go round it in an arc. No two touch, even on a screen 360 px wide: the template's playtest measures it.
- **An aiming mark** makes sense with a mouse; under a thumb, the hero can show where it looks.
- **The picture fills the screen both ways up**, clear of the notch and of the thumbs.
- **A finger's number can be anything, below zero too.** "No finger" is `null`. `npm run check:tuning` refuses `-1` and `id >= 0`.
- **A second finger makes no click**, in any browser. With a thumb on the stick, whatever waits for a click is deaf: pause, a map, a menu that opens. `src/hands.js` gives that finger its click, and `touch.js` already calls it.
- **A tap lasts 60 to 80 ms.** A verb that has to meet a moment, as a guard, needs `least` on its button, or it is over before the blow.
- Test two thumbs at once: walking while attacking, and each one letting go first.

## Choices

Cards, dialogues, shops, maps: anything that opens over the game and asks.

- **Nothing looks chosen when it opens.** The panel takes the focus, not an option. Light comes with the mouse over it or the arrows.
- **Only a whole click chooses**: pressed and let go on the same option, both after it opened. The user was holding the attack button when the cards came up, and letting go chose one.
- A choice that opens in the middle of a fight ignores clicks and keys for a moment (the template uses 400 ms).
- A key still held when it closes goes on working.

## Checks to keep

- hold attack, let a choice open, let go over an option: nothing is taken;
- open every menu: no option is lit;
- fingers numbered 1, 0, -1 and -1258183405 all walk, and stop when they let go;
- at 360x640, 375x667 and 667x375 no control touches another or leaves the screen;
- with a thumb held on the stick, every button on the glass and in the menus answers another finger, and each timed verb works with a 70 ms tap;
- each verb in `GAME.md`, done once with only the keyboard and mouse, and once with only fingers.

An emulated phone is not a phone. When you hand over, say which real devices nobody has tried.

## Gotchas

- **The mouse and the sticks written again from zero** broke, with a working version in the game next door.
- **The phone looked at last:** buttons on top of each other and no attack button.
- **All green in the emulator, dead on the phone.** Ask what the real device does that the test does not.
- **An action button that only shows up in the right place** was never found. If there is just one thing to do there and no reason to wait, let it happen on getting close; if not, keep the button always in sight, dimmed.
- **Two "play" buttons in a row**, the second on the game's own page. One press on the site has to leave the player in the game or at its title, with nothing of the site round it, the same way for every game.
