// Materials and the textures painted in code: the radio dial, the clock face, a handprint, a boot print.
import * as THREE from 'three'

const lam = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra })

// Small textures painted in code: wind-packed snow, bark, boards, felt roofing. Grey on purpose; the material colour tints them.
function painted(w: number, h: number, rx: number, ry: number, paint: (g: CanvasRenderingContext2D, r: () => number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  let seed = w * 31 + h * 7 + rx * 13
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  paint(c.getContext('2d')!, r)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4
  return t
}
const snowTex = painted(256, 256, 70, 105, (g, r) => {
  g.fillStyle = '#e6e9ee'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 60; i++) { // wind ripples
    const y = r() * 256, x = r() * 256, l = 40 + r() * 120
    g.strokeStyle = `rgba(150,165,190,${0.05 + r() * 0.08})`; g.lineWidth = 2 + r() * 4
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * 0.3, y - 6, x + l * 0.7, y + 6, x + l, y); g.stroke()
  }
  for (let i = 0; i < 2500; i++) { const v = 200 + r() * 55; g.fillStyle = `rgba(${v},${v},${v + 8},0.35)`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2) }
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(r() * 256, r() * 256, 1, 1) }
})
const barkTex = painted(64, 256, 2, 2, (g, r) => {
  g.fillStyle = '#6a6058'; g.fillRect(0, 0, 64, 256)
  for (let i = 0; i < 70; i++) { const x = r() * 64; g.fillStyle = `rgba(${20 + r() * 30},${18 + r() * 24},${16 + r() * 20},${0.4 + r() * 0.5})`; g.fillRect(x, r() * 256, 1 + r() * 3, 20 + r() * 90) }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,200,190,0.18)'; g.fillRect(r() * 64, r() * 256, 2 + r() * 6, 2) }
})
function boards(n: number, rx: number, ry: number, vertical = false) {
  return painted(256, 256, rx, ry, (g, r) => {
    g.fillStyle = '#8a7a66'; g.fillRect(0, 0, 256, 256)
    const s = 256 / n
    for (let i = 0; i < n; i++) {
      const v = 110 + r() * 40; g.fillStyle = `rgb(${v},${v * 0.88},${v * 0.72})`
      vertical ? g.fillRect(i * s, 0, s, 256) : g.fillRect(0, i * s, 256, s)
      for (let k = 0; k < 40; k++) { // grain
        g.strokeStyle = `rgba(40,28,16,${0.06 + r() * 0.12})`; g.lineWidth = 1
        const o = i * s + r() * s; g.beginPath()
        vertical ? (g.moveTo(o, 0), g.lineTo(o + (r() - 0.5) * 4, 256)) : (g.moveTo(0, o), g.lineTo(256, o + (r() - 0.5) * 4)); g.stroke()
      }
      if (r() < 0.5) { const kx = r() * 256, ky = i * s + s / 2; g.fillStyle = 'rgba(40,26,14,0.5)'; g.beginPath(); vertical ? g.ellipse(ky, kx, 3, 5, 0, 0, 7) : g.ellipse(kx, ky, 5, 3, 0, 0, 7); g.fill() }
      g.fillStyle = 'rgba(18,12,8,0.85)'; vertical ? g.fillRect(i * s, 0, 2, 256) : g.fillRect(0, i * s, 256, 2)
    }
  })
}
const feltTex = painted(128, 128, 3, 2, (g, r) => {
  g.fillStyle = '#5a5a5e'; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 1500; i++) { const v = 40 + r() * 60; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(r() * 128, r() * 128, 1, 1) }
  for (let y = 0; y < 128; y += 32) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, y, 128, 2) }
})
const metalTex = painted(64, 64, 1, 1, (g, r) => {
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${90 + r() * 60},${50 + r() * 30},20,${r() * 0.35})`; g.beginPath(); g.arc(r() * 64, r() * 64, 1 + r() * 5, 0, 7); g.fill() }
})

// Falling snow. A flake that passes right in front of the lens would be drawn as a huge flat square, so the
// flakes are soft round dots and never grow past a few pixels on the low-res tape.
function flakeMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.7)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 32, 32)
  const m = new THREE.PointsMaterial({ color: 0xeef2ff, size: 0.05, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.8, depthWrite: false })
  m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  gl_PointSize = clamp(gl_PointSize, 1.0, 4.0);') }
  return m
}

export const M = {
  snow: lam(0xffffff, { vertexColors: true, map: snowTex, emissive: 0x1c2436, emissiveIntensity: 1 }),
  snowBlock: lam(0xe8eef4, { emissive: 0x141a28 }),
  snowLeaf: lam(0xdfe6ee, { emissive: 0x141a28 }),
  water: lam(0x0b1218, { transparent: true, opacity: 0.85 }),
  wood: lam(0xe0d0bc, { map: boards(4, 1, 1) }), floor: lam(0xd0b8a0, { map: boards(9, 1, 1, true) }), wall: lam(0xf0e0c8, { map: boards(12, 1, 1) }), gable: lam(0xf0e0c8, { side: THREE.DoubleSide, map: boards(8, 1, 1) }), roof: lam(0x8a8a90, { map: feltTex }), ceiling: lam(0xd8c8b0, { map: boards(10, 1, 1, true) }),
  frame: lam(0x3a2e22), glass: new THREE.MeshPhongMaterial({ color: 0x182028, transparent: true, opacity: 0.28, shininess: 90, specular: 0x667788, depthWrite: false }),
  door: lam(0xc69b72, { map: boards(6,1,1,true) }), metal: new THREE.MeshPhongMaterial({color:0x85888c,shininess:35}), desk: lam(0xc5ac90, { map: boards(5,1,1) }), radio: lam(0x2c2d2a), knob: lam(0x161616), book: lam(0x6e2a22),
  chair: lam(0x4a3828), plate: new THREE.MeshPhongMaterial({color:0xe6e1d6,shininess:70}), lentils: lam(0x6a4a2a), bunk: lam(0x4a3a2a), blanket: lam(0x3c4a3a), stove: lam(0x222222),
  coat: lam(0x3a4a2a), boot: lam(0x1e1a16), paper: lam(0xe6e0cc), hand: lam(0x111111),
  planks: lam(0xd0b898, { map: boards(7, 1, 1, true) }), generator: lam(0x8a9a5a, { map: metalTex }), can: lam(0x8a2018), screen: lam(0xdedad0), post: lam(0xa0a0a0, { map: metalTex }), barrier: lam(0xb02a20),
  myCar: new THREE.MeshPhongMaterial({color:0x486684,shininess:60}), opCar: lam(0x6a6a5a), reliefCar: lam(0x8a8a86), marker: lam(0xd06a18), tent: lam(0x3a5a6a), stone: lam(0x5a5a5c),
  bark: lam(0xd3c5b7, { map: barkTex }), needles: lam(0x1e2a22), figure: lam(0x24201c),
  flake: flakeMaterial(),
}

function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }

// The tuning dial. 1 to 9 on an arc, a red needle, a signal meter; channel 7 has a small red dot.
export function radioFace() {
  const [c, g] = canvas(512, 224)
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace
  let last = ''
  function draw(freq: number, signal: number, on: boolean, vol = 0.5) {
    const key = [freq.toFixed(3), signal.toFixed(2), on, vol.toFixed(2)].join()
    if (key === last) return
    last = key
    g.fillStyle = on ? '#2a1a08' : '#0c0a08'; g.fillRect(0, 0, 512, 224)
    if (on) { const rg = g.createRadialGradient(256, 210, 20, 256, 180, 300); rg.addColorStop(0, 'rgba(255,170,60,0.55)'); rg.addColorStop(1, 'rgba(120,60,10,0.05)'); g.fillStyle = rg; g.fillRect(0, 0, 512, 224) }
    const cx = 256, cy = 260, R = 210, a0 = -Math.PI * 0.78, a1 = -Math.PI * 0.22
    const ang = (f: number) => a0 + (a1 - a0) * (f - 0.5) / 9
    g.strokeStyle = on ? '#ffc070' : '#3a3026'; g.fillStyle = g.strokeStyle; g.lineWidth = 3
    g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke()
    g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
    for (let f = 0.5; f <= 9.5; f += 0.25) {
      const a = ang(f), major = Math.abs(f - Math.round(f)) < 0.01, l = major ? 22 : 9
      g.lineWidth = major ? 3 : 1.5
      g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a) * (R - l), cy + Math.sin(a) * (R - l)); g.stroke()
      if (major && f >= 1 && f <= 9) g.fillText(String(f), cx + Math.cos(a) * (R - 44), cy + Math.sin(a) * (R - 44))
    }
    const a7 = ang(7); g.fillStyle = on ? '#ff3020' : '#401008'; g.beginPath(); g.arc(cx + Math.cos(a7) * (R + 10), cy + Math.sin(a7) * (R + 10), 5, 0, 7); g.fill()
    // needle
    const an = ang(freq)
    g.strokeStyle = on ? '#ff2a14' : '#501a10'; g.lineWidth = 4
    g.beginPath(); g.moveTo(cx + Math.cos(an) * 60, cy + Math.sin(an) * 60); g.lineTo(cx + Math.cos(an) * (R + 6), cy + Math.sin(an) * (R + 6)); g.stroke()
    // signal meter
    for (let i = 0; i < 8; i++) { g.fillStyle = on && signal * 8 > i ? (i > 5 ? '#ff6030' : '#ffb050') : '#2a2016'; g.fillRect(452, 180 - i * 20, 34, 14) }
    // volume pips on the left
    for (let i = 0; i < 6; i++) { g.fillStyle = on && vol * 6 > i ? '#90a070' : '#1a1a12'; g.fillRect(24, 180 - i * 20, 20, 12) }
    texture.needsUpdate = true
  }
  draw(4, 0, false)
  return { texture, draw }
}

export function clockFace() {
  const [c, g] = canvas(256, 256)
  g.fillStyle = '#e8e2d2'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill()
  g.strokeStyle = '#222'; g.fillStyle = '#222'
  for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 8 : 20; g.lineWidth = i % 5 ? 2 : 6; g.beginPath(); g.moveTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.lineTo(128 + Math.sin(a) * (118 - l), 128 - Math.cos(a) * (118 - l)); g.stroke() }
  g.font = 'bold 30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; g.fillText(String(i), 128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export function handprint() {
  const [c, g] = canvas(128, 160)
  g.fillStyle = 'rgba(235,240,245,0.9)'
  g.beginPath(); g.ellipse(64, 104, 34, 38, 0, 0, 7); g.fill()
  const fingers = [[24, 66, -0.5, 30], [42, 40, -0.15, 44], [64, 32, 0, 48], [86, 40, 0.15, 44], [102, 62, 0.4, 36]]
  for (const [x, y, r, l] of fingers) { g.save(); g.translate(x, y); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 9, l / 2, 0, 0, 7); g.fill(); g.restore() }
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; g.fillRect(Math.random() * 128, Math.random() * 160, 2, 2) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export function footprintTex() {
  const [c, g] = canvas(64, 128)
  g.fillStyle = 'rgba(70,85,105,0.9)'
  g.beginPath(); g.ellipse(32, 40, 22, 34, 0, 0, 7); g.fill()
  g.beginPath(); g.ellipse(32, 100, 17, 22, 0, 0, 7); g.fill()
  g.fillStyle = 'rgba(40,50,65,0.9)'
  for (let y = 14; y < 70; y += 9) g.fillRect(14, y, 36, 3)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
