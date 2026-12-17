// node csv-to-track.mjs animation_frames.csv public/voice/line-01.json [fps]
import { readFileSync, writeFileSync } from "node:fs";
import { parseFaceCsv } from "./talking-face.js";

const [input, output, fps = "30"] = process.argv.slice(2);
if (!input || !output || !(Number(fps) > 0)) {
  console.error("usage: node csv-to-track.mjs <animation_frames.csv> <track.json> [fps]");
  process.exit(1);
}
const track = parseFaceCsv(readFileSync(input, "utf8"), Number(fps));
const json = JSON.stringify(track);
writeFileSync(output, json);
console.log(`${output}: ${track.frames} frames at ${track.fps} fps, ${Object.keys(track.shapes).length} moving shapes, ${(json.length / 1024).toFixed(1)} KB`);
