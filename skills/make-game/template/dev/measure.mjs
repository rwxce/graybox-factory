// Plays the game and prints its numbers as one line of JSON, for dev/tune.mjs. Rewrite the players and the numbers for your
// game. They decide once per frame and count game time, so a slow machine does not matter.
//
// Two players: one who does everything well, and `without`, who plays as well but never uses the main mechanic. `mainPays` is how
// many points of 100 the first wins more. A game with every other number right was once won more often by leaving its best idea
// alone. When chance decides, one game says little: play a few hundred, without a browser if the rules run in Node.
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({ logLevel: "error", server: { port: 0 } });
await server.listen();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  let errors = 0;
  async function play({ uses, patience }) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on("pageerror", () => (errors += 1));
    await page.goto(`http://localhost:${server.httpServer.address().port}/?panel=0`);
    await page.waitForFunction(() => window.__game?.state.ready);
    await page.evaluate(() => window.__game.start()); // past the title screen
    return page.evaluate(({ uses, patience }) => new Promise((done) => {
      const g = window.__game;
      const start = g.state.elapsed;
      const frame = () => {
        const seconds = g.state.elapsed - start;
        const p = g.playerPosition();
        const near = g.coinPositions().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        if (!near || seconds > patience) return done({ seconds: Number(seconds.toFixed(2)), won: g.state.won ? 1 : 0 });
        // The coin demo has one mechanic, walking to the coins: `without` stands still.
        const length = Math.hypot(near.x - p.x, near.z - p.z) || 1;
        if (uses) g.setInput({ x: (near.x - p.x) / length, z: (near.z - p.z) / length });
        return requestAnimationFrame(frame);
      };
      frame();
    }), { uses, patience });
  }
  // At the same time, each in its own page: the second takes no longer than a slow win.
  const [result, without] = await Promise.all([play({ uses: true, patience: 120 }), play({ uses: false, patience: 15 })]);
  console.log(JSON.stringify({ ...result, errors, mainPays: 100 * (result.won - without.won) }));
} finally {
  await browser.close();
  await server.close();
}
