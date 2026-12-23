import '@fontsource/grandstander/latin-500.css'; import '@fontsource/grandstander/latin-600.css'; import '@fontsource/grandstander/latin-700.css'; import '@fontsource/londrina-solid/latin-900.css'
import './style.css'
import './art/all.ts'
import { FILES } from './cases/index.ts'
import { Table } from './table.ts'
import { Road } from './road.ts'
import { counts, emit } from './events.ts'
import { covered, screenKey, sprite, topScreen } from './ui/screens.ts'
import { drawFx, initFx, sizeFx } from './ui/fx.ts'
import { paintWall } from './ui/wall.ts'
import { heard, initAudio } from './audio.ts'
import { tr } from './settings.ts'
import { S } from './strings.ts'

const table = new Table(), road = new Road(table), $ = <E extends HTMLElement>(q: string) => document.querySelector<E>(q)!, errors: string[] = []
addEventListener('error', (e) => { errors.push(e.message) }); addEventListener('unhandledrejection', (e) => { errors.push(String(e.reason)) })
$('#finger').style.backgroundImage = $('#ghost').style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M14 10Q26 4 36 18L92 84Q118 74 134 92L198 160V200H120Q74 176 82 118L12 30Q6 18 14 10Z" fill="#2b2530" stroke="#f4e6c8" stroke-width="5"/><path d="M20 14L88 90Q100 96 96 112Q92 140 116 166" fill="none" stroke="#5d525c" stroke-width="5" stroke-linecap="round"/><path d="M12 12Q20 6 28 14Q26 24 18 26Q8 20 12 12Z" fill="#d8452e"/><path d="M84 118Q100 104 116 112M92 140Q108 126 122 134M104 160Q118 148 132 154" fill="none" stroke="#5d525c" stroke-width="5"/></svg>')}")`
$('#present .ico').append(sprite('regal')); $('#coal .ico').append(sprite('carbo')); $('#orders').append(sprite('ord-paper')); $('#drop').append(sprite('regal', '', 'p'), sprite('carbo', '', 'c'))
initFx($('#fx')); initAudio(); road.look()
const relabel = () => { $('#orders').setAttribute('aria-label', tr(S.orders)); $('#menu').setAttribute('aria-label', tr(S.pause)); const n = $('#nougat'); n.replaceChildren(sprite('ord-nougat'), tr(S.takeNougat)) }
relabel()
$('#menu').addEventListener('click', () => { emit('press'); road.pause() }); $('#orders').addEventListener('click', () => { if (covered() || road.phase !== 'case') return; table.paused = true; road.orders(() => { table.paused = false }) })
let last = 0
const frame = (now: number) => { requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (topScreen() !== 'title') table.update(dt); drawFx(dt) }
const resize = () => { sizeFx(); paintWall($('#wall')); table.resize(); table.draw(1) }
addEventListener('resize', resize); addEventListener('orientationchange', resize)
addEventListener('keydown', (e) => {
  if (screenKey(e)) { e.preventDefault(); return } if (covered()) return
  if (e.key === 'Escape') { if (table.chosen) table.choose(null); else if (!table.unzoom()) road.pause(); return }
  if (e.key.toLowerCase() === 'o' && road.phase === 'case') { $('#orders').click(); return }
  if (table.key(e, true)) e.preventDefault()
})
addEventListener('keyup', (e) => { if (!covered()) table.key(e, false) })
// The page itself never zooms: a pinch belongs to the scene.
for (const n of ['gesturestart', 'gesturechange'] as const) document.addEventListener(n, (e) => e.preventDefault(), { passive: false })
addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault() }, { passive: false })
addEventListener('pagehide', () => road.keep())
document.addEventListener('visibilitychange', () => { if (document.hidden) { road.keep(); if (!covered() && road.phase !== 'title') road.pause() } })
new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] })

// ?case=gat&v=1 opens one case on its own; &fast makes people talk quickly. For whoever is building it.
const q = new URLSearchParams(location.search), only = q.get('case')
if (q.has('fast')) table.speed = 6
resize(); requestAnimationFrame(frame)
if (only && FILES[only]) void road.jump(only, q.get('v') === '1' ? 1 : 0); else road.title()
;(window as any).__game = {
  /** Things that happened and made no sound. */
  silent: () => Object.keys(counts).filter((e) => counts[e as keyof typeof counts] && !heard(e)),
  table, road, counts, start: () => road.fresh(), at: road.at.bind(road), view: road.view.bind(road),
  get state() { const g = table.game; return { ready: true, phase: road.phase, screen: topScreen(), mode: table.mode, night: g?.night, caseId: table.def?.id, variant: table.variant, rung: g?.run.rung ?? 0, rungs: table.def?.rungs?.length, t: table.t, eye: table.room, pointed: table.chosen, eyesOpen: g?.eyes.filter(Boolean).length ?? 7, seals: g?.seals, closed: g?.closed, queue: g?.queue, errors } },
}
