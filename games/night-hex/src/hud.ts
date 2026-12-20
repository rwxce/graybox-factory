// The HUD, the minigame overlay and the messages. Reads the World; writes only cast input.
import { t, S } from './strings.ts'
import { cost, dockWay, type World, type Ev, type Spell, type Guard, type Piece } from './sim.ts'
import { inp, look } from './input.ts'
import { tune } from './tuning.ts'

const $ = (id: string) => document.getElementById(id)!
const ARROWS = ['↑', '→', '↓', '←']
const RUNE_PT = (i: number): [number, number] => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100]
const RUNE_HIT = 34 // fixed: how close to a rune point (of 100 between points) the stroke must pass
const BEAT_PT = (i: number): [number, number] => [150 + Math.cos(i * 2.2) * 90, 150 + Math.sin(i * 2.2) * 90]
const APPROACH = 1 // fixed: seconds a rhythm circle takes to close

let toastT = 0, subT = 0, castKey = '', wayT = 0
const cursor = { x: 150, y: 290, pointer: false }

export function setupHud() {
  $('dreadname').textContent = S.dread
  $('b-use').textContent = 'E'; $('b-hex').textContent = 'R'; $('b-light').textContent = 'F'; $('b-cloak').textContent = 'Q'
  // pointer on the minigame (mouse without lock, pen, finger)
  const body = $('castbody')
  const at = (e: PointerEvent) => { const r = body.getBoundingClientRect(); cursor.x = (e.clientX - r.left) / r.width * 300; cursor.y = (e.clientY - r.top) / r.height * 300; cursor.pointer = true }
  body.addEventListener('pointerdown', (e) => { at(e); body.setPointerCapture(e.pointerId); if (castKey.startsWith('rhythm')) inp.castHit = true })
  body.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') at(e) })
}

export function toast(text: string, bad = false) { const el = $('toast'); el.textContent = text; el.classList.add('on'); el.classList.toggle('bad', bad); toastT = 2.4 }
export function sub(text: string, secs = 6) { const el = $("sub"); el.textContent = text; el.classList.add("on"); subT = secs }

const spellName = (s: Spell) => S[s]
// the guard posted in front of a target piece, and whether he is standing there now
export const postOf = (w: World, pc: Piece): Guard | undefined => w.guards.find((g) => g.piece === pc.id)
const away = (g: Guard | undefined) => !!g && (g.state === 'flee' || g.state === 'away')
function targetStatus(w: World, pc: Piece) {
  const g = postOf(w, pc)
  if (!g || w.lightsOut) return ''
  if (g.state === 'flee') return `<b class="free">${t('free', { s: Math.ceil(tune.fleeTime) })}</b>`
  if (g.state === 'away') return `<b class="free">${t('free', { s: Math.max(1, Math.ceil(g.t)) })}</b>`
  if (g.state === 'return' && g.alert && Math.hypot(g.x - pc.wx, g.z - pc.wz) > 7) return `<b class="back">${t('returning')}</b>`
  return `<b class="watched">${t('guarded')}</b>`
}
export function onEvent(w: World, e: Ev) {
  switch (e.type) {
    case 'hexed': toast(t('hexed')); break
    case 'lifted': sub(t('lifted'), 7); break
    case 'delivered': if (w.phase === 'play') toast(t(w.pieces.some((x) => x.target && !x.delivered) ? 'deliveredMore' : 'delivered')); break
    case 'botch': toast(t('botch'), true); break
    case 'scare': {
      const g = w.guards[e.guard!], pc = g?.piece ? w.pieces.find((x) => x.id === g.piece) : null
      if (pc && !pc.stolen) toast(t('postLeft', { what: S[pc.kind] }))
      else if (w.pieces.some((x) => x.target && !x.stolen && !away(postOf(w, x)))) toast(t('scarePatrol'))
      else toast(t('scare'))
      break
    }
    case 'back': { const g = w.guards[e.guard!]; if (!w.lightsOut) sub(g?.piece && !w.pieces.find((x) => x.id === g.piece)?.stolen ? t('postBack') : t('back')); break }
    case 'shrug': toast(t('shrug', { spell: spellName(e.spell!) }), true); break
    case 'spotted': toast(t('spotted'), true); break
    case 'lightsOut': toast(t('lightsOut'), true); break
    case 'book': toast(e.spell ? t('book', { spell: spellName(e.spell) }) : t('bookDread')); break
    case 'cloak': toast(t('cloak')); break
    case 'meow': toast(t('meow'), true); break
    case 'hiss': sub(t('hiss')); break
    case 'catHere': sub(t('catHere')); break
    case 'cantHex': if (e.reason !== 'nothing') toast(e.reason === 'dread' ? t('noDread') : t('already'), true); break
    case 'cantListen': toast(t('noDread'), true); break
    case 'hint': {
      const h = e.hint!
      if (h.kind === 'skeptic') sub(t('hintSkeptic', { where: S[(['first', 'second', 'third', 'fourth'] as const)[h.guard]], spell: spellName(h.spell) }))
      else if (h.kind === 'book') sub(t('hintBook'))
      else sub(t('hintCloak'))
      break
    }
  }
}

export function updateHud(w: World, dt: number) {
  const p = w.player
  toastT -= dt; subT -= dt
  if (toastT <= 0) $('toast').classList.remove('on')
  if (subT <= 0) $('sub').classList.remove('on')
  $('nightlabel').textContent = t('nightOf', { n: w.night + 1 })
  $('targets').innerHTML = t('targets') + ': ' + w.pieces.filter((x) => x.target).map((x) => `<span class="${x.delivered ? 'done' : p.carrying === x.id ? 'carry' : ''}">◆ ${S[x.kind]} · ${S[('room' + x.room) as keyof typeof S]}${x.stolen ? '' : ' ' + targetStatus(w, x)}</span>`).join('')
  $('alarm').innerHTML = t('alarm') + Array.from({ length: tune.alarmMax }, (_, i) => `<i class="${i < w.alarm ? 'on' : ''}"></i>`).join('')
  const lock = $('lock'); lock.hidden = w.lockdown < 0; if (w.lockdown >= 0) lock.textContent = t('lockdown', { s: Math.ceil(w.lockdown) })
  ;($('dread').firstElementChild as HTMLElement).style.width = w.dread + '%'
  $('cloaks').textContent = 'Q ' + '◆'.repeat(p.cloakCharges) + '◇'.repeat(Math.max(0, tune.cloakCharges - p.cloakCharges)) + (p.cloakT > 0 ? '  ' + p.cloakT.toFixed(1) + ' s' : '')
  const eye = $('eye')
  eye.classList.toggle('lit', p.lit && p.visible); eye.classList.toggle('hidden', !p.visible); eye.classList.toggle('seen', w.guards.some((g) => g.sees && g.notice > 0.2))
  $('spells').innerHTML = w.known.map((s, i) => `<span class="${i === w.spell ? 'on' : ''}"><em>${i + 1}</em>${S[s]} · ${cost(s)}</span>`).join('')
  $('b-spell').textContent = (S[w.known[w.spell]] || '').slice(0, 6)
  // what E or R would do here
  let pr = ''
  const aim = w.aim ? w.pieces.find((x) => x.id === w.aim)! : null
  if (w.cast) pr = ''
  else if (p.hidden >= 0) pr = t('promptUnhide')
  else if (w.cat.state === 'wait' && Math.hypot(w.cat.x - p.x, w.cat.z - p.z) < 1.9) pr = t('promptCat')
  else if (w.books.some((b) => !b.taken && Math.hypot(b.x - p.x, b.z - p.z) < tune.reach)) pr = t('promptBook')
  else if (!p.carrying && w.hides.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.3)) pr = t('promptHide')
  else if (aim) {
    const parts = [] as string[]
    if (aim.target && !away(postOf(w, aim)) && !w.lightsOut) parts.push(`<span class="warnline">${t('promptGuarded')}</span>`)
    if (aim.target) parts.push(t('promptLift') + (aim.lift > 0 ? `<span class="bar"><i style="width:${Math.min(100, aim.lift / tune.liftTime * 100)}%"></i></span>` : ''))
    if (!aim.hex && w.known.length) parts.unshift(t('promptHex', { spell: S[w.known[w.spell]] }))
    else if (aim.hex) parts.unshift(t('already'))
    pr = parts.join('<br>')
  }
  $('prompt').innerHTML = pr
  // carrying: where the piece has to go, said in words, with the way to turn and how far
  const goal = $('goal'), carrying = !!p.carrying && w.phase === 'play' && !w.cast
  if (goal.hidden === carrying) { goal.hidden = !carrying; wayT = 0 }
  if (carrying && (wayT -= dt) <= 0) {
    wayT = 0.25
    const pc = w.pieces.find((x) => x.id === p.carrying)!, way = dockWay(w)
    const turn = ({ ahead: 'turnAhead', left: 'turnLeft', right: 'turnRight', behind: 'turnBehind', here: 'turnHere' } as const)[way.turn]
    $('goalwhat').textContent = t('goalCarry', { what: S[pc.kind] })
    $('goalwhere').textContent = t('goalWhere')
    $('goalway').textContent = t('goalWay', { turn: S[turn], m: Math.max(1, Math.round(way.dist)) })
  }
  $('cross').classList.toggle('aim', !!aim)
  // hidden: you look out through the gap in the curtain, as in a wardrobe
  const hiding = p.hidden >= 0 && w.phase === 'play'
  if (document.body.classList.contains('hiding') !== hiding) { document.body.classList.toggle('hiding', hiding); $('veil').hidden = !hiding }
  // the warning: the screen edge darkens towards the guard, the heart speeds up (sound)
  const warn = $('warn')
  warn.style.opacity = String(Math.min(1, w.warn * 1.3))
  const a = w.warnDir, cx = 50 + Math.sin(a) * 60, cy = 50 - Math.cos(a) * 60
  warn.style.background = `radial-gradient(circle at ${cx}% ${cy}%, rgba(60,0,10,.85), transparent 55%), radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.7))`
  drawCast(w)
}

function drawCast(w: World) {
  const box = $('cast'), c = w.cast
  if (!c) { if (!box.hidden) { box.hidden = true; castKey = '' } return }
  const key = c.game + c.piece + c.seq.join('') + c.beats.join('')
  const body = $('castbody')
  if (box.hidden || key !== castKey) {
    box.hidden = false; castKey = key
    $('casttitle').textContent = S[c.spell] + ' · ' + S[(c.spell + 'How') as keyof typeof S]
    $('castwhat').textContent = S[(c.spell + 'What') as keyof typeof S]
    $('castcancel').textContent = t('cancelCast')
    body.className = c.game
    cursor.x = 150; cursor.y = 290; cursor.pointer = false; look.cursorDX = 0; look.cursorDY = 0
    if (c.game === 'combo') body.innerHTML = c.seq.map((k) => `<span>${ARROWS[k]}</span>`).join('') + `<div class="pads">${ARROWS.map((a, i) => `<button type="button" data-k="${i}">${a}</button>`).join('')}</div>`
    else body.innerHTML = '<svg viewBox="0 0 300 300"></svg>'
    body.querySelectorAll('.pads button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); inp.castKey = Number((b as HTMLElement).dataset.k) }))
  }
  const remain = Math.max(0, 1 - c.t / c.limit)
  ;($('castbar').firstElementChild as HTMLElement).style.width = remain * 100 + '%'
  if (c.game === 'combo') {
    body.querySelectorAll(':scope > span').forEach((s, i) => { s.className = i < c.idx ? 'done' : i === c.idx ? 'next' : '' })
    return
  }
  const svg = body.querySelector('svg')!
  if (c.game === 'rune') {
    // the virtual cursor follows the locked mouse
    cursor.x = Math.max(0, Math.min(300, cursor.x + look.cursorDX * 0.9)); cursor.y = Math.max(0, Math.min(300, cursor.y + look.cursorDY * 0.9)); look.cursorDX = 0; look.cursorDY = 0
    let hit = -1
    for (let i = 0; i < 9; i++) { const [x, y] = RUNE_PT(i); if (Math.hypot(cursor.x - x, cursor.y - y) < RUNE_HIT) hit = i }
    if (hit >= 0) inp.castPoint = hit
    const pts = c.seq.map(RUNE_PT)
    let h = ''
    h += `<path d="M${pts.map((q) => q.join(',')).join('L')}" fill="none" stroke="#5b3e8f" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 9"/>`
    if (c.idx > 1) h += `<path d="M${pts.slice(0, c.idx).map((q) => q.join(',')).join('L')}" fill="none" stroke="#c9a6ff" stroke-width="7" stroke-linecap="round" style="filter:drop-shadow(0 0 6px #9a5cff)"/>`
    if (c.idx > 0) h += `<line x1="${pts[c.idx - 1][0]}" y1="${pts[c.idx - 1][1]}" x2="${cursor.x}" y2="${cursor.y}" stroke="#c9a6ff" stroke-width="3" opacity=".6"/>`
    for (let i = 0; i < 9; i++) {
      const [x, y] = RUNE_PT(i), k = c.seq.indexOf(i)
      const done = k >= 0 && k < c.idx, next = k === c.idx
      h += `<circle cx="${x}" cy="${y}" r="${next ? 16 + Math.sin(c.t * 8) * 3 : 11}" fill="${done ? '#c9a6ff' : '#120c1c'}" stroke="${next ? '#efe0ff' : k >= 0 ? '#7a58b8' : '#2c2338'}" stroke-width="3"/>`
      if (k === 0 && c.idx === 0) h += `<circle cx="${x}" cy="${y}" r="26" fill="none" stroke="#efe0ff" stroke-width="1.5" opacity=".7"/>`
    }
    if (!look.touched) h += `<circle cx="${cursor.x}" cy="${cursor.y}" r="6" fill="#fff"/>`
    svg.innerHTML = h
  } else {
    let h = ''
    c.beats.forEach((b, i) => {
      const [x, y] = BEAT_PT(i), dtb = b - c.t
      if (dtb > APPROACH || (c.hit[i] && dtb < -0.3) || dtb < -0.5) return
      const r = 22 + Math.max(0, dtb) / APPROACH * 60, missed = !c.hit[i] && dtb < -tune.beatWindow
      h += `<circle cx="${x}" cy="${y}" r="22" fill="${c.hit[i] ? '#3dff8a55' : missed ? '#ff303055' : '#1a1226'}" stroke="${c.hit[i] ? '#3dff8a' : missed ? '#ff3030' : '#c9a6ff'}" stroke-width="3"/>`
      if (!c.hit[i] && !missed) h += `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#efe0ff" stroke-width="2" opacity="${0.4 + 0.6 * (1 - Math.max(0, dtb))}"/><text x="${x}" y="${y + 6}" text-anchor="middle" fill="#efe0ff" font-size="18">${i + 1}</text>`
    })
    h += `<text x="150" y="295" text-anchor="middle" fill="#8d849c" font-size="13">${look.touched ? 'TAP' : 'SPACE / CLICK'}  ·  ✕ ${c.misses}/2</text>`
    svg.innerHTML = h
  }
}
