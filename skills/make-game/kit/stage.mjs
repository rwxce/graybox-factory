// Shared by blows.mjs and solid.mjs: opens the game of this folder on the real graphics card, with what the game says about itself.
// That is dev/checks.js, a module for the browser which the build never carries; or the same names on window.__game.
import { existsSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { quiet } from "./quiet.mjs";

export const SCREENS = { pc: [1280, 720], side: [844, 390], phone: [390, 844] };

const mine = createRequire(join(process.cwd(), "x.js"));
/** Vite and Playwright are the game's own. */
async function from(name) {
  try { return await import(pathToFileURL(mine.resolve(name)).href); } catch (e) { throw e.code === "MODULE_NOT_FOUND" ? new Error(`no ${name} here: run it from the game's folder, after npm install`) : e; }
}

/** open(screen) gives a new page with the game ready and window.__checks in it. */
export async function stage(needs) {
  if (!existsSync("index.html")) throw new Error("no index.html here: run it from the game's folder");
  const { createServer } = await from("vite"), tests = await from("@playwright/test"), { chromium } = tests.chromium ? tests : tests.default;
  const cacheDir = resolve(`node_modules/.vite-checks-${process.pid}`); // its own, so a server that is open already is not disturbed
  const server = await createServer({ logLevel: "error", server: { port: 0, hmr: false, watch: null }, cacheDir });
  await server.listen();
  const base = `http://localhost:${server.httpServer.address().port}`;
  const browser = await quiet(chromium).launch({ channel: "chromium", args: ["--enable-gpu", "--ignore-gpu-blocklist", `--use-angle=${{ darwin: "metal", win32: "d3d11", linux: "vulkan" }[process.platform] ?? "default"}`] });
  return {
    async open(screen = "pc") {
      const [width, height] = SCREENS[screen], touch = screen !== "pc";
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await context.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`${base}/?panel=0`);
      await page.waitForFunction(() => window.__game?.state?.ready !== false && window.__game, null, { timeout: 60_000 });
      if (touch) await page.touchscreen.tap(width / 2, 4);
      const missing = await page.evaluate(async ([needs, own]) => {
        const said = own ? await import(own) : {};
        window.__checks = Object.fromEntries(["threats", "scene", "places", "walk", "uses", "stand", "soft", "heights"].map((k) => [k, said[k] ?? window.__game[k]]));
        return needs.filter((k) => typeof window.__checks[k] !== "function");
      }, [needs, existsSync("dev/checks.js") && "/dev/checks.js"]);
      if (missing.length) throw new Error(`the game does not say ${missing.map((m) => `${m}()`).join(" or ")}: export it from dev/checks.js. The top of the tool says how`);
      return { page, context, errors };
    },
    async close() {
      await browser.close();
      await server.close();
      rmSync(cacheDir, { recursive: true, force: true });
    },
  };
}

/** Pictures in one sheet: [{ data, says }]. */
export async function sheet(page, pictures, out, wide = 420) {
  const p = await page.context().browser().newPage({ viewport: { width: 1720, height: 200 } });
  await p.setContent(`<style>body{margin:0;background:#1b1b1b;color:#ddd;font:14px system-ui}main{display:flex;flex-wrap:wrap;gap:8px;padding:8px;width:1704px}figure{margin:0;width:${wide}px}img{width:100%;display:block}</style><main>${pictures.map(({ data, type = "png", says }) => `<figure><img src="data:image/${type};base64,${data}"><figcaption>${says.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</figcaption></figure>`).join("")}</main>`);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.locator("main").screenshot({ path: out });
  await p.close();
}
