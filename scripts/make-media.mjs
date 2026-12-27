// Redraws every brand image from the logo and the real demo: icons, the share card, and the README pictures.
// Usage: pnpm build:site && pnpm media    icons, the logo on the share card and the banner, and the pictures of the site
//        pnpm media --icons               only the icons and the logo on the card and the banner; it needs no build
//        pnpm media --race                also photographs the race again. The race changes with the game, so look at
//                                         every picture before keeping it
//        pnpm media --scan                saves one split frame per second of the race, to pick HERO_AT and PAIR_AT from,
//                                         in .context/testing/media-scan: delete it once they are picked
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { quiet } from "../skills/make-game/template/dev/quiet.mjs";
import { preview } from "vite";
import { testing } from "../skills/make-game/template/dev/scratch.mjs";

const root = join(import.meta.dirname, "..");
const PORT = 4179;
// Seconds into the race. The race only runs forwards, so shoot them in this order.
const PAIR_AT = 12;
const HERO_AT = 30;
const scan = process.argv.includes("--scan");
const onlyIcons = process.argv.includes("--icons");
const newRace = process.argv.includes("--race");

const data = (buffer, type) => `data:${type};base64,${buffer.toString("base64")}`;
const logo = data(readFileSync(join(root, "docs/media/logo.png")), "image/png"); // square corners, 1024 px

const server = onlyIcons ? null : await preview({ configFile: join(root, "vite.config.js"), preview: { port: PORT, strictPort: true } });
const browser = await quiet(chromium).launch({ args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

const HIDE = `.topbar, footer, #demo .hud, #demo .gates, #demo .minimap, #demo .speedo, #demo .mode, #demo .attract,
  #demo .countdown, #demo .split, #demo .drift-meter { display: none !important }
  #demo, #demo > * { position: fixed !important; inset: 0 !important; margin: 0 !important; border: 0 !important; border-radius: 0 !important }
  #demo, #demo > *, canvas.game-canvas { width: 100vw !important; height: 100vh !important; max-width: none !important }`;

// The game gets a made-up clock: 1/60 s per frame, stopped at __stopAt. With the clock stopped nothing moves,
// so the grey-box and art pictures show exactly the same instant.
async function openRace() {
  const page = await browser.newPage({ viewport: { width: 1600, height: 800 } });
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    let clock = 0;
    window.__stopAt = 0;
    window.requestAnimationFrame = (fn) => raf((now) => {
      clock ||= now;
      if ((window.__game?.state.elapsed ?? -1) < window.__stopAt) clock += 1000 / 60;
      fn(clock);
    });
  });
  await page.goto(`http://localhost:${PORT}/en/play.html`);
  await page.waitForFunction(() => window.__game?.state.textures && window.__game.state.artCar && window.__game.state.nav.ready);
  await page.addStyleTag({ content: HIDE });
  await page.evaluate(() => { window.__game.skipCountdown(); window.__game.setAutopilot(true); });
  return page;
}

async function shoot(page, seconds) {
  await page.evaluate((s) => { window.__stopAt = s; }, seconds);
  await page.waitForFunction((s) => window.__game.state.elapsed >= s, seconds, { timeout: 180_000 });
  const pictures = {};
  for (const mode of ["greybox", "art"]) {
    await page.evaluate((m) => window.__game.setMode(m), mode);
    await page.waitForTimeout(400);
    pictures[mode] = data(await page.screenshot(), "image/png");
  }
  return pictures;
}

async function render(html, width, height, path, options = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>*{box-sizing:border-box;margin:0}body{width:${width}px;height:${height}px;overflow:hidden;position:relative;font-family:"Space Grotesk",sans-serif;color:#fff6ec}</style>
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&display=block" rel="stylesheet">${html}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, ...options });
  await page.close();
}

const split = ({ greybox, art }) => `
  <img src="${art}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
  <div style="position:absolute;inset:0;clip-path:polygon(0 0,56% 0,44% 100%,0 100%)"><img src="${greybox}" style="width:100%;height:100%;object-fit:cover"></div>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><path d="M56 0 44 100" stroke="#fff6ec" stroke-width="5" vector-effect="non-scaling-stroke"/></svg>`;

const colours = ["#ff5a1f", "#ffc53d", "#22d3ae", "#3d8bff", "#9b5cff", "#ff4d6d", "#ff5a1f"];
const shade = `<div style="position:absolute;inset:0;clip-path:polygon(0 0,56% 0,44% 100%,0 100%);background:linear-gradient(90deg,#170d26eb,#170d2699 50%,#170d2600 92%)"></div>`;
const card = (behind, s, words = "visible") => `<style>h1,p{visibility:${words}}</style>${behind}
  <div style="position:absolute;left:${64 * s}px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center">
    <img src="${logo}" style="width:${132 * s}px;border-radius:22%">
    <h1 style="font-size:${84 * s}px;line-height:.95;letter-spacing:-.04em;margin-top:${26 * s}px"><span style="color:#cfc9db">Graybox</span><br>${[..."Factory"].map((c, i) => `<span style="color:${colours[i]}">${c}</span>`).join("")}</h1>
    <p style="font-weight:500;font-size:${29 * s}px;line-height:1.3;margin-top:${24 * s}px">Grey boxes in.<br>Finished games out.</p>
  </div>`;

// Under 40 px the whole logo turns to mush, so the small ones come closer to the hero and leave most of the box out.
const icon = (size, { close = false, round = false } = {}) => `<style>html,body{background:transparent}</style>
  <div style="width:${size}px;height:${size}px;border-radius:${round ? "22%" : 0};background:url(${logo}) ${close ? "48% 3%/145%" : "0 0/100%"}"></div>`;
// The logo again on a finished card, in its place: the race behind it stays as it was chosen.
async function relogo(path, width, height, s, options) {
  const type = path.endsWith(".jpg") ? "image/jpeg" : "image/png";
  const old = `<img src="${data(readFileSync(join(root, path)), type)}" style="position:absolute;inset:0;width:100%;height:100%">`;
  await render(card(old, s, "hidden"), width, height, join(root, path), options);
}
async function icons() {
  const save = (size, path, options) => render(icon(size, options), size, size, join(root, "site/public", path), { omitBackground: true });
  await save(136, "logo.png", { close: true, round: true }); // the header shows it at 34 px
  await save(32, "favicon-32.png", { close: true, round: true });
  await save(64, "favicon-64.png", { close: true, round: true });
  await save(180, "apple-touch-icon.png"); // iOS rounds the corners itself
}

const jpeg = { type: "jpeg", quality: 86 };
try {
  if (scan) {
    const race = await openRace();
    const dir = join(testing(), "media-scan");
    mkdirSync(dir, { recursive: true });
    for (let s = 3; s <= 60; s++) await render(split(await shoot(race, s)), 800, 400, join(dir, `${String(s).padStart(2, "0")}.png`));
    console.log(dir);
  } else {
    await icons();
    if (newRace) {
      const race = await openRace();
      const pair = await shoot(race, PAIR_AT);
      const hero = await shoot(race, HERO_AT);
      await render(card(split(hero) + shade, 1.12), 1600, 800, join(root, "docs/media/banner.jpg"), jpeg);
      await render(card(split(hero) + shade, 0.88), 1200, 630, join(root, "site/public/og.png"));
      await render(`<img src="${hero.art}" style="width:100%;height:100%;object-fit:cover;object-position:75%">`, 1040, 650, join(root, "site/public/games/rally.jpg"), jpeg);
      for (const mode of ["greybox", "art"]) {
        await render(`<img src="${pair[mode]}" style="width:100%;height:100%;object-fit:cover">`, 1000, 562, join(root, `docs/media/${mode}.jpg`), jpeg);
      }
    } else {
      await relogo("docs/media/banner.jpg", 1600, 800, 1.12, { type: "jpeg", quality: 92 });
      await relogo("site/public/og.png", 1200, 630, 0.88);
    }
  }
  if (!scan && !onlyIcons) {
    const site = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await site.goto(`http://localhost:${PORT}/en/`);
    await site.waitForSelector("#factory.is-ready");
    await site.waitForTimeout(5000);
    await site.screenshot({ path: join(root, "docs/media/site.jpg"), ...jpeg });
    // The still shown while the factory loads, and where there is no WebGL.
    await site.addStyleTag({ content: ".topbar, .hero-copy, .hero::before, .hero::after { display: none !important } .home .hero { height: 900px }" });
    await site.setViewportSize({ width: 1600, height: 900 });
    await site.waitForTimeout(1500);
    await site.locator("#factory").screenshot({ path: join(root, "site/public/games/factory.jpg"), type: "jpeg", quality: 78 });
  }
} finally {
  await browser.close();
  await server?.close();
}
