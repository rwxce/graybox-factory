// Game feel: every event the player causes gets an answer they see, hear and feel.
// main.js describes each event once with feel.define(), then calls feel.emit(name, position) when it happens.
// The playtest reads window.__game.feel: an event that fired without a sound or a visual is a failed build.
// The rules are in the make-game skill, feel.md.
import * as THREE from "three";
import { settings } from "./settings.js";
import { tune } from "./tuning.js";

export function createFeel({ scene, camera }) {
  const events = new Map();
  const counts = {};
  const bursts = [];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let audio = null;
  let trauma = 0;
  let frozen = 0;

  // Browsers only start sound after a key, click or tap.
  const unlock = () => {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  };
  for (const type of ["keydown", "pointerdown", "touchstart"]) addEventListener(type, unlock, { passive: true });

  // A synthesized blip: no sound files, nothing to license. Several notes make a chord or an arpeggio.
  function play({ notes = [660], type = "triangle", ms = 120, gap = 0, slide = 1, volume = 0.2 }) {
    if (!audio || audio.state !== "running") return;
    notes.forEach((freq, i) => {
      const t = audio.currentTime + (i * gap) / 1000;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * slide, t + ms / 1000);
      gain.gain.setValueAtTime(volume * tune.volume * settings.sfx + 0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + ms / 1000 + 0.02);
    });
  }

  // A puff of particles that fly out, fall and fade. One draw call per burst.
  function burst(at, { count = 24, color = 0xffffff, speed = 4, life = 0.6, size = 0.18 }) {
    const position = new Float32Array(count * 3);
    const velocity = [];
    for (let i = 0; i < count; i++) {
      position.set([at.x, at.y, at.z], i * 3);
      const dir = new THREE.Vector3().randomDirection();
      dir.y = Math.abs(dir.y);
      velocity.push(dir.multiplyScalar(speed * (0.5 + Math.random() * 0.5)));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    const material = new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geometry, material);
    scene.add(points);
    bursts.push({ points, velocity, life, age: 0 });
  }

  return {
    // sound: options for play(); burst: options for burst(); shake: 0 to 1; stop: seconds of hit-stop.
    define(name, answer) {
      events.set(name, answer);
      counts[name] = 0;
    },

    emit(name, at = camera.position) {
      const answer = events.get(name);
      counts[name] = (counts[name] ?? 0) + 1;
      if (!answer) return;
      if (answer.sound) play(answer.sound);
      if (answer.burst) burst(at, answer.burst);
      if (answer.shake) trauma = Math.min(1, trauma + answer.shake);
      if (answer.stop) frozen = Math.max(frozen, answer.stop * tune.hitStop);
    },

    // Call once per frame before the world steps. False means hold the world still for the hit-stop.
    update(dt) {
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.age += dt;
        const pos = b.points.geometry.attributes.position;
        b.velocity.forEach((v, j) => {
          v.y -= 9.8 * dt;
          pos.setXYZ(j, pos.getX(j) + v.x * dt, pos.getY(j) + v.y * dt, pos.getZ(j) + v.z * dt);
        });
        pos.needsUpdate = true;
        b.points.material.opacity = Math.max(0, 1 - b.age / b.life);
        if (b.age >= b.life) {
          scene.remove(b.points);
          b.points.geometry.dispose();
          b.points.material.dispose();
          bursts.splice(i, 1);
        }
      }
      trauma = Math.max(0, trauma - dt * 1.5);
      if (frozen > 0) {
        frozen -= dt;
        return false;
      }
      return true;
    },

    // Call after the camera is placed for this frame. Shake grows with trauma squared, so small hits stay small.
    shakeCamera() {
      const amount = trauma * trauma * tune.shake * settings.shake * (calm ? 0.2 : 1);
      camera.position.x += (Math.random() * 2 - 1) * amount;
      camera.position.y += (Math.random() * 2 - 1) * amount;
    },

    // For window.__game.feel: what fired, and which events have no answer yet.
    report: {
      counts,
      missing() {
        return Object.keys(counts).filter((name) => {
          const answer = events.get(name);
          return !answer?.sound || !(answer.burst || answer.shake);
        });
      },
    },
  };
}
