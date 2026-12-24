---
name: talking-characters
description: Make characters talk in a Three.js game. Turns a voice recording into lip-sync and facial expression with NVIDIA Audio2Face-3D (a local NVIDIA GPU, a rented one, or NVIDIA's hosted service), bakes it to a small JSON track and plays it on any model with ARKit-style morph targets, locked to the audio. Includes a volume-driven mouth that needs no GPU and no account. Use when the user wants lip-sync, talking NPCs, voiced dialogue or facial animation in a game.
---

# talking-characters

The GPU is needed **once, while making the game**. Audio2Face-3D turns a voice file into numbers (how open the jaw is, 30 times a second); the game ships those numbers and the voice. Players need no GPU and download no AI model.

No recording, or several languages and nobody to record them? A synthesized voice that says only the vowels may be enough: `make-game/feel.md`, part 4.

Do this in the art step, after the game is fun. Start with route 1 even when the user wants route 2: it proves the model, the audio and the dialogue flow first.

## Pick a route

| Route | Looks like | Needs |
|---|---|---|
| **1. Volume mouth** | The jaw opens with loudness. Fine for blocky, masked or far-away characters. | Nothing |
| **2. Audio2Face-3D, hosted** | Real lips, jaw and expression | An NVIDIA account and API key. The voice is uploaded to NVIDIA |
| **3. Audio2Face-3D, your GPU** | The same; the voice stays on the machine | Linux or Windows (WSL2), an NVIDIA GPU, Docker with the NVIDIA container toolkit, and an NGC API key to download the container |

A Mac cannot run route 3: it needs CUDA. Use route 2, or rent an NVIDIA GPU by the hour. **Before anything that costs money, or that uploads a voice, say so and wait for a yes.**

## The voice

- Use a recording the user made or has the right to use. Never clone a real person's voice without their permission.
- Record mono WAV, 16-bit PCM, one file per line of dialogue, with little background noise (the model is worse on poor audio): `ffmpeg -i in.m4a -ac 1 -ar 16000 -c:a pcm_s16le line-01.wav`.
- Ship a compressed copy (`.mp3`) in the game, made from the same file with no trimming, or the lips will be off.
- Always show subtitles too. Players mute games.

## The face

The model needs **morph targets** (Blender calls them shape keys) with ARKit names: `jawOpen`, `mouthSmileLeft`, `eyeBlinkLeft` and so on. The kit matches `JawOpen`, `jawOpen` and `mouthSmile_L` style names.

- Start with `jawOpen` alone. A stylised face then gains most from `mouthClose`, `mouthFunnel`, `mouthPucker`, `mouthSmileLeft/Right`, `mouthStretchLeft/Right`, `eyeBlinkLeft/Right` and `browInnerUp`.
- With no such model, make the head in Blender (`make-game/blender-mcp.md`): add a Basis key, one key per shape, export `.glb` with shape keys on.
- `gltfpack -cc` (1.3.0) keeps morph targets and their names. Load the packed file with `MeshoptDecoder`.

## Route 1: volume mouth

```js
import { createVolumeMouth } from "./talking-face.js";

const analyser = new AnalyserNode(ctx, { fftSize: 1024 });
voiceSource.connect(analyser).connect(ctx.destination);
const mouth = createVolumeMouth(head, analyser);
// every frame:
mouth(frameSeconds);
```

Tune `gain` until normal speech opens the mouth about halfway.

## Routes 2 and 3: bake with Audio2Face-3D

Both use the Python clients in [NVIDIA/Audio2Face-3D-Samples](https://github.com/NVIDIA/Audio2Face-3D-Samples) (Apache-2.0). Read the README in each folder first: versions and function IDs change.

**Hosted** (`scripts/audio2face_3d_api_client`): get an API key and the function ID from [build.nvidia.com/nvidia/audio2face-3d](https://build.nvidia.com/nvidia/audio2face-3d/api). Check the current limits, price and terms there with the user.

```bash
python3 ./nim_a2f_3d_client.py line-01.wav config/config_claire.yml --apikey "$NVIDIA_API_KEY" --function-id "<function id>"
```

Keep the key in an environment variable. Never put it in the game, in `GAME.md` or in git.

**Your GPU** (`quick-start`: set `NGC_API_KEY`, run `A2F_3D_MODEL_NAME=claire docker compose up` and wait for `Running...`; the first start takes several minutes). Then, from `scripts/audio2face_3d_microservices_interaction_app`:

```bash
python3 a2f_3d.py run_inference line-01.wav config/config_claire.yml -u 127.0.0.1:52000
```

Use the address and port your service prints. NVIDIA's [support matrix](https://docs.nvidia.com/ace/audio2face-3d-microservice/2.0/text/support-matrix.html) lists the GPUs, drivers and memory.

Either one writes a dated folder with `animation_frames.csv`. Turn it into a track:

```bash
node kit/csv-to-track.mjs <dated folder>/animation_frames.csv public/voice/line-01.json
```

**Not the C++ SDK**: [Audio2Face-3D-SDK](https://github.com/NVIDIA/Audio2Face-3D-SDK) is for engine programmers. Its samples print no viewable animation, so you would have to write the exporter.

## Play it

Copy `kit/talking-face.js` into the game's `src/`.

```js
import { createTalkingFace, speak } from "./talking-face.js";

const track = await (await fetch("./voice/line-01.json")).json();
const face = createTalkingFace(head, track);
if (face.missing.length) console.info("shapes this model lacks:", face.missing);

let tick = speak(ctx, voiceBuffer, face); // after the player's first tap or key press
// every frame:
if (tick && !tick()) tick = null;
```

- `speak` reads the audio clock, so a slow frame skips ahead and the lips never drift. Do not drive the face from frame time.
- Body animation still comes from the `AnimationMixer`. If a body clip also has face tracks, remove them, or the two fight.
- Suspending the `AudioContext` on pause freezes voice and face together.

## Test it

Expose `talking` and the jaw's current weight on `window.__game.state`. In the playtest, start a line and assert that the jaw passes 0.2 during it and is back at 0 when it ends. Then watch it with the user, on a phone too: numbers cannot tell you whether the lips look right. Test a line in each language the game speaks.

## What has been checked

The kit is tested in this repository against the CSV columns NVIDIA's client code writes. **Audio2Face-3D itself was not run here** (no NVIDIA GPU or key), so quality, speed and how well it handles Catalan, Spanish or any other language are unknown. Bake one line and look at it before planning a whole script.

## Licences

| Piece | Licence |
|---|---|
| Sample clients | Apache-2.0 |
| Audio2Face-3D SDK, Maya and Unreal plugins | MIT |
| Audio2Face-3D models | [NVIDIA Open Model License](https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license/): commercial use allowed, NVIDIA claims no ownership of the output |
| Audio2Emotion models | Their own licence: only together with Audio2Face |
| The service container and hosted API | NVIDIA's software licence and product terms; read them before commercial use |

Building in Unreal? NVIDIA has an [Unreal Engine 5 plugin](https://github.com/NVIDIA/Audio2Face-3D#audio2face-3d-unreal-engine-5-plugin) that does this inside the editor.
