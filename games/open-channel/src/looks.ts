// Materials and the textures painted in code: the radio dial, the clock face, a handprint, a boot print.
import * as THREE from 'three'

const lam = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra })

import {finish} from './surfaces'
const timber=finish('weathered_plank_siding',2,1,1.05)
const fabric=finish('denim_fabric_03',2,2,.8,0xb0a991)
const worn=finish('rusty_painted_metal',1,1,.65)
const snow=finish('snow_02',51,94,.85)
snow.vertexColors=true;snow.emissive.setHex(0x101726)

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
  snow, snowBlock: finish('snow_02',1,1,.6),
  water: lam(0x0b1218, { transparent: true, opacity: 0.85 }),
  wood: finish('wood_table_worn'), floor: finish('old_wooden_floor_02',2,2), wall:timber,
  gable: Object.assign(timber.clone(),{side:THREE.DoubleSide}), roof:worn, ceiling:timber,
  frame: lam(0x3a2e22), glass: new THREE.MeshPhongMaterial({ color: 0x182028, transparent: true, opacity: 0.28, shininess: 90, specular: 0x667788, depthWrite: false }),
  door: finish('wood_table_worn',1,1,.7), metal: new THREE.MeshPhongMaterial({color:0x85888c,shininess:35}), desk: finish('wood_table_worn'), radio: lam(0x2c2d2a), knob: lam(0x161616), book: finish('brown_leather'),
  chair: finish('wood_table_worn'), plate: new THREE.MeshPhongMaterial({color:0xe6e1d6,shininess:70}), lentils: lam(0x6a4a2a), bunk: lam(0x4a3a2a), blanket: fabric, wool: finish('denim_fabric_03',3,3,.9,0xb05a44), sheet: lam(0xd8d2c2), stove: lam(0x222222),
  coat: fabric, boot: finish('brown_leather'), paper: lam(0xe6e0cc), hand: lam(0x111111),
  planks: finish('weathered_plank_siding'), generator: worn, can: worn, screen: lam(0xdedad0), post: worn, barrier: lam(0xb02a20),
  myCar: new THREE.MeshPhongMaterial({color:0x486684,shininess:60}), opCar: lam(0x6a6a5a), reliefCar: lam(0x8a8a86), marker: lam(0xd06a18), tent: lam(0x3a5a6a), stone: lam(0x5a5a5c), drystone: drystone(),
  bark: finish('pine_bark',1,4,1.05), figure: lam(0x24201c),
  flake: flakeMaterial(),
}

// Dry-stone walling for the refuge: rough grey stones in courses, dark gaps, a little lichen. The same picture
// is its bump map, so the gaps sink in.
function drystone() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 512, 512)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < 512; ) {
    const h = 34 + rnd() * 30
    for (let x = -rnd() * 40; x < 512; ) {
      const w = 50 + rnd() * 70, v = 85 + rnd() * 55, gx = x + 3, gy = y + 3, gw = w - 6, gh = h - 6
      const grad = g.createLinearGradient(0, gy, 0, gy + gh)
      grad.addColorStop(0, `rgb(${v + 18},${v + 18},${v + 20})`); grad.addColorStop(1, `rgb(${v - 25},${v - 25},${v - 22})`)
      g.fillStyle = grad; g.beginPath(); g.roundRect(gx, gy, gw, gh, 6 + rnd() * 10); g.fill()
      if (rnd() < 0.25) { g.fillStyle = `rgba(120,130,70,${0.15 + rnd() * 0.2})`; g.beginPath(); g.ellipse(gx + rnd() * gw, gy + rnd() * gh, 6 + rnd() * 12, 4 + rnd() * 8, 0, 0, 7); g.fill() }
      for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; g.fillRect(gx + rnd() * gw, gy + rnd() * gh, 2 + rnd() * 5, 2 + rnd() * 4) }
      x += w
    }
    y += h
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping
  return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.5, roughness: 0.95, color: 0xc8c8cc })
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
