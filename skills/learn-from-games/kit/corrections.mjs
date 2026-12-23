// What the person wrote in the Claude Code chats of a folder, in order, to look for corrections.
//   node corrections.mjs [project folder]      Reads this computer only; sends nothing.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const folder = resolve(process.argv[2] ?? ".");
const chats = join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude"), "projects", folder.replace(/[^a-zA-Z0-9]/g, "-"));
if (!existsSync(chats)) {
  console.error(`no chats for ${folder}`);
  process.exit(1);
}
const said = new Map(); // a chat that was carried on repeats its first messages
for (const file of readdirSync(chats).filter((f) => f.endsWith(".jsonl"))) {
  for (const line of readFileSync(join(chats, file), "utf8").split("\n")) {
    let d;
    try { d = JSON.parse(line); } catch { continue; }
    if (d.isMeta || d.isSidechain || d.isCompactSummary) continue;
    // Written while the agent was busy: kept as an attachment.
    const content = d.type === "user" ? d.message?.content : d.attachment?.type === "queued_command" ? d.attachment.prompt : null;
    if (!content) continue;
    const text = (typeof content === "string" ? content : content.map((b) => (b.type === "text" ? b.text : b.type === "image" ? "[picture]" : "")).join(" "))
      .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();
    if (!text || /<task-notification>|^\[SYSTEM NOTIFICATION|^This session is being continued/.test(text)) continue;
    said.set(`${d.timestamp?.slice(0, 16)} ${text}`, `${d.timestamp?.slice(0, 16).replace("T", " ")}  ${text}`);
  }
}
console.log([...said.keys()].sort().map((k) => said.get(k)).join("\n\n"));
