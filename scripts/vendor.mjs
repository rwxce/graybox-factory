// Other people's skills, copied unchanged and pinned in vendor.json.
//   node scripts/vendor.mjs check                     nobody edited a copy, and the index is up to date (offline)
//   node scripts/vendor.mjs update [--report out.md]  fetch what changed and describe it for a person to review
// Nothing from another repo is ever run here: files are only read, compared and copied.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";

const root = join(import.meta.dirname, "..");
const manifest = join(root, "vendor.json");
const vendor = JSON.parse(readFileSync(manifest, "utf8"));
const INDEX = join(root, "skills/game-library/INDEX.md");
const OURS = join(dirname(INDEX), "ours"); // our own gotchas, one file per guide, next to the copies and never inside them
const TEXT = new Set([".md", ".txt", ".json", ".yaml", ".yml", ".toml", ".html", ".css", ""]);
const CODE = new Set([".py", ".js", ".mjs", ".ts", ".go", ".gd", ".lua", ".luau", ".cs", ".rs", ".glsl", ".gdshader"]);
const RISKY = [
  [/(curl|wget)[^\n|]*\|\s*(sudo\s+)?(ba|z)?sh/i, "downloads and runs a script"],
  [/base64\s+(-d|--decode)|atob\(|b64decode/i, "decodes hidden text"],
  [/\brm\s+-rf?\s+[~/$]/, "deletes outside the project"],
  [/\b(ignore|disregard|forget)\b.{0,30}\b(previous|prior|above|all)\b.{0,20}\binstructions?/i, "tries to override the agent's instructions"],
  [/do not (tell|inform|mention|show)\b.{0,30}\buser/i, "asks to hide something from the user"],
  [/\.ssh\/|\.aws\/|id_rsa|\.env\b.{0,40}(send|post|upload)/i, "touches private files"],
  [/[\u200b-\u200f\u202a-\u202e\u2060-\u2069]|[\u{e0000}-\u{e007f}]/u, "has invisible characters"],
];

const files = (dir, base = "") => readdirSync(join(dir, base), { withFileTypes: true }).flatMap((e) => {
  const path = base ? `${base}/${e.name}` : e.name;
  return e.isDirectory() ? files(dir, path) : [path];
}).sort();
const tree = (dir) => new Map(existsSync(dir) ? files(dir).map((f) => [f, readFileSync(join(dir, f))]) : []);
const digest = (contents) => {
  const hash = createHash("sha256");
  for (const [path, data] of contents) hash.update(`${path}\0${data.length}\0`).update(data);
  return hash.digest("hex");
};

function describe(text) {
  const head = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const block = head.match(/^description:\s*[>|]?[+-]?\s*\n?([\s\S]*?)(?=\n[a-zA-Z_-]+:|$(?![\s\S]))/m)?.[1] ?? "";
  const line = block.replace(/\s+/g, " ").trim().replace(/^(["'])([\s\S]*)\1$/, "$2");
  const first = line.match(/^.{20,}?\.(?=\s|$)/)?.[0] ?? line;
  return { name: head.match(/^name:\s*["']?([\w-]+)/m)?.[1], text: first.length > 220 ? `${first.slice(0, 217)}...` : first };
}

function index() {
  let out = "# Index\n\nWritten by `scripts/vendor.mjs`. Open only the `SKILL.md` you need.\n";
  let total = 0;
  const ours = new Set(existsSync(OURS) ? files(OURS) : []);
  for (const source of vendor.copied) {
    const groups = new Map();
    for (const path of files(join(root, source.to)).filter((f) => f.endsWith("/SKILL.md") && f.startsWith("skills/"))) {
      const group = path.split("/").length > 3 ? path.split("/")[1] : source.name;
      const { name, text } = describe(readFileSync(join(root, source.to, path), "utf8"));
      if (!name || !text) throw new Error(`${source.to}/${path} has no name or description`);
      groups.set(group, [...(groups.get(group) ?? []), `- [${name}](${source.name}/${path}): ${text}${ours.delete(`${name}.md`) ? ` **Read also [our gotchas](ours/${name}.md).**` : ""}`]);
      total += 1;
    }
    for (const [group, lines] of groups) out += `\n## ${group}\n\n${lines.join("\n")}\n`;
  }
  if (ours.size) throw new Error(`skills/game-library/ours/${[...ours][0]} is named after no guide: was the guide renamed or removed?`);
  return { out, total };
}

const HOST = process.env.VENDOR_HOST ?? "https://github.com"; // the tests use a folder
const git = (...args) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", ...args], { encoding: "utf8", env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_LFS_SKIP_SMUDGE: "1" } }).trim();
const remote = (repo, what) => git("ls-remote", ...(what === "tags" ? ["--tags", "--refs"] : []), `${HOST}/${repo}.git`, ...(what === "tags" ? [] : [what]));

function update(source, report) {
  const commit = remote(source.repo, "HEAD").split("\t")[0];
  if (commit === source.commit) return false;
  const tmp = mkdtempSync(join(tmpdir(), "vendor-"));
  try {
    git("clone", "--quiet", "--depth", "1", `${HOST}/${source.repo}.git`, join(tmp, "repo"));
    const got = git("-C", join(tmp, "repo"), "rev-parse", "HEAD");
    const next = join(tmp, "next");
    for (const path of source.paths) {
      if (!existsSync(join(tmp, "repo", path))) throw new Error(`${source.repo}: ${path} is gone`);
      mkdirSync(dirname(join(next, path)), { recursive: true });
      cpSync(join(tmp, "repo", path), join(next, path), { recursive: true, verbatimSymlinks: true });
    }
    for (const path of files(next)) {
      if (!lstatSync(join(next, path)).isFile()) throw new Error(`${source.repo}: ${path} is not a plain file`);
    }
    const old = tree(join(root, source.to));
    const now = tree(next);
    const link = `https://github.com/${source.repo}`;
    report.push(`## ${source.repo}`, "", source.commit ? `[${source.commit.slice(0, 7)} → ${got.slice(0, 7)}](${link}/compare/${source.commit}...${got})` : `[${got.slice(0, 7)}](${link}/tree/${got})`, "");
    if (old.size && !old.get("LICENSE")?.equals(now.get("LICENSE"))) {
      report.push("**The licence changed. Nothing was copied.** Read the new one first; if it is fine, update `LICENSE` by hand and run this again.", "");
      return true;
    }
    const added = [...now.keys()].filter((f) => !old.has(f));
    const removed = [...old.keys()].filter((f) => !now.has(f));
    const changed = [...now.keys()].filter((f) => old.has(f) && !old.get(f).equals(now.get(f)));
    const skill = (f) => f.match(/^(.*?)\/(SKILL\.md)$/)?.[1];
    const list = (title, items) => items.length && report.push(`**${title}** (${items.length})`, "", ...items.slice(0, 40).map((i) => `- ${i}`), ...(items.length > 40 ? [`- … and ${items.length - 40} more`] : []), "");
    report.push(`${added.length} files added, ${changed.length} changed, ${removed.length} removed.`, "");
    if (old.size) {
      list("New skills", added.map(skill).filter(Boolean));
      list("Removed skills", removed.map(skill).filter(Boolean));
      list("Programs to read before merging", [...added, ...changed].filter((f) => !TEXT.has(extname(f))).map((f) => `\`${f}\`${CODE.has(extname(f)) ? "" : " (unusual type)"}`));
    }
    const warnings = [];
    const hosts = (contents) => new Set([...contents].flatMap(([f, d]) => (TEXT.has(extname(f)) || CODE.has(extname(f)) ? [...d.toString("utf8").matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]+)/gi)].map((m) => m[1].toLowerCase()) : [])));
    for (const f of [...added, ...changed]) {
      if (now.get(f).length > 500_000) warnings.push(`\`${f}\` is ${Math.round(now.get(f).length / 1000)} KB`);
      const before = new Set((old.get(f)?.toString("utf8") ?? "").split("\n"));
      now.get(f).toString("utf8").split("\n").forEach((line, i) => {
        if (before.has(line)) return;
        for (const [pattern, meaning] of RISKY) if (pattern.test(line)) warnings.push(`\`${f}:${i + 1}\` ${meaning}`);
      });
    }
    list("Look at these lines", warnings);
    if (old.size) {
      const known = hosts(old);
      list("Links to sites not seen before", [...hosts(now)].filter((h) => !known.has(h)).map((h) => `\`${h}\``));
    }
    rmSync(join(root, source.to), { recursive: true, force: true });
    cpSync(next, join(root, source.to), { recursive: true });
    Object.assign(source, { commit: got, digest: digest(now) });
    return true;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

// Repos we learn from but do not copy: the newest version tag, or the last commit if they have no tags.
function look(source) {
  const tags = remote(source.repo, "tags").split("\n").map((l) => l.split("refs/tags/")[1]).filter((t) => /^v?\d+(\.\d+)+$/.test(t ?? ""));
  return tags.sort((a, b) => a.replace("v", "").localeCompare(b.replace("v", ""), "en", { numeric: true })).at(-1) ?? remote(source.repo, "HEAD").slice(0, 7);
}

const [command, flag, reportPath] = process.argv.slice(2);
if (command === "check") {
  const problems = vendor.copied.flatMap((s) => [
    digest(tree(join(root, s.to))) !== s.digest && `${s.to} is not what ${s.repo} published at ${s.commit.slice(0, 7)}. Put our changes in our own skills, not in the copy.`,
    !existsSync(join(root, s.to, "LICENSE")) && `${s.to} has no LICENSE`,
  ].filter(Boolean));
  const { out, total } = index();
  if (!existsSync(INDEX) || readFileSync(INDEX, "utf8") !== out) problems.push("skills/game-library/INDEX.md is out of date: node scripts/vendor.mjs index");
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`game library: ${total} skills, unchanged since they were copied`);
} else if (command === "index") {
  writeFileSync(INDEX, index().out);
} else if (command === "update") {
  const report = [];
  const changed = vendor.copied.map((s) => update(s, report)).some(Boolean);
  const news = [];
  for (const s of vendor.watched) {
    const now = look(s);
    if (now === s.seen) continue;
    if (s.seen) news.push(`- [${s.repo}](https://github.com/${s.repo}) ${s.seen} → ${now}. We use its idea of ${s.for}.`);
    s.seen = now;
  }
  if (news.length) report.push("## Ideas to look at", "", "Not copied, so nothing to review here. Worth a look if something improved:", "", ...news, "");
  if (changed) writeFileSync(INDEX, index().out);
  writeFileSync(manifest, `${JSON.stringify(vendor, null, 2).replace(/\[\n\s+("[^{\]]*")\n\s+\]/g, (_, items) => `[${items.replace(/\n\s+/g, " ")}]`)}\n`);
  if (flag === "--report" && reportPath) writeFileSync(reportPath, report.join("\n"));
  console.log(report.join("\n") || "Everything is up to date.");
} else {
  console.error("node scripts/vendor.mjs check | index | update [--report out.md]");
  process.exit(1);
}
