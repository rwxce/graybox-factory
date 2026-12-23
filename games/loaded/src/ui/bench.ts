// The workshop between tables: one die in the vice, the tools under the thumb, your dice in a row. The rules are in sim/run.ts; the picture in view/bench3d.ts.
import type * as THREE from 'three'
import { audio } from '../audio.ts'
import { settings, type Lang } from '../settings.ts'
import { crooked, odds, opposite, pick, rng, smell, type Die, type Face, type PartId } from '../sim/dice.ts'
import { RIVALS } from '../sim/rivals.ts'
import { allDice, bone, canWork, fit, tools, trade, work, type Run, type Tool } from '../sim/run.ts'
import { KEYS, t } from '../strings.ts'
import { BenchView, lieOf, THROWS, type Rect } from '../view/bench3d.ts'
import { button, el, holder, put, show } from './dom.ts'
import './bench.css'

type Mode = 'work' | 'swap' | 'jars' | 'fit' | 'try' | 'leave'
type Where = 'table' | 'sleeve' | 'bag'
type Slot = { b: HTMLButtonElement; where: Where; die: Die | null; nose: HTMLElement }
const FACES: Face[] = [1, 2, 3, 4, 5, 6], TOOLS: Tool[] = ['paint', 'lead', 'file']
const SECONDS: Record<Tool, number> = { paint: 0.8, lead: 1.1, file: 0.85 }
const SOUND = { paint: 'work-paint', lead: 'work-lead', file: 'work-file' } as const
const SLIDE = 9 // fixed: pixels a finger moves before it is a drag and not a tap
const BAG = 3 // fixed: dice of the bag that fit in the row at 360 px
const ICON = {
  paint: '<svg viewBox="0 0 32 32"><path fill="#a4683c" d="M27.6 2.2c1.6-.6 2.8.7 2.2 2.2L20 18.6 13.4 12z"/><path fill="#d9ab55" d="m13.4 12 6.6 6.6-2.4 2.6-6.8-6.8z"/><path fill="#5a3a2c" d="m10.8 14.4 6.8 6.8c-.6 3-3 5.4-6 6.3l-5.4-5.4c.6-3.2 2-5.8 4.6-7.7z"/><path fill="#9cc53b" d="m6.2 22.1 5.4 5.4C8.5 29.3 5 29.6 2 29.5c1.7-1.5 2.8-4 4.2-7.4z"/></svg>',
  lead: '<svg viewBox="0 0 32 32"><path fill="none" stroke="#8d8594" stroke-width="2.6" stroke-linecap="round" d="M19.5 15.5 25 8.5"/><path stroke="#a4683c" stroke-width="4.6" stroke-linecap="round" d="M25.5 7.8 28.6 3.8"/><path fill="#77707f" d="M1.5 14.5h19.3c0 6-3.8 10-8.6 10-4.7 0-8-3.2-8.7-7.8z"/><ellipse cx="11.8" cy="14.5" rx="8.7" ry="2.7" fill="#e3e6ee"/><path fill="#c9ccd4" d="M2.2 16.5c1.7 3.5 1.5 6 .9 8.3-.4 1.7-2.6 1.5-2.7-.2-.1-2.4 1.6-4.6 1.8-8.1z"/></svg>',
  file: '<svg viewBox="0 0 32 32"><g transform="rotate(45 16 16)"><path fill="#a4683c" d="M12.8 23c-.6 2.5-.2 7.5 1 9.5h4.4c1.2-2 1.6-7 1-9.5z"/><path fill="#d9ab55" d="M13.5 21.2h5V23.4h-5z"/><path fill="#b9b4bd" d="M13 21V-1.2L15.2-4h2.2L19 -1.2V21z"/><path stroke="#5d5663" stroke-width="1.1" d="m13 1 6 3.5M13 5l6 3.5M13 9l6 3.5M13 13l6 3.5M13 17l6 3.5M13-2.5l6 3.2"/></g></svg>',
  jar: '<svg viewBox="0 0 32 32"><path fill="#9cc53b" fill-opacity=".38" stroke="#cfe0a8" stroke-width="1.6" d="M8 11c-2 1.5-2.5 3-2.5 5v10c0 2.5 1.5 4 4 4h13c2.5 0 4-1.5 4-4V16c0-2-.5-3.5-2.5-5z"/><path fill="#a5525a" d="M8 4.2C12 2 20 2 24 4.2l1 3.8 2 4.2-3-.8-2.5 1.3-2.7-1.3L16 12.7l-2.8-1.3-2.7 1.3L8 11.4l-3 .8L7 8z"/><path stroke="#e0bd84" stroke-width="1.5" d="M7.2 8.2c5 1.3 12.6 1.3 17.6 0"/><path fill="#efe3c8" d="m13 17.5 7-1 1 7-7 1z"/><circle cx="17" cy="20.5" r="1.3" fill="#2a1a22"/></svg>',
  nose: '<svg viewBox="0 0 22 20"><path class="fill" d="M11 1c0 6-8.5 8.5-8.5 13.2 0 2.8 2.7 3.8 5 3.1.3 1 .8 1.7 1.8 1.7H12V1z"/><path d="M16 6c1.8 1.6-1.8 3.4 0 5.2s-1.8 3.4 0 5.3M20 4c1.8 1.6-1.8 3.4 0 5.2s-1.8 3.4 0 5.3"/></svg>',
  nail: '<svg viewBox="0 0 20 20"><path fill="#c9c3c8" d="m3 6.5 3.5-4 2 1.7-.9 1.1 9.6 12.2L6.2 7.2 5 8.3z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
}
// Words that strings.ts does not have yet. Whatever it has wins.
const WORDS: Record<string, [string, string, string]> = {
  'bench.hold': ['mantén premut', 'mantén pulsado', 'hold'],
  'bench.do': ['Fes-ho', 'Hazlo', 'Do it'],
  'bench.do.paint': ['Pinta', 'Pinta', 'Paint'],
  'bench.do.lead': ['Aboca', 'Vierte', 'Pour'],
  'bench.do.file': ['Llima', 'Lima', 'File'],
  'bench.guide.paint': ['Agafa el pinzell', 'Coge el pincel', 'Pick up the brush'],
  'bench.guide.turn': ["Gira el dau: posa l'1 amunt", 'Gira el dado: pon el 1 arriba', 'Turn the die: bring the 1 up'],
  'bench.guide.hold': ["Mantén premut «Pinta»: l'1 serà un 2", 'Mantén pulsado «Pinta»: el 1 será un 2', 'Hold “Paint”: the 1 becomes a 2'],
  'bench.guide.done': ['Una rata menys. Ningú no ha vist res.', 'Una rata menos. Nadie ha visto nada.', 'One rat fewer. Nobody saw a thing.'],
  'bench.pickTool': ['Tria una eina', 'Elige una herramienta', 'Pick a tool'],
  'bench.no.jobs': ["No queden feines. L'espelma mana.", 'No quedan trabajos. Manda la vela.', 'No jobs left. The candle decides.'],
  'bench.no.full': ['Ja no hi cap ni un punt més', 'Ya no cabe ni un punto más', 'No room for another pip'],
  'bench.no.mirror': ['Un mirall no es pinta', 'Un espejo no se pinta', "You can't paint a mirror"],
  'bench.no.lead': ['Aquest dau ja porta plom', 'Este dado ya lleva plomo', 'This die already has lead in it'],
  'bench.no.filed': ['Aquesta cara ja està llimada', 'Esta cara ya está limada', 'This face is already filed'],
  'bench.no.stump': ['Dues llimades i prou: ja no semblaria un dau', 'Dos limados y basta: ya no parecería un dado', "Two cuts is plenty: it wouldn't look like a die"],
  'bench.no.part': ['Aquest dau ja porta una peça', 'Este dado ya lleva una pieza', 'This die already has a part'],
  'bench.part': ['Peces', 'Piezas', 'Parts'],
  'bench.take': ['Me la quedo', 'Me la quedo', "I'll take it"],
  'bench.which': ['Per quin dau de la taula el canvies?', '¿Por qué dado de la mesa lo cambias?', 'Which die on the table does it replace?'],
  'bench.toTable': ['A la taula', 'A la mesa', 'To the table'],
  'bench.toSleeve': ['A la màniga', 'A la manga', 'Up the sleeve'],
  'bench.toBone': ["Canvia'l per un d'honrat", 'Cámbialo por uno honrado', 'Swap for an honest one'],
  'bench.toVice': ['Al cargol', 'Al tornillo', 'Back to the vice'],
  'bench.again': ['20 més', '20 más', '20 more'],
  'bench.skip': ['Va, va!', '¡Venga, va!', 'Hurry up!'],
  'bench.promised': ['promès', 'prometido', 'promised'],
  'bench.came': ['ha sortit', 'ha salido', 'came up'],
  'bench.left.jobs': ['Encara et queden feines: {n}.', 'Aún te quedan trabajos: {n}.', 'You still have jobs left: {n}.'],
  'bench.left.part': ['Tens una peça estranya per triar.', 'Tienes una pieza rara por elegir.', 'There is a strange part to choose.'],
  'bench.stay': ['Em quedo', 'Me quedo', 'Stay'],
  'bench.go': ['Marxo igualment', 'Me voy igual', 'Go anyway'],
  'bench.face': ['Cara {n}: {p}%', 'Cara {n}: {p}%', 'Face {n}: {p}%'],
}
const AT: Record<Lang, 0 | 1 | 2> = { ca: 0, es: 1, en: 2 }, known = new Set<string>(KEYS)
const say = (key: string, vars: Record<string, string | number> = {}) => (known.has(key) ? t(key, vars) : WORDS[key][AT[settings.lang]].replace(/\{(\w+)\}/g, (all, k: string) => String(vars[k] ?? all)))
const CELLS: Record<string, [number, number]> = { a: [8, 8], b: [24, 8], c: [8, 16], d: [16, 16], e: [24, 16], f: [8, 24], g: [24, 24], h: [16, 9] }
const PIPS = ['', 'd', 'ag', 'adg', 'abfg', 'abdfg', 'abcefg', 'abcefgh']
/** A face as it is now. What you added is green. */
const drawn = (d: Die, f: Face) => {
  const n = d.pips[f]; if (n === 0) return '<svg viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" rx="7" fill="#efe3c8"/><rect x="5" y="5" width="22" height="22" rx="3" fill="#a9bcc6"/><path d="M8 24 24 8M8 16l8-8" stroke="#fff" stroke-width="3"/></svg>'
  const mine = d.paint.includes(f) || n === 7 ? n - f : 0, old = n - mine, dots = [...PIPS[n]].map((k, i) => `<circle cx="${CELLS[k][0]}" cy="${CELLS[k][1]}" r="3.2" fill="${i >= old ? '#6f9a12' : '#2a1a22'}"/>`).join('')
  return `<svg viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" rx="7" fill="#efe3c8"/>${dots}</svg>`
}
/** The chance of each face when this die is thrown alone. Ice always lands on what suits you, and a hiccup hops again on three or less. */
function chances(d: Die) {
  const p = odds(d); if (d.part === 'ice') return [0, 0, 0, 0, 0, 0, 1]; if (d.part !== 'hiccup') return p
  const low = p.reduce((a, x, f) => a + (f && d.pips[f] <= 3 ? x : 0), 0); return p.map((x, f) => (f && d.pips[f] > 3 ? x : 0) + low * x)
}

export class Bench {
  private view = new BenchView(); readonly scene: THREE.Scene = this.view.scene; readonly camera: THREE.PerspectiveCamera = this.view.camera
  /** Give it something to do and a pause button appears in the corner. */
  onPause: (() => void) | null = null
  private run: Run | null = null; private done = () => {}; private saved = () => {}
  private root: HTMLElement; private e = {} as Record<'tip' | 'gossip' | 'nailed' | 'stage' | 'hint' | 'swipe' | 'jobs' | 'jars' | 'pad' | 'odds' | 'tools' | 'card' | 'cardName' | 'cardWhat' | 'chart' | 'bars' | 'result' | 'tableName' | 'smell' | 'row' | 'spare' | 'sleeveName' | 'bagName' | 'ask' | 'askText' | 'moves', HTMLElement>
  private b = {} as Record<'pause' | 'do' | 'part' | 'take' | 'backJars' | 'try' | 'next' | 'back' | 'stay' | 'go' | 'toTable' | 'toSleeve' | 'toBone' | 'more', HTMLButtonElement>
  private toolB = {} as Record<Tool, HTMLButtonElement>; private faceB: HTMLButtonElement[] = []; private slots: Slot[] = []; private jarB: HTMLButtonElement[] = []; private bars: { n: HTMLElement; bar: HTMLElement; mark: HTMLElement; face: HTMLElement }[] = []
  private mode: Mode = 'work'; private die: Die | null = null; private tool: Tool | null = null; private jar: PartId | null = null; private page = 0; private worked = false; private lang: Lang = 'en'
  private p = -1; private dirty = true; private finger: { id: number; x: number; y: number; t: number; far: number } | null = null; private carry: { die: Die; x: number; y: number } | null = null
  private tally = FACES.map(() => 0); private thrown = 0; private rnd = rng(Math.floor(Math.random() * 1e9)); private was: { id: number; p: number[] } | null = null; private spaceDown = false

  constructor(root: Element) {
    this.root = el('section', 'bn', '', root); this.root.hidden = true; this.build()
    this.view.onFace = () => { this.quiet = false; if (this.run) this.sync() }; this.view.onHit = (f, heavy) => audio.hit(f, 'table', heavy); this.view.onClamp = () => { if (this.run && this.mode === 'work') audio.hit(0.25, 'die', true) }
    this.view.onThrow = (f) => this.landed(f); new ResizeObserver(() => { this.dirty = true }).observe(this.root); this.keys()
  }
  get isOpen() { return !!this.run }

  private build() {
    const { e, b, root } = this, box = (k: keyof Bench['e'], cls: string, to: Element = root, tag: 'div' | 'p' | 'span' | 'b' = 'div') => (e[k] = el(tag, cls, '', to))
    const head = el('header', 'bn-head', '', root); box('gossip', 'bn-gossip', head, 'span'); box('tip', 'bn-tip', head, 'p'); box('nailed', 'bn-nailed', head, 'p')
    b.pause = button('bn-pause', '', () => this.onPause?.(), root); b.pause.innerHTML = ICON.pause
    const stage = box('stage', 'bn-stage'); stage.addEventListener('contextmenu', (x) => x.preventDefault())
    box('jobs', 'bn-jobs', stage); box('swipe', 'bn-swipe', stage); e.swipe.innerHTML = '<svg viewBox="0 0 40 60"><path d="M20 56V10M7 23 20 8l13 15"/></svg>'; box('jars', 'bn-jars', stage); box('hint', 'bn-hint', stage, 'p'); e.hint.setAttribute('aria-live', 'polite')
    const moves = box('moves', 'bn-moves', stage)
    b.toTable = button('bn-tab', '', () => { this.go('swap') }, moves); b.toSleeve = button('bn-tab', '', () => { const s = this.run?.sleeve; if (s && this.die) this.swap(this.die, s) }, moves); b.toBone = button('bn-tab', '', () => this.honest(), moves)
    this.turning(stage)
    const pad = box('pad', 'bn-pad')
    const oddsBox = box('odds', 'bn-odds', pad); for (const f of FACES) this.faceB.push(button('bn-face', '', () => { this.view.show(f) }, oddsBox))
    const bar = box('tools', 'bn-tools', pad); for (const k of TOOLS) { const x = this.toolB[k] = button('bn-tool', '', () => this.take(k), bar); x.innerHTML = ICON[k] + '<span></span>' }
    b.part = button('bn-tool bn-partb', '', () => this.go('jars'), bar); b.part.innerHTML = ICON.jar + '<span></span>'
    b.do = holder('bn-do', '', () => this.start(), () => this.letGo(), bar); b.do.innerHTML = '<b></b><small></small>'
    const card = box('card', 'bn-card', pad); box('cardName', '', card, 'b'); box('cardWhat', '', card, 'p'); const two = el('div', 'bn-two', '', card); b.backJars = button('bn-tab', '', () => this.go(this.mode === 'fit' ? 'jars' : 'work'), two, 'back'); b.take = button('bn-tab main', '', () => this.go('fit'), two)
    const chart = box('chart', 'bn-chart', pad); box('bars', 'bn-bars', chart); for (const _ of FACES) { const c = el('div', 'bn-col', '', e.bars), n = el('b', '', '', c), well = el('div', 'bn-well', '', c), fill = el('i', '', '', well), mark = el('em', '', '', well), face = el('span', '', '', c); this.bars.push({ n, bar: fill, mark, face }) } box('result', 'bn-result', chart, 'p')
    const line = el('div', 'bn-line', '', pad); box('tableName', '', line, 'span'); box('smell', 'bn-smell', line, 'span')
    const row = box('row', 'bn-row', pad), spare = box('spare', 'bn-spare', pad), slot = (where: Where, to: Element) => { const s = { where, die: null } as unknown as Slot; s.b = button('bn-slot', '', () => this.tap(s), to); s.nose = el('span', 'bn-nose', '', s.b); s.nose.innerHTML = ICON.nose + '<i></i>'; this.dragging(s); this.slots.push(s) }
    for (let i = 0; i < 5; i++) slot('table', row)
    const sleeve = el('div', 'bn-group', '', spare); box('sleeveName', '', sleeve, 'span'); slot('sleeve', el('div', '', '', sleeve)); const bag = el('div', 'bn-group', '', spare), bagRow = (box('bagName', '', bag, 'span'), el('div', '', '', bag)); for (let i = 0; i < BAG; i++) slot('bag', bagRow); b.more = button('bn-more', '', () => { this.page++; this.sync() }, bagRow)
    const foot = el('footer', 'bn-foot', '', pad); b.back = button('bn-tab', '', () => this.go('work'), foot, 'back'); b.try = button('bn-tab', '', () => this.throwIt(), foot); b.next = button('bn-tab main', '', () => this.leave(), foot)
    const ask = box('ask', 'bn-ask', root), inner = el('div', '', '', ask); box('askText', '', inner, 'p'); const pair = el('div', 'bn-two', '', inner); b.go = button('bn-tab', '', () => this.done(), pair); b.stay = button('bn-tab', '', () => this.go('work'), pair, 'back')
  }

  open(run: Run, done: () => void, saved: () => void) {
    this.run = run; this.done = done; this.saved = saved; this.mode = 'work'; this.tool = null; this.jar = null; this.page = 0; this.worked = false; this.p = -1; this.was = null; this.carry = null; this.finger = null; this.die = null
    this.root.hidden = false; this.root.classList.remove('in'); void this.root.offsetWidth; this.root.classList.add('in'); this.view.go('vice'); this.view.take(null); this.view.have(tools(run.table)); this.view.setJobs(run.jobs, true); this.view.offer(run.offer); this.view.pickJar(null); this.view.setPile(allDice(run).reduce((a, d) => a + d.file.length, 0))
    this.put(run.dice[0], true); this.dirty = true
  }
  close() { if (!this.run) return; this.run = null; this.view.endTrial(); this.view.drop(); this.view.carry(null); this.root.hidden = true }
  resize(w: number, h: number) { this.view.size(w, h); this.dirty = true }

  // ---------- what is on the bench ----------
  private get rival() { return RIVALS[this.run!.table] }
  private stink(d: Die) { return Math.round(smell(d, this.rival.sharp, this.rival.blind)) }
  private get fresh() { const r = this.run!; return r.tries[r.table] === 0 }
  /** The tool this bench has and the one before had not. */
  private get news(): Tool | null { const r = this.run!, now = tools(r.table); return this.fresh && !this.worked && now.length > tools(r.table - 1).length ? now[now.length - 1] : null }
  private get guided() { return this.run!.table === 1 && this.fresh }
  private where(d: Die): Where { const r = this.run!; return r.sleeve?.id === d.id ? 'sleeve' : r.dice.some((x) => x.id === d.id) ? 'table' : 'bag' }
  private bag() { return this.run!.bag.filter((d) => crooked(d) || d === this.die) }
  /** A die goes into the vice. */
  private put(d: Die, first = false) {
    const from = first ? null : this.slots.find((s) => s.die?.id === d.id)?.b.getBoundingClientRect(); this.die = d; this.quiet = false; this.was = null
    this.view.hold(d, first && this.guided ? { top: 2, front: 1 } : lieOf(d), from ? { x: from.x + from.width / 2, y: from.y + from.height / 2, w: from.width, h: from.height } : null); this.sync()
  }
  private go(m: Mode) {
    if (this.mode === 'try' && m !== 'try') this.view.endTrial(); if (m === 'jars') { this.jar = null; this.view.pickJar(null) }
    this.mode = m; this.view.go(m === 'jars' || m === 'fit' ? 'jars' : m === 'try' ? 'tray' : 'vice'); this.sync()
  }
  private take(k: Tool) { this.tool = this.tool === k ? null : k; this.quiet = false; this.view.take(this.tool); this.sync() }
  private tap(s: Slot) {
    const d = s.die; if (!d || this.carry || this.p >= 0) return
    if (this.mode === 'swap') { if (s.where === 'table' && this.die) this.swap(this.die, d); else this.go('work'); return }
    if (this.mode === 'fit') { if (this.jar && fit(this.run!, this.jar, d.id)) { audio.ui('part'); this.view.pickJar(null); this.view.offer([]); this.go('work'); this.put(d); this.saved(); this.sync(); setTimeout(() => { if (this.die === d) this.view.fitted() }, 380) } return }
    if (this.mode === 'try') this.go('work'); if (this.mode === 'work' && d !== this.die) this.put(d)
  }
  private swap(a: Die, b: Die) { if (trade(this.run!, a.id, b.id)) { this.saved(); this.page = 0 } this.go('work') }
  private honest() { // the old one goes to the bag, and the honest one comes to the vice
    const d = this.die, r = this.run!; if (!d) return; const w = this.where(d), i = r.dice.findIndex((x) => x.id === d.id); if (!bone(r, d.id)) return
    this.saved(); this.sync(); this.put(w === 'sleeve' ? r.sleeve! : r.dice[i])
  }
  private leave() { const r = this.run!, could = r.jobs > 0 && allDice(r).some((d) => FACES.some((f) => tools(r.table).some((k) => canWork(r, k, d, f)))); if (could || r.offer.length) this.go('leave'); else this.done() }

  // ---------- doing it ----------
  private why(): string | null {
    const r = this.run!, d = this.die, k = this.tool, f = this.view.top; if (!d || !k) return null; if (canWork(r, k, d, f)) return null
    return say(r.jobs < 1 ? 'bench.no.jobs' : k === 'paint' ? (d.pips[f] ? 'bench.no.full' : 'bench.no.mirror') : k === 'lead' ? 'bench.no.lead' : d.file.length > 1 ? 'bench.no.stump' : 'bench.no.filed')
  }
  private start() { if (!this.run || this.mode !== 'work' || !this.tool || !this.die || this.why() || this.p >= 0) return; this.finger = null; this.view.release(true); this.p = 0; audio.ui(SOUND[this.tool]); this.root.classList.add('busy'); this.sync() }
  private letGo() { if (this.p < 0) return; this.p = -1; this.b.do.style.setProperty('--p', '0'); this.view.stop(false); this.root.classList.remove('busy'); this.sync() }
  private finish() {
    const r = this.run!, d = this.die!, k = this.tool!, f = this.workFace; this.p = -1; this.b.do.style.setProperty('--p', '0'); this.root.classList.remove('busy'); this.was = { id: d.id, p: chances(d) }
    if (work(r, k, d.id, f)) { this.worked = this.quiet = true; if (r.jobs < 1) this.tool = null; this.view.changed(d); this.view.stop(true); this.view.setJobs(r.jobs); this.view.setPile(allDice(r).reduce((a, x) => a + x.file.length, 0)); this.saved(); this.pulse(this.e.jobs); this.view.take(this.tool) } else this.view.stop(false)
    this.sync()
  }
  private workFace: Face = 1
  private pulse(e: HTMLElement) { e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse') }

  // ---------- trying it ----------
  private throwIt() {
    const d = this.die; if (!d) return
    if (this.mode === 'try' && this.thrown < THROWS) { this.view.hurry(); return }
    this.tally.fill(0); this.thrown = 0; const tops = Array.from({ length: THROWS }, (): Face => { if (d.part === 'ice') return 6; const f = pick(d, this.rnd); return d.part === 'hiccup' && d.pips[f] <= 3 ? pick(d, this.rnd) : f })
    this.go('try'); void this.view.startTrial(d, tops)
  }
  private landed(f: Face) { if (this.mode !== 'try') return; this.tally[f - 1]++; this.thrown++; this.chart(); if (this.thrown >= THROWS) { audio.ui('press'); this.sync() } }
  private chart() {
    const d = this.die!, p = chances(d), top = Math.max(0.42, ...p.slice(1).map((x) => x * 1.12), ...this.tally.map((n) => n / THROWS)), best = this.tally.indexOf(Math.max(...this.tally))
    this.bars.forEach((c, i) => { const f = FACES[i]; put(c.n, String(this.tally[i])); c.bar.style.height = `${this.tally[i] / THROWS / top * 100}%`; c.mark.style.bottom = `${p[f] / top * 100}%`; const html = drawn(d, f); if (c.face.dataset.k !== html) { c.face.dataset.k = html; c.face.innerHTML = html } })
    put(this.e.result, this.thrown < THROWS ? `${this.thrown} / ${THROWS}` : d.pips[best + 1] ? say('bench.tryResult', { face: d.pips[best + 1], n: this.tally[best] }) : `${THROWS} / ${THROWS}`)
  }

  // ---------- fingers ----------
  private turning(stage: HTMLElement) {
    stage.addEventListener('pointerdown', (x) => { if (!this.run || this.finger || (x.pointerType === 'mouse' && x.button !== 0)) return; if (this.mode === 'try') { this.view.hurry(); return } if (this.mode === 'swap') { this.go('work'); return } if (this.mode !== 'work' || !this.view.grab()) return; this.finger = { id: x.pointerId, x: x.clientX, y: x.clientY, t: x.timeStamp, far: 0 }; try { stage.setPointerCapture(x.pointerId) } catch { /* a made-up pointer in a test */ } })
    stage.addEventListener('pointermove', (x) => { const f = this.finger; if (!f || x.pointerId !== f.id) return; const dx = x.clientX - f.x, dy = x.clientY - f.y; f.far += Math.hypot(dx, dy); if (f.far < SLIDE) return; this.view.drag(dx, dy, (x.timeStamp - f.t) / 1000); f.x = x.clientX; f.y = x.clientY; f.t = x.timeStamp })
    const up = (x: PointerEvent) => { const f = this.finger; if (!f || x.pointerId !== f.id) return; this.finger = null; const tapped = f.far < SLIDE && x.type === 'pointerup', face = tapped ? this.view.faceAt(x.clientX, x.clientY) : null; this.view.release(tapped || x.timeStamp - f.t > 90); if (face) { audio.ui('press'); this.view.show(face) } this.sync() }
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up)
  }
  /** Pull a die out of its place and leave it on another, or on the vice. */
  private dragging(s: Slot) {
    let id: number | null = null, x0 = 0, y0 = 0; const { b } = s
    b.addEventListener('pointerdown', (x) => { if (id === null && this.mode === 'work' && this.p < 0) { id = x.pointerId; x0 = x.clientX; y0 = x.clientY } })
    b.addEventListener('pointermove', (x) => { if (x.pointerId !== id || !s.die) return; if (!this.carry) { if (Math.hypot(x.clientX - x0, x.clientY - y0) < SLIDE + 3) return; try { b.setPointerCapture(x.pointerId) } catch { /* a made-up pointer in a test */ } this.root.classList.add('carrying'); this.carry = { die: s.die, x: 0, y: 0 } } this.carry.x = x.clientX; this.carry.y = x.clientY; this.view.carry({ id: this.carry.die.id, x: x.clientX, y: x.clientY }); const o = this.over(x.clientX, x.clientY); for (const k of this.slots) k.b.classList.toggle('over', k === o && k !== s) })
    const up = (x: PointerEvent) => {
      if (x.pointerId !== id) return; id = null; const c = this.carry; if (!c) return; this.view.carry(null); this.root.classList.remove('carrying'); for (const k of this.slots) k.b.classList.remove('over')
      const o = x.type === 'pointerup' ? this.over(x.clientX, x.clientY) : null, on = this.e.stage.getBoundingClientRect(); setTimeout(() => { this.carry = null }) // the button also hears this finger leave
      if (o?.die && o !== s) { audio.ui('press'); this.swap(c.die, o.die) } else if (!o && x.type === 'pointerup' && x.clientX > on.left && x.clientX < on.right && x.clientY > on.top && x.clientY < on.bottom && c.die !== this.die) { audio.ui('press'); this.put(c.die) } else this.sync()
    }
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up)
  }
  private over(x: number, y: number) { return this.slots.find((s) => { if (!s.die || !s.b.offsetParent) return false; const r = s.b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom }) }
  private keys() {
    const DIR: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    addEventListener('keydown', (x) => {
      if (!this.run || !this.root.offsetParent && this.root.hidden || x.ctrlKey || x.metaKey || x.altKey || document.querySelector('.bn')?.contains(document.activeElement) === false && document.activeElement !== document.body) return
      if (x.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement && document.activeElement !== this.b.do)) { x.preventDefault(); if (!x.repeat && this.mode === 'work') { this.spaceDown = true; this.start() } return }
      if (x.repeat) return; const n = /^(?:Digit|Numpad)([1-5])$/.exec(x.code), d = DIR[x.code]
      if (n) this.tap(this.slots[Number(n[1]) - 1]); if (x.code === 'KeyT') this.throwIt()
      if (d && this.mode === 'work' && this.view.grab()) { x.preventDefault(); this.view.nudge(d[0], d[1]) }
    })
    addEventListener('keyup', (x) => { if (x.code === 'Space' && this.spaceDown) { this.spaceDown = false; this.letGo() } })
    addEventListener('blur', () => { this.spaceDown = false; if (this.run) { this.letGo(); if (this.finger) { this.finger = null; this.view.release(true) } } })
  }

  // ---------- what the page says ----------
  private hintText(): [string, boolean] { // the text, and whether it is a refusal
    const r = this.run!, d = this.die, k = this.tool, top = this.view.top, n = this.news
    if (this.mode === 'swap') return [say('bench.which'), false]; if (this.mode !== 'work' || !d) return ['', false]
    if (this.guided) { if (!this.worked && r.jobs) { if (!k) return [say('bench.guide.paint'), false]; if (d.pips[top] === 1) return [say('bench.guide.hold'), false]; return [d.pips.includes(1, 1) && !this.why() ? say('bench.guide.turn') : this.why() ?? say('bench.guide.turn'), !!this.why()] } if (this.worked && !r.jobs && this.rat) return [say('bench.guide.done'), false] }
    const no = this.why(); if (no) return [this.quiet ? '' : no, true]; if (k) return [k === 'paint' ? say('bench.paint.what') : this.gain(k, top), false]; if (n) return [`${say('bench.' + n)}: ${say(`bench.${n}.what`)}`, false]
    return [r.jobs ? say('bench.pickTool') : r.offer.length ? say('bench.offer') : say('bench.no.jobs'), false]
  }
  /** What the tool in hand would do to the face on top, in the same numbers as the row of faces. */
  private gain(k: 'lead' | 'file', f: Face) {
    const d = this.die!, after: Die = { ...d, lead: k === 'lead' ? opposite(f) : d.lead, file: k === 'file' ? [...d.file, f] : d.file }, pc = (x: Die) => Math.round(chances(x)[f] * 100)
    return say(`bench.${k}.gain`, { a: pc(d), b: pc(after) })
  }
  private rat = false; private quiet = false // quiet: the refusal would be about what was done just now
  private sync() {
    const r = this.run; if (!r) return; const { e, b, mode } = this, d = this.die!, top = this.view.top, on = mode === 'work', pool = this.bag(), pages = Math.max(1, Math.ceil(pool.length / BAG)); this.lang = settings.lang; this.page %= pages; this.dirty = true
    this.root.dataset.mode = mode; show(b.pause, !!this.onPause); b.pause.setAttribute('aria-label', t('pause.title')); this.root.classList.toggle('paus', !!this.onPause)
    put(e.gossip, say('bench.gossip')); put(e.tip, say('tip.' + this.rival.id)); show(e.nailed, !!r.nailed); show(e.gossip, !r.nailed); if (r.nailed) e.nailed.innerHTML = `${ICON.nail}<span>${say('bench.nailed')}</span>`
    put(e.jobs, say('bench.jobs', { n: r.jobs })); show(e.jobs, on || mode === 'swap' || mode === 'leave')
    const [hint, no] = this.hintText(); show(e.hint, !!hint); put(e.hint, hint); e.hint.classList.toggle('no', no)
    const guide = on && this.guided && !this.worked && r.jobs > 0 && this.tool === 'paint' && this.p < 0 ? this.view.wayTo((d.pips.indexOf(1, 1) || 1) as Face) : null; show(e.swipe, !!guide && d.pips.indexOf(1, 1) > 0); if (guide) e.swipe.dataset.way = guide
    // odds
    show(e.odds, on || mode === 'swap' || mode === 'leave'); const p = chances(d), before = this.was?.id === d.id ? this.was.p : null
    this.faceB.forEach((x, i) => { const f = FACES[i], pc = Math.round(p[f] * 100), html = `${drawn(d, f)}<b>${pc}%</b>`; x.style.setProperty('--h', `${Math.min(100, p[f] * 200)}%`); if (x.dataset.k !== html) { x.dataset.k = html; x.innerHTML = html } x.classList.toggle('bn-now', f === top); const diff = before ? p[f] - before[f] : 0; x.classList.toggle('more', diff > 0.004); x.classList.toggle('less', diff < -0.004); x.setAttribute('aria-label', say('bench.face', { n: d.pips[f], p: pc })) })
    // tools
    show(e.tools, on || mode === 'swap' || mode === 'leave'); const have = tools(r.table), news = this.news
    for (const k of TOOLS) { const x = this.toolB[k]; show(x, have.includes(k)); x.disabled = r.jobs < 1; put(x.lastElementChild!, say('bench.' + k)); x.classList.toggle('on', this.tool === k); x.setAttribute('aria-pressed', String(this.tool === k)); x.classList.toggle('new', news === k && !this.tool && r.jobs > 0) }
    show(b.part, r.offer.length > 0); put(b.part.lastElementChild!, say('bench.part')); b.part.classList.toggle('new', r.table === 3 && this.fresh && !(news && !this.tool))
    b.do.disabled = !on || !this.tool || (this.p < 0 && !!this.why()); put(b.do.firstElementChild!, say(this.tool ? 'bench.do.' + this.tool : 'bench.do')); put(b.do.lastElementChild!, say('bench.hold')); b.do.classList.toggle('call', this.guided && !this.worked && !!this.tool && d.pips[top] === 1 && this.p < 0)
    // jars
    const jars = mode === 'jars' || mode === 'fit'; show(e.jars, mode === 'jars'); show(e.card, jars); if (e.jars.dataset.k !== r.offer.join() + this.lang) { e.jars.dataset.k = r.offer.join() + this.lang; e.jars.replaceChildren(); this.jarB = r.offer.map((id) => button('bn-jar', say(`part.${id}.name`), () => { this.jar = id; this.view.pickJar(id); this.sync() }, e.jars)) }
    this.jarB.forEach((x, i) => { x.classList.toggle('on', r.offer[i] === this.jar); x.setAttribute('aria-pressed', String(r.offer[i] === this.jar)) }); if (jars) { put(e.cardName, mode === 'fit' ? say('bench.fit') : this.jar ? say(`part.${this.jar}.name`) : say('bench.offer')); put(e.cardWhat, this.jar ? say(`part.${this.jar}.what`) : ''); b.take.disabled = !this.jar; show(b.take, mode === 'jars'); put(b.take, say('bench.take')); put(b.backJars, t('title.back')) }
    // the tray
    show(e.chart, mode === 'try'); if (mode === 'try') { this.chart(); e.bars.dataset.key = `▮ ${say('bench.came')}   ▬ ${say('bench.promised')}` } show(b.back, mode === 'try'); put(b.back, say('bench.toVice')); show(b.next, mode !== 'try'); put(b.next, say(this.fresh ? 'bench.done' : 'bench.rematch')); put(b.try, say(mode !== 'try' ? 'bench.try' : this.thrown < THROWS ? 'bench.skip' : 'bench.again')); b.try.disabled = mode !== 'try' && !on; b.next.disabled = !on; b.next.classList.toggle('call', this.guided && this.worked && !r.jobs)
    // the dice
    const bent = r.dice.filter(crooked).length; put(e.tableName, bent > 2 ? say('bench.tooMany', { n: bent }) : say('bench.table')); e.tableName.classList.toggle('bad', bent > 2); const sum = r.dice.reduce((a, x) => a + this.stink(x), 0); const s = `${ICON.nose}${say('bench.smell', { n: sum })}`; if (e.smell.dataset.k !== s) { e.smell.dataset.k = s; e.smell.innerHTML = s } e.smell.classList.toggle('bad', sum >= 25)
    show(e.spare, !!r.sleeve || pool.length > 0); show(e.sleeveName.parentElement!, !!r.sleeve); show(e.bagName.parentElement!, pool.length > 0); put(e.sleeveName, say('bench.sleeve')); put(e.bagName, say('bench.bag')); show(b.more, pages > 1); put(b.more, `${this.page + 1}/${pages}`)
    const all = [...r.dice, r.sleeve, ...Array.from({ length: BAG }, (_, i) => pool[this.page * BAG + i] ?? null)]
    this.slots.forEach((x, i) => { const q = all[i]; x.die = q; show(x.b, !!q); if (!q) return; const k = this.stink(q); put(x.nose.lastElementChild!, String(k)); x.nose.classList.toggle('none', k === 0); x.b.classList.toggle('held', q.id === d.id); x.b.classList.toggle('ask', (mode === 'swap' && x.where === 'table') || (mode === 'fit' && !q.part)); x.b.disabled = mode === 'jars' || mode === 'leave' || (mode === 'fit' && !!q.part); x.b.setAttribute('aria-label', `${say('bench.' + x.where)}: ${q.pips.slice(1).join(' ')}. ${say('bench.smell', { n: k })}`) })
    const w = this.where(d); show(e.moves, on && this.p < 0); show(b.toTable, w !== 'table'); show(b.toSleeve, w !== 'sleeve' && !!r.sleeve); show(b.toBone, w !== 'bag' && crooked(d)); put(b.toTable, say('bench.toTable')); put(b.toSleeve, say('bench.toSleeve')); put(b.toBone, say('bench.toBone'))
    show(e.ask, mode === 'leave'); if (mode === 'leave') { put(e.askText, [r.jobs ? say('bench.left.jobs', { n: r.jobs }) : '', r.offer.length ? say('bench.left.part') : ''].filter(Boolean).join(' ')); put(b.stay, say('bench.stay')); put(b.go, say('bench.go')) }
  }
  private measure() {
    this.dirty = false; const c = (e: Element): Rect => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height } }, shown = this.slots.filter((s) => s.die)
    this.view.frame(c(this.e.stage)); const rects = shown.map((s) => c(s.b))
    this.view.row(shown.map((s, i) => ({ die: s.die, at: { ...rects[i], y: rects[i].y - 7, h: rects[i].h - 14 }, away: s.die!.id === this.die?.id && this.mode !== 'jars' && this.mode !== 'fit' })), c(this.e.pad), rects)
  }
  update(dt: number, time: number) {
    if (!this.run) return; if (settings.lang !== this.lang) this.sync()
    if (this.p >= 0 && this.tool && this.die) {
      if (this.p === 0) this.workFace = this.view.top; this.p += dt / SECONDS[this.tool]; this.b.do.style.setProperty('--p', String(Math.min(1, this.p)))
      if (this.p >= 1) { this.rat = this.die.pips[this.workFace] === 1; this.finish() } else this.view.working(this.tool, this.p, this.die.pips[this.workFace])
    }
    if (this.dirty) this.measure(); this.view.update(dt, time); const place = (x: HTMLElement, a: { x: number; y: number }) => { x.style.transform = `translate(${Math.round(a.x)}px,${Math.round(a.y)}px)` }, o = this.e.stage.getBoundingClientRect()
    if (!this.e.jobs.hidden) { const a = this.view.candleAt(), w = this.e.jobs.offsetWidth; place(this.e.jobs, { x: Math.min(a.x - o.x - w / 2, o.width - w - 4), y: o.height - 88 }) }
    if (this.mode === 'jars') this.jarB.forEach((x, i) => { const a = this.view.jarAt(i); x.style.width = `${Math.min(a.w, o.width / 3 - 8)}px`; x.style.height = `${a.h}px`; place(x, { x: a.x - o.x - Math.min(a.w, o.width / 3 - 8) / 2, y: a.y - o.y - a.h / 2 }) })
  }
}
