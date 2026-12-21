// Plays the game once and prints its numbers as one line of JSON, for dev/tune.mjs. Rewrite the player and
// the numbers for your game. It decides once per frame and counts game time, so a slow machine does not matter.
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({ logLevel: "error", server: { port: 0 } });
await server.listen();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  let errors = 0;
  page.on("pageerror", () => (errors += 1));
  await page.goto(`http://localhost:${server.httpServer.address().port}/?panel=0`);
  await page.waitForFunction(() => window.__game?.state.ready);
  await page.evaluate(() => window.__game.start()); // past the title screen
  const result = await page.evaluate(() => new Promise((done) => {
    const g = window.__game;
    const start = g.state.elapsed;
    const frame = () => {
      const seconds = g.state.elapsed - start;
      const p = g.playerPosition();
      const near = g.coinPositions().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (!near || seconds > 120) return done({ seconds: Number(seconds.toFixed(2)), won: g.state.won ? 1 : 0 });
      const length = Math.hypot(near.x - p.x, near.z - p.z) || 1;
      g.setInput({ x: (near.x - p.x) / length, z: (near.z - p.z) / length });
      return requestAnimationFrame(frame);
    };
    frame();
  }));
  console.log(JSON.stringify({ ...result, errors }));
} finally {
  await browser.close();
  await server.close();
}
