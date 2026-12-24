// The portraits for the dialogues: takes the flat green off the kept take and packs it.   node tools/faces.mjs [nil iria ...]
// design/art/takes/<who>-<n>.png (the last one) -> design/art/<who>.png (kept) -> src/assets/art/face-<who>.webp
import { execFileSync as run } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, rmSync } from "node:fs";
const all = ["nil", "iria", "oda", "elna", "corb"], who = process.argv.slice(2).length ? process.argv.slice(2) : all;
for (const w of who) {
  const takes = existsSync("design/art/takes") ? readdirSync("design/art/takes").filter((f) => new RegExp(`^${w}-\\d+\\.png$`).test(f)).sort((a, b) => parseInt(b.split("-")[1]) - parseInt(a.split("-")[1])) : [];
  if (takes[0]) copyFileSync(`design/art/takes/${takes[0]}`, `design/art/${w}.png`); if (takes[0] && ["oda", "corb"].includes(w)) run("python3", ["tools/recolour.py", `design/art/${w}.png`, `design/art/${w}.png`, w === "oda" ? "0.6" : "0.45"]); if (!existsSync(`design/art/${w}.png`)) { console.log(`${w}: not drawn yet`); continue; }
  run("ffmpeg", ["-v", "error", "-y", "-i", `design/art/${w}.png`, "-vf", `chromakey=0x00ff00:0.17:0.05,despill=type=green:mix=0.6:expand=0.1,${w === "nil" ? "crop=iw:ih*0.855:0:0," : ""}scale=512:-2:flags=lanczos,format=rgba`, `/tmp/face-${w}.png`]);
  run("cwebp", ["-quiet", "-q", "86", "-alpha_q", "95", `/tmp/face-${w}.png`, "-o", `src/assets/art/face-${w}.webp`]); rmSync(`/tmp/face-${w}.png`); console.log(`${w}: src/assets/art/face-${w}.webp`);
}
