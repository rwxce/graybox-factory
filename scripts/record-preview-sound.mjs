// Gives each game film on the home page its own sound. The films are silent, and the games make their sound
// live in Web Audio, so this plays each game the same way its clip tool did, records what reaches the speakers
// for the same stretch, and puts that sound into the film. The picture is copied untouched.
// Usage: node scripts/record-preview-sound.mjs [dice eyes pact radio heist dive ship]     (needs ffmpeg)
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { QUERY as DICE, ready as diceReady, roll as diceRoll } from "./film-loaded.mjs";
import { ready, roll } from "./film-seven-days-owed.mjs";
import { QUERY, ready as eyesReady, roll as eyesRoll } from "./film-seven-eyes.mjs";

const root = join(import.meta.dirname, "..");
const films = join(root, "site/public/games");
const work = mkdtempSync(join(tmpdir(), "preview-sound-"));

// Copies everything that reaches the speakers into a recorder, for every AudioContext the page makes.
function tap() {
  const taps = new Map();
  let recording = false;
  const record = (t) => {
    t.chunks = [];
    t.at = Date.now();
    t.recorder = new MediaRecorder(t.node.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 192000 });
    t.recorder.ondataavailable = (e) => t.chunks.push(e.data);
    t.recorder.start(250);
  };
  // A context made after recording began (most games make theirs on the first key or click) records from then on.
  const tapFor = (ctx) => {
    if (!taps.has(ctx)) {
      const t = { node: ctx.createMediaStreamDestination(), chunks: [], recorder: null, at: 0 };
      taps.set(ctx, t);
      if (recording) record(t);
    }
    return taps.get(ctx).node;
  };
  const connect = AudioNode.prototype.connect;
  const disconnect = AudioNode.prototype.disconnect;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target instanceof AudioDestinationNode) connect.call(this, tapFor(target.context), ...rest);
    return connect.call(this, target, ...rest);
  };
  AudioNode.prototype.disconnect = function (target, ...rest) {
    if (target instanceof AudioDestinationNode && taps.has(target.context)) {
      try { disconnect.call(this, taps.get(target.context).node, ...rest); } catch {}
    }
    return disconnect.call(this, target, ...rest);
  };
  window.__sound = {
    start() {
      recording = true;
      for (const t of taps.values()) record(t);
      // The games only make sound after a key or a click, so give them one that does nothing in play.
      document.dispatchEvent(new KeyboardEvent("keydown", { code: "ShiftLeft", key: "Shift", bubbles: true }));
      document.dispatchEvent(new KeyboardEvent("keyup", { code: "ShiftLeft", key: "Shift", bubbles: true }));
      window.dispatchEvent(new PointerEvent("pointerdown"));
      return { at: Date.now() };
    },
    async stop() {
      const out = [];
      for (const t of taps.values()) {
        if (!t.recorder) continue;
        await new Promise((done) => { t.recorder.onstop = done; t.recorder.stop(); });
        const bytes = new Uint8Array(await new Blob(t.chunks).arrayBuffer());
        let text = "";
        for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        out.push({ at: t.at, data: btoa(text) });
      }
      return out;
    },
  };
}

// Each one plays its game like games/<game>/tools/clip(s).mjs did, starts the recorder just before the filmed
// stretch, and returns when (Date.now) the filmed stretch begins.
const PREVIEWS = {
  dice: {
    game: "loaded",
    query: DICE,
    async play(p, url) {
      await diceReady(p, url);
      await p.evaluate(() => window.__sound.start());
      return diceRoll(p); // the same scene as the film
    },
  },
  eyes: {
    game: "seven-eyes",
    query: QUERY,
    async play(p, url) {
      await eyesReady(p, url);
      await p.evaluate(() => window.__sound.start());
      return eyesRoll(p); // the same cuts as the film
    },
  },
  pact: {
    game: "seven-days-owed",
    query: "?panel=0",
    async play(p, url) {
      await ready(p, url);
      await p.evaluate(() => window.__sound.start());
      return roll(p); // the same cuts as the film
    },
  },
  dive: {
    game: "fosca",
    async play(p, url) {
      await p.goto(url);
      await p.waitForFunction(() => window.fosca);
      await p.click("#start");
      await p.evaluate(() => {
        const f = window.fosca;
        f.save.beacons = 2; f.items.restore([], [], 2); f.warp(344, 24);
        const held = new Set();
        const key = (code, down) => { if (down === held.has(code)) return; down ? held.add(code) : held.delete(code); window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code })); };
        const tick = () => {
          const pos = f.sub.pos;
          let best = null, bd = 1e9;
          for (const q of f.items.pearls) { if (q.taken || q.p.z < pos.z + 4) continue; const d = q.p.distanceTo(pos); if (d < bd) { bd = d; best = q.p; } }
          if (best) {
            let turn = Math.atan2(best.x - pos.x, best.z - pos.z) - f.sub.state.yaw;
            turn = Math.atan2(Math.sin(turn), Math.cos(turn));
            key("KeyA", turn > 0.1); key("KeyD", turn < -0.1); key("KeyW", true);
            key("Space", best.y - pos.y > 1); key("KeyC", best.y - pos.y < -1);
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      await p.waitForTimeout(1000);
      const { at } = await p.evaluate(() => window.__sound.start());
      await p.waitForTimeout(500);
      return at + 500;
    },
  },
  heist: {
    game: "night-hex",
    query: "?panel=0",
    async play(p, url) {
      await p.goto(url);
      await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 });
      const { at } = await p.evaluate(() => window.__sound.start());
      // The same staged scare as games/night-hex/tools/clip.mjs: seed 7, the witch stops at 23.7 s and watches guard 0.
      await p.evaluate(() => {
        localStorage.clear(); const g = window.__game; g.autopilot(true); g.start(0, 7); g.turbo(1);
        let watching = false;
        const tick = () => {
          const w = g.world;
          if (!watching && w.time >= 23.7) { watching = true; g.autopilot(false); g.setInput({ mx: 0, mz: 0, run: false, finger: false, use: false, hex: false }); }
          if (watching) {
            const guard = w.guards[0], yaw = Math.atan2(-(guard.x - w.player.x), -(guard.z - w.player.z));
            let d = yaw - w.player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
            g.setInput({ yaw: w.player.yaw + d * 0.12, pitch: w.player.pitch * 0.9 });
          }
          if (w.phase === "play") requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await p.waitForFunction(() => window.__game.state.stats.scares > 0, null, { timeout: 300000, polling: 20 });
      return Math.max(at, Date.now() - 8000);
    },
  },
  radio: {
    game: "open-channel",
    query: "?panel=0",
    async play(p, url) {
      await p.goto(url);
      await p.waitForFunction(() => window.__game?.state.ready, null, { timeout: 60000 });
      await p.evaluate(() => { localStorage.clear(); window.__game.start(3); window.__game.autopilot({ choices: { seven: 1, ona: 1 } }); window.__game.turbo(8); });
      await p.waitForFunction(() => window.__game.state.objective === "tower", null, { timeout: 240000, polling: 20 });
      await p.evaluate(() => window.__game.turbo(1));
      const { at } = await p.evaluate(() => window.__sound.start());
      await p.waitForFunction(() => window.__game.state.figureVisible, null, { timeout: 180000, polling: 20 });
      return Math.max(at, Date.now() - 4500);
    },
  },
  ship: {
    game: "brisa",
    query: "?film=vesper",
    async play(p, url) {
      await p.goto(url);
      await p.waitForSelector("#boot", { state: "detached" });
      const { at } = await p.evaluate(() => window.__sound.start());
      return at;
    },
  },
};

const wanted = process.argv.slice(2);
const seconds = (file) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());
const browser = await chromium.launch({ args: [...(process.platform === "darwin" ? ["--use-angle=metal"] : ["--enable-unsafe-swiftshader"]), "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const [movie, { game, query = "", play }] of Object.entries(PREVIEWS)) {
    if (wanted.length && !wanted.includes(movie)) continue;
    const film = join(films, movie === "ship" ? "orbit.mp4" : movie + ".mp4");
    const length = seconds(film);
    const server = await createServer({ root: join(root, "games", game), logLevel: "error", server: { port: 0, host: "127.0.0.1" } });
    await server.listen();
    try {
      const page = await browser.newPage({ locale: "en-GB", viewport: { width: 1080, height: 720 } });
      await page.addInitScript(tap);
      const from = await play(page, server.resolvedUrls.local[0] + query);
      await page.waitForTimeout(Math.max(0, from + length * 1000 + 400 - Date.now()));
      const clips = await page.evaluate(() => window.__sound.stop());
      await page.close();
      if (!clips.length) throw new Error(`${movie}: the game made no sound`);
      const inputs = clips.flatMap(({ data }, i) => {
        const file = join(work, `${movie}-${i}.webm`);
        writeFileSync(file, Buffer.from(data, "base64"));
        return ["-i", file];
      });
      // Each recording is lined up on the filmed stretch (a late one is delayed, an early one trimmed),
      // several are mixed, and the ends fade so the loop doesn't click.
      const fade = Math.min(0.4, length / 10).toFixed(2);
      const lined = clips.map(({ at }, i) => (at > from
        ? `[${i}:a]adelay=${at - from}:all=1,atrim=duration=${length}[s${i}]`
        : `[${i}:a]atrim=start=${((from - at) / 1000).toFixed(3)}:duration=${length},asetpts=PTS-STARTPTS[s${i}]`));
      const together = clips.length > 1 ? `${clips.map((_, i) => `[s${i}]`).join("")}amix=inputs=${clips.length}:normalize=0` : "[s0]anull";
      const filter = `${lined.join(";")};${together},apad=whole_dur=${length},afade=t=in:d=${fade},afade=t=out:st=${(length - fade).toFixed(2)}:d=${fade}`;
      const sound = join(work, movie + ".m4a");
      execFileSync("ffmpeg", ["-y", "-v", "error", ...inputs, "-filter_complex", filter,
        "-ac", "2", "-ar", "48000", "-c:a", "aac", "-b:a", "96k", sound]);
      const loud = spawnSync("ffmpeg", ["-v", "info", "-i", sound, "-af", "volumedetect", "-f", "null", "-"]).stderr.toString();
      const level = loud.match(/mean_volume: (\S+) dB/)?.[1];
      if (!level || Number(level) < -60) throw new Error(`${movie}: the recording is silent (${level} dB)`);
      const out = join(work, movie + ".mp4");
      execFileSync("ffmpeg", ["-y", "-v", "error", "-i", film, "-i", sound, "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", "-movflags", "+faststart", out]);
      copyFileSync(out, film); // not rename: the temp dir may be on another disk
      console.log(`${movie}: ${length.toFixed(1)} s of sound, mean ${level} dB, from ${clips.length} audio context(s)`);
    } finally {
      await server.close();
    }
  }
} finally {
  await browser.close();
}
