// The ears of whoever cannot hear: renders every event of design/feel.md, every scene, the voices and a few moments of the fight, and measures them.
//   node tools/listen.mjs [names…] [--pictures]     WAVs (and spectrograms) in shots/sound/. It fails on silence, clipping, a sound that never ends,
//   an event without a sound, more than 40 voices, or a blow whose warning could be taken for another.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { quiet } from "../../../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";

const root = join(import.meta.dirname, ".."), out = join(root, "shots/sound"), SR = 44100;
const args = process.argv.slice(2), pictures = args.includes("--pictures"), only = args.filter((a) => !a.startsWith("--"));
const bad = [], began = Date.now(), fail = (what) => bad.push(what);

// ---- what to render: { name, seconds, events, long: the most it may last, scene: it does not end by itself }
const FOE = { x: 0, z: -2.5, id: "a" }, BEHIND = { x: 1.2, z: 2.5, id: "a" }, OTHER = { x: -3.5, z: -1, id: "b" };
const LINES = { ca: ["Torna'ns la llum. Els nens tenen fred.", "Què has fet, germana?"], es: ["Devuélvenos la luz. Los niños tienen frío.", "¿Qué has hecho, hermana?"], en: ["Give us back the light. The children are cold.", "What have you done, sister?"] };
const table = readFileSync(join(root, "design/feel.md"), "utf8").split("\n").filter((l) => l.startsWith("| `")).flatMap((l) => [...l.split("|")[1].matchAll(/`([a-zA-Z]+)`/g)].map((m) => m[1]));
const jobs = [], LEAD = 1; // a browser's compressor needs a moment to wake, so nothing is measured in the first second
const event = (name, e = {}, as = name, seconds = 6, long = 5.5) => jobs.push({ name: as, seconds: seconds + LEAD, long, events: [{ t: LEAD, name, ...e }], event: true });
const ending = new Set(["out", "drowned", "fallen", "nilKneels", "bellBreaks"]), speaking = new Set(["noticed", "kneel", "spare"]);
for (const name of table) {
  if (name === "stroke") for (const n of [1, 5, 8]) event(name, { stroke: n, x: 0, z: -164 }, `stroke-${n}`, 13, 12);
  else if (name === "strokeLate") for (const n of [9, 11, 13]) event(name, { stroke: n, x: 0, z: -164 }, `stroke-${String(n).padStart(2, "0")}`, 13, 12.5);
  else if (["step", "run"].includes(name)) for (const depth of [0, 0.7]) event(name, { depth }, `${name}${depth ? "-deep" : ""}`, 3, 1.5);
  else if (["now", "blow", "slip", "wound", "whiff"].includes(name)) for (const kind of ["light", "heavy"]) event(name, { ...FOE, kind }, `${name}-${kind}`, 4, 3);
  else if (name === "captain") jobs.push({ name, seconds: 30, long: 30, scene: true, events: [{ t: 0, name, ...FOE, z: -7 }] });
  else if (name === "captainStops") jobs.push({ name, seconds: 14, long: 13.5, stopsAt: 8, events: [{ t: 0, name: "captain", ...FOE }, { t: 8, name, ...FOE }] });
  else event(name, { ...FOE, breaks: 1, need: 2, district: "archive" }, name, ending.has(name) || speaking.has(name) ? 14 : 7, ending.has(name) ? 13 : speaking.has(name) ? 10 : 6);
}
event("break", { ...FOE, breaks: 2, need: 2 }, "break-last");
const scene = (name, events, seconds = 14) => jobs.push({ name: `scene-${name}`, seconds, long: seconds, scene: true, events });
scene("below-1", [{ t: 0, scene: "below", o: { water: 0, stroke: 1, danger: 0, embers: 0 } }]);
scene("below-13", [{ t: 0, scene: "below", o: { water: 1.1, stroke: 12.5, danger: 0.5, embers: 5 } }]);
scene("below-rising", Array.from({ length: 27 }, (_, i) => ({ t: i * 0.5, scene: "below", o: { water: i / 24, stroke: 8 + i / 5, danger: 0, embers: 2 } })));
for (const s of ["home", "alive"]) scene(s, [{ t: 0, scene: s }]);
for (const [s, n] of [["title", 84], ["vesper", 52], ["duel", 62], ["end", 60]]) scene(s, [{ t: 0, scene: s }], n);
for (const lang of ["ca", "es", "en"]) {
  jobs.push({ name: `voice-drowned-${lang}`, seconds: 14, long: 13.5, events: [{ t: LEAD, voice: "drowned", text: LINES[lang][0], lang }] });
  jobs.push({ name: `moan-${lang}`, seconds: 9, long: 8, events: [{ t: LEAD, name: "noticed", ...FOE, z: -6, text: LINES[lang][0], lang }] });
}
for (const who of ["nil", "oda", "corb", "elna", "iria", "child"]) jobs.push({ name: `voice-${who}`, seconds: 10, long: 9, quiet: true, events: [{ t: LEAD, voice: who, text: LINES.ca[1] + " " + LINES.ca[0], lang: "ca" }] });
// The worst five seconds of the game: the last stroke, the water, two of them and a parry, all at once.
jobs.push({ name: "worst", seconds: 9, long: 9, scene: true, events: [{ t: 0, scene: "below", o: { water: 1.1, stroke: 13, danger: 1, embers: 5 } }, { t: 0.5, name: "strokeLate", stroke: 13, x: 0, z: -164 }, { t: 0.8, name: "noticed", ...OTHER }, { t: 1, name: "windHeavy", ...FOE }, { t: 1.7, name: "foeStep", ...OTHER }, { t: 2.05, name: "now", kind: "heavy", ...FOE }, { t: 2.35, name: "blow", kind: "heavy", ...FOE }, { t: 2.4, name: "wound", kind: "heavy", ...FOE }, { t: 2.9, name: "windLight", ...FOE }, { t: 3.5, name: "now", kind: "light", ...FOE }, { t: 3.8, name: "blow", kind: "light", ...FOE }, { t: 3.85, name: "parry", ...FOE }, { t: 4.1, name: "swing" }, { t: 4.2, name: "break", ...FOE, breaks: 2, need: 2 }, { t: 4.25, name: "kneel", ...FOE }, { t: 4.6, name: "finish", ...FOE }] });
jobs.push({ name: "worst-duel", seconds: 24, long: 24, scene: true, events: [{ t: 0, scene: "duel" }, ...Array.from({ length: 22 }, (_, i) => ({ t: 18 + i * 0.25, name: ["windHeavy", "now", "blow", "parry", "swing", "break", "windLight", "wound"][i % 8], kind: i % 3 ? "light" : "heavy", ...FOE, id: "nil" }))] });
// A parry in the noise of the street, with a second Drowned: each warning alone, behind, and behind with the other one moving and moaning.
const CUES = { windLight: { name: "windLight" }, windHeavy: { name: "windHeavy" }, "now-light": { name: "now", kind: "light" }, "now-heavy": { name: "now", kind: "heavy" } };
for (const [cue, e] of Object.entries(CUES)) {
  const street = { t: 0, scene: "below", o: { water: 1.1, stroke: 12.5, danger: 1, embers: 3 } }, crowd = [{ t: 0.4, name: "noticed", ...OTHER }, { t: 1.55, name: "foeStep", ...OTHER }, { t: 1.75, name: "step", depth: 0.5 }];
  const add = (as, events) => jobs.push({ name: `cue-${cue}-${as}`, seconds: 2.7, long: 3, scene: true, cue, as, events });
  add("front", [{ t: 1.5, ...FOE, ...e }]); add("behind", [{ t: 1.5, ...BEHIND, ...e }]); add("street", [street, ...crowd, { t: 1.5, ...BEHIND, ...e }]); add("captain", [{ t: 0, name: "captain", ...FOE, z: -6 }, street, { t: 1.5, ...FOE, ...e, id: "nil" }]); if (cue === "windLight") { add("nothing", [street, ...crowd]); add("alone", [{ t: 0, name: "captain", ...FOE, z: -6 }, street]); }
}
for (const [side, x] of [["left", -4], ["right", 4]]) jobs.push({ name: `side-${side}`, seconds: 2, long: 2, scene: true, side: x, events: [{ t: 0, listen: [10, 10, Math.PI / 2] }, { t: 0.2, name: "windLight", x: 10, z: 10 - x, id: "a" }] }); // looking west: north is at the right hand

// ---- render, a few pages at a time, each its own process
const server = await createServer({ root, configFile: false, logLevel: "error", server: { port: 0, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true }, cacheDir: `node_modules/.vite-listen-${process.pid}`, appType: "custom", plugins: [{ name: "listen", configureServer: (s) => () => s.middlewares.use((req, res) => { res.setHeader("content-type", "text/html"); res.end("<!doctype html><title>listen</title>"); }) }] });
await server.listen();
const url = `http://localhost:${server.httpServer.address().port}/listen`, browser = await quiet(chromium).launch();
mkdirSync(out, { recursive: true });
const wanted = only.length ? jobs.filter((j) => only.some((n) => j.name.startsWith(n))) : jobs, queue = [...wanted].sort((a, b) => b.seconds - a.seconds);
let heard = [];
await Promise.all(Array.from({ length: Math.min(8, cpus().length - 1, queue.length) }, async () => {
  const page = await (await browser.newContext()).newPage();
  page.on("pageerror", (e) => fail(`page error: ${e.message}`));
  await page.goto(url);
  heard = await page.evaluate(async () => { window.A = await import("/src/audio/index.js"); window.audio = A.createAudio(); return A.HEARD; });
  for (let job; (job = queue.shift()); ) {
    const r = await page.evaluate(async ([events, seconds]) => {
      const b = await audio.offline(events, seconds), l = b.getChannelData(0), r = b.getChannelData(1), x = new Float32Array(l.length * 2);
      for (let i = 0; i < l.length; i++) { x[2 * i] = l[i]; x[2 * i + 1] = r[i]; }
      const u = new Uint8Array(x.buffer); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      await new Promise((f) => setTimeout(f, 30));
      return { data: btoa(s), most: b.most, missing: b.missing };
    }, [job.events, job.seconds]).catch((e) => { fail(`${job.name}: ${e.message.split("\n")[0]}`); return null; });
    if (!r) continue;
    const raw = Buffer.from(r.data, "base64"), x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), n = x.length / 2;
    job.l = new Float32Array(n); job.r = new Float32Array(n); job.x = new Float32Array(n);
    for (let i = 0; i < n; i++) { job.l[i] = x[2 * i]; job.r[i] = x[2 * i + 1]; job.x[i] = (x[2 * i] + x[2 * i + 1]) / 2; }
    job.most = r.most; if (r.missing.length) fail(`${job.name}: no sound for ${r.missing}`);
    writeFileSync(join(out, `${job.name}.wav`), wav(x));
  }
}));
await browser.close(); await server.close(); rmSync(join(root, `node_modules/.vite-listen-${process.pid}`), { recursive: true, force: true });

// ---- measure
function wav(x) { const h = Buffer.alloc(44 + x.length * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + x.length * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) h.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2); return h; }
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) for (let k = 0; k < l / 2; k++) { const a = (-2 * Math.PI * k) / l, c = Math.cos(a), s = Math.sin(a); for (let i = k; i < n; i += l) { const q = i + l / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c; re[q] = re[i] - r; im[q] = im[i] - m; re[i] += r; im[i] += m; } } }
const N = 2048, dB = (v) => 10 * Math.log10(Math.max(v, 1e-12));
/** Power spectrum around sample `at`. */
function spectrum(x, at) { const re = new Float64Array(N), im = new Float64Array(N); for (let k = 0; k < N; k++) re[k] = (x[at + k] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / N)); fft(re, im); return Float64Array.from({ length: N / 2 }, (_, k) => re[k] ** 2 + im[k] ** 2); }
/** Weight of the ear (A curve), as power. */
const ear = Float64Array.from({ length: N / 2 }, (_, k) => { const f = ((k * SR) / N) ** 2; return ((1.4866 * f * f * f) / ((f + 424.36) * Math.sqrt((f + 11599.3) * (f + 544496.4)) * (f + 148693636)) * (148693636 / f || 0)) ** 2 || 0; });
function measure(j) {
  let peak = 0, jump = 0; for (const c of [j.l, j.r]) for (let i = 1; i < c.length; i++) { peak = Math.max(peak, Math.abs(c[i])); jump = Math.max(jump, Math.abs(c[i] - c[i - 1])); }
  const F = 441, frames = []; for (let i = 0; i + F <= j.x.length; i += F) { let s = 0; for (let k = 0; k < F; k++) s += (j.l[i + k] ** 2 + j.r[i + k] ** 2) / 2; frames.push(s / F); }
  const top = Math.max(...frames), on = frames.map((v) => v > top * 1e-3), from = on.indexOf(true), to = on.lastIndexOf(true); // it sounds while it is within 30 dB of its loudest
  const all = new Float64Array(N / 2); for (let i = from * F; i < (to + 1) * F; i += N) spectrum(j.x, i).forEach((v, k) => (all[k] += v));
  const sum = (lo, hi, w) => all.reduce((s, v, k) => { const f = (k * SR) / N; return f >= lo && f < hi ? s + v * (w ? w[k] : 1) : s; }, 0), total = sum(20, SR) || 1e-12, act = frames.slice(from, to + 1), rms = act.reduce((s, v) => s + v, 0) / act.length;
  const loudest = Math.max(...frames.map((_, i) => frames.slice(i, i + 40).reduce((s, v) => s + v, 0) / 40)); // the loudest 0.4 s
  return { peak: 2 * dB(peak), loud: dB(loudest), rms: dB(rms), length: (to - from + 1) / 100, from: from / 100, centre: all.reduce((s, v, k) => s + (v * k * SR) / N, 0) / total, phone: sum(300, 8000) / total, ear: dB(loudest) + dB(sum(20, SR, ear) / total), frames };
}
const rows = [];
for (const j of wanted) {
  if (!j.x) continue;
  const m = (j.m = measure(j));
  rows.push([j.name, m.peak.toFixed(1), m.loud.toFixed(1), m.ear.toFixed(1), m.length.toFixed(2), Math.round(m.centre), `${Math.round(m.phone * 100)}%`, j.most]);
  if (m.peak < -45 || !Number.isFinite(m.loud)) fail(`${j.name}: silent (${m.peak.toFixed(1)} dB)`);
  if (m.peak > -0.3) fail(`${j.name}: clips (${m.peak.toFixed(1)} dB)`);
  if (j.x.some(Number.isNaN)) fail(`${j.name}: not a number`);
  if (m.length > j.long) fail(`${j.name}: lasts ${m.length} s`);
  if (j.event && !j.scene) { const end = m.frames.slice(-15).reduce((s, v) => s + v, 0) / 15; if (dB(end) > -58) fail(`${j.name}: still sounding at the end (${dB(end).toFixed(0)} dB)`); }
  if (j.most > 40) fail(`${j.name}: ${j.most} voices`);
  if (j.side) { const e = (c) => c.reduce((s, v) => s + v * v, 0), d = dB(e(j.r) / e(j.l)); console.log(`${j.name}: ${d.toFixed(1)} dB to the right`); if (Math.sign(d) !== Math.sign(j.side) || Math.abs(d) < 6) fail(`${j.name}: heard on the wrong side`); }
  if (j.stopsAt) { const a = m.frames.slice(j.stopsAt * 100 - 60, j.stopsAt * 100).reduce((s, v) => s + v, 0); if (dB(a / 60) < -50) fail("captainStops: there was no lullaby to stop"); }
}
const wide = (r, w = [22, 8, 8, 8, 8, 9, 7, 7]) => r.map((c, i) => (i ? String(c).padStart(w[i]) : String(c).padEnd(w[i]))).join("");
console.log(wide(["name", "peak", "loud", "ear", "seconds", "centre", ">300", "voices"]) + "\n" + rows.map((r) => wide(r)).join("\n"));

// ---- can a warning be taken for another? What a phone plays of it (300 Hz to 6 kHz), in 14 bands and 12 moments of 80 ms.
const cues = wanted.filter((j) => j.cue && j.x);
if (cues.length === 18) {
  const mark = (j) => Array.from({ length: 12 }, (_, t) => { const p = spectrum(j.x, Math.floor((1.5 + t * 0.08) * SR)); return Array.from({ length: 14 }, (_, b) => { const lo = 300 * 1.239 ** b, hi = lo * 1.239; let s = 0; for (let k = Math.ceil((lo * N) / SR); k < (hi * N) / SR; k++) s += p[k]; return s; }); });
  const marks = Object.fromEntries(cues.map((j) => [`${j.cue}/${j.as}`, mark(j)])), noise = { street: marks["windLight/nothing"], captain: marks["windLight/alone"] }, names = Object.keys(CUES);
  /** Level by band and moment in dB over a floor 32 dB under its loudest, without its overall loudness. */
  const shape = (m) => { const v = m.flat().map(dB), top = Math.max(...v); return v.map((x) => Math.max(0, x - top + 32)); };
  const unlike = (a, b) => { let ab = 0, aa = 0, bb = 0; a.forEach((x, i) => { ab += x * b[i]; aa += x * x; bb += b[i] * b[i]; }); return 1 - ab / Math.sqrt(aa * bb || 1); };
  console.log("\nHow unlike the warnings are, as a phone plays them (0 the same, 1 nothing in common):");
  console.log(wide(["", ...names], [12, 12, 12, 12, 12]));
  names.forEach((a, i) => { console.log(wide([a, ...names.map((b) => unlike(shape(marks[`${a}/front`]), shape(marks[`${b}/front`])).toFixed(2))], [12, 12, 12, 12, 12])); names.slice(i + 1).forEach((b) => { if (unlike(shape(marks[`${a}/front`]), shape(marks[`${b}/front`])) < 0.35) fail(`${a} and ${b} are too alike`); }); });
  for (const as of ["behind", "street", "captain"]) for (const a of names) {
    const m = marks[`${a}/${as}`], hush = noise[as], over = hush ? m.map((r, t) => r.map((v, b) => Math.max(1e-12, v - hush[t][b]))) : m, d = names.map((b) => [b, unlike(shape(over), shape(marks[`${b}/front`]))]).sort((x, y) => x[1] - y[1]);
    const above = hush ? Math.max(...m.map((r, t) => dB(r.reduce((s, v) => s + v, 0) / hush[t].reduce((s, v) => s + v, 0)))) : null;
    console.log(`${a} ${{ behind: "behind you", street: "behind you, at the last stroke, with another one moaning", captain: "under the Captain's lullaby" }[as]}: heard as ${d[0][0]} (${d[0][1].toFixed(2)}, next ${d[1][0]} ${d[1][1].toFixed(2)})${above === null ? "" : `, ${above.toFixed(1)} dB over the rest`}`);
    if (d[0][0] !== a) fail(`${a} ${as} is taken for ${d[0][0]}`);
    if (above !== null && above < 6) fail(`${a} is buried in the street (${above.toFixed(1)} dB)`);
  }
}
if (!only.length) { const lost = table.filter((n) => !heard.includes(n)); if (lost.length) fail(`events of feel.md without a sound: ${lost}`); console.log(`\n${heard.length} events heard, ${table.length} in design/feel.md`); }
if (pictures) for (const j of wanted) execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(out, `${j.name}.wav`), "-lavfi", "aresample=16000,showspectrumpic=s=700x300:mode=combined:scale=log:fscale=log:drange=70:legend=0", join(out, `${j.name}.png`)]);
console.log(`${wanted.length} sounds in ${((Date.now() - began) / 1000).toFixed(0)} s, in shots/sound/`);
if (bad.length) { console.error("\n" + bad.map((b) => `FAIL ${b}`).join("\n")); process.exit(1); }
