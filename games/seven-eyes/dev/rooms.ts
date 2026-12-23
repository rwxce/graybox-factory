// One painted set at a time, to look at it.   /dev/rooms.html  then __room({ set, light, wall, clock })
import '../src/art/all.ts'
import { Stage } from '../src/scene/stage.ts'
import * as cast from '../src/cases/cast.ts'
import type { Case, SetId } from '../src/types.ts'
const st = new Stage(document.querySelector('#s')!)
const kid = (id: string, look: string, x: number, pose: string) => ({ id, name: ['', '', ''], kind: 'puppet', look, room: 'a', x, z: 2.8, pose, mood: 'smile', clothes: (cast as unknown as Record<string, object>)[look] })
declare global { interface Window { __room: (o: { set: SetId; light?: string; wall?: string; clock?: boolean; w?: number; dpr?: number; bare?: boolean }) => Promise<object> } }
window.__room = async (o) => {
  const w = o.w ?? 800, room = { id: 'a', set: o.set, name: ['', '', ''], light: o.light ?? 'evening', wall: o.wall, ...(o.clock ? { clock: { from: 1430, to: 1440 } } : {}) }
  const def = { id: 't', seconds: 10, rooms: [room], things: o.bare ? [] : [kid('m', 'martina', 6.4, 'stand'), kid('d', 'dad', 10.6, 'point')] } as unknown as Case
  if (!o.bare) await st.load({ ...def, rooms: [] } as unknown as Case)
  st.size(w, w / 1.6, o.dpr ?? 1); const t0 = performance.now(); await st.load({ ...def }); const ms = performance.now() - t0
  st.pose('a', 2); st.aim(null, 1, w, w / 1.6); st.draw(); st.draw(); const gl = st.renderer.getContext(), px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { build: Math.round(ms), total: Math.round(performance.now() - t0) }
}
document.body.dataset.ready = '1'
