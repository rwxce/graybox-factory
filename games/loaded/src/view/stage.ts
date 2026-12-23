// The room: camera in the player's chair, one lamp, the table. Pieces hang from `scene`.
import * as THREE from 'three'
import { settings } from '../settings.ts'
import { tune } from '../tuning.ts'
export const canvas = document.querySelector<HTMLCanvasElement>('#game')!
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15
export const scene = new THREE.Scene(); scene.background = new THREE.Color('#1d1420'); scene.fog = new THREE.Fog('#1d1420', 17, 34)
export const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60)
export const LAMP = new THREE.Vector3(-3.5, 1.9, -0.9)
const HALF = 3.95 // fixed: half the width that has to fit on a phone held upright: the five dice and a finger
/** Upright: the rival on top and the dice above the buttons. Sideways: the same table, buttons at the right. */
export const frame = { wide: false, w: 1, h: 1 }
const HAT = new THREE.Vector3(0, 6.7, -5.4) // the top of the tallest hat
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), lean = { now: 0, to: 0 }
export function resize() {
  const w = innerWidth, h = innerHeight; frame.w = w; frame.h = h; frame.wide = w > h * 1.05
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h
  place()
}
function place() {
  const { w, h, wide } = frame, k = lean.now * (wide ? 1 : 0.15) // upright there is no room to come closer: the outer dice would leave the picture
  camera.fov = wide ? 38 : 46; camera.rotation.set(0, 0, 0)
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dist = wide ? 14.4 : Math.max(9.4, HALF / (tan * camera.aspect) - 0.6)
  const tilt = THREE.MathUtils.degToRad(wide ? 24 : 36) + k * 0.12
  aim.set(0, wide ? 1.75 : 0.3, wide ? -0.7 : 0); eye.set(0, Math.sin(tilt) * dist * (1 - k * 0.14), Math.cos(tilt) * dist * (1 - k * 0.14)).add(aim)
  camera.position.copy(eye); camera.lookAt(aim)
  // The eyes are the game: the rival's head, hat and eyebrow always fit, and so do the dice above the buttons. First the picture slides, then the chair moves back.
  const x = wide ? Math.min(w * 0.05, 70) + k * w * 0.035 : 0, floor = wide ? h - 26 : h - 178
  for (let back = 1; back < 1.6; back += 0.03) {
    camera.position.copy(eye).sub(aim).multiplyScalar(back).add(aim); camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    const hat = onPage(HAT.x, HAT.y, HAT.z).y, low = onPage(0, 0, 3.3).y, slide = Math.max(Math.min(floor - low, h * 0.04), 10 - hat)
    camera.setViewOffset(w, h, x, -slide, w, h); camera.updateProjectionMatrix(); if (low + slide <= floor + 1) break
  }
}
/** Lean over the table: 0 back in the chair, 1 over the dice. */
export const leanIn = (k: number) => { lean.to = k }
let trauma = 0
export const shake = (k: number) => { trauma = Math.min(1, trauma + k * tune.shake * settings.shake * (settings.reduced ? 0.15 : 1)) }
export function moveCamera(dt: number, t: number) {
  if (Math.abs(lean.to - lean.now) > 0.001) { lean.now += (lean.to - lean.now) * Math.min(1, dt * 3.5); place() } else if (trauma > 0) place()
  if (trauma > 0) { const a = trauma * trauma; camera.position.x += Math.sin(t * 61) * a * 0.22; camera.position.y += Math.sin(t * 47 + 1) * a * 0.18; camera.rotation.z += Math.sin(t * 53 + 2) * a * 0.012; trauma = Math.max(0, trauma - dt * 1.8) }
}
const v = new THREE.Vector3()
/** Where a point of the world falls on the page, in CSS pixels. */
export function onPage(x: number, y: number, z: number) { v.set(x, y, z).project(camera); return { x: (v.x + 1) / 2 * frame.w, y: (1 - v.y) / 2 * frame.h } }
addEventListener('resize', resize)
