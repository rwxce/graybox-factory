// Under the glass: everybody who holds, wears or simply does something, case by case, as sharp as the player can see them.   dev/hold.html?case=gat&poses
import { FILES } from '../src/cases/index.ts'
import { Stage } from '../src/scene/stage.ts'
import { Zoom } from '../src/scene/zoom.ts'
import type { Step } from '../src/types.ts'
import '../src/art/all.ts'
const q = new URLSearchParams(location.search), only = q.get('case')?.split(','), poses = q.has('poses')
const s = document.createElement('canvas'), st = new Stage(s), wall = document.createElement('div'); wall.style.cssText = 'display:grid;grid-template-columns:repeat(8,1fr);gap:3px'; document.body.append(wall); st.size(1280, 800, 1)
const starts = (v: Step<unknown> | undefined) => Array.isArray(v) ? v as [number, unknown][] : []
for (const entry of Object.values(FILES)) for (let v = 0; v < entry.variants; v++) {
  if (only && !only.includes(entry.id)) continue
  const def = entry.make(v as 0 | 1); await st.load(def)
  for (const th of def.things) {
    if (th.kind !== 'puppet') continue
    const times = new Set<number>(), list = [...starts(th.hand as Step<unknown>), ...starts(th.hat as Step<unknown>), ...(poses ? starts(th.pose as Step<unknown>) : [])]
    for (const [t, what] of list) if (what) times.add(Math.min(def.seconds - 0.1, Math.max(0, t) + 0.36)); if (!times.size) times.add(1)
    for (const t of [...times].sort((a, b) => a - b)) {
      const room = def.rooms.find((r) => { st.pose(r.id, t); return st.actors.find((a) => a.thing.id === th.id)!.root.visible }); if (!room) continue
      const glass = new Zoom(); st.aim(null, 1, 1280, 800); const b = st.boxes(true).find((x) => x.id === th.id)!; glass.onto(+(q.get('k') ?? 1.55), b.x + b.w / 2, b.y + b.h * 0.38); glass.snap(); st.aim(null, 1, 1280, 800, glass); st.draw()
      const p = glass, cx = (b.x + b.w / 2 - p.x) * p.k * 1280, cy = (b.y + b.h * 0.38 - p.y) * p.k * 800, c = document.createElement('canvas'); c.width = 400; c.height = 480; c.style.width = '100%'; c.getContext('2d')!.drawImage(s, (cx - 260) * s.width / 1280, (cy - 312) * s.width / 1280, 520 * s.width / 1280, 624 * s.width / 1280, 0, 0, 400, 480)
      const f = document.createElement('div'); f.textContent = `${def.id}${v || ''} ${th.id} ${t.toFixed(1)}`; f.prepend(c); wall.append(f)
    }
  }
}
document.title = 'ready'
