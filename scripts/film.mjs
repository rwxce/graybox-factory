// Films a game for the home page. The film script of each game says how to play the scene; this takes the picture.
//   play(page, url)   gets everything ready, starts the scene and returns when (Date.now) it began; the scene goes on by itself
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { quiet } from "../skills/make-game/template/dev/quiet.mjs";
import { createServer } from "vite";
import { scratch } from "../skills/make-game/template/dev/scratch.mjs";

const root = join(import.meta.dirname, "..");
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-y", "-v", "error", ...args]);

export async function film({ game, movie, query = "", ready, roll, length, poster, still, size = { width: 1280, height: 720 }, crf = 28 }) {
  const out = join(root, "site/public/games"), work = scratch(`film-${game}`);
  const server = await createServer({ root: join(root, "games", game), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } });
  await server.listen();
  const browser = await quiet(chromium).launch({ args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ locale: "en-GB", viewport: size });
    page.on("pageerror", (e) => { throw e; });
    const url = server.resolvedUrls.local[0] + query;
    if (process.argv.includes("--still")) {
      const png = join(work, "still.png");
      await still(page, url);
      await page.screenshot({ path: png });
      ffmpeg("-i", png, "-vf", "crop=ih*1.6:ih,scale=1040:650:flags=lanczos", "-q:v", "3", join(out, `${game}.jpg`));
      return;
    }
    await ready(page, url);
    // Chrome's own frames with their times, not Playwright's video: its low bit rate smears the drawing.
    const frames = [];
    const cdp = await page.context().newCDPSession(page);
    cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
      const file = join(work, `${String(frames.length).padStart(5, "0")}.jpg`);
      writeFileSync(file, Buffer.from(data, "base64"));
      frames.push({ file, at: metadata.timestamp });
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, everyNthFrame: 1 });
    await page.waitForTimeout(300);
    const from = (await roll(page)) / 1000;
    await page.waitForTimeout(length * 1000 + 300);
    await cdp.send("Page.stopScreencast");
    const first = Math.max(0, frames.findLastIndex((f) => f.at <= from));
    const used = frames.slice(first).filter((f) => f.at < from + length);
    const list = used.map((f, i) => `file '${f.file}'\nduration ${((used[i + 1]?.at ?? from + length) - Math.max(f.at, from)).toFixed(4)}`).join("\n");
    writeFileSync(join(work, "list.txt"), `${list}\nfile '${used.at(-1).file}'\n`);
    const file = join(out, `${movie}.mp4`);
    ffmpeg("-f", "concat", "-safe", "0", "-i", join(work, "list.txt"), "-t", String(length), "-an", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709", "-r", "24", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", String(crf), "-preset", "slow", "-movflags", "+faststart", file);
    ffmpeg("-ss", String(poster), "-i", file, "-frames:v", "1", "-q:v", "4", join(out, `${movie}.jpg`));
    console.log(`${movie}.mp4: ${length.toFixed(1)} s from ${used.length} frames`);
  } finally {
    await browser.close();
    await server.close();
  }
}
