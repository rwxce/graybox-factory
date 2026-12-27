# SEVEN DAYS OWED

You died. Death lends you seven days, and wants the souls of seven great monsters in return.

SEVEN DAYS OWED is a single-player action RPG in pixel art, seen from above, for desktop and mobile browsers. There are four classes with four weapons each, and seven maps that you play in order.

## Play

Use a current browser with sound on. From this directory run `npm ci` and `npm run dev -- --host`, then open the URL Vite prints. For a standalone copy run `npm run build` and open `dist/SevenDaysOwed.html`; everything is inside the file.

On the site the game opens in the language of the page you came from (Catalan, Spanish or English). You can change it in the settings.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrows | Left stick |
| Aim | Mouse (click to capture it) | Right stick, or slide the thumb from the attack button; without it you look where you walk |
| Strike | Left click, or J | The big button, or the right stick pushed all the way |
| The weapon's second move | Right click, or K | Button |
| Dodge | Space or Shift | Button |
| Skills | 1 to 4 (F is the first one) | Buttons |
| Swap weapon | Q or wheel | Button |
| Open, talk, take | E (walk through an open gate) | Button |
| Menu | Escape or P, or the button under the clock | Button |
| Leave the smith, the shrine or a talk, or go a step back | Escape | The last answer |

## How it works

- **Seven maps, in order.** Each map is a fixed road: a fight, a cave, a rescue or a shrine, usually the blacksmith, and the great monster. The next map opens when that monster is dead.
- **Each place asks for something else.** The view shows you what when you walk in, and the line at the top says how much is left. Once on each road its great monster comes to look at you: leave, or stay and wound it for later.
- **Orange ground is danger.** Every blow is drawn on the ground before it lands. Teal is your side.
- **Classes.** The warrior feeds on blows given and taken, the mage on patience, the archer on distance, and the necromancer raises what it kills.
- **Weapons.** The blacksmith forges a weapon up to +3. Two relics turn a +3 weapon into its great form, with a new shape and a new attack.
- **Dying** wakes you at the start of the place where you fell, or to the door of the lair if the great monster killed you. You keep levels, skills, weapons, gold and ore.
- **Saving.** The game saves by itself every five seconds, and when you pause, leave or switch to something else. Continue puts you back in the same spot, with the same monsters.

## Build notes

The rules are in `src/sim/`, a fixed-step simulation without browser code, so the scripted player (`src/sim/autopilot.ts`) also runs in Node. `src/view/` draws, `src/ui/` holds menus and HUD, `src/audio/` makes the sound. Numbers to tune are in `src/tuning.json`.

- `npm test` checks the tuning values and the rules, then plays in a browser: menus, dying and trying again, a won week and a phone.
- `?road=4&place=2` starts in the second place of the fourth road, and `?roads=today` plays the week without the rules of the roads. `node tools/roads.mjs` checks those rules, and `node dev/alike.mjs 3 decent new` measures how alike the places are.
- `npm run measure` plays in Node and measures against `dev/goal.json`.
- How heavy a blow lands is in `src/weight.ts`; `node dev/hit/measure.mjs` counts the seconds a fight lasts with it and without. `?hit=today` in the address plays the hit as it was before (with the map still, as now), `?hit=new` as it is now, and `&fight` goes straight to a fight (`&fight=hammer` with that weapon). Which weapon or spell kills in which way is the table `KILLS` in the same file, the deaths are drawn in `src/view/deaths.ts` and `src/view/cleave.ts`, and `node dev/hit/kills.mjs` films each one frame by frame.
- From the root of the repo, `node scripts/film-seven-days-owed.mjs` records the home page film and `node scripts/record-preview-sound.mjs pact` adds its sound.

The design is in `GAME.md`; credits are in `CREDITS.md`.
