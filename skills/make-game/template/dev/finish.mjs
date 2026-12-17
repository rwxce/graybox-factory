// The game is finished: freeze the numbers and remove the control panel for good.   npm run finish
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const at = (path) => join(root, path);
const run = (cmd) => execSync(cmd, { cwd: root, stdio: "inherit" });

if (!process.argv.includes("--yes")) {
  let status = "this folder is not in git";
  try { status = execSync("git status --porcelain -- .", { cwd: root, encoding: "utf8", stdio: "pipe" }).trim(); } catch {}
  if (status) {
    console.error(`Commit first, so you can bring the panel back later (${status.split("\n").length > 1 ? "there are unsaved changes" : status}).\nTo go ahead anyway: npm run finish -- --yes`);
    process.exit(1);
  }
}

const list = JSON.parse(readFileSync(at("src/tuning.json"), "utf8"));
const values = Object.fromEntries(Object.entries(list).map(([name, entry]) => [name, entry.value ?? entry]));
writeFileSync(at("src/tuning.json"), `${JSON.stringify(values, null, 2)}\n`);

const config = readFileSync(at("vite.config.js"), "utf8");
writeFileSync(at("vite.config.js"), config.split("\n").filter((line) => !line.includes("// control panel")).join("\n"));

const pkg = JSON.parse(readFileSync(at("package.json"), "utf8"));
delete pkg.scripts.finish;
delete pkg.scripts.tune;
delete pkg.scripts["check:tuning"];
pkg.scripts.playtest = pkg.scripts.playtest.replace("npm run check:tuning && ", "");
delete pkg.devDependencies.tweakpane;
writeFileSync(at("package.json"), `${JSON.stringify(pkg, null, 2)}\n`);

rmSync(at("dev"), { recursive: true });
run(existsSync(at("pnpm-lock.yaml")) ? "pnpm install" : "npm install --no-audit --no-fund");
run("npm run build");

const leaks = readdirSync(at("dist"), { recursive: true }).filter((f) => f.endsWith(".js") && /tweakpane|control-panel/i.test(readFileSync(at(`dist/${f}`), "utf8")));
if (leaks.length) {
  console.error(`The build still contains the panel: ${leaks.join(", ")}`);
  process.exit(1);
}
console.log("Control panel removed. The numbers are frozen in src/tuning.json. Run the playtest once more before you publish.");
