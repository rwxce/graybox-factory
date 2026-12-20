// The thin layer of interface: the tape's on-screen display, subtitles, the prompt, choices, the phone, the page.
import { copy } from './strings'

const $ = (id: string) => document.getElementById(id)!
export class Hud {
  private last: Record<string, string> = {}
  private objTimer = 0
  private set(id: string, html: string) { if (this.last[id] !== html) { this.last[id] = html; $(id).innerHTML = html } }
  osd(stamp: string, counter: string, chapter: string, hint: string) {
    this.set('stamp', stamp); this.set('counter', counter); this.set('chapter', chapter); this.set('hint', hint)
  }
  objective(text: string) {
    const el = $('obj'); el.textContent = text; el.classList.remove('show'); void el.offsetWidth
    if (text) el.classList.add('show')
    clearTimeout(this.objTimer); this.objTimer = window.setTimeout(() => el.classList.remove('show'), 7000)
  }
  subtitle(who: string | null, text: string, thought: boolean, opacity = 1) {
    const html = text ? (who ? `<b>${who}</b>` : '') + `<span class="${thought ? 'thought' : ''}">${esc(text)}</span>` : ''
    this.set('sub', html); $('sub').style.opacity = String(Math.min(1, opacity))
  }
  // A line of Jan's logbook coming true: the strip of paper, in his hand, while it happens.
  private logTimer = 0
  logLine(head: string, line: string) {
    const el = $('logline'); el.querySelector('small')!.textContent = head; el.querySelector('p')!.textContent = line
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show')
    clearTimeout(this.logTimer); this.logTimer = window.setTimeout(() => el.classList.remove('show'), 6500)
  }
  // Why it got you: a caption over the shots of what you missed.
  why(head: string, line: string) {
    const el = $('why'); el.querySelector('small')!.textContent = head; el.querySelector('p')!.textContent = line
    el.classList.toggle('show', !!line)
  }
  prompt(label: string, progress: number) {
    const el = $('prompt')
    this.set('prompt', label ? `<kbd>${document.body.classList.contains('touch') ? '●' : 'E'}</kbd><span>${esc(label)}</span>${progress > 0 ? `<i style="width:${Math.round(progress * 100)}%"></i>` : ''}` : '')
    el.classList.toggle('on', !!label)
  }
  choices(opts: string[] | null, pick?: (i: number) => void) {
    const el = $('choices'); el.innerHTML = ''
    el.hidden = !opts
    if (!opts) return
    opts.forEach((o, i) => {
      const b = document.createElement('button'); b.type = 'button'
      b.innerHTML = `<kbd>${i + 1}</kbd><span>${esc(o)}</span>`
      b.addEventListener('click', (e) => { e.stopPropagation(); pick?.(i) })
      el.appendChild(b)
    })
  }
  notify(on: boolean) { $('notify').hidden = !on }
  phoneShow(on: boolean) {
    const phone = $('phone')
    document.body.classList.toggle('reading', on)
    phone.hidden = false
    phone.classList.toggle('lower', !on)
    phone.onanimationend = () => { if (phone.classList.contains('lower')) phone.hidden = true }
  }
  phoneRender(msgs: { mine: boolean; text: string; at: string }[], draft: string | null, now: string) {
    this.set('msgs', msgs.map((m) => `<p class="${m.mine ? 'mine' : ''}"><span>${esc(m.text)}</span><time>${m.at}${m.mine ? ' · ' + copy.delivered : ''}</time></p>`).join(''))
    this.set('ptime', now)
    $('draft').textContent = draft ?? ''
    ;($('send') as HTMLButtonElement).hidden = !draft
    const box = $('msgs'); box.scrollTop = box.scrollHeight
  }
  page(text: string | null, kind = 'book') {
    const el = $('page'); el.hidden = !text; el.className = kind
    if (!text) return
    el.querySelector('div')!.innerHTML = text.split('\n').map((l) => l.startsWith('~') ? `<p class="hand">${esc(l.slice(1))}</p>` : `<p>${esc(l)}</p>`).join('')
  }
  touchButtons(mode: string, target: boolean, torch: boolean) {
    const key = mode + target + torch
    if (this.last.tb === key) return
    this.last.tb = key
    $('b-use').classList.toggle('hot', target || mode === 'seated')
    $('b-up').hidden = mode !== 'down'
    $('b-torch').classList.toggle('on', torch)
    document.body.dataset.mode = mode
  }
}
function esc(s: string) { return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!) }
