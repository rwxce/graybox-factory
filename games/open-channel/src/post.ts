// The videotape look: the scene gets a light pass of chroma bleed, wobble, grain, scanlines and a
// vignette. The same pass does every transition: a frozen frame that dissolves into the new one along a line
// (the needle, a tree), steam that turns white and clears into fog, eyelids, and the rewind when you are caught.
import * as THREE from 'three'
import { tune } from './tuning.js'

const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const frag = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene, tPrev;
uniform vec2 res;
uniform float time, grain, prevMix, lineX, lineW, prevZoom, curZoom, white, lid, rewind, flicker, gray, dawn;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 tapeSample(sampler2D t, vec2 uv){
  float o = 0.00022 + rewind * 0.01;
  return vec3(texture2D(t, uv + vec2(o, 0.0)).r, texture2D(t, uv).g, texture2D(t, uv - vec2(o, 0.0)).b);
}
void main(){
  vec2 uv = vUv;
  float line = floor(uv.y * res.y * 0.5);
  float wob = (rnd(vec2(line, floor(time * 30.0))) - 0.5) * 0.0012 + sin(uv.y * 40.0 + time * 3.0) * 0.0004;
  float band = 1.0 - smoothstep(0.0, 0.03, abs(fract(uv.y * 0.7 - time * 0.06) - 0.5) - 0.47);
  wob += band * (rnd(vec2(line, time)) - 0.5) * 0.01;
  wob += rewind * (rnd(vec2(line * 0.1, floor(time * 20.0))) - 0.5) * 0.08;
  uv.x += wob * (0.055 + rewind);
  vec2 cu = 0.5 + (uv - 0.5) / curZoom;
  vec3 col = tapeSample(tScene, cu);
  if (prevMix > 0.0) {
    vec2 pu = vec2(lineX, 0.5) + (uv - vec2(lineX, 0.5)) / prevZoom;
    vec3 pc = tapeSample(tPrev, pu);
    float m = prevMix;
    if (lineW > 0.0) { float d = abs(uv.x - lineX); float r = (1.0 - prevMix) * 1.3 - 0.1; m = clamp((d - r) / lineW + 0.5, 0.0, 1.0); }
    col = mix(col, pc, clamp(m, 0.0, 1.0));
  }
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(l), 0.28 + gray * 0.72);
  col = pow(max(col, 0.0), vec3(0.73)); // lift the shadows a little so the grain does not crush them
  col = col * vec3(0.96, 1.0, 1.05) + vec3(0.026, 0.03, 0.04);
  col *= 1.0 - flicker;
  col += (rnd(uv * res + time) - 0.5) * grain;
  col += band * 0.006;
  col *= 0.99 + 0.01 * sin(vUv.y * res.y * 1.6);
  vec2 v = vUv - 0.5; col *= 1.0 - dot(v, v) * 0.6;
  col = mix(col, vec3(0.82, 0.84, 0.86), white);
  float e = abs(vUv.y - 0.5) * 2.0 + pow(abs(vUv.x - 0.5) * 2.0, 2.0) * 0.3 * lid, edge = 1.12 - lid * 1.25;
  col *= 1.0 - smoothstep(edge - 0.1, edge, e);
  col = mix(col, col * vec3(1.05, 0.98, 0.9), dawn);
  gl_FragColor = vec4(col, 1.0);
}`

export class Post {
  extraGrain = 0
  rtA: THREE.WebGLRenderTarget; rtB: THREE.WebGLRenderTarget; useB = false
  mat: THREE.ShaderMaterial; quad: THREE.Mesh; scene = new THREE.Scene(); cam = new THREE.Camera()
  u: Record<string, { value: any }>
  constructor(private r: THREE.WebGLRenderer) {
    const mk = () => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace, samples: matchMedia("(pointer: fine)").matches ? 4 : 0 })
    this.rtA = mk(); this.rtB = mk()
    this.u = { tScene: { value: null }, tPrev: { value: null }, res: { value: new THREE.Vector2() }, time: { value: 0 }, grain: { value: 0.1 }, prevMix: { value: 0 }, lineX: { value: 0.5 }, lineW: { value: 0 }, prevZoom: { value: 1 }, curZoom: { value: 1 }, white: { value: 0 }, lid: { value: 0 }, rewind: { value: 0 }, flicker: { value: 0 }, gray: { value: 0 }, dawn: { value: 0 } }
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false; this.scene.add(this.quad)
  }
  resize(w: number, h: number) {
    const s = tune.pixel * this.r.getPixelRatio(), pw = Math.max(64, Math.round(w * s)), ph = Math.max(64, Math.round(h * s))
    this.rtA.setSize(pw, ph); this.rtB.setSize(pw, ph); this.u.res.value.set(pw, ph)
  }
  // Freeze what is on screen now; the next frames go to the other target, so the frozen one can dissolve away.
  freeze() { this.useB = !this.useB; this.u.tPrev.value = (this.useB ? this.rtA : this.rtB).texture }
  render(scene: THREE.Scene, camera: THREE.Camera, time: number, rig: {scene:THREE.Scene,eye:THREE.Camera}) {
    const rt = this.useB ? this.rtB : this.rtA
    this.r.setRenderTarget(rt); this.r.render(scene, camera)
    this.r.autoClear=false
    this.r.clearDepth()
    this.r.render(rig.scene,rig.eye)
    this.r.autoClear=true
    this.u.tScene.value = rt.texture; this.u.time.value = time; this.u.grain.value = tune.grain + this.extraGrain
    this.r.setRenderTarget(null); this.r.render(this.scene, this.cam)
  }
}
