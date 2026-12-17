// Plays a baked face track on any Three.js model with ARKit-style morph targets.
// No dependencies: it only reads morphTargetDictionary and writes morphTargetInfluences.

// "JawOpen", "jawOpen", "mouthSmile_L" and "MouthSmileLeft" all name the same kind of thing.
const key = (name) => name.replace(/^.*\./, "").replace(/_L$/, "Left").replace(/_R$/, "Right").replace(/[^a-z0-9]/gi, "").toLowerCase();
const clamp = (v) => Math.min(1, Math.max(0, v));

// NVIDIA's sample clients write animation_frames.csv: a row number, timeCode (seconds) and one
// blendShapes.<Name> column per shape. Returns a track at a steady frame rate, weights as 0-100 integers.
export function parseFaceCsv(text, fps = 30) {
  const [head, ...rows] = text.trim().split(/\r?\n/).map((line) => line.split(","));
  const time = head.indexOf("timeCode");
  const columns = head.flatMap((name, i) => (name.startsWith("blendShapes.") ? [[name.slice(12), i]] : []));
  if (time < 0 || !columns.length) throw new Error("not a face CSV: expected timeCode and blendShapes.* columns");
  if (rows.length < 2) throw new Error("the face CSV needs at least two frames");
  const times = rows.map((r) => Number(r[time]));
  if (times.some((t, i) => !Number.isFinite(t) || (i && t <= times[i - 1]))) throw new Error("timeCode must be numbers that go up");

  const frames = Math.floor(times.at(-1) * fps + 1e-6) + 1;
  const shapes = {};
  for (const [name, column] of columns) {
    const values = rows.map((r) => Number(r[column]));
    if (values.some((v) => !Number.isFinite(v))) throw new Error(`${name} has an empty or non-numeric frame`);
    let at = 0;
    const out = Array.from({ length: frames }, (_, f) => {
      const t = f / fps;
      while (at < times.length - 2 && times[at + 1] < t) at++;
      const mix = clamp((t - times[at]) / (times[at + 1] - times[at]));
      return Math.round(100 * clamp(values[at] + (values[at + 1] - values[at]) * mix));
    });
    if (out.some(Boolean)) shapes[name] = out; // shapes that never move cost bytes for nothing
  }
  return { fps, frames, shapes };
}

// Every morph target under `root`, by normalised name.
function morphs(root) {
  const found = new Map();
  root.traverse((mesh) => {
    for (const [name, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      const k = key(name);
      if (!found.has(k)) found.set(k, []);
      found.get(k).push([mesh, index]);
    }
  });
  return found;
}

// face.update(seconds) poses the face; past the end it rests. `missing` lists track shapes the model lacks.
export function createTalkingFace(root, track) {
  const targets = morphs(root);
  const bound = [];
  const missing = [];
  for (const [name, values] of Object.entries(track.shapes)) {
    const slots = targets.get(key(name));
    if (slots) bound.push([slots, values]);
    else missing.push(name);
  }
  if (!bound.length) throw new Error("the model has no morph target this track uses");
  return {
    missing,
    duration: (track.frames - 1) / track.fps,
    update(seconds) {
      const at = seconds * track.fps;
      const inside = at >= 0 && at <= track.frames - 1;
      const a = Math.floor(at);
      for (const [slots, values] of bound) {
        const v = inside ? (values[a] + ((values[a + 1] ?? values[a]) - values[a]) * (at - a)) / 100 : 0;
        for (const [mesh, index] of slots) mesh.morphTargetInfluences[index] = v;
      }
    },
  };
}

// Plays the voice and returns a function to call every frame. The audio clock drives the face, so a
// slow frame skips ahead instead of drifting. Returns false once the line is over.
export function speak(ctx, buffer, face, destination = ctx.destination) {
  const source = new AudioBufferSourceNode(ctx, { buffer });
  source.connect(destination);
  const start = ctx.currentTime + 0.05;
  source.start(start);
  return () => {
    const t = ctx.currentTime - start - (ctx.outputLatency || 0);
    face.update(t);
    return t < Math.max(buffer.duration, face.duration);
  };
}

// No GPU, no account: open the jaw with the loudness of the voice. Good enough for far-away or blocky
// characters. `analyser` is an AnalyserNode the voice is connected to; call the result every frame.
export function createVolumeMouth(root, analyser, { shape = "jawOpen", gain = 4, smoothing = 14 } = {}) {
  const slots = morphs(root).get(key(shape));
  if (!slots) throw new Error(`the model has no ${shape} morph target`);
  const samples = new Float32Array(analyser.fftSize);
  let open = 0;
  return (dt) => {
    analyser.getFloatTimeDomainData(samples);
    const loud = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
    open += (clamp(loud * gain) - open) * (1 - Math.exp(-smoothing * dt));
    for (const [mesh, index] of slots) mesh.morphTargetInfluences[index] = open;
    return open;
  };
}
