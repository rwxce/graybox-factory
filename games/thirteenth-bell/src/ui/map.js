// The map: a hand's plan of the streets that are dry tonight. The Archive marks the homes with embers, the Harbour the Drowned.
import { BLOCKS, EXIT, HOMES, ROPES, SPACES } from "../sim/map.js";
export function drawMap(canvas, { night, homes, foes, player, archive, harbour, ropewalk, own }) {
  const { W, H } = { W: 1080, H: 620 }, g = Object.assign(canvas, { width: W, height: H }).getContext("2d"), k = 5.55; // the city lies on its side: north to the left
  const X = (z) => 28 + (z + 166) * (W - 60) / 178, Y = (x) => H / 2 - (x - 5) * k, seen = (s) => s.night <= night;
  g.fillStyle = "#0d1d29"; g.fillRect(0, 0, W, H); g.strokeStyle = "rgba(127,168,163,.14)"; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, 12 + i * 25 + Math.sin(x * 0.02 + i * 1.7) * 5); g.stroke(); }
  const box = (r, fill, line) => { const x = X(r.z[0]), y = Y(r.x[1]), w = X(r.z[1]) - x, h = Y(r.x[0]) - y; if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); } if (line) { g.strokeStyle = line; g.lineWidth = 2.5; g.strokeRect(x, y, w, h); } };
  for (const h of HOMES.filter(seen)) box(h.room, "#1f3a47", "#7fa8a3");
  for (const s of SPACES.filter(seen)) box(s, null, "#7fa8a3"); for (const s of SPACES.filter(seen)) box(s, "#2b5563");
  for (const h of HOMES.filter(seen)) box(h.sill, "#2b5563"); for (const b of BLOCKS) if (SPACES.some((s) => seen(s) && b.x[0] >= s.x[0] - 1 && b.x[1] <= s.x[1] + 1 && b.z[0] >= s.z[0] - 1 && b.z[1] <= s.z[1] + 1)) box(b, b.kind === "canal" ? "#0d2430" : "#1f3a47");
  const dot = (p, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X(p.z), Y(p.x), r, 0, 7); g.fill(); };
  if (own) { const h = HOMES.find((q) => q.id === "own"); box(h.room, "#ffab3d", "#f0e7d3"); } // the living city: only her own door matters
  if (archive && !own) for (const h of HOMES.filter(seen)) for (let i = 0; i < homes[h.id].left; i++) dot({ x: (h.room.x[0] + h.room.x[1]) / 2 + (i - (homes[h.id].left - 1) / 2) * 2.2, z: (h.room.z[0] + h.room.z[1]) / 2 }, 6, "#ffab3d");
  if (harbour) for (const f of foes) if (!f.spared && f.at?.length) { g.strokeStyle = "rgba(217,205,180,.55)"; g.lineWidth = 2; g.setLineDash([5, 6]); g.beginPath(); for (const [x, z] of f.at) g.lineTo(X(z), Y(x)); g.stroke(); g.setLineDash([]); dot({ x: f.at[0][0], z: f.at[0][1] }, 7, "#d9cdb4"); }
  if (harbour) for (const f of foes) if (f.spared && f.at?.length) { g.strokeStyle = "rgba(217,205,180,.7)"; g.lineWidth = 2; g.beginPath(); g.arc(X(f.z), Y(f.x), 7, 0, 7); g.stroke(); } // on his knees: an empty ring
  const cross = (p) => { g.strokeStyle = "#f0e7d3"; g.lineWidth = 4; const x = X(p.z), y = Y(p.x); g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y + 9); g.moveTo(x + 9, y - 9); g.lineTo(x - 9, y + 9); g.stroke(); };
  if (!own) cross({ x: 0, z: EXIT.z }); if (ropewalk && ROPES[night]) cross(ROPES[night]);
  if (player) { const x = X(player.z), y = Y(player.x); g.save(); g.translate(x, y); g.rotate(Math.PI - player.yaw); g.fillStyle = "#a3283a"; g.strokeStyle = "#f0e7d3"; g.lineWidth = 2; g.beginPath(); g.moveTo(27, 0); g.lineTo(-12, 13); g.lineTo(-5, 0); g.lineTo(-12, -13); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  return own ? "own" : archive;
}
