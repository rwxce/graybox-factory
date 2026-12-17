---
name: game-music
description: Make original background music for a game on the user's own computer with ACE-Step 1.5 (open source, runs on Apple Silicon, NVIDIA, AMD and Intel), then cut it into a seamless loop on the bar and play it in the browser with Web Audio, with ducking and a mute. Use when the user wants a soundtrack, menu music, a boss theme or a music loop for a game, or asks to replace synthesized placeholder music.
---

# game-music

Music comes **after** the game is fun, and only if the user wants it. Ask first what it has to do: push (a race), worry (a pursuer), rest (a menu). One good loop beats five average ones.

## Pick the cheapest route that works

| Route | Use it when | Cost |
|---|---|---|
| **Web Audio synth** | A simple tune or chiptune is enough. See "Sound without files" in `make-game/stack.md`. | Nothing to download |
| **A CC0 track** | Something free already fits. Check the licence of that exact file and write it in `CREDITS.md`. | Free, minutes |
| **ACE-Step 1.5** | The user wants an original track with real instruments | Free; about 11 GB of disk |

## ACE-Step

[ACE-Step 1.5](https://github.com/ace-step/ACE-Step-1.5) (MIT) turns a description into music. Tested for this skill with **v0.1.8** on an Apple M4 Mac with 32 GB: 40 seconds of music in about 30 seconds, after a first download of 9.4 GB of models. Python 3.11 or 3.12 and [uv](https://docs.astral.sh/uv/) are needed; its README lists the options for smaller GPUs.

Tell the user the download size and where it goes, and wait for a yes. Install it **outside the game folder**:

```bash
git clone --depth 1 --branch v0.1.8 https://github.com/ace-step/ACE-Step-1.5.git ~/ace-step
cd ~/ace-step && uv sync
```

Use only that repository: its README warns about fake ACE-Step websites.

Then, from that folder, make three or four takes with different seeds:

```bash
uv run --no-sync python <this skill>/kit/generate.py "funky rally, slap bass, bright synth lead, tight drums" --bpm 120 --seconds 50 --seed 7 --out ~/takes
```

- Describe genre, instruments and mood. Do not name an artist, a song or another game's soundtrack.
- Ask for **at least 10 seconds more than the loop**. Every test take went quiet in its last seconds, even when told not to fade.
- Loop length in seconds is `bars × 4 × 60 / bpm`: 16 bars at 120 bpm is 32 s.
- **You cannot hear the takes. The user picks.** Give them the files and ask which one, and what to change.

## Cut the loop

Needs [ffmpeg](https://ffmpeg.org/).

```bash
node kit/make-loop.mjs ~/takes/<take>.wav public/audio/race.mp3 --bpm 120 --bars 16 --start 1
```

It writes `race.mp3` and `race.json`. What it takes care of:

- **The real tempo.** Takes can miss the tempo they were asked for: one of three came out at 118 bpm instead of 120, a whole beat off after 16 bars. The script measures it, within 4% of `--bpm`.
- **The click.** The first 30 ms blend in what the take plays after the cut.
- **The MP3 gap.** MP3 adds silence at both ends, so `<audio loop>` hiccups. The file carries a little extra music on each side and the player loops a window inside it.
- **Fade-outs.** It warns when the end is much quieter than the rest.

Use 8, 16 or 32 bars so the phrase ends where the ear expects. If the first beat sounds cut, move `--start` by tenths of a second. 32 seconds is about 0.5 MB at the default 128 kbps.

## Play it

Copy `kit/music-loop.js` into the game's `src/`.

```js
import { loadLoop } from "./music-loop.js";

// inside the first tap or key press: iOS Safari refuses audio before it
const music = await loadLoop(ctx, "./audio/race.json");
music.play();
music.volume(0.25); // duck under a voice or a crash, then raise it again
music.stop();
```

- Load it after the first frame, never before: the game must start without waiting for music.
- Give music its own mute, separate from effects, and remember it in `localStorage`. Suspend the `AudioContext` when the tab is hidden.
- Keep it under the effects: start at 0.3 and let the user raise it.

## Test it

Playwright cannot hear. Expose `musicPlaying` on `window.__game.state`, assert that it starts after the first input and stops on mute, and let the user judge the sound on real speakers and on a phone.

## Before shipping

- ACE-Step's code and models are MIT, but its authors ask you to **check that the result is original** and to **say that AI was involved**. Have the user listen for anything that sounds like a song they know, and throw that take away.
- Write the tool, version, prompt and seed in `CREDITS.md`, so the track can be explained or made again.
- Do not commit the raw takes or the models to the game's repository.
