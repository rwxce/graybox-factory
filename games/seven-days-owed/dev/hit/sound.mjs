// The sound of a film: the events it logged, played by the game's own desk without speakers.   node dev/hit/sound.mjs <dev server url> <folder> [...]
import { chromium } from '@playwright/test'
import { quiet } from '../../../../skills/make-game/template/dev/quiet.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
const [url, ...dirs] = process.argv.slice(2), b = await quiet(chromium).launch(), p = await b.newPage(); await p.goto(url)
await Promise.all(dirs.map(async (d) => {
  const L = JSON.parse(readFileSync(d + '/log.json')), seconds = Math.ceil(L.rows.length / L.hz)
  const cues = L.rows.flatMap((r) => r.events.map((e) => ({ at: 0.004 + r.f / L.hz, type: e.type, e: { kind: e.kind, n: e.n, tier: e.tier, way: e.way }, dx: e.dx, scene: { biome: 'village', foe: e.foe } })))
  const r = await p.evaluate(async ({ cues, seconds }) => {
    const { render } = await import('/src/audio/offline.ts'), [l, r] = await render({ seconds, cues }), out = new Int16Array(l.length * 2); let peak = 0
    for (let i = 0; i < l.length; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); out[i * 2] = l[i] * 32767; out[i * 2 + 1] = r[i] * 32767 }
    let s = ''; const u = new Uint8Array(out.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768))
    return { data: btoa(s), peak }
  }, { cues, seconds })
  const pcm = Buffer.from(r.data, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(d + '/sound.wav', Buffer.concat([h, pcm])); console.log(d, 'peak', r.peak.toFixed(2))
}))
await b.close()
