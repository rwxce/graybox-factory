---
name: game-cinematics
description: Make cutscenes, intros, endings and trailers for a game, from a shot list to a finished video. Renders each shot's first and last frame from the game or Blender, films in-engine shots for free, prepares reference images and prompts for a video generator (HappyWan or Seedance) with a price check before anything is paid, then edits, reviews and plays the result in the game. Use when the user wants a cinematic, a cutscene, an intro, an ending, a trailer or an animated story scene for a game.
---

# game-cinematics

A cinematic is the last thing to make: after the game is fun and its models and style are final, or every shot has to be paid for twice.

The order never changes: **shot list → renders → references → video → edit and review**. Each step costs more than the one before, so faults are found while they are still cheap.

## 1. Shot list

Write the scene in one sentence first: what the player knows or feels at the end that they did not at the start. If there is no answer, the game does not need the scene.

Then write `design/cinematics/shots.json`:

```json
{
  "title": "intro",
  "size": [1280, 720],
  "fps": 24,
  "budget": 5,
  "rates": { "happywan-720p": 0.10 },
  "shots": [
    { "id": "01-harbour", "seconds": 5, "how": "game", "see": "The whole harbour at dawn, boats asleep", "camera": "slow push in, low over the water" },
    { "id": "02-captain", "seconds": 4, "how": "video", "model": "happywan-720p", "tries": 3,
      "see": "The captain lifts the lantern and looks at us", "camera": "still, waist up",
      "references": ["design/references/captain/front.png"], "sound": "wind, one gull" }
  ]
}
```

`how` picks the cheapest way that tells the story:

| `how` | For | Cost |
|---|---|---|
| `game` | Places, vehicles, anything the game already shows well | Free |
| `blender` | A detailed model up close, precise movement | Free, render time |
| `video` | Faces, cloth, water, crowds, acting | Paid per second, per try |

Good defaults: 3 to 6 shots, 3 to 6 seconds each, one action and one camera move per shot. Show the list to the user and get a yes before going on.

```bash
node <this skill>/kit/cinema.mjs check design/cinematics/shots.json
```

It finds missing references and repeated names, adds up the length, and prices every paid shot **with its retries**. Over budget, it fails.

## 2. Renders

Give the game a way to stand still at any moment of any shot:

```js
// t goes from 0 to 1. Place the camera and the actors from t alone, never from the clock.
window.__game.shot = (id, t) => { shots[id](t); renderer.render(scene, camera); };
```

Then, with the built game running:

```bash
node <this skill>/kit/cinema.mjs frames design/cinematics/shots.json http://localhost:4173
```

Each shot gets its folder with `first.png` and `last.png`. A `game` shot is also filmed whole, frame by frame, into `take.mp4`: it never stutters, however slow the computer. For `blender` shots, render the same three files there.

Put the frames side by side and look at the scene as a comic. If the story does not read without moving, no video will fix it. Change it now, for free.

## 3. References

A generator invents whatever it is not shown. For each `video` shot, gather:

- `first.png` and `last.png` from step 2: they fix the framing and the start and end pose;
- two to four pictures of each character or vehicle from the game's own models (front, side, close-up), on a plain background;
- one picture that shows the style and light.

Write the prompt in `prompt.txt`, in this order: what is in the shot, the one thing that happens, the camera, the light and style, the sound. Say what moves; the pictures already say what it looks like. Do not name living artists, real people, films or other games.

Never upload a photo of a real person, or the user's voice, without their clear yes for that use.

## 4. Video: HappyWan or Seedance

**Stop here and ask.** This is the first step that costs money and sends the game's pictures to another company. Show the shots, the output of `check`, and the total with retries. Only a yes to that figure counts.

| | HappyWan (Alibaba) | Seedance (ByteDance) |
|---|---|---|
| Start with it for | Long takes and several references | When HappyWan misses the movement twice |
| Reported per second, 720p | about $0.08 to $0.10 | about $0.15 |
| Reported per second, 1080p | about $0.17 to $0.20 | about $0.37 |
| Longest take reported | 45 s | 15 s |

Those figures come from other sites in December 2026, which do not all agree, and they change by region. Before paying, open the official price page and the terms: [Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/) or [BytePlus ModelArk](https://docs.byteplus.com/en/docs/ModelArk). Put the real price in `rates` and run `check` again. Also confirm that the account can be opened from the user's country, that the result can be used commercially, and whether input video is charged too.

- The user creates the account and the key. The key goes in an environment variable, never in the chat, the code or the repository.
- Follow the API page as it is that day. Do not write the call from memory.
- First pass: the hardest shot, alone, at the lowest resolution. If that one does not work, the plan changes before the rest is paid.
- Keep every take (`take-1.mp4`, `take-2.mp4`) with its prompt. Copy the chosen one to `take.mp4`.
- Out of tries on a shot: do not buy more. Simplify it, make it in the game, or ask.

A generated video does not make a better 3D model. A turnaround can serve as a drawing of the missing sides: check it as `make-game/model-from-images.md` says.

## 5. Edit, review and put it in the game

```bash
node <this skill>/kit/cinema.mjs cut design/cinematics/shots.json public/cinematics
```

It joins every `take.mp4` in order, with the same size and speed, into `<title>.mp4` and a `<title>.jpg` still. `"trim": [0.5, 4]` on a shot keeps only those seconds. It needs [ffmpeg](https://ffmpeg.org/). Takes are joined without their sound: the game adds music, voices and effects (`game-music`, `talking-characters`), so each language and the mute button work.

Review it with fresh eyes, as in `make-game/auto.md`. Look for, worst first: a character that changes between shots, the wrong number of fingers, wheels or windows, text that is not real text, direction or light that jumps at a cut, and anything the game does not look like.

In the game:

- `<video playsinline muted>` with the still as `poster`, loaded only when it is near;
- **always skippable**, with a key, a tap and a visible button, and never shown twice unless asked;
- with reduced motion on, show the still and the text;
- subtitles as text of the page, never drawn into the video;
- if it fails to load, the game goes on.

Add a playtest that skips it and one that lets it end. Write in `CREDITS.md` which shots were generated and with what.
