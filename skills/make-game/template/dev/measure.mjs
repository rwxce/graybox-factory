// Plays the game and prints its numbers as one line of JSON, for dev/tune.mjs. Rewrite the players and the numbers for your
// game. They decide once per frame and count game time, so a slow machine does not matter.
//
// Four players, because the one in the middle hides what happens to the others:
//   good      does everything well: `seconds`, `won`
//   without   plays as well but never uses the main mechanic. `mainPays` is how many points of 100 the first wins more. A game with
//             every other number right was once won more often by leaving its best idea alone
//   clumsy    answers half of what comes and stands there for the other half. `clumsyReachesEnd` is 1 when they still see the end
//   expert    takes everything there is to take. `expertChooses` is in how many of their decisions, of 100, something had to be given up
// When chance decides, one game says little: play a few hundred, without a browser if the rules run in Node.
import { chromium } from "@playwright/test";
import { quiet } from "./quiet.mjs";
import { createServer } from "vite";

const PLAYERS = {
  good: { answers: 1, patience: 120 },
  without: { answers: 0, patience: 15 },
  clumsy: { answers: 0.5, patience: 120 },
  expert: { answers: 1, patience: 120, all: true },
};

const server = await createServer({ logLevel: "error", server: { port: 0 } });
await server.listen();
const browser = await quiet(chromium).launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  let errors = 0;
  async function play(player) {
    const page = await browser.newPage({ viewport: { width: 160, height: 90 } }); // small, because nobody looks at it: it is drawn without a graphics card
    page.on("pageerror", () => (errors += 1));
    await page.goto(`http://localhost:${server.httpServer.address().port}/?panel=0`);
    await page.waitForFunction(() => window.__game?.state.ready);
    await page.evaluate(() => window.__game.start()); // past the title screen
    return page.evaluate(({ answers, patience, all }) => new Promise((done) => {
      const g = window.__game;
      const start = g.state.elapsed;
      // What only your game knows: this decision costs the expert something (a door that shuts, a load too heavy, one of two).
      // The coin demo has nothing to give up, so its expert never chooses. In a real game that is the fault to look for.
      const givesUp = () => false;
      let seed = 7, half = -1, awake = true, left = Infinity, decisions = 0, dear = 0;
      const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same clumsiness every time
      const frame = () => {
        const seconds = g.state.elapsed - start;
        const p = g.playerPosition();
        const coins = g.coinPositions().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
        const [near] = coins;
        if (!near || seconds > patience) return done({ seconds: Number(seconds.toFixed(2)), won: g.state.won ? 1 : 0, chooses: decisions ? Math.round((100 * dear) / decisions) : 0 });
        if (all && coins.length < left) {
          left = coins.length;
          decisions += 1;
          if (givesUp(coins)) dear += 1;
        }
        // Every half second: on it, or standing there while it happens.
        if (Math.floor(seconds * 2) !== half) {
          half = Math.floor(seconds * 2);
          awake = chance() < answers;
        }
        // The coin demo has one mechanic, walking to the coins: `without` stands still.
        const length = Math.hypot(near.x - p.x, near.z - p.z) || 1;
        g.setInput(awake ? { x: (near.x - p.x) / length, z: (near.z - p.z) / length } : { x: 0, z: 0 });
        return requestAnimationFrame(frame);
      };
      frame();
    }), player);
  }
  // At the same time, each in its own page.
  const [good, without, clumsy, expert] = await Promise.all(Object.values(PLAYERS).map(play));
  console.log(JSON.stringify({
    seconds: good.seconds, won: good.won, errors, mainPays: 100 * (good.won - without.won), clumsyReachesEnd: clumsy.won, expertChooses: expert.chooses,
  }));
} finally {
  await browser.close();
  await server.close();
}
