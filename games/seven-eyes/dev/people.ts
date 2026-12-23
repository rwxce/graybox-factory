// Everybody in a row: the big faces in a mood, and the small paper bodies in a room.   dev/people.html?ids=martina,nil&mood=excuse
import { Hearth } from '../src/scene/hearth.ts'
import { Stage } from '../src/scene/stage.ts'
import * as cast from '../src/cases/cast.ts'
import type { Case, HeadId, Mood, Thing } from '../src/types.ts'
import '../src/art/all.ts'
const q = new URLSearchParams(location.search), ids = (q.get('ids') ?? 'martina,nil,pol,queralt,jan,bruna,biel,aina').split(',') as HeadId[], moods = (q.get('mood') ?? 'smug,sleepy,excuse,proud,nervous,collapse,smile,sweet').split(',') as Mood[]
const top = document.createElement('div'); top.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px'; document.body.append(top)
for (const [i, id] of ids.entries()) { const c = document.createElement('canvas'); c.width = c.height = 480; c.style.width = '100%'; top.append(c); const h = new Hearth(c); await h.seat([id]); h.guests[0].mood = moods[i % moods.length]; h.guests[0].marks = (q.get('marks') ?? '').split(',')[i] || null; h.settle(); h.draw() }
const s = document.createElement('canvas'); document.body.append(s); const st = new Stage(s)
const poses = ['stand', 'reach', 'hold', 'point', 'shrug', 'sit', 'swear', 'run'] as const
const things = ids.map((id, i): Thing => ({ id, name: ['', '', ''], kind: 'puppet', look: id, clothes: (cast as Record<string, any>)[id], room: 'r', x: 1.6 + (i % 5) * 3.2, z: 2.5 + Math.floor(i / 5) * 2, y: 0, flip: false, pose: poses[i % 8], mood: moods[i % moods.length] }))
await st.load({ id: 'x', seconds: 10, rooms: [{ id: 'r', set: 'living', name: ['', '', ''] }], things } as unknown as Case)
st.size(1280, 800, 1); st.pose('r', 1); st.aim(null, 1, 1280, 800); st.draw(); s.style.cssText = 'width:100%;display:block'; document.title = 'ready'
