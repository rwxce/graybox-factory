# The start screen and the menus

The title screen is the first picture of the game and the last thing that decides whether someone presses Play. It is art, not a form: it says what the game is, how it feels and whether it was made with care, before the first input. Every game gets one, with the menus behind it: settings, pause and the end of a run.

## What every game has

The template's `src/menu.js` has them all, as a stack of screens. The world only moves while none is open.

| Screen | Buttons, primary first | Notes |
|---|---|---|
| **Title** | Play · Continue · Settings · Credits | Continue only when a save exists. No Quit: a browser tab closes itself |
| **Settings** | sliders and switches · Back | music, effects, screen shake, and with a mouse its sensitivity and invert up and down; add language, controls and reduced motion when the game has them. Saved in the browser |
| **Pause** | Resume · Restart · Settings · Quit to title | Escape or P, and a button on touch screens; opens by itself when the tab loses focus |
| **End** | Play again · Quit to title | win and lose both; say why the run ended (the score, what caught you) |

Rules:

- **Nothing looks chosen when a screen opens.** The screen itself takes the focus, so the first arrow, Tab or push of a gamepad lights the first option, and Enter takes it; Escape goes back one screen. Only a whole click on an option takes it (`controls.md`, "Choices").
- **The first click on Play** is the gesture that starts sound and, in first-person games, locks the pointer.
- **Touch targets** at least 44 px, clear of the browser's bars and the notch (`env(safe-area-inset-*)`).
- **Text is real text**, never drawn into a picture, so it translates and reads on every screen.
- **No menu over the play** the player has not paused; short banners only, away from the next decision.
- `window.__game.start()` skips the title for tools; the playtest still clicks Play once, like a player.

## Designing the title screen

Design it in the creative phase with the look (`look.md`): the title screen is the fourth target shot, described in words like the others.

1. **Look at real ones first.** The [Game UI Database](https://www.gameuidatabase.com/) holds tens of thousands of screens from more than a thousand games; filter by *Main Menu* or *Title Screen*, and by genre. Pick three or four games of the same kind from `design/research.md` and write in `design/look/menus.md` what each does: where the logo sits, what is behind it, how the buttons look, what moves. Take the pattern, never the picture: those screens belong to their publishers.
2. **Choose what is behind the logo**, from cheapest to richest:
   - **The game's own world**, slowly moving: a camera drifting through the first level, the car idling, the creature breathing in the dark. Free, always matches, and the template does it. The default.
   - **A composed scene**: the hero posed, one strong light, fog, the title in the sky. Built with `window.__game.view("title")` so the look check scores it.
   - **Key art**: a painted picture, generated only when the user asks (`generate.md`), with the live world as a fallback while it loads.
   - **A short loop** from a cinematic, only when the user asks for cinematics (`game-cinematics`).
3. **The logo.** The game's name set in a display font that fits the genre, or, when the lettering itself is the picture, a logo drawn with Codex CLI (a piece of the art plan, `plan-codex-art`) as a transparent PNG, with the name also as page text for screen readers. Check it reads at 200 px wide on a phone.
4. **Buttons in the game's language.** Take shapes, borders and motion from the world: a radio dial, a museum label, a sonar ping. Colours from the palette through the five CSS variables in `index.html` (`--ink`, `--dim`, `--panel`, `--accent`, `--accent-ink`). Hover and focus get a sound and a small motion (`feel.md`, every UI button is an event).
5. **One thing moves** besides the background: the logo breathes, dust passes the lamp, the needle twitches. Stillness reads as a loading screen.
6. **Music starts on the first input** and keeps playing into the game or crossfades. Music on the title screen is the cheapest way to make a game feel finished.

Read the `game-ui-ux` guide in `game-library` (`gamedev/skills/disciplines/game-ui-ux/`) for the screen stack, focus and safe areas, and `game-feel` for button feedback. The [`threejs-game-ui-designer`](https://github.com/majidmanzarpour/threejs-game-skills/tree/main/skills/threejs-game-ui-designer) skill is a good second opinion for browser HUDs and menus.

## In other engines

The screens, the rules and the design steps above are the same in every engine; only the parts change. Godot: `godot.md`, "Title screen and menus" (Control scenes, a `Theme` from the palette, `get_tree().paused`, `ConfigFile`). Unreal: `unreal.md`, "Title screen and menus" (Common UI, a front-end level with a Level Sequence, `SetGamePaused`, `UGameUserSettings`). For any other engine, open that engine's guide in `game-library` and build the same four screens.

## Checking it

- Open every menu and choice: no option is lit until the player moves. Hold the attack button while a choice opens and let go over an option: nothing is taken.
- The playtest opens Settings and comes back, clicks Play, pauses with Escape and resumes, and sees the end screen.
- The title shot is in `design/look/shots.json` and passes the look gate like the others: the logo reads, the palette holds, something leads the eye to Play.
- Check 375 px wide in portrait and a short landscape phone: no button off screen, no logo under the notch.
