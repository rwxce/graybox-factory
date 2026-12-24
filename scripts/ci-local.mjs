// The checks of a pull request, on this computer instead of GitHub's: `pnpm ci:local` in its worktree, committed and pushed.
// The result stays on the commit as the status "ci-local". `--merge` merges the pull request if everything passed.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const CONTEXT = "ci-local", LOCK = join(homedir(), ".cache", "graybox-factory-ci-local.lock");

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const holder = (file) => { try { return Number(readFileSync(file, "utf8")); } catch { return 0; } };
/** One at a time on this computer: two at once make each other's slow tests fail. A lock whose owner has died is taken away. */
export function tryLock(file, pid = process.pid) {
  mkdirSync(dirname(file), { recursive: true });
  const mine = `${file}.${pid}`;
  writeFileSync(mine, String(pid)); // linked when already written, so nobody ever reads an empty lock
  try {
    for (let i = 0; i < 2; i++) {
      try { linkSync(mine, file); return true; } catch (e) { if (e.code !== "EEXIST") throw e; }
      const who = holder(file);
      if (who && alive(who)) return false;
      if (holder(file) === who) rmSync(file, { force: true });
    }
    return false;
  } finally { rmSync(mine, { force: true }); }
}
export const unlock = (file, pid = process.pid) => { if (holder(file) === pid) rmSync(file, { force: true }); };

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
const status = (sha, state, description) => execFileSync("gh", ["api", "--method", "POST", `repos/{owner}/{repo}/statuses/${sha}`, "-f", `state=${state}`, "-f", `context=${CONTEXT}`, "-f", `description=${description}`, "--silent"], { stdio: ["ignore", "ignore", "inherit"] });
/** A pull request of yours with nobody assigned is yours to look after. Never worth stopping the checks for. */
function assign() {
  const gh = (...a) => execFileSync("gh", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    const { number, author, assignees } = JSON.parse(gh("pr", "view", "--json", "number,author,assignees")), me = gh("api", "user", "--jq", ".login");
    if (author.login === me && !assignees.length) { gh("api", "--method", "POST", `repos/{owner}/{repo}/issues/${number}/assignees`, "-f", `assignees[]=${me}`); console.log(`#${number} assigned to ${me}`); }
  } catch { console.log("No pull request to assign yet"); }
}
const stop = (text) => { console.error(text); return 2; };

async function main() {
  if (git("status", "--porcelain")) return stop("Commit first: the result belongs to a commit, and there are uncommitted changes.");
  for (let told = false; !tryLock(LOCK); told = true) { if (!told) console.log("Another local CI is running; waiting for its turn…"); await sleep(5000); }
  let child, sha, state = "error"; const from = Date.now();
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child?.kill(s)); // the mark must not stay "pending"
  try {
    // Looked at after the wait: main may have moved while another one was running.
    git("fetch", "--quiet", "origin"); sha = git("rev-parse", "HEAD");
    if (!git("branch", "--remotes", "--contains", sha)) { sha = null; return stop("Push first: GitHub can only mark a commit it has."); }
    if (spawnSync("git", ["merge-base", "--is-ancestor", "origin/main", "HEAD"]).status !== 0) { sha = null; return stop("Merge origin/main into the branch first: nothing is checked again after the merge."); }
    status(sha, "pending", "Running on a developer machine");
    assign();
    if (spawnSync("pnpm", ["install", "--frozen-lockfile", "--prefer-offline"], { stdio: "inherit" }).status !== 0) state = "failure";
    else {
      const code = await new Promise((ok) => { child = spawn(process.execPath, [join(import.meta.dirname, "ci.mjs"), "--changed"], { stdio: "inherit" }); child.on("close", ok); });
      if (git("rev-parse", "HEAD") !== sha || git("status", "--porcelain")) console.error("The code changed while the checks were running, so this result does not count.");
      else if (code !== null) state = code === 0 ? "success" : "failure";
    }
  } finally {
    unlock(LOCK);
    if (sha) status(sha, state, `${state} in ${Math.ceil((Date.now() - from) / 60_000)} min on a developer machine`);
  }
  console.log(`${CONTEXT}: ${state}`);
  if (state !== "success") return 1;
  // Only the commit that was checked: a later push is not merged with this result.
  if (process.argv.includes("--merge")) return spawnSync("gh", ["pr", "merge", "--merge", "--match-head-commit", sha], { stdio: "inherit" }).status ?? 1;
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main());
