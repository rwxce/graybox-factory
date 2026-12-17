// Cuts a seamless loop out of a longer take and writes it as MP3 plus a small JSON next to it. Needs ffmpeg.
//   node make-loop.mjs take.wav public/audio/race.mp3 --bpm 120 --bars 16 --start 2
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { bpm: { type: "string" }, bars: { type: "string", default: "16" }, start: { type: "string", default: "0" }, beats: { type: "string", default: "4" }, kbps: { type: "string", default: "128" } },
});
const [input, output] = positionals;
const bpm = Number(values.bpm);
const bars = Number(values.bars);
const start = Number(values.start);
const fail = (message) => {
  console.error(`make-loop: ${message}`);
  process.exit(1);
};
if (!input || !output?.endsWith(".mp3") || !(bpm > 0) || !(bars > 0) || !(start >= 0)) fail("usage: make-loop.mjs <take> <out.mp3> --bpm N [--bars 16] [--start seconds] [--beats 4] [--kbps 128]");

function ffmpeg(args, stdin) {
  const run = spawnSync("ffmpeg", ["-v", "error", ...args], { input: stdin, maxBuffer: 2 ** 30 });
  if (run.error) fail(run.error.code === "ENOENT" ? "ffmpeg is not installed" : run.error.message);
  if (run.status) fail(run.stderr.toString());
  return run.stdout;
}

const RATE = 44100;

// Generated music can miss the tempo it was asked for, and 2 bpm is a whole beat off after 16 bars. Find the
// tempo within 4% of --bpm whose beats line up best with the take's own hits (autocorrelation of onsets).
function measureTempo(pcm, hint) {
  const hop = 256;
  const energy = [];
  for (let i = 2; i + hop * 2 <= pcm.length; i += hop * 2) {
    let sum = 1e-6;
    for (let k = i; k < i + hop * 2; k++) sum += (pcm[k] - pcm[k - 2]) ** 2; // the difference favours drum attacks
    energy.push(Math.log(sum));
  }
  const onsets = energy.map((e, i) => Math.max(0, e - (energy[i - 1] ?? e)));
  const mean = onsets.reduce((a, b) => a + b, 0) / onsets.length;
  const match = (lag) => {
    const whole = Math.floor(lag);
    const part = lag - whole;
    let sum = 0;
    for (let i = 0; i + whole + 1 < onsets.length; i++) sum += (onsets[i] - mean) * (onsets[i + whole] * (1 - part) + onsets[i + whole + 1] * part - mean);
    return sum / (onsets.length - whole);
  };
  let best = { score: 0, bpm: hint };
  for (let step = -400; step <= 400; step++) {
    const candidate = hint * (1 + step / 10000);
    const beat = (60 * RATE) / candidate / hop;
    const score = [4, 8, 16, 32].reduce((sum, beats) => sum + (beat * beats < onsets.length * 0.7 ? match(beat * beats) : 0), 0);
    if (score > best.score) best = { score, bpm: candidate };
  }
  return Math.abs(best.bpm / hint - 1) < 0.001 ? hint : best.bpm;
}

const raw = ffmpeg(["-i", input, "-f", "f32le", "-ac", "2", "-ar", String(RATE), "-"]);
const take = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const tempo = measureTempo(take, bpm);
const length = Math.round((bars * Number(values.beats) * 60 * RATE) / tempo);
const first = Math.round(start * RATE);
const fade = Math.round(0.03 * RATE);
const have = take.length / 2;
if (first + length + fade > have) fail(`the take is ${(have / RATE).toFixed(1)} s; ${bars} bars from ${start} s need ${((first + length + fade) / RATE).toFixed(1)} s`);

const loudness = (from, to) => Math.sqrt(take.subarray(from * 2, to * 2).reduce((sum, v) => sum + v * v, 0) / ((to - from) * 2));
if (loudness(first + length - RATE * 2, first + length) < loudness(first, first + length) * 0.6) console.warn("make-loop: the last 2 s are much quieter than the rest. The take may be fading out: use fewer bars or an earlier --start");

// The loop's first 30 ms blend in what the take plays right after the loop ends, so the jump back has no click.
const loop = take.slice(first * 2, (first + length) * 2);
for (let i = 0; i < fade; i++) {
  const x = ((i / fade) * Math.PI) / 2;
  for (const c of [0, 1]) loop[i * 2 + c] = loop[i * 2 + c] * Math.sin(x) + take[(first + length + i) * 2 + c] * Math.cos(x);
}
const peak = loop.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
if (!peak) fail("that stretch of the take is silent");
for (let i = 0; i < loop.length; i++) loop[i] *= 0.89 / peak;

// MP3 adds a little silence at both ends. Wrap the loop in 0.2 s of itself and loop a window inside: any
// window exactly one loop long is seamless, so the decoder's offset does not matter.
const pad = Math.round(0.2 * RATE) * 2;
const wrapped = new Float32Array(loop.length + pad * 2);
wrapped.set(loop.subarray(loop.length - pad));
wrapped.set(loop, pad);
wrapped.set(loop.subarray(0, pad), pad + loop.length);
ffmpeg(["-y", "-f", "f32le", "-ac", "2", "-ar", String(RATE), "-i", "-", "-b:a", `${values.kbps}k`, output], Buffer.from(wrapped.buffer));

const info = { src: basename(output), bpm: Number(tempo.toFixed(2)), bars, loopStart: 0.1, loopSeconds: length / RATE };
writeFileSync(output.replace(/\.mp3$/, ".json"), `${JSON.stringify(info)}\n`);
console.log(`${output}: ${info.loopSeconds.toFixed(3)} s, ${bars} bars at ${info.bpm} bpm${tempo === bpm ? "" : ` (measured; you asked for ${bpm})`}`);
