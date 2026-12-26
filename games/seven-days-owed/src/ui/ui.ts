// The screens (title, class choice, settings, credits, pause, end), the choice panels and the HUD, and everything the keyboard does in them.
import { inp, keys } from '../input.ts'
import { saveSettings, settings } from '../settings.ts'
import type { Choice, ClassId, World } from '../sim/core.ts'
import { CLASSES } from '../sim/sim.ts'
import { LANGS, lang, setLang, t } from '../strings.ts'
import { art, logo } from './art.ts'
import { choicePanel, keycap, type Panel } from './choice.ts'
import { button, el, pic, type Kid } from './dom.ts'
import { zoom } from '../view/pal.ts'
import { installFont } from './font.ts'
import { createHud } from './hud.ts'
import { first } from './words.ts'

export type Screen = 'title' | 'class' | 'settings' | 'credits' | 'pause' | 'end' | 'play'
export type UiHooks = { play(cls: ClassId): void; resume(): void; hasSave(): boolean; load(): void; restart(): void; quit(): void; choose(i: number): void; menu(): void; sound(kind: 'move' | 'press' | 'back'): void; mute(): void }
export type Ui = { readonly screen: Screen; say(key: string): void; update(w: World, real: number): void; pause(): void; freed(): boolean; end(w: World): void; close(): void }

const LOCK = 0.4, LEAVE = 0.16 // fixed: seconds before a panel takes an answer, and that it takes to leave
const DIRS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }

// One interface unit is one art pixel, held to whole screen pixels so the letters stay sharp, and never too small to read.
function measure() {
  const s = document.documentElement.style, vw = innerWidth, vh = innerHeight, dpr = devicePixelRatio || 1, px = zoom(vw, vh), least = 1.5
  let u = Math.floor(px * dpr + 0.02) / dpr
  if (u < least) { const up = Math.ceil(least * dpr) / dpr; u = up <= 1.7 ? up : least }
  s.setProperty('--u', u + 'px')
  document.body.classList.toggle('narrow', vw / u < 400); document.body.classList.toggle('portrait', vh > vw); document.body.classList.toggle('short', vh / u < 236)
}

export function createUi(root: HTMLElement, hooks: UiHooks): Ui {
  installFont(); measure(); addEventListener('resize', measure); document.documentElement.lang = lang
  const stack: Screen[] = ['title'], hud = createHud(), top = () => stack[stack.length - 1]
  let world: World | null = null, open: HTMLElement | null = null, openAs = '', age = 0, mouse = false
  let shown: Choice | null = null, sign = '', panel: Panel | null = null, picked = -1, pickedT = 0, asked = false, keyed = false, down: Element | null = null
  const mute = el('div', 'muted', pic('mute')); mute.setAttribute('role', 'status')
  // The way to the menu for whoever does not know the key, over the game and over the choices. In the middle of play input.ts presses it.
  const menu = button('menu-key', t('ui.menu'), () => hooks.menu(), pic('menu'), keycap('Esc')); menu.dataset.in = 'pause'; menu.tabIndex = -1
  root.append(hud.root, menu, mute)

  // ---------- showing and leaving ----------
  function leave(e: HTMLElement | null, chosen = false) { if (!e) return; e.classList.add('leave'); if (chosen) e.classList.add('chosen'); e.inert = true; setTimeout(() => e.remove(), settings.reduced ? 0 : LEAVE * 1000) }
  function mount(e: HTMLElement, focus = '') {
    leave(open); open = e; age = 0; root.append(e)
    // Nothing is lit until the player points at it: the panel itself holds the focus. Only the keyboard finds its place again.
    const f = (keyed && focus && e.querySelector<HTMLElement>(focus)) || hold(e); asked = false; down = null; f.focus({ preventScroll: true })
  }
  function show() {
    const s = top(); document.body.dataset.screen = s; document.body.classList.toggle('run', stack[0] === 'play'); openAs = s; shown = null; sign = ''; panel = null; picked = -1
    if (s === 'play') { leave(open); open = null; (document.activeElement as HTMLElement | null)?.blur(); return }
    mount(SCREENS[s](), opener); opener = ''
  }
  let opener = '' // the button that led to the screen on top: it gets the focus back
  const go = (s: Screen) => { openers.push('[data-id="' + s + '"]'); stack.push(s); show() }, openers: string[] = []
  const reset = (...s: Screen[]) => { stack.splice(0, stack.length, ...s); openers.length = 0; show() }
  function back() {
    if (stack.length < 2) return false
    hooks.sound('back'); stack.pop(); opener = openers.pop() ?? ''
    if (top() === 'play') resume(); else show()
    return true
  }
  function resume() { reset('play'); hooks.resume() }
  function quit() { hooks.sound('back'); hooks.quit(); reset('title') }

  // ---------- parts ----------
  const act = (label: string, f: () => void, id = '', ...kids: Kid[]) => { const b = button('btn', null, () => { hooks.sound('press'); f() }, ...kids, el('span', '', label)); if (id) b.dataset.id = id; return b }
  const backButton = () => { const b = button('btn small', null, back, pic('back'), el('span', '', t('ui.back'))); return b }
  const screen = (cls: string, ...kids: Kid[]) => { const s = el('section', 'screen ' + cls, ...kids); s.setAttribute('role', cls === 'title' ? 'main' : 'dialog'); return s }
  function slider(key: 'music' | 'sfx' | 'shake' | 'sensitivity', max: number) {
    const r = el('input'), n = el('output'), put = () => { n.textContent = Math.round(settings[key] * 100) + ''; r.style.setProperty('--v', String(settings[key] / max)) }
    r.type = 'range'; r.min = key === 'sensitivity' ? '0.2' : '0'; r.max = String(max); r.step = '0.1'; r.value = String(settings[key]); r.setAttribute('aria-label', t('set.' + key))
    r.oninput = () => { settings[key] = Number(r.value); saveSettings(); put() }; r.onchange = () => hooks.sound('move'); put()
    return el('label', 'set', el('span', '', t('set.' + key)), r, n)
  }
  function toggle(key: 'reduced') {
    const b = button('switch', t('set.' + key), () => { settings[key] = !settings[key]; saveSettings(); hooks.sound('press'); put() }, el('i')), put = () => { b.setAttribute('aria-checked', String(settings[key])); word.textContent = t(settings[key] ? 'ui.on' : 'ui.off'); document.body.classList.toggle('reduced', settings.reduced) }, word = el('output')
    b.setAttribute('role', 'switch'); put(); return el('div', 'set', el('span', '', t('set.' + key)), b, word)
  }
  function help() {
    const line = (what: string, ...keys: string[]) => el('div', '', el('span', 'keys', ...keys.map(keycap)), el('span', '', t(what)))
    return el('div', 'help', line('help.move', 'W', 'A', 'S', 'D'), line('help.aim', t('key.mouse')), line('help.attack', t('key.left')), line('help.guard', t('key.right')), line('help.roll', t('key.space')), line('help.skills', '1', '2', '3', '4'), line('help.swap', 'Q', t('key.wheel')), line('help.use', 'E'), line('help.pause', 'Esc'), line('help.mute', 'M'))
  }

  const SCREENS: Record<Exclude<Screen, 'play'>, () => HTMLElement> = {
    title() {
      const name = el('h1', logo ? 'logo' : 'logo drawn')
      if (logo) { const i = el('img'); i.src = logo; i.alt = t('ui.title'); i.onload = () => i.style.setProperty('--w', String(i.naturalWidth)); name.append(i) } else name.append(t('ui.title'))
      const which = () => `${t('ui.roads')}: ${t(settings.varied ? 'ui.roads.new' : 'ui.roads.today')}`, roads = button('btn small roads', null, () => { settings.varied = !settings.varied; saveSettings(); hooks.sound('press'); roads.textContent = which() }, which()) // the switch of the spike
      const save = hooks.hasSave(), play = act(t(save ? 'ui.newgame' : 'ui.play'), () => go('class'), 'class'), more = save && act(t('ui.continue'), () => hooks.load())
      return screen('title', name, el('p', 'tagline', t('ui.tagline')), el('nav', 'menu', more, play, act(t('ui.settings'), () => go('settings'), 'settings'), act(t('ui.credits'), () => go('credits'), 'credits')), roads)
    },
    class() {
      const list = el('div', 'classes'), arms = el('p', 'arsenal') // the four weapons of the class in focus, by name
      for (const cls of Object.keys(CLASSES) as ClassId[]) list.append(button('opt hero', null, () => { hooks.sound('press'); hooks.play(cls) }, art('portraits', cls, 'face'), el('b', '', t('class.' + cls)), el('span', 'what', t(`class.${cls}.d`)),
        el('span', 'arms', ...CLASSES[cls].weapons.map((id) => { const f = el('span', 'frame', art('icons', id)); f.title = t('weapon.' + id); return f }))))
      list.childNodes.forEach((b, i) => b.addEventListener('focus', () => { arms.textContent = CLASSES[(Object.keys(CLASSES) as ClassId[])[i]].weapons.map((id) => t('weapon.' + id)).join(' · ') }))
      return screen('class', el('header', 'head', el('h2', '', t('ui.class')), el('p', 'say', hooks.hasSave() ? t('ui.warning') : t('ui.class.hint'))), list, arms, backButton())
    },
    settings() {
      const inRun = stack.includes('pause'), langs = el('div', 'langs', ...LANGS.map((l) => { const b = button('btn small', null, () => { hooks.sound('press'); setLang(l); location.reload() }, t('lang.' + l)); b.setAttribute('aria-pressed', String(l === lang)); b.lang = l; b.disabled = inRun; return b }))
      return screen('settings', el('div', 'panel', el('header', 'head', el('h2', '', t('ui.settings'))), el('div', 'sets', slider('music', 1), slider('sfx', 1), slider('shake', 1.5), slider('sensitivity', 2.5), toggle('reduced'), el('div', 'set', el('span', '', t('set.language')), langs), inRun && el('p', 'say', t('ui.language.note'))), backButton()))
    },
    credits: () => screen('credits', el('div', 'panel', el('header', 'head', el('h2', '', t('ui.credits'))), el('p', 'line', t('ui.credits.text')), backButton())),
    pause() {
      let sure = false; const over: HTMLButtonElement = act(t('ui.restart'), () => { if (sure) return hooks.restart(); sure = true; over.classList.add('sure'); over.lastElementChild!.textContent = t('ui.restart') + ' · ' + t('ui.warning') })
      return screen('pause', el('div', 'panel', el('header', 'head', el('h2', '', t('ui.pause')), world && el('p', 'say', t('hud.day', { day: world.day }) + ' · ' + t('hud.souls', { n: world.souls.length }) + ' · ' + t('ui.saved'))), el('nav', 'menu', act(t('ui.resume'), resume), act(t('ui.settings'), () => go('settings'), 'settings'), over, act(t('ui.quit'), quit)), help(), el('p', 'say hint', t('help.ember'))))
    },
    end() {
      const w = world!, won = w.phase === 'won', s = Math.round(w.time), row = (k: string, v: Kid) => el('div', '', el('span', '', t(k)), el('b', '', v))
      const flames = el('div', 'flames', ...Array.from({ length: 7 }, (_, i) => pic('soul', '', i < w.souls.length ? undefined : { t: 'd', T: 'd', w: 'D' }))); flames.setAttribute('role', 'img'); flames.setAttribute('aria-label', t('hud.souls', { n: w.souls.length }))
      return screen('end ' + (won ? 'won' : 'lost'), el('div', 'panel', el('header', 'head', el('small', '', t(won ? 'end.won' : 'end.lost')), el('h2', '', first([`end.${w.ending}`, won ? 'end.won' : 'end.lost']))), flames, el('p', 'line', first([`end.${w.ending}.d`])),
        el('div', 'tally', el('span', 'who', art('portraits', w.hero.cls, 'face'), t('class.' + w.hero.cls)), el('div', 'nums', row('end.day', String(w.day)), row('end.souls', w.souls.length + '/7'), row('end.kills', String(w.stats.kills)), row('end.deaths', String(w.stats.deaths)), row('end.level', String(w.hero.level)), row('end.saved', String(Object.keys(w.flags).filter((k) => k.startsWith('saved.')).length)), row('end.time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`))),
        el('nav', 'menu row', act(t('ui.again'), () => hooks.restart()), act(t('ui.quit'), quit))))
    },
  }

  // ---------- choices ----------
  function pick(i: number, now = false) {
    const o = shown?.options[i]; if (!o || picked >= 0 || (age < LOCK && !now)) return
    const b = open?.querySelector<HTMLElement>(`[data-i="${i}"]`)
    if (o.off) { hooks.sound('back'); b?.classList.remove('no'); void b?.offsetWidth; b?.classList.add('no'); return }
    b?.classList.add('picked'); hooks.sound('press'); picked = i; pickedT = 0; open?.classList.add('leave', 'chosen')
  }
  // Escape leaves the panel, or goes a step back in it, when it has an answer for that. The cards and the skills have none.
  function leaveChoice() { const i = shown?.options.findIndex((o) => o.back) ?? -1; if (i >= 0) pick(i, true); return i >= 0 }
  // One Escape can arrive twice: as a key, and as the browser letting go of the mouse. The second of the two does nothing.
  let escBy = '', escAt = -1e9
  function twice(by: 'key' | 'mouse') { const now = performance.now(), same = !!escBy && escBy !== by && now - escAt < 300; escBy = same ? '' : by; escAt = now; return same }
  function choices(w: World, real: number) {
    const c = w.choice, s = c ? JSON.stringify([c.kind, c.title, c.text, c.args, c.options]) : ''
    if (c && (c !== shown || s !== sign)) {
      const same = shown?.kind === c.kind && c.kind !== 'place' && c.kind !== 'card' && c.kind !== 'skill', keep = same ? `[data-i="${picked}"]` : ''
      shown = c; sign = s; picked = -1; panel = choicePanel(w, c, pick); mount(el('div', 'over ' + (same ? 'same' : ''), panel.el), keep)
    } else if (!c && shown) { shown = null; sign = ''; panel = null; picked = -1; leave(open); open = null }
    panel?.tick?.(real)
    // The answer goes when the panel has left, and again until it is heard: a pause in between clears the input.
    if (picked >= 0) { pickedT += real; if (pickedT > 0.6) { picked = -1; open?.classList.remove('leave', 'chosen') } else if (pickedT >= (settings.reduced ? 0 : LEAVE)) hooks.choose(picked) }
  }

  // ---------- focus and keys ----------
  const items = (e: HTMLElement) => [...e.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((x) => x.offsetParent && getComputedStyle(x).visibility !== 'hidden')
  const hold = (e: HTMLElement) => { e.tabIndex = -1; return e }
  function focus(e: HTMLElement | undefined) { if (e && e !== document.activeElement) { e.focus(); e.scrollIntoView({ block: 'nearest' }); hooks.sound('move') } }
  function move([dx, dy]: [number, number]) {
    const all = items(open!), from = document.activeElement as HTMLElement; if (!all.includes(from)) return focus(all[0])
    if (dx && from instanceof HTMLInputElement) { const v = from.value; if (dx > 0) from.stepUp(); else from.stepDown(); if (v !== from.value) { from.dispatchEvent(new Event('input')); hooks.sound('move') } return }
    const a = from.getBoundingClientRect(); let best: HTMLElement | undefined, low = Infinity
    for (const e of all) if (e !== from) {
      const b = e.getBoundingClientRect(), x = (b.left + b.right - a.left - a.right) / 2, y = (b.top + b.bottom - a.top - a.bottom) / 2, along = x * dx + y * dy
      const gap = dx ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), score = along + (gap && 1e4 + gap * 5) + Math.abs(dx ? y : x) * 0.1 // a neighbour in line beats a nearer one to the side
      if (along > 4 && score < low && along > gap * 0.25) { low = score; best = e }
    }
    focus(best ?? all[(all.indexOf(from) + (dx + dy > 0 ? 1 : all.length - 1)) % all.length])
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const c = e.code, used = () => { e.preventDefault(); e.stopImmediatePropagation() }
    if (c === 'KeyM' && !e.repeat) { used(); hooks.mute(); mute.classList.remove('on'); void mute.offsetWidth; mute.classList.add('on'); mute.replaceChildren(pic('mute'), `${t('set.muted')}: ${t(settings.muted ? 'ui.on' : 'ui.off')}`); return }
    if (c === 'Escape' && (e.repeat || twice('key'))) return used()
    if (!open) return
    keyed = true
    if (c in DIRS) { used(); keys.add(c); if (!e.repeat || c.startsWith('Arrow')) move(DIRS[c]); return } // a walk held from before does not run through the options
    if (c === 'Tab') { used(); const all = items(open), i = all.indexOf(document.activeElement as HTMLElement); return focus(all[i < 0 ? 0 : (i + (e.shiftKey ? all.length - 1 : 1)) % all.length]) }
    if (['Enter', 'NumpadEnter', 'Space', 'KeyE'].includes(c)) {
      used(); if (e.repeat || (shown && (age < LOCK || panel?.press?.()))) return
      const f = document.activeElement, all = open.querySelectorAll<HTMLElement>('button'); if (f instanceof HTMLButtonElement && open.contains(f)) f.click(); else if (all.length === 1) all[0].click() // with nothing lit there is nothing to press, unless there is one answer only
      return
    }
    const n = Number(/^(?:Digit|Numpad)([1-9])$/.exec(c)?.[1] ?? 0)
    if (n) {
      used(); if (e.repeat || (shown && panel?.press?.())) return
      const b = open.querySelector<HTMLElement>(shown ? `[data-i="${n - 1}"]` : `.hero:nth-child(${n})`); if (b) { focus(b); b.click() }
      return
    }
    if (shown && (c === 'Escape' || c === 'Backspace') && !e.repeat && leaveChoice()) return used()
    if (!shown && !e.repeat && (c === 'Escape' || c === 'KeyP' || c === 'Backspace')) { used(); if (openAs === 'pause') { hooks.sound('back'); resume() } else back() }
  }, true)
  // The mouse moves the same focus the keys do: only one thing is ever lit.
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !open) return
    keyed = false; const b = (e.target as HTMLElement).closest<HTMLElement>('button, input'); menu.classList.toggle('lit', b === menu)
    if (b && open.contains(b) && !(b as HTMLButtonElement).disabled) focus(b); else if (!e.buttons && document.activeElement !== open) hold(open).focus({ preventScroll: true })
  })
  // A choice is a whole click: pressed and let go on the same option, both after the panel was there. Letting go of the attack is not one.
  const part = (e: Event) => (e.target as HTMLElement).closest('button') ?? open, held = (e: Event) => e.isTrusted && !!document.pointerLockElement // while the mouse is held only the game's own pointer counts
  root.addEventListener('pointerdown', (e) => { if (held(e)) return; keyed = false; down = shown && age < LOCK ? null : part(e) }, true)
  root.addEventListener('click', (e) => { if (held(e)) return; if (shown && e.detail > 0 && (!down || part(e) !== down)) { e.stopPropagation(); e.preventDefault() } down = null }, true)
  addEventListener('mousemove', () => { mouse = true }) // somebody plays with a mouse: say so whenever the game does not hold it
  document.body.classList.toggle('reduced', settings.reduced)
  show()

  return {
    get screen() { return top() }, say: hud.say,
    update(w, real) {
      world = w; age += real
      if (top() === 'play') { choices(w, real); hud.update(w, real); hud.lost(mouse && !w.choice && !document.pointerLockElement && !document.body.classList.contains('touch')) }
      if (!open || open.inert) return
      if (!asked && open.querySelector('.asked')) { asked = true; age = 0; down = null } // the answers have just appeared: what hurried the text does not choose one
      if (!open.contains(document.activeElement)) hold(open).focus({ preventScroll: true })
    },
    pause() { if (top() !== 'play') return; inp.attack = false; stack.push('pause'); show() },
    /** The browser let go of the mouse, which is what Escape does while it is held: true when that already did something here. */
    freed: () => twice('mouse') || (document.hasFocus() && leaveChoice()),
    end(w) { world = w; reset('end') },
    close() { reset('play') },
  }
}
