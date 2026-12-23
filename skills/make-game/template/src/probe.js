// What this device really sends, written on the screen. Open the game with ?probe, play, and take a screenshot.
// For bugs that happen on the player's device and not on ours (the fix-reported-bug skill). It only shows; it sends nothing anywhere.
const box = document.createElement("pre");
box.id = "probe";
box.style.cssText = "position:fixed;top:0;left:50%;translate:-50% 0;z-index:99999;margin:0;padding:6px 8px;max-width:96vw;overflow:hidden;font:11px/1.35 ui-monospace,monospace;color:#0f0;background:rgba(0,0,0,.78);pointer-events:none;white-space:pre-wrap";
document.body.append(box);

const KEEP = 6; // fixed: how many events fit on a phone next to the game
const last = [];
const notes = new Set();
const errors = [];
let still = 0;

function log(e) {
  const line = `${e.type} ${e.pointerType ?? ""} id=${e.pointerId ?? "-"} at ${Math.round(e.clientX)},${Math.round(e.clientY)} moved ${e.movementX ?? "-"},${e.movementY ?? "-"}`;
  if (e.type === "pointermove" && last.at(-1)?.startsWith("pointermove")) last.pop();
  last.push(line);
  if (last.length > KEEP) last.shift();
  if (e.pointerType === "touch" && Math.sign(e.pointerId) === -1) notes.add("finger ids are below zero");
  if (e.pointerType !== "mouse" || e.type !== "pointermove") return;
  still = e.movementX || e.movementY ? 0 : still + 1;
  if (still > 20) notes.add("the mouse sends positions but no movement (remote desktop?)");
}
for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) addEventListener(type, log, true);
for (const type of ["pointerlockchange", "pointerlockerror"]) document.addEventListener(type, () => { last.push(`${type} ${document.pointerLockElement ? "held" : "free"}`); });
addEventListener("error", (e) => errors.push(e.message));
addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));

const plain = (value) => JSON.stringify(value, (_, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v))?.slice(0, 300);
setInterval(() => {
  box.textContent = [
    navigator.userAgent,
    `screen ${innerWidth}x${innerHeight} @${devicePixelRatio} touch points ${navigator.maxTouchPoints} mouse ${document.pointerLockElement ? "held" : "free"}`,
    ...last,
    `input ${plain(window.__game?.input) ?? "not on window.__game"}`,
    ...[...notes].map((n) => `! ${n}`),
    ...errors.slice(-2).map((e) => `ERROR ${e}`),
  ].join("\n");
}, 100);
