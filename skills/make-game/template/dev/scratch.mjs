// Where the tools leave what they need only for a while: .context/testing/ of this worktree, never in git and never loose in /tmp.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** The folder for temporary things of this worktree. Outside git there is no worktree: then it is in the system's temporary folder. */
export function testing() {
  let root = process.cwd();
  while (!existsSync(join(root, ".git")) && dirname(root) !== root) root = dirname(root);
  const home = existsSync(join(root, ".git")) ? join(root, ".context/testing") : join(tmpdir(), "graybox-testing");
  mkdirSync(home, { recursive: true });
  if (!existsSync(join(home, ".gitignore"))) writeFileSync(join(home, ".gitignore"), "*\n");
  return home;
}

/** A new folder that goes when this program ends, also when it fails or is stopped. KEEP_FRAMES=1 keeps it, and says where it is. */
export function scratch(name, home = testing()) {
  const dir = mkdtempSync(join(home, `${name}-`));
  process.on("exit", () => (process.env.KEEP_FRAMES ? console.error(`kept: ${dir}`) : rmSync(dir, { recursive: true, force: true, maxRetries: 5 })));
  for (const [signal, code] of [["SIGHUP", 129], ["SIGINT", 130], ["SIGTERM", 143]]) process.once(signal, () => process.exit(code));
  return dir;
}
