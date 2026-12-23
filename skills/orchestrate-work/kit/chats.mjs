#!/usr/bin/env node
// Every Claude Code chat of some folders, whole and readable: the ones with the person, the workers' and their subagents'.
//   node chats.mjs --out <folder> <worktree> [<worktree>…] [--since 2026-12-23]
// Writes one text per chat and index.md. Reads and writes on this computer only; the texts are private, keep them out of git.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" }, since: { type: "string", default: "" } } });
if (!values.out || !positionals.length) {
  console.error("node chats.mjs --out <folder> <worktree> [<worktree>…] [--since 2026-12-23]");
  process.exit(1);
}
const projects = join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects");
const hide = (s) => s.replace(/\b(sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA\w{16}|xox[abp]-[\w-]{10,}|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+)/g, "[secret]");
// The start and the end: an error usually says what it is in one of them.
const cut = (s, most) => (s.length <= most ? s : `${s.slice(0, most * 0.6)}\n… ${Math.round(s.length - most)} characters left out …\n${s.slice(-most * 0.4)}`);
const clock = (t) => (t ? t.slice(0, 19).replace("T", " ") : "");
const plain = (content) => (typeof content === "string" ? content : (content ?? []).map((b) => (b.type === "text" ? b.text : b.type === "image" ? "[picture]" : "")).join("\n"))
  .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();

function read(file, seen) {
  const chat = { text: [], first: "", last: "", person: 0, tools: 0, failed: 0, stopped: 0, compacted: 0, broken: 0, slow: [], again: new Map() };
  const open = new Map();
  const put = (at, who, text) => chat.text.push(`## ${clock(at)} · ${who}\n\n${hide(text)}\n`);
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line) continue;
    let d;
    try { d = JSON.parse(line); } catch { chat.broken++; continue; }
    const waiting = d.type === "attachment" && d.attachment?.type === "queued_command";
    if (!["user", "assistant", "system"].includes(d.type) && !waiting) continue;
    if (d.uuid && seen.has(d.uuid)) continue; // a chat that was carried on repeats its first messages
    if (d.uuid) seen.add(d.uuid);
    const at = d.timestamp ?? "";
    if (at.slice(0, values.since.length) < values.since) continue;
    if (at) { chat.first ||= at; chat.last = at; }
    if (d.subtype === "compact_boundary") { chat.compacted++; put(at, "COMPACTED", "From here the agent works from a summary."); continue; }
    if (d.type === "system" || d.isMeta) continue;

    const content = waiting ? d.attachment.prompt : d.message?.content;
    if (d.type === "assistant") {
      const said = plain(content);
      if (said) put(at, "agent", said);
      for (const b of Array.isArray(content) ? content : []) {
        if (b.type !== "tool_use") continue;
        chat.tools++;
        const what = b.input?.command ?? b.input?.file_path ?? JSON.stringify(b.input ?? {});
        open.set(b.id, { at, name: b.name, what });
        put(at, b.name, cut(what, 1500));
      }
      continue;
    }
    for (const b of Array.isArray(content) ? content : []) {
      if (b.type !== "tool_result") continue;
      const call = open.get(b.tool_use_id) ?? { name: "tool", what: "" };
      const seconds = call.at ? (Date.parse(at) - Date.parse(call.at)) / 1000 : 0;
      if (seconds >= 60 && call.name !== "Read") chat.slow.push([seconds, call]);
      if (b.is_error) {
        chat.failed++;
        chat.again.set(call.what, (chat.again.get(call.what) ?? 0) + 1);
      }
      put(at, `${b.is_error ? "FAILED" : "result"} · ${call.name}${seconds >= 60 ? ` · ${Math.round(seconds)} s` : ""}`, cut(plain(b.content), b.is_error ? 3000 : 700));
    }
    const said = plain(content);
    if (!said) continue;
    if (said.startsWith("[Request interrupted")) { chat.stopped++; put(at, "STOPPED", said); }
    else if (d.isCompactSummary || said.startsWith("This session is being continued")) put(at, "summary", said);
    else if (/^<task-notification>|^\[SYSTEM NOTIFICATION|^─+ From:/.test(said)) put(at, "mail", said);
    else if (d.isSidechain) put(at, "brief", said);
    else { chat.person++; put(at, "PERSON, or the agent that started this chat", said); }
  }
  return chat;
}

mkdirSync(values.out, { recursive: true });
const rows = [], notes = [], missing = [];
for (const given of positionals) {
  const folder = resolve(given), chats = join(projects, folder.replace(/[^a-zA-Z0-9]/g, "-"));
  if (!existsSync(chats)) { missing.push(folder); continue; }
  const seen = new Set();
  for (const main of readdirSync(chats).filter((f) => f.endsWith(".jsonl")).sort()) {
    const id = main.slice(0, -6), helpers = join(chats, id, "subagents");
    const files = [[join(chats, main), "main", ""]];
    if (existsSync(helpers)) for (const f of readdirSync(helpers, { recursive: true }).filter((f) => /agent-[^/\\]*\.jsonl$/.test(f)).sort()) {
      const meta = join(helpers, f.replace(/\.jsonl$/, ".meta.json"));
      let about = "";
      try { about = JSON.parse(readFileSync(meta, "utf8")).description ?? ""; } catch { /* older chats have none */ }
      files.push([join(helpers, f), basename(f, ".jsonl"), about]);
    }
    for (const [file, name, about] of files) {
      const c = read(file, seen);
      if (!c.text.length) continue;
      const out = `${basename(folder)}-${id.slice(0, 8)}-${name}.md`, text = c.text.join("\n");
      writeFileSync(join(values.out, out), text, { mode: 0o600 });
      rows.push({ out, about, size: text.length, c });
      for (const [what, times] of c.again) if (times > 1) notes.push(`- ${out}: failed ${times} times: \`${hide(what).replace(/\s+/g, " ").slice(0, 160)}\``);
      for (const [s, call] of c.slow.sort((a, b) => b[0] - a[0]).slice(0, 3)) notes.push(`- ${out}: ${Math.round(s)} s: ${call.name} \`${hide(call.what).replace(/\s+/g, " ").slice(0, 160)}\``);
      if (c.broken) notes.push(`- ${out}: ${c.broken} lines could not be read`);
    }
  }
}
const cell = (s) => String(s).replace(/\|/g, "/").replace(/\s+/g, " ");
writeFileSync(join(values.out, "index.md"), `# Chats

| text | about | thousands of characters | from | to | messages in | tools | failed | stopped | compacted | read by |
|---|---|---|---|---|---|---|---|---|---|---|
${rows.map(({ out, about, size, c }) => `| ${out} | ${cell(about)} | ${Math.ceil(size / 1000)} | ${clock(c.first)} | ${clock(c.last)} | ${c.person} | ${c.tools} | ${c.failed} | ${c.stopped} | ${c.compacted} | |`).join("\n")}

Times are UTC.

## Look here first

${notes.join("\n") || "Nothing failed twice and nothing took over a minute."}
${missing.length ? `\n## No Claude Code chats found\n\n${missing.map((m) => `- ${m}`).join("\n")}\n` : ""}`, { mode: 0o600 });
console.log(`${rows.length} chats, ${Math.ceil(rows.reduce((n, r) => n + r.size, 0) / 1000)} thousand characters: ${join(values.out, "index.md")}`);
for (const m of missing) console.error(`no chats for ${m}`);
if (!rows.length || missing.length) process.exitCode = 1;
