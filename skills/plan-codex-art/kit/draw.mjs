// The way to ask Codex CLI for a picture: from a plan, one call at a time, with a log of what each one gave.
// Copy it to the game's dev/ folder and run it from the game's folder (or add --game <folder>):
//   node dev/draw.mjs plan                                      the list, the estimate and what is not ready
//   node dev/draw.mjs draw <id…> --dry-run                      the exact prompt, spending nothing
//   node dev/draw.mjs draw <id…>                                draws them in order; stops when the quota ends
//   node dev/draw.mjs draw <id> --fault "two millstones"        a repeat: edits the last take, changing only that
//   node dev/draw.mjs approve <family> --shot <screenshot.png>  its sample looks right in the running game (--take n)
//   node dev/draw.mjs status                                    what is drawn, what is left, the quota
// It refuses what usually wastes a call. --because "reason" goes ahead anyway and writes the reason in the log.
// It reads design/art-plan.json and writes design/art/takes/ and design/art-log.md.
// Codex's own session file says whether the image tool was used and how much quota is left. Its format is not
// documented: anything missing there is reported as unknown and never stops a drawing.
import { spawn } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { inflateSync } from "node:zlib";

const REPEATS = 2; // repeats of one piece before the approach has to change
const WIDEST = 3; // the image tool draws no picture longer than 3:1
const MINUTES = 15;

const die = (message, code = 1) => {
  console.error(`draw: ${message}`);
  process.exit(code);
};
let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: Object.fromEntries(["game", "fault", "because", "text", "shot", "take"].map((name) => [name, { type: "string" }]).concat([["dry-run", { type: "boolean" }]])),
  });
} catch (error) {
  die(error.message);
}
const { values: flags, positionals: [command, ...names] } = args;
const game = resolve(flags.game ?? ".");
const planFile = join(game, "design/art-plan.json");
const logFile = join(game, "design/art-log.md");
const takesDir = join(game, "design/art/takes");
const codexHome = process.env.CODEX_HOME || join(homedir(), ".codex");

// ---- the plan ----
if (!existsSync(planFile)) die("there is no design/art-plan.json here. Write it first: the skill plan-codex-art says how.");
let plan;
try {
  plan = JSON.parse(readFileSync(planFile, "utf8"));
} catch (error) {
  die(`design/art-plan.json is not valid JSON: ${error.message}`);
}
if (!Array.isArray(plan.pieces)) die('design/art-plan.json needs a "pieces" list');
const safe = (id) => /^[a-z0-9][a-z0-9_-]*$/i.test(id ?? "");
const twice = plan.pieces.map((p) => p.id).filter((id, i, all) => !safe(id) || all.indexOf(id) !== i);
if (twice.length) die(`every piece needs its own id of letters, numbers and dashes, because it names a file: ${JSON.stringify(twice[0])}`);

const isCodex = (piece) => piece.maker === "codex";
const pair = (value) => (Array.isArray(value) && value.length === 2 && value.every((n) => n > 0) ? value : null);
const family = (piece) => (piece.family && Object.hasOwn(plan.families ?? {}, piece.family) ? plan.families[piece.family] : null);
const takeFile = (id, n) => join(takesDir, `${id}-${n}.png`);
const logText = () => (existsSync(logFile) ? readFileSync(logFile, "utf8") : "");
// From the folder and from the log: the takes are too heavy for git, and a fresh copy must not draw them all again.
const takes = (id) => {
  const files = (existsSync(takesDir) ? readdirSync(takesDir) : []).map((name) => (name.startsWith(`${id}-`) ? name.slice(id.length + 1).match(/^(\d+)\.png$/)?.[1] : null));
  const logged = logText().split("\n").map((line) => (line.split(" | ")[1] === "draw" && line.split(" | ")[2] === id ? line.match(/ \| take (\d+) \| /)?.[1] : null));
  return [...new Set([...files, ...logged].filter(Boolean).map(Number))].sort((a, b) => a - b);
};
// The whole picture is as many cells as the sheet has.
const shape = (piece) => {
  const size = pair(piece.size);
  const [cols, rows] = pair(piece.frames) ?? [1, 1];
  return size && [size[0] * cols, size[1] * rows];
};

const UNSEEN = 'the sizes have not been seen in the game: "sizesSeen" must be a screenshot of the running game with flat stand-ins of these sizes';
const sizesSeen = () => typeof plan.sizesSeen === "string" && plan.sizesSeen !== "" && existsSync(join(game, plan.sizesSeen));

function refusals(piece) {
  const no = [];
  const last = takes(piece.id).at(-1);
  if (!piece.planned) no.push(`"${piece.id}" is not in design/art-plan.json: add it, with what it is for`);
  else if (!isCodex(piece)) no.push(`the plan gives this piece to "${piece.maker}", not to codex`);
  if (!piece.draw) no.push('it has no "draw": say what the picture shows');
  const whole = shape(piece);
  if (!whole) no.push('its "size" on screen is missing: [width, height] in pixels, tried in the game with a grey box');
  else if (Math.max(whole[0] / whole[1], whole[1] / whole[0]) > WIDEST * 1.04) no.push(`${whole.join("x")} is longer than ${WIDEST}:1, which the image tool cannot draw: lay the frames out in more rows, or split it`);
  if (whole && piece.role === "game" && !sizesSeen()) no.push(UNSEEN);
  const group = family(piece);
  if (piece.family && !group) no.push(`the plan has no family "${piece.family}"`);
  else if (group && group.sample !== piece.id && !group.approved) no.push(`its family has no approved sample: draw "${group.sample}", see it in the running game, then: approve ${piece.family} --shot <screenshot>`);
  if (last && !flags.fault) no.push(`take ${last} exists, and a repeat needs a named fault that code cannot fix: --fault "…"`);
  if (takes(piece.id).length > REPEATS) no.push(`it was repeated ${REPEATS} times already: change the approach (simpler piece, another maker, a new sample) instead of asking again`);
  const away = (file) => !existsSync(file) && no.push(`${file.slice(game.length + 1)} is not in this copy of the game: bring it from where it was drawn, because this drawing starts from it`);
  if (last && flags.fault) away(takeFile(piece.id, last));
  if (group?.approved && group.sample !== piece.id) away(takeFile(group.sample, group.approved.take));
  for (const ref of piece.refs ?? []) if (!existsSync(join(game, ref))) no.push(`its reference ${ref} is not there`);
  return no;
}

function find(id) {
  if (!safe(id)) die(`${JSON.stringify(id ?? "")} is not the id of a piece: letters, numbers and dashes only`);
  const piece = plan.pieces.find((p) => p.id === id);
  if (piece) return { ...piece, planned: true };
  return { id, maker: "codex", draw: flags.text };
}

const planned = () => plan.pieces.filter(isCodex).reduce((sum, p) => sum + (p.calls ?? 1), 0);
const reserve = () => plan.reserve?.calls ?? 0;
const used = () => logText().split("\n").filter((line) => /^\| [^|]+ \| draw \|/.test(line)).length;
const left = () => plan.pieces.filter((p) => isCodex(p) && !takes(p.id).length).map((p) => p.id);
function estimate() {
  console.log(`Codex calls: ${used()} used of an estimate of ${planned()} + ${reserve()} in reserve${plan.reserve?.why ? ` (${plan.reserve.why})` : ""}.`);
  if (used() >= planned() + reserve()) console.log('The estimate is used up. It is not a limit: raise it in the plan and say why in "changes".');
}

// ---- the prompt ----
function references(piece) {
  const refs = [];
  const last = takes(piece.id).at(-1);
  if (last && flags.fault) refs.push([takeFile(piece.id, last), "the picture to edit"]);
  const group = family(piece);
  if (group?.approved && group.sample !== piece.id) refs.push([takeFile(group.sample, group.approved.take), "the approved piece of the same family: same hand, same level of detail, same light and colours, but not the same subject"]);
  if (plan.style?.picture && existsSync(join(game, plan.style.picture)) && piece.role !== "style") refs.push([join(game, plan.style.picture), "the style of the whole game: take its look, not its subject"]);
  for (const ref of piece.refs ?? []) refs.push([join(game, ref), "a reference for this piece"]);
  return refs.filter(([file]) => existsSync(file));
}

function prompt(piece, refs) {
  const whole = shape(piece);
  const [cols, rows] = pair(piece.frames) ?? [1, 1];
  const back = piece.background ?? "scene";
  return [
    "Make one picture with your image generation tool. One picture, then stop; only if the tool answers with an error about how it was called, correct the call and try once more. Never build the picture with code, shapes or scripts, and do not run commands, resize, convert or copy the result: it is collected from the tool.",
    refs.length && flags.fault && refs[0][1] === "the picture to edit" && `This is an edit of image 1, not a new drawing. Image 1 has a fault: ${flags.fault}. Correct it so that the difference is plain to see, and keep everything else exactly as it is in image 1.`,
    `The picture: ${piece.draw ?? "(nothing written yet)"}`,
    piece.for && `What it is for: ${piece.for}`,
    refs.length && `Attached: ${refs.map(([, what], i) => `image ${i + 1} is ${what}`).join("; ")}.`,
    plan.style?.words && `Style: ${plan.style.words}`,
    plan.style?.palette?.length && `Palette, with darker and lighter steps of the same colours: ${plan.style.palette.join(" ")}.`,
    cols * rows > 1 && `It is a sheet: an exact grid of ${cols} columns by ${rows} rows of equal cells, one drawing per cell, centred, with a clear empty margin on every side. Nothing crosses into another cell. No grid lines. Scale and ground line are the same in all of them. When cells show the same character or object, so is its design, except for what the description says changes.${piece.empty?.length ? ` Leave empty, only background: cell ${piece.empty.join(", ")}, counting from the top left along each row.` : ""}`,
    whole && `Shape of the whole picture: ${whole[0]}:${whole[1]}, at the largest size the tool gives.${piece.role === "style" ? "" : ` In the game ${cols * rows > 1 ? "each cell" : "it"} is only ${piece.size.join("x")} pixels, so it must read at that size: a strong silhouette, big shapes, no tiny details.`}`,
    back === "transparent" ? "Background: really transparent, with an alpha channel. Never a painted checkerboard. No ground, no shadow, no haze."
      : back !== "scene" && `Background: flat pure ${back} everywhere, edge to edge. No ground, no shadow, no haze over it, and none of that colour in the drawing.`,
    piece.text ? `The only text, spelled exactly: ${piece.text}` : "No text, letters or numbers.",
    "No watermark, no logos of others, no real people, no characters from other games.",
  ].filter(Boolean).join("\n\n");
}

// Style pictures, icons and title art: Codex's default model. What ships in play: the plan's own model.
const model = (piece) => piece.model ?? (piece.role === "game" ? plan.gameModel ?? "gpt-6.3-astra" : null);

// ---- what Codex left behind ----
function sessions(since = 0) {
  const root = join(codexHome, "sessions");
  try {
    return readdirSync(root, { recursive: true }).filter((name) => name.endsWith(".jsonl")).sort((a, b) => basename(b).localeCompare(basename(a))).slice(0, 200)
      .map((name) => join(root, name)).filter((file) => statSync(file).mtimeMs >= since);
  } catch {
    return [];
  }
}
function readSession(file) {
  const seen = { folder: "", readable: false, pictures: [], limit: false, quota: [] };
  let text = "";
  try { text = readFileSync(file, "utf8"); } catch { return seen; }
  for (const line of text.split("\n")) {
    let record;
    try { record = JSON.parse(line); } catch { continue; }
    const body = record?.payload ?? {};
    const item = body.item ?? {};
    if (record?.type === "session_meta") seen.folder = String(body.cwd ?? "");
    if (body.type === "item_completed") seen.readable = true;
    if (/image_?gen/i.test(`${item.kind} ${item.type}`) && (item.savedPath || item.result) && item.status !== "failed") seen.pictures.push(item);
    if (/usage_limit|rate_limit/.test(JSON.stringify(body.error?.codex_error_info ?? "")) || body.rate_limits?.rate_limit_reached_type) seen.limit = true;
    const { primary, secondary } = body.rate_limits ?? {};
    if (primary || secondary) seen.quota.push({ primary, secondary });
  }
  return seen;
}
const now = (window) => (typeof window?.used_percent !== "number" ? null : window.resets_at * 1000 < Date.now() ? 0 : Math.round(window.used_percent));
const percent = (window) => (now(window) === null ? "?" : `${now(window)}%`);
const lastQuota = () => sessions().slice(0, 8).map((file) => readSession(file).quota.at(-1)).find(Boolean);
function quotaLine(quota) {
  if (!quota) return "Quota: unknown (no recent Codex session to read).";
  const at = (window) => (now(window) && window.resets_at ? `, back ${new Date(window.resets_at * 1000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}` : "");
  return `Quota, as Codex last reported it: short window ${percent(quota.primary)} used${at(quota.primary)}; week ${percent(quota.secondary)} used${at(quota.secondary)}.`;
}

// The image tool takes a picture by its full path, and fails on a relative one.
const paths = (refs, dir) => (refs.length ? `\n\nThe attached pictures as files, for the image tool: ${refs.map(([file], i) => `image ${i + 1} is ${join(dir, refName(file, i))}`).join("; ")}.` : "");
const refName = (file, i) => `ref-${i + 1}${/^\.\w+$/.test(extname(file)) ? extname(file) : ".png"}`;

/** The folder for temporary things of this worktree. Outside git there is no worktree: then it is in the system's temporary folder. */
function testing() {
  let root = process.cwd();
  while (!existsSync(join(root, ".git")) && dirname(root) !== root) root = dirname(root);
  const home = existsSync(join(root, ".git")) ? join(root, ".context/testing") : join(tmpdir(), "graybox-testing");
  mkdirSync(home, { recursive: true });
  if (!existsSync(join(home, ".gitignore"))) writeFileSync(join(home, ".gitignore"), "*\n");
  return home;
}

/** A new folder that goes when this program ends, also when it fails or is stopped. KEEP_FRAMES=1 keeps it, and says where it is. */
function scratch(name, home = testing()) {
  const dir = mkdtempSync(join(home, `${name}-`));
  process.on("exit", () => (process.env.KEEP_FRAMES ? console.error(`kept: ${dir}`) : rmSync(dir, { recursive: true, force: true, maxRetries: 5 })));
  for (const [signal, code] of [["SIGHUP", 129], ["SIGINT", 130], ["SIGTERM", 143]]) process.once(signal, () => process.exit(code));
  return dir;
}

function ask(piece, refs, text) {
  const dir = realpathSync(scratch("codex-art"));
  const list = ["exec"];
  refs.forEach(([file], i) => {
    const copy = join(dir, refName(file, i));
    copyFileSync(file, copy);
    list.push("-i", copy);
  });
  if (model(piece)) list.push("-m", model(piece));
  // The folder is inside the project, and its AGENTS.md is not for whoever draws one picture.
  list.push("-c", "project_doc_max_bytes=0", "--json", "--skip-git-repo-check", "-s", "workspace-write", "-C", dir, "-");
  const start = Date.now();
  return new Promise((done) => {
    const child = spawn("codex", list, { cwd: dir, stdio: ["pipe", "pipe", "pipe"], timeout: MINUTES * 60_000 });
    process.once("exit", () => child.kill()); // stopped half way, it would go on spending
    let out = "";
    let err = "";
    child.stdout.on("data", (data) => (out += data));
    child.stderr.on("data", (data) => (err += data));
    child.stdin.on("error", () => {});
    child.on("error", (error) => done({ dir, refs, start, out, err: error.code === "ENOENT" ? "missing" : error.message, code: 1 }));
    child.on("close", (code) => done({ dir, refs, start, out, err, code }));
    child.stdin.end(text + paths(refs, dir));
  });
}

// The picture from the tool itself; failing that, any new picture in the folder, which code may have drawn.
function collect({ dir, start, out, err }) {
  const events = out.split("\n").flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } });
  const thread = events.find((event) => event?.thread_id)?.thread_id;
  const files = sessions(start - 5000);
  const file = files.find((f) => thread && f.includes(thread)) ?? files.find((f) => basename(readSession(f).folder) === basename(dir));
  const seen = file ? readSession(file) : null;
  const pictures = [];
  for (const item of seen?.pictures ?? []) {
    if (item.savedPath && existsSync(item.savedPath)) pictures.push(readFileSync(item.savedPath));
    else if (item.result) pictures.push(Buffer.from(item.result, "base64"));
  }
  if (!pictures.length && safe(thread)) {
    const saved = join(codexHome, "generated_images", thread);
    if (existsSync(saved)) for (const name of readdirSync(saved).sort()) if (/\.(png|jpe?g|webp)$/i.test(name)) pictures.push(readFileSync(join(saved, name)));
  }
  const loose = readdirSync(dir).filter((name) => /\.(png|jpe?g|webp)$/i.test(name) && !/^ref-\d+\./.test(name)).map((name) => readFileSync(join(dir, name)));
  // Only Codex's own errors count, never the words of the prompt.
  const errors = [err, ...events.filter((event) => /error|failed/.test(event?.type ?? "")).map((event) => JSON.stringify(event))].join("\n");
  return {
    maker: pictures.length ? "image tool" : !loose.length ? "nothing" : seen?.readable ? "code" : "unknown",
    pictures: pictures.length ? pictures : loose,
    limit: Boolean(seen?.limit) || /usage[_ ]limit|rate[_ ]limit|spend cap|429 too many/i.test(errors),
    quota: seen?.quota.at(-1),
    errors: [errors.trim().slice(-600), events.findLast((event) => event?.item?.type === "agent_message")?.item.text].filter(Boolean).join("\nCodex says: "),
  };
}

// ---- looking at the picture ----
function readPng(data) {
  if (data.toString("latin1", 1, 4) !== "PNG") return null;
  const [width, height] = [data.readUInt32BE(16), data.readUInt32BE(20)];
  const [depth, kind, interlaced] = [data[24], data[25], data[28]];
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[kind];
  if (depth !== 8 || interlaced || !channels) return { width, height };
  const parts = [];
  let colours, clear;
  for (let at = 8; at + 8 < data.length;) {
    const length = data.readUInt32BE(at);
    const type = data.toString("latin1", at + 4, at + 8);
    const chunk = data.subarray(at + 8, at + 8 + length);
    if (type === "IDAT") parts.push(chunk);
    if (type === "PLTE") colours = chunk;
    if (type === "tRNS") clear = chunk;
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const at = y * stride + x;
      const a = x < channels ? 0 : rows[at - channels];
      const b = y ? rows[at - stride] : 0;
      const c = y && x >= channels ? rows[at - stride - channels] : 0;
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      rows[at] = raw[y * (stride + 1) + 1 + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
    }
  }
  const pixel = (x, y) => {
    const at = (y * width + x) * channels;
    const v = rows[at];
    if (kind === 3) return [colours[v * 3], colours[v * 3 + 1], colours[v * 3 + 2], clear?.[v] ?? 255];
    if (kind === 0 || kind === 4) return [v, v, v, kind === 4 ? rows[at + 1] : 255];
    return [v, rows[at + 1], rows[at + 2], kind === 6 ? rows[at + 3] : 255];
  };
  return { width, height, pixel };
}

function look(piece, data) {
  let png;
  try { png = readPng(data); } catch { png = null; }
  if (!png) return ["not a PNG this script can read: check it by eye"];
  const { width, height, pixel } = png;
  const faults = [];
  const whole = shape(piece);
  if (whole && Math.abs(width / height / (whole[0] / whole[1]) - 1) > 0.04) faults.push(`wrong shape: ${width}x${height} is not ${whole[0]}:${whole[1]}`);
  if (whole && (width < whole[0] || height < whole[1])) faults.push(`too small: ${width}x${height}, the game shows ${whole.join("x")}`);
  const back = piece.background ?? "scene";
  if (back === "scene") return faults;
  if (!pixel) return [...faults, "background not checked: this kind of PNG is not read here"];
  const flat = back === "transparent" ? null : back.match(/^#(..)(..)(..)$/)?.slice(1).map((hex) => parseInt(hex, 16));
  if (flat === undefined) return [...faults, `background not checked: "${back}" is not transparent, scene or #rrggbb`];
  const empty = (x, y) => {
    const [r, g, b, a] = pixel(x, y);
    return flat ? Math.max(Math.abs(r - flat[0]), Math.abs(g - flat[1]), Math.abs(b - flat[2])) < 48 : a < 16;
  };
  // How much of a line of pixels is drawing and not background.
  const drawn = (x0, y0, x1, y1) => {
    let [count, all] = [0, 0];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++, all++) if (!empty(x, y)) count++;
    return count / all;
  };
  const edges = (x0, y0, x1, y1) => Math.max(drawn(x0, y0, x1, y0), drawn(x0, y1, x1, y1), drawn(x0, y0, x0, y1), drawn(x1, y0, x1, y1));
  const corners = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]].filter(([x, y]) => empty(x, y));
  if (corners.length < 2) return [...faults, flat ? `the background is not flat ${back}` : "the background is not transparent"];
  const [cols, rows] = pair(piece.frames) ?? [1, 1];
  const [blank, touching] = [[], []];
  for (let i = 0; i < cols * rows; i++) {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    const box = [Math.round((col * width) / cols), Math.round((row * height) / rows), Math.round(((col + 1) * width) / cols) - 1, Math.round(((row + 1) * height) / rows) - 1];
    if (drawn(...box) < 0.005) blank.push(i + 1);
    else if (edges(...box) > 0.02) touching.push(i + 1);
  }
  const missing = blank.filter((cell) => !piece.empty?.includes(cell));
  if (missing.length) faults.push(`blank cell ${missing.join(", ")}`);
  if (touching.length) faults.push(`the drawing touches the edge of cell ${touching.join(", ")}`);
  return faults;
}

// ---- the log ----
const HEAD = "# Art log\n\nWritten by draw.mjs: every call to Codex, what it gave and why it was made. Lessons go in design/lessons.md.\n\n| when | what | piece | result | model | short window | week | notes |\n|---|---|---|---|---|---|---|---|\n";
const cell = (text) => String(text ?? "").replace(/\s+/g, " ").replace(/[|<>`]/g, (c) => `&#${c.charCodeAt(0)};`).trim();
function log(...cells) {
  mkdirSync(join(game, "design"), { recursive: true });
  if (!existsSync(logFile)) writeFileSync(logFile, HEAD);
  appendFileSync(logFile, `| ${[new Date().toISOString().slice(0, 16).replace("T", " "), ...cells].map(cell).join(" | ")} |\n`);
}

function stop(message, code) {
  const rest = left();
  console.error(`draw: ${message}${rest.length ? `\nStill to draw, most valuable first: ${rest.join(" ")}\nKeep their stand-ins in the game and carry on with what needs no Codex.` : ""}`);
  process.exit(code);
}

async function draw(id) {
  const piece = find(id);
  const no = refusals(piece);
  const refs = references(piece);
  const text = prompt(piece, refs);
  if (flags["dry-run"]) {
    console.log(`--- ${id} · ${model(piece) ?? "Codex's default model"} · ${refs.length ? refs.map(([file], i) => `image ${i + 1}: ${file.slice(game.length + 1)}`).join(", ") : "no references"}\n${text}${paths(refs, "<temporary folder>")}\n---`);
    console.log(no.length ? `Not yet: ${no.join("; ")}` : "Ready to draw. Nothing was spent.");
    return 0;
  }
  if (no.length && !flags.because) die(`"${id}" was not drawn:\n  - ${no.join("\n  - ")}\nIf the game has a good reason, go ahead with --because "the reason".`);
  if (!piece.draw) die(`"${id}" has nothing to draw: write "draw" in the plan, or add --text "…"`);
  const before = lastQuota();
  estimate();
  console.log(`${quotaLine(before)}\nDrawing ${id}…`);
  const answer = await ask(piece, refs, text);
  if (answer.err === "missing") die("Codex CLI is not installed: use another image tool, a pack, Blender or code, and say which");
  const got = collect(answer);
  const reasons = [flags.fault && `fault: ${flags.fault}`, no.length && `drawn anyway because ${flags.because} (${no.join("; ")})`];
  const windows = (after) => ["primary", "secondary"].map((key) => `${percent(before?.[key])} → ${percent(after?.[key])}`);
  const record = (what, result, notes) => log(what, id, result, model(piece) ?? "default", ...windows(got.quota), [...reasons, ...notes].filter(Boolean).join("; "));

  let faults = [];
  if (got.pictures.length) {
    mkdirSync(takesDir, { recursive: true });
    const byCode = got.maker === "code";
    // Drawn with code: kept, but it is not a take, so nothing is edited from it.
    let n = (takes(id).at(-1) ?? 0) + 1;
    const file = (extra = "") => join(takesDir, `${id}-${n}${byCode ? ".by-code" : ""}${extra}.png`);
    while (existsSync(file())) n++;
    writeFileSync(file(), got.pictures.at(-1), { flag: "wx" });
    writeFileSync(join(takesDir, `${id}-${n}.txt`), text);
    got.pictures.slice(0, -1).forEach((data, i) => writeFileSync(file(`.other-${i + 1}`), data));
    faults = look(piece, got.pictures.at(-1));
    if (got.pictures.length > 1) faults.push(`${got.pictures.length} pictures in one call, the last one is the take`);
    if (got.maker === "unknown") faults.push("could not tell whether the image tool drew it: look closely");
    record("draw", byCode ? "drawn with code" : `take ${n}`, faults);
    console.log(`${id}: ${file().slice(game.length + 1)} (${byCode ? "drawn with code" : got.maker})`);
    if (byCode) stop(`Codex built "${id}" with code and not with its image tool, so it is not a take. Read the picture's words again (--dry-run) before you repeat it.`, 2);
  } else {
    record(got.limit ? "quota" : "draw", got.limit ? "no quota" : "no picture", []);
  }
  if (faults.length) console.log(`Look at this before anything else, and try to mend it with code first:\n  - ${faults.join("\n  - ")}`);
  if (got.quota) console.log(quotaLine(got.quota));
  if (got.limit) stop("Codex has no quota left. Nothing else was asked.", 3);
  if (!got.pictures.length) stop(`Codex gave no picture for "${id}" (exit ${answer.code}). It left ${readdirSync(answer.dir).filter((name) => !/^ref-\d+\./.test(name)).join(", ") || "no files"} (KEEP_FRAMES=1 keeps its folder)\n${got.errors}`, 2);
  return 0;
}

// ---- the commands ----
const row = (piece) => {
  const have = takes(piece.id);
  return `  ${piece.id.padEnd(18)} ${(pair(piece.size)?.join("x") ?? "no size").padEnd(9)} ${(pair(piece.frames)?.join("x") ?? "1").padEnd(5)} ${(piece.family ?? "-").padEnd(12)} ${have.length ? `take ${have.at(-1)}` : "to draw"}`;
};
if (command === "plan") {
  for (const maker of [...new Set(plan.pieces.map((p) => p.maker ?? "nobody"))]) {
    const mine = plan.pieces.filter((p) => (p.maker ?? "nobody") === maker);
    console.log(`${maker}: ${maker === "codex" ? "" : mine.map((p) => p.id).join(", ")}`);
    if (maker === "codex") for (const piece of mine) console.log(row(piece));
  }
  estimate();
  for (const change of plan.changes ?? []) console.log(`Changed: ${typeof change === "string" ? change : JSON.stringify(change)}`);
  const open = [];
  if (!sizesSeen() && plan.pieces.some((p) => isCodex(p) && p.role === "game")) open.push(`  ${UNSEEN}. Until then only the style picture can be drawn`);
  for (const piece of plan.pieces.filter((p) => isCodex(p) && !takes(p.id).length)) {
    // The sample's turn comes by itself; it is not something to put right in the plan.
    const no = refusals({ ...piece, planned: true }).filter((why) => why !== UNSEEN && !why.startsWith("its family has no approved"));
    if (!piece.why) no.push('say in "why" what code, a free pack or Blender cannot give here');
    if (!piece.for) no.push('say in "for" what the player uses it for');
    if (no.length) open.push(`  ${piece.id}: ${no.join("; ")}`);
  }
  for (const [name, group] of Object.entries(plan.families ?? {})) if (!plan.pieces.some((p) => p.id === group.sample)) open.push(`  family ${name}: its sample "${group.sample}" is not a piece of the plan`);
  console.log(open.length ? `Not ready yet:\n${open.join("\n")}` : "The plan is ready. First one sample of each family.");
} else if (command === "draw") {
  if (!names.length) die("draw which piece? node dev/draw.mjs draw <id>");
  names.forEach(find);
  if (flags.fault && names.length > 1) die("a fault belongs to one piece: repeat them one at a time");
  let result = 0;
  for (const id of names) result = Math.max(result, await draw(id));
  process.exitCode = result;
} else if (command === "approve") {
  const [name] = names;
  if (!name || !Object.hasOwn(plan.families ?? {}, name)) die(`the plan has no family ${JSON.stringify(name ?? "")}`);
  const group = plan.families[name];
  const have = takes(group.sample);
  const take = Number(flags.take ?? have.at(-1));
  if (!have.includes(take)) die(`the sample "${group.sample}" has no take ${flags.take ?? "yet"}: draw it first`);
  if (!flags.shot || !existsSync(join(game, flags.shot))) die("a sample is approved in the running game: add --shot <a screenshot of it at its real size>, inside the game's folder");
  group.approved = { take, shot: flags.shot };
  writeFileSync(planFile, `${JSON.stringify(plan, null, 2)}\n`);
  log("approve", group.sample, `take ${take}`, "", "", "", `sample of ${name}, seen in ${flags.shot}`);
  console.log(`Family ${name}: take ${take} of "${group.sample}" is the sample. The rest of the family can be drawn.`);
} else if (command === "status") {
  for (const piece of plan.pieces.filter(isCodex)) console.log(row(piece));
  estimate();
  console.log(quotaLine(lastQuota()));
  const rest = left();
  console.log(rest.length ? `Still to draw, most valuable first: ${rest.join(" ")}` : "Nothing left to draw.");
} else {
  die("use: plan · draw <id…> [--dry-run] [--fault …] [--because …] · approve <family> --shot <png> · status");
}
