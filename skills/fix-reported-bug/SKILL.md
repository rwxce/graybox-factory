---
name: fix-reported-bug
description: What to do when a person says something in a game does not work, still does not work, feels wrong or looks wrong ("it doesn't work on my phone", "segueix sense funcionar", "the mouse gets stuck", "I pick options by accident"). See the bug before touching code, compare with the game where it works, ask the player's own device when ours disagrees, never say "fixed" for something not seen failing, and leave a check behind so no game repeats it. Load it at the first complaint, before the first edit.
---

# fix-reported-bug

The person who plays is right about what they see. The work is to see it too. A fix for something you never saw fail is a guess, and each wrong guess costs them another round of waiting, trying and writing to you.

On *Seven Days Owed* two bugs took ten messages from the user. The phone's right stick was "fixed" and published three times while every test passed, because no emulator behaves like that phone. The mouse was patched three times before anyone compared it, line by line, with the game next door where it worked, although the user had asked for just that in the second message.

## 1. Write down what they said

One line per complaint, in their words, with the device, the browser and the version they were on. One message often holds four complaints: list them all and answer them all. If they say what does work ("the left one is perfect"), write it first: **the difference between what works and what does not is the best clue you will get.**

If they were on an old version, say so and give them the new one before you look for anything.

## 2. See it fail

Reproduce it on the version they have, by the same steps, before you edit anything. Then:

- **You see it:** go to 3.
- **You do not see it:** you have learnt that your setup differs from theirs. That is the finding. Do not patch something nearby and publish it. Go to 4.

## 3. Compare before you invent

1. Something that works and does nearly the same: the other stick, the other games in this repository, the last version that worked. Put both pieces of code side by side and list **every** difference, however small.
2. Explain the complaint with one of those differences. A cause that does not explain everything they said, what works included, is not the cause.
3. If the user points at an example ("look how the other games do it"), that is an instruction: open it now, and copy how it works, not only how it looks.

## 4. When it only fails for them

First try to become their device: go through the table below and fake each difference here, with made-up events. That is how the finger bug was finally seen, without asking anyone. Only if none of them shows the fault, use the probe, and carry on with everything else while you wait.

Ask the device, not the person. Games from the template write on the screen what the browser really sends when opened with **`?probe`** (`make-game/template/src/probe.js`; copy it into a game that lacks it): finger numbers, mouse movement, whether the mouse is held, the input the game made of it, errors. Publish it with your best fix, and ask for one thing: *"open this link, move the stick, send me a screenshot."*

Read it from left to right: does the event arrive, does `input` change, does the hero move? The first "no" is where the bug is.

Things emulators never show, all of them real cases here:

| What differs | What it looked like |
|---|---|
| Finger ids below zero | the stick does nothing, and every test passes |
| Safari only gives the mouse to a game that asks inside a click | the cursor walks out of the game |
| A browser grants the mouse and takes it back at once | the game pauses as if Escape was pressed |
| Remote desktop sends positions, never movement | the pointer is stuck, in every game at once |

If it fails in **all** the games, suspect how they are connected, and ask that first.

## 5. The second time they report it

"It still doesn't work" means the last explanation was wrong. Stop patching. Throw that explanation away, put the probe in, and go back to 3 with the code of what works. Do not redesign round the bug either: when the sticks were rebuilt as a single stick, the bug moved to the one that used to work.

## 6. Fix it everywhere

- Add the check that fails with the old code and passes with the new one. Run it against the old code once to be sure.
- Search every other game, the template and the guides for the same mistake. If a guide asked for the thing the user is complaining about, change the guide: that is the bug.
- Look at what the fix touches: play the same minute again on keyboard, phone upright and phone sideways.

## 7. Get it to them

- **A game that is not published** (a local folder, a build to try): leave the new build ready where they open it, and say so. The rest of this skill is the same; skip what is about publishing.
- **A published one:** publish a fix as soon as it passes, alone. Do not hold it back for tuning, pictures or other work. Permission to publish works as before: a yes for this game counts for its fixes; without one, ask.
- Tell them when it is **live**, without being asked, with the link and the one thing to try. Not when it is pushed, not when it is merged.
- Say what you saw, in these words: **"I saw it fail and now it doesn't"**, or **"I could not make it fail here; this is my best guess, and `?probe` will tell us"**. The second is never reported as fixed.
- One pull request per subject. If a new one replaces an old one, close the old one then, so nobody chases its red checks.

## 8. Help the next game too

The fix is for this game. Load the sibling skill `learn-from-games` to decide whether the next one, of another kind and made from scratch, should start knowing something. Often the answer is no. If it is yes, it goes in the report of `orchestrate-work` for the person to choose; the fix itself does not wait.

## Gotchas

- **Guesses delivered as fixes**, three in a row. Ask yourself whether you have seen it fail.
