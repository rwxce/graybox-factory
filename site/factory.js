// The home page's night shift: grey boxes ride in on the belt and come out as little games.
// Everything is built from code except the car, which is Brick Rally's own model.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";

const GAP = 2.75;
const COUNT = 10;
const SPAN = GAP * COUNT;

export function mountFactory(holder, { models }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  holder.append(renderer.domElement);

  const scene = new THREE.Scene();
  // The last of the sunset behind the skyline.
  const dusk = document.createElement("canvas");
  dusk.width = 4;
  dusk.height = 256;
  const brush = dusk.getContext("2d");
  const fade = brush.createLinearGradient(0, 0, 0, 256);
  for (const [at, color] of [[0, "#170d26"], [0.3, "#2a1650"], [0.55, "#5b2a7a"], [0.72, "#b0436f"], [0.84, "#ff7a3d"], [1, "#ffb45a"]]) fade.addColorStop(at, color);
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 4, 256);
  const sky = new THREE.CanvasTexture(dusk);
  sky.colorSpace = THREE.SRGBColorSpace;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(150, 34), new THREE.MeshBasicMaterial({ map: sky, fog: false, toneMapped: false }));
  backdrop.position.set(0, 12, -42);
  scene.background = new THREE.Color("#170d26");
  scene.add(backdrop);
  scene.fog = new THREE.Fog("#3a1c5c", 22, 70);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);

  scene.add(new THREE.HemisphereLight("#b3a2ff", "#4a2050", 1.5));
  const moon = new THREE.DirectionalLight("#fff0e0", 2.5);
  moon.position.set(-7, 13, 9);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.radius = 5;
  moon.shadow.normalBias = 0.03;
  Object.assign(moon.shadow.camera, { left: -18, right: 18, top: 9, bottom: -5, near: 1, far: 40 });
  scene.add(moon);
  const lamp = (color, power, reach, x, y, z) => {
    const light = new THREE.PointLight(color, power, reach, 1.7);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  };
  const oven = lamp("#ff8a3d", 26, 9, 3.5, 1.5, 1.2);
  lamp("#5f7bff", 16, 11, -6.2, 3, 3);
  lamp("#ffb27a", 30, 13, 7.5, 3.6, 3.2);

  const paints = new Map();
  const paint = (color, roughness = 0.5, metalness = 0.1) => {
    const key = `${color}${roughness}${metalness}`;
    if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
    return paints.get(key);
  };
  const glows = new Map();
  const glow = (color, power = 2.4) => {
    const key = color + power;
    if (!glows.has(key)) glows.set(key, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    return glows.get(key);
  };
  const add = (parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, material, w, h, d, x, y, z, round = 0.05) => add(parent, new RoundedBoxGeometry(w, h, d, 3, Math.min(round, w / 2.1, h / 2.1, d / 2.1)), material, x, y, z);
  const tube = (parent, material, r, h, x, y, z, top = r, sides = 28) => add(parent, new THREE.CylinderGeometry(top, r, h, sides), material, x, y, z);
  const ball = (parent, material, r, x, y, z) => add(parent, new THREE.SphereGeometry(r, 24, 16), material, x, y, z);

  // --- Floor, skyline and sky ---
  const floor = add(scene, new THREE.PlaneGeometry(120, 70), paint("#1c1136", 0.55, 0.25), 0, -1.25, -10);
  floor.rotation.x = -Math.PI / 2;
  const random = ((seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(11);
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(), paint("#1b1038", 0.9, 0), 46);
  const panes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.3, 0.05), new THREE.MeshBasicMaterial(), 260);
  const place = new THREE.Object3D();
  let pane = 0;
  for (let i = 0; i < 46; i++) {
    const w = 1.6 + random() * 2.6, h = 2 + random() ** 2 * 9, x = -36 + i * 1.6 + random(), z = -16 - random() * 12;
    place.position.set(x, h / 2 - 1.25, z);
    place.scale.set(w, h, 2);
    place.updateMatrix();
    towers.setMatrixAt(i, place.matrix);
    for (let k = 0; k < 8 && pane < 260; k++) {
      place.position.set(x + (Math.floor(random() * 4) - 1.5) * w * 0.22, -0.5 + Math.floor(random() * h / 0.7) * 0.7, z + 1.02);
      place.scale.setScalar(place.position.y < h - 1.6 ? 1 : 0);
      place.updateMatrix();
      panes.setMatrixAt(pane, place.matrix);
      panes.setColorAt(pane++, new THREE.Color(["#ffc53d", "#ff8a3d", "#7fd4ff", "#b58cff"][Math.floor(random() * 4)]).multiplyScalar(0.35 + random() * 0.6));
    }
  }
  scene.add(towers, panes);
  const stars = new THREE.BufferGeometry();
  stars.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 900 }, (_, i) => (i % 3 === 0 ? random() * 110 - 55 : i % 3 === 1 ? 4 + random() * 30 : -38)), 3));
  scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: "#d9ceff", size: 0.13, fog: false })));

  // --- Belt ---
  const belt = new THREE.Group();
  scene.add(belt);
  const strip = document.createElement("canvas");
  strip.width = 64;
  strip.height = 8;
  const pen = strip.getContext("2d");
  pen.fillStyle = "#2b2140";
  pen.fillRect(0, 0, 64, 8);
  pen.fillStyle = "#171028";
  pen.fillRect(0, 0, 5, 8);
  const rubber = new THREE.CanvasTexture(strip);
  rubber.wrapS = THREE.RepeatWrapping;
  rubber.repeat.set(80, 1);
  rubber.colorSpace = THREE.SRGBColorSpace;
  box(belt, new THREE.MeshStandardMaterial({ map: rubber, roughness: 0.8 }), 44, 0.14, 2, 0, -0.07, 0, 0.02);
  for (const z of [-1.12, 1.12]) {
    box(belt, paint("#4b3a78", 0.35, 0.5), 44, 0.36, 0.2, 0, -0.12, z, 0.08);
    box(belt, glow("#ff5a1f", 1.7), 44, 0.045, 0.03, 0, -0.1, z * 1.1, 0.01).castShadow = false;
  }
  const rollers = [];
  for (let x = -21; x <= 21; x += 3) {
    for (const z of [-0.9, 0.9]) box(belt, paint("#33255a", 0.5, 0.4), 0.22, 1.1, 0.22, x, -0.75, z);
    const roller = tube(belt, paint("#8f83b5", 0.3, 0.8), 0.16, 1.9, x + 1.5, -0.3, 0, 0.16, 10);
    roller.rotation.x = Math.PI / 2;
    rollers.push(roller);
  }

  // --- The machine ---
  const machine = new THREE.Group();
  scene.add(machine);
  const violet = paint("#6a3fd6", 0.35, 0.25), deep = paint("#2a1857", 0.5, 0.3), steel = paint("#a99fcb", 0.28, 0.75), orange = paint("#ff5a1f", 0.38, 0.1), gold = paint("#ffc53d", 0.35, 0.3);
  box(machine, violet, 6.2, 1.5, 4, 0, 2.95, 0, 0.3);
  box(machine, violet, 6.2, 3.3, 0.9, 0, 0.55, -1.75, 0.2);
  for (const x of [-2.75, 2.75]) {
    box(machine, violet, 0.7, 3.3, 0.8, x, 0.55, 1.6, 0.2);
    box(machine, deep, 0.95, 0.35, 1.05, x, -1.02, 1.6, 0.1);
    for (let i = 0; i < 4; i++) ball(machine, gold, 0.055, x, -0.4 + i * 0.68, 2.02);
  }
  // Hot mouths at both ends, with strips like a car wash.
  for (const [x, color] of [[-3.12, "#7f8cff"], [3.12, "#ffb13d"]]) {
    box(machine, deep, 0.16, 0.3, 2.6, x, 2.25, 0, 0.08);
    box(machine, glow(color, 3), 0.1, 0.08, 2.3, x * 1.012, 2.06, 0, 0.03).castShadow = false;
    for (const z of [-1.22, 1.22]) box(machine, glow(color, 3), 0.1, 1.9, 0.07, x * 1.012, 1.08, z, 0.03).castShadow = false;
  }
  // The window shows the work: light, sparks and a cube that is half grey, half colour.
  box(machine, deep, 4.7, 2.15, 0.24, 0, 1.02, 1.62, 0.2);
  const heat = add(machine, new THREE.PlaneGeometry(4.2, 1.72), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, flash: { value: 0 } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float t,flash;
      void main(){
        float x=v.x;
        vec3 cold=vec3(.16,.17,.42),warm=mix(vec3(1.,.28,.06),vec3(1.,.72,.2),smoothstep(.55,1.,x));
        float edge=smoothstep(.36,.64,x+.05*sin(v.y*9.+t*2.));
        float bars=.75+.25*sin((v.y*14.)-t*3.);
        float rays=.6+.4*sin(atan(v.y-.5,x-.5)*12.+t*1.4);
        vec3 c=mix(cold*bars,warm*rays,edge)*(.65+.9*exp(-9.*pow(abs(x-.5),1.3)));
        c+=flash*vec3(1.,.75,.35)*exp(-5.*distance(v,vec2(.5)));
        gl_FragColor=vec4(c*smoothstep(0.,.06,v.y)*smoothstep(1.,.94,v.y)*1.5,1.);
      }`,
  }), 0, 1.02, 1.75, false);
  const cube = new THREE.Group();
  cube.position.set(0, 1.02, 2.12);
  machine.add(cube);
  const faces = ["#ffc53d", "#9c95ad", "#22d3ae", "#77708a", "#ff4d6d", "#b5afc4"].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.35 }));
  add(cube, new THREE.BoxGeometry(0.82, 0.82, 0.82), faces);
  // Sign
  const sign = document.createElement("canvas");
  sign.width = 1024;
  sign.height = 190;
  const signMap = new THREE.CanvasTexture(sign);
  signMap.colorSpace = THREE.SRGBColorSpace;
  signMap.anisotropy = 8;
  const write = () => {
    const c = sign.getContext("2d");
    c.clearRect(0, 0, 1024, 190);
    c.font = "700 124px 'Space Grotesk', system-ui, sans-serif";
    c.textBaseline = "middle";
    const letters = [..."GRAYBOX", " ", ..."FACTORY"], colors = ["#ff5a1f", "#ffc53d", "#22d3ae", "#3d8bff", "#9b5cff", "#ff4d6d", "#ff5a1f"];
    const width = letters.reduce((s, l) => s + c.measureText(l).width, 0);
    let x = (1024 - width * Math.min(1, 980 / width)) / 2;
    c.save();
    c.translate(x, 0);
    c.scale(Math.min(1, 980 / width), 1);
    x = 0;
    letters.forEach((l, i) => {
      c.fillStyle = i < 8 ? "#e9e4f5" : colors[i - 8];
      c.fillText(l, x, 100);
      x += c.measureText(l).width;
    });
    c.restore();
    signMap.needsUpdate = true;
  };
  write();
  document.fonts?.load("700 124px 'Space Grotesk'").then(write).catch(() => {});
  box(machine, deep, 5.6, 1.06, 0.2, 0, 3.02, 2, 0.16);
  add(machine, new THREE.PlaneGeometry(5.3, 0.98), new THREE.MeshBasicMaterial({ map: signMap, transparent: true, color: new THREE.Color(1.35, 1.35, 1.35) }), 0, 3.02, 2.12, false);
  // Roof: chimneys, tank, pistons and dish
  const pistons = [];
  for (const [x, h] of [[-2.2, 1.7], [-1.3, 1.15]]) {
    tube(machine, steel, 0.34, h, x, 3.7 + h / 2, -0.7, 0.28);
    tube(machine, orange, 0.38, 0.2, x, 3.7 + h * 0.72, -0.7);
    const rim = add(machine, new THREE.TorusGeometry(0.28, 0.045, 8, 28), glow("#ff8a3d", 2), x, 3.7 + h, -0.7, false);
    rim.rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 3; i++) {
    tube(machine, deep, 0.24, 0.5, 0.1 + i * 0.62, 3.9, 0.7);
    const rod = new THREE.Group();
    machine.add(rod);
    tube(rod, steel, 0.1, 0.7, 0.1 + i * 0.62, 4.2, 0.7);
    tube(rod, [orange, gold, paint("#22d3ae", 0.4)][i], 0.2, 0.18, 0.1 + i * 0.62, 4.55, 0.7);
    pistons.push(rod);
  }
  const tank = add(machine, new THREE.CapsuleGeometry(0.48, 1.1, 8, 24), paint("#22d3ae", 0.25, 0.3), 1.5, 4.2, -0.8);
  tank.rotation.z = Math.PI / 2;
  for (const x of [1.1, 1.9]) box(machine, deep, 0.12, 0.9, 1.02, x, 4, -0.8);
  // Pipes and turning gears
  const pipe = (points, material, r = 0.09) => add(machine, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.12), 40, r, 10), material);
  pipe([[-3.05, 3, 1.2], [-3.75, 3, 1.2], [-3.75, 0.2, 1.45], [-3.75, -1.2, 1.45]], steel, 0.12);
  pipe([[3.05, 3.2, -0.4], [3.6, 3.2, -0.4], [3.6, 4.2, -0.4], [2.3, 4.2, -0.8]], orange);
  const gears = [];
  const gear = (r, teeth, material, x, y, z, speed) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth * 4; i++) {
      const a = (i / (teeth * 4)) * Math.PI * 2, s = i % 4 < 2 ? r : r * 0.82;
      shape[i ? "lineTo" : "moveTo"](Math.cos(a) * s, Math.sin(a) * s);
    }
    const hole = new THREE.Path();
    hole.absarc(0, 0, r * 0.3, 0, Math.PI * 2);
    shape.holes.push(hole);
    const g = add(machine, new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 12 }), material, x, y, z);
    gears.push([g, speed]);
  };
  gear(0.5, 10, gold, 3.4, 3.5, 1.7, 0.6);
  gear(0.32, 7, orange, 3.86, 2.88, 1.7, -0.86);

  // --- What comes out ---
  const makers = {
    car(g) {
      new GLTFLoader().loadAsync(`${models}brick-car-lod.glb`).then(({ scene: car }) => {
        car.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        car.scale.setScalar(0.5);
        car.position.y = 0.48;
        car.rotation.y = -0.95;
        g.add(car);
        draw();
      }).catch(() => ball(g, orange, 0.5, 0, 0.6, 0));
    },
    island(g) {
      tube(g, paint("#3d8bff", 0.15, 0.2), 0.95, 0.16, 0, 0.14, 0);
      tube(g, paint("#ffd58a", 0.8), 0.72, 0.2, 0, 0.28, 0, 0.62);
      tube(g, paint("#4fc26b", 0.8), 0.5, 0.22, -0.08, 0.46, 0, 0.36);
      const trunk = tube(g, paint("#9a5b33", 0.8), 0.07, 0.95, 0.08, 0.95, 0, 0.05, 10);
      trunk.rotation.z = -0.2;
      for (let i = 0; i < 6; i++) {
        const leaf = add(g, new THREE.ConeGeometry(0.14, 0.72, 6), paint(i % 2 ? "#2fae5a" : "#57d178", 0.7), 0.17, 1.42, 0);
        leaf.scale.z = 0.25;
        leaf.rotation.set(0, (i * Math.PI) / 3, 1.9, "YXZ");
        leaf.translateY(0.3);
      }
      const coin = tube(g, glow("#ffc53d", 1.3), 0.17, 0.05, -0.42, 1.02, 0.25);
      coin.rotation.x = Math.PI / 2;
    },
    castle(g) {
      const wall = paint("#8f79d9", 0.7), roof = paint("#ff4d6d", 0.5);
      box(g, paint("#4fc26b", 0.8), 1.75, 0.14, 1.5, 0, 0.1, 0, 0.06);
      box(g, wall, 1, 0.7, 0.7, 0, 0.5, 0, 0.04);
      for (const [x, z, h] of [[-0.55, 0.32, 1], [0.55, 0.32, 1], [0, -0.2, 1.45]]) {
        tube(g, wall, 0.22, h, x, 0.16 + h / 2, z, 0.2, 16);
        add(g, new THREE.ConeGeometry(0.3, 0.5, 16), roof, x, 0.4 + h, z);
        box(g, glow("#ffc53d", 1.8), 0.08, 0.14, 0.04, x, h * 0.78, z + 0.2, 0.02);
      }
      box(g, paint("#3b1f2c", 0.8), 0.28, 0.4, 0.06, 0, 0.36, 0.36, 0.03);
    },
    rocket(g) {
      tube(g, paint("#b9b2cc", 0.9), 0.85, 0.18, 0, 0.12, 0, 0.75);
      for (const [x, z] of [[-0.45, 0.4], [0.5, 0.3], [0.2, 0.6]]) add(g, new THREE.TorusGeometry(0.1, 0.035, 6, 16), paint("#968db0", 0.9), x, 0.22, z).rotation.x = Math.PI / 2;
      const body = add(g, new THREE.CapsuleGeometry(0.3, 0.75, 8, 24), paint("#fff6ec", 0.3), 0, 0.98, 0);
      body.scale.z = 1;
      add(g, new THREE.ConeGeometry(0.27, 0.42, 24), orange, 0, 1.72, 0);
      const port = tube(g, glow("#6fe0ff", 1.5), 0.13, 0.06, 0, 1.15, 0.29);
      port.rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) {
        const fin = box(g, orange, 0.06, 0.5, 0.36, 0, 0.55, 0, 0.03);
        fin.rotation.y = (i * Math.PI * 2) / 3 + 0.5;
        fin.translateZ(0.38);
      }
    },
    hero(g) {
      box(g, paint("#4fc26b", 0.8), 1.4, 0.16, 1.2, 0, 0.12, 0, 0.06);
      box(g, paint("#9a5b33", 0.9), 1.3, 0.16, 1.1, 0, 0.04, 0, 0.04);
      add(g, new THREE.CapsuleGeometry(0.32, 0.42, 8, 24), paint("#3d8bff", 0.45), 0, 0.75, 0);
      ball(g, paint("#ffd3ad", 0.6), 0.3, 0, 1.3, 0);
      add(g, new THREE.SphereGeometry(0.325, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), paint("#ff4d6d", 0.5), 0, 1.34, 0);
      for (const x of [-0.1, 0.1]) ball(g, paint("#170d26", 0.2), 0.045, x, 1.3, 0.28);
      const sword = new THREE.Group();
      g.add(sword);
      sword.position.set(0.44, 0.9, 0.16);
      sword.rotation.z = -0.5;
      box(sword, glow("#bfeaff", 1.3), 0.08, 0.8, 0.03, 0, 0.45, 0, 0.015);
      box(sword, gold, 0.28, 0.06, 0.08, 0, 0.04, 0, 0.02);
    },
  };
  const order = ["car", "island", "rocket", "castle", "hero"];
  const greys = ["#8f889e", "#a9a3b6", "#77708a"].map((c) => paint(c, 0.85, 0));
  const riders = Array.from({ length: COUNT }, (_, i) => {
    const grey = new THREE.Group(), game = new THREE.Group();
    const [a, b, c] = [greys[i % 3], greys[(i + 1) % 3], greys[(i + 2) % 3]];
    if (i % 3 === 0) box(grey, a, 1.15, 1.15, 1.15, 0, 0.58, 0, 0.04);
    else if (i % 3 === 1) { box(grey, a, 1.5, 0.55, 1, 0, 0.28, 0, 0.04); box(grey, b, 0.8, 0.5, 0.85, -0.1, 0.8, 0, 0.04); }
    else { box(grey, a, 0.8, 1.25, 0.8, -0.2, 0.63, 0, 0.04); box(grey, c, 0.6, 0.6, 0.7, 0.5, 0.3, 0.1, 0.04); }
    makers[order[i % order.length]](game);
    const base = tube(game, paint("#33255a", 0.4, 0.4), 1.02, 0.08, 0, 0.04, 0);
    base.receiveShadow = true;
    scene.add(grey, game);
    return { grey, game, offset: i * GAP, side: 0 };
  });

  // --- Sparks at the exit, steam from the chimneys ---
  const soft = document.createElement("canvas");
  soft.width = soft.height = 64;
  const sg = soft.getContext("2d"), gradient = sg.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#fff");
  gradient.addColorStop(0.3, "#ffffff70");
  gradient.addColorStop(1, "#ffffff00");
  sg.fillStyle = gradient;
  sg.fillRect(0, 0, 64, 64);
  const softMap = new THREE.CanvasTexture(soft);
  const sparks = Array.from({ length: 34 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softMap, color: new THREE.Color(["#ffc53d", "#ff5a1f", "#22d3ae", "#ff4d6d"][i % 4]).multiplyScalar(2.2), blending: THREE.AdditiveBlending, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return { s, v: new THREE.Vector3(), life: 0 };
  });
  const steam = Array.from({ length: 12 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softMap, color: "#a58be8", transparent: true, depthWrite: false }));
    scene.add(s);
    return { s, at: i / 12, x: i % 2 ? -1.3 : -2.2, y: i % 2 ? 4.9 : 5.45 };
  });
  for (const [x, color, size] of [[3.9, "#ff8a3d", 6], [-3.9, "#5f6cff", 5]]) {
    const pool = add(scene, new THREE.PlaneGeometry(size, size * 0.8), new THREE.MeshBasicMaterial({ map: softMap, color, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }), x, -1.22, 2.4, false);
    pool.rotation.x = -Math.PI / 2;
  }

  // --- Picture ---
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1, luminanceSmoothing: 0.2, intensity: 0.9, radius: 0.72 }), new VignetteEffect({ offset: 0.2, darkness: 0.6 }), new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));

  let belted = 0, time = 0, speed = 1, flash = 0, last = 0, running = false, frame = 0;
  const look = new THREE.Vector2(), eased = new THREE.Vector2();
  const burst = (n) => {
    for (const p of sparks) {
      if (p.life > 0 || !n) continue;
      n--;
      p.life = 0.5 + Math.random() * 0.5;
      p.s.position.set(3.3, 0.8 + Math.random(), (Math.random() - 0.5) * 1.6);
      p.v.set(1.5 + Math.random() * 3, 1 + Math.random() * 3, (Math.random() - 0.3) * 3);
      p.s.visible = true;
    }
  };
  function step(dt) {
    time += dt;
    belted += dt * 0.95 * speed;
    speed += (1 - speed) * (1 - Math.exp(-dt * 0.8));
    flash *= Math.exp(-dt * 3.4);
    rubber.offset.x = (-belted * 80) / 44;
    for (const r of rollers) r.rotation.y = belted * 6;
    for (const r of riders) {
      const x = ((((r.offset + belted) % SPAN) + SPAN) % SPAN) - SPAN / 2;
      const done = x > 0;
      if (done && r.side === -1) { flash = 1; burst(14); }
      r.side = done ? 1 : -1;
      r.grey.visible = !done;
      r.game.visible = done;
      const shown = done ? r.game : r.grey;
      shown.position.x = x;
      if (done) {
        const out = THREE.MathUtils.clamp((x - 2.9) / 0.9, 0, 1);
        const bounce = 1 + Math.sin(out * Math.PI) * 0.14;
        r.game.scale.set(1.08 / Math.sqrt(bounce), 1.08 * bounce, 1.08 / Math.sqrt(bounce));
      }
    }
    pistons.forEach((p, i) => { p.position.y = Math.max(0, Math.sin(time * 4.2 + i * 2.1)) * 0.26; });
    for (const [g, s] of gears) g.rotation.z = time * s * (1 + speed * 0.4);
    cube.rotation.set(0.5 + time * 0.35, time * 0.8, 0);
    heat.material.uniforms.t.value = time;
    heat.material.uniforms.flash.value = flash * 2;
    oven.intensity = 26 + flash * 60;
    for (const p of sparks) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.v.y -= 7 * dt;
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(Math.max(0.001, p.life * 0.28));
      p.s.visible = p.life > 0;
    }
    for (const p of steam) {
      const a = (p.at + time * 0.16) % 1;
      p.s.position.set(p.x + Math.sin(a * 5 + p.at * 9) * 0.25 + a * 0.9, p.y + a * 3, -0.7);
      p.s.scale.setScalar(0.5 + a * 2);
      p.s.material.opacity = 0.26 * Math.sin(a * Math.PI);
    }
    eased.lerp(look, 1 - Math.exp(-dt * 3));
    aim();
  }
  let wide = true, resting = false;
  function aim() {
    // On a wide screen the machine stands right of the words, and its belt runs under them.
    const x = wide ? 0.4 : 0.3, back = wide ? 21 : 25;
    camera.position.set(x + 2.6 + eased.x * 1.5, 4.4 - eased.y * 0.7, back);
    camera.lookAt(x, wide ? 1.9 : 1.6, 0);
  }
  function draw() { composer.render(); }
  function resize() {
    const w = holder.clientWidth, h = holder.clientHeight;
    if (!w || !h) return;
    wide = w > 860;
    renderer.setPixelRatio(sharp * Math.min(devicePixelRatio, wide ? 1.75 : 2, Math.sqrt(3_200_000 / (w * h))));
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = wide ? THREE.MathUtils.clamp(33 * (1.9 / camera.aspect), 29, 44) : THREE.MathUtils.clamp(26 / camera.aspect, 24, 48);
    if (wide) camera.setViewOffset(w, h, -w * 0.145, -h * 0.14, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    aim();
    draw();
  }
  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    ease(now);
  }
  // A slow graphics card first gets fewer pixels and no shadows, and in the end a still picture.
  let sharp = 1, count = 0, since = 0;
  function ease(now) {
    if (count++ === 0) since = now;
    if (count < 25) return;
    const each = (now - since) / 24;
    count = 0;
    if (each < 42) return;
    if (sharp < 0.5) return rest();
    sharp *= 0.65;
    renderer.shadowMap.enabled = false;
    scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    resize();
  }
  function rest() {
    run(false);
    resting = true;
  }
  function run(on) {
    if (still || resting || on === running) return;
    running = on;
    count = 0;
    cancelAnimationFrame(frame);
    if (on) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  holder.parentElement.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const r = holder.getBoundingClientRect();
    look.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  });
  renderer.domElement.addEventListener("click", () => { speed = 5; flash = 1; burst(20); });
  new ResizeObserver(resize).observe(holder);
  let near = false;
  new IntersectionObserver(([e]) => { near = e.isIntersecting; run(near && !document.hidden); }).observe(holder);
  document.addEventListener("visibilitychange", () => run(near && !document.hidden));
  step(0);
  for (const p of riders) p.side = 0;
  resize();
  holder.classList.add("is-ready");
  return { get running() { return running; } };
}
