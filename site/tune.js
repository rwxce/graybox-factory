// "Fun is a dial you can turn": draws the little game of course.js and wires its control panel.
import { GROUND, LENGTH, RANGE, SIZE, SPIKES, lap, search, start, step } from "./course.js";

const COINS = [[14.5, 2.6], [19, 1], [28, 1], [34, 3.2], [39.5, 2.2], [47, 1], [50, 1]];

export function mountTune(root) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = root.querySelector("canvas");
  const pen = canvas.getContext("2d");
  const status = root.querySelector("[data-status]");
  const ai = root.querySelector("[data-find]");
  const words = status.dataset;
  const sliders = Object.fromEntries([...root.querySelectorAll("input[type=range]")].map((input) => [input.name, input]));
  const tuning = {};
  let hero = start(), art = true, time = 0, rest = 0, squash = 0, running = false, last = 0, frame = 0, visible = false, trying = 0;
  let bits = [];
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const say = (text, mood = "") => { status.textContent = text; status.dataset.mood = mood; };

  function set(key, value) {
    const input = sliders[key];
    tuning[key] = value;
    input.value = value;
    input.style.setProperty("--at", (value - input.min) / (input.max - input.min));
    root.querySelector(`output[for=${input.id}]`).textContent = value.toFixed(1);
  }
  for (const [key, input] of Object.entries(sliders)) {
    [input.min, input.max] = RANGE[key];
    set(key, Number(input.dataset.start));
    input.addEventListener("input", () => {
      stopSearch();
      set(key, Number(input.value));
      if (still) playOnce();
    });
  }

  const reset = () => { hero = start(); rest = 0; };
  function tick(dt) {
    time += dt;
    squash *= Math.exp(-dt * 9);
    bits = bits.filter((b) => (b.life -= dt) > 0);
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 22 * dt; }
    if (hero.over) {
      if ((rest -= dt) <= 0) reset();
      return;
    }
    const air = !hero.grounded, fall = hero.vy;
    step(hero, tuning, dt);
    if (air && hero.grounded) squash = Math.min(0.45, -fall / 40);
    if (!hero.over) return;
    rest = hero.over === "clean" ? 1.3 : 0.75;
    const clean = hero.over === "clean";
    for (let i = 0; i < (clean ? 40 : 16); i++) bits.push({ x: hero.x, y: Math.max(hero.y, -1) + 0.4, vx: (Math.random() - 0.5) * 12, vy: Math.random() * 11, life: 0.5 + Math.random() * 0.6, hue: i % 4 });
    if (!trying) say(clean ? words.clean : fill(words[hero.over], { x: Math.round((hero.x / LENGTH) * 100) }), clean ? "good" : "bad");
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    const m = h / 8.4; // pixels in a metre
    const cam = Math.min(Math.max(hero.x - (w / m) * 0.32, 0), LENGTH - w / m);
    const X = (x) => (x - cam) * m, Y = (y) => h - (y + 2) * m;
    const box = (x, y, bw, bh, color, round = 0) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.roundRect(x, y, bw, bh, round);
      pen.fill();
    };

    if (art) {
      const sky = pen.createLinearGradient(0, 0, 0, h);
      for (const [at, color] of [[0, "#2a1650"], [0.45, "#8a3b7c"], [0.75, "#ff8a4c"], [1, "#ffc98a"]]) sky.addColorStop(at, color);
      pen.fillStyle = sky;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = "#ffe3a8";
      pen.beginPath();
      pen.arc(w * 0.78, h * 0.5, m * 1.15, 0, 7);
      pen.fill();
      for (const [shift, high, color] of [[0.15, 2.5, "#7a3a78"], [0.35, 1.6, "#54286a"]]) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.moveTo(0, h);
        for (let x = 0; x <= w + 12; x += 12) {
          const at = x / m + cam * shift;
          pen.lineTo(x, h - m * (2 + high + Math.sin(at * 0.55 + high) * 0.8 + Math.sin(at * 1.27) * 0.35));
        }
        pen.lineTo(w, h);
        pen.fill();
      }
    } else {
      pen.fillStyle = "#33303b";
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = "#423e4c";
      pen.lineWidth = 1;
      pen.beginPath();
      for (let x = Math.ceil(cam); x < cam + w / m; x++) { pen.moveTo(X(x), 0); pen.lineTo(X(x), h); }
      for (let y = -2; y < 7; y++) { pen.moveTo(0, Y(y)); pen.lineTo(w, Y(y)); }
      pen.stroke();
    }

    for (const [a, b, top] of GROUND) {
      if (X(b) < 0 || X(a) > w) continue;
      const bw = (b - a) * m;
      if (!art) {
        box(X(a), Y(top), bw, h, "#8d8798");
        box(X(a), Y(top), bw, 4, "#bdb6c8");
        continue;
      }
      box(X(a), Y(top), bw, h, "#6b3524", 6);
      pen.fillStyle = "#83452c";
      for (let y = top - 0.95, row = 0; y > -2; y -= 0.5, row++) for (let x = a + 0.3 + (row % 2) * 0.6; x < b - 0.6; x += 1.2) pen.fillRect(X(x), Y(y), m * 0.55, m * 0.14);
      box(X(a) - 3, Y(top), bw + 6, m * 0.34, "#37b26b", 5);
      box(X(a) - 3, Y(top), bw + 6, m * 0.13, "#7be08d", 5);
    }
    for (const [a, b, low] of SPIKES) {
      box(X(a), -8, (b - a) * m, Y(low + 0.5) + 8, art ? "#3a2160" : "#6f6a7b", 4);
      pen.fillStyle = art ? "#e9dcff" : "#a9a3b5";
      for (let x = a; x < b - 0.01; x += 0.5) {
        pen.beginPath();
        pen.moveTo(X(x), Y(low + 0.5));
        pen.lineTo(X(x + 0.25), Y(low));
        pen.lineTo(X(x + 0.5), Y(low + 0.5));
        pen.fill();
      }
    }
    for (const [x, y] of COINS) {
      if (x < hero.x) continue;
      if (!art) { box(X(x) - m * 0.18, Y(y) - m * 0.18, m * 0.36, m * 0.36, "#bdb6c8"); continue; }
      const turn = Math.abs(Math.cos(time * 4 + x));
      pen.fillStyle = "#ffc53d";
      pen.beginPath();
      pen.ellipse(X(x), Y(y), m * 0.24 * (0.2 + turn * 0.8), m * 0.24, 0, 0, 7);
      pen.fill();
    }
    const flag = LENGTH - 3;
    box(X(flag), Y(3), 4, m * 3, art ? "#fff6ec" : "#bdb6c8");
    for (let i = 0; i < 8; i++) box(X(flag) + 4 + (i % 4) * m * 0.3, Y(3) + Math.floor(i / 4) * m * 0.3, m * 0.3, m * 0.3, (i + Math.floor(i / 4)) % 2 ? "#fff6ec" : "#1e0f08");

    if (!hero.over || hero.over === "clean") {
      const stretch = hero.grounded ? -squash : Math.min(0.22, Math.abs(hero.vy) * 0.016);
      const hw = SIZE * m * (1 - stretch), hh = SIZE * m * (1 + stretch);
      const bob = hero.grounded ? Math.abs(Math.sin(hero.x * 2.4)) * m * 0.07 : 0;
      pen.save();
      pen.translate(X(hero.x), Y(hero.y) - bob);
      pen.rotate(hero.grounded ? 0 : Math.max(-0.25, Math.min(0.3, -hero.vy * 0.018)));
      if (!art) {
        box(-hw / 2, -hh, hw, hh, "#e2dde9");
        box(hw * 0.2, -hh * 0.72, hw * 0.22, hh * 0.2, "#33303b");
      } else {
        const swing = hero.grounded ? Math.sin(hero.x * 4.8) * hw * 0.16 : hw * 0.12;
        box(-hw * 0.3 + swing, -hh * 0.2, hw * 0.24, hh * 0.22, "#8a2c0a", 3);
        box(hw * 0.06 - swing, -hh * 0.2, hw * 0.24, hh * 0.22, "#8a2c0a", 3);
        box(-hw / 2, -hh, hw, hh * 0.86, "#ff5a1f", m * 0.16);
        box(-hw / 2, -hh, hw, hh * 0.2, "#ff8a4c", m * 0.14);
        box(-hw * 0.3, -hh * 1.12, hw * 0.22, hh * 0.15, "#ff8a4c", 3);
        box(hw * 0.08, -hh * 1.12, hw * 0.22, hh * 0.15, "#ff8a4c", 3);
        box(-hw * 0.02, -hh * 0.68, hw * 0.18, hh * 0.26, "#fff6ec", 4);
        box(hw * 0.24, -hh * 0.68, hw * 0.18, hh * 0.26, "#fff6ec", 4);
        box(hw * 0.06, -hh * 0.6, hw * 0.1, hh * 0.15, "#1e0f08", 2);
        box(hw * 0.32, -hh * 0.6, hw * 0.1, hh * 0.15, "#1e0f08", 2);
      }
      pen.restore();
    }
    for (const b of bits) {
      pen.globalAlpha = Math.min(1, b.life * 3);
      box(X(b.x) - 3, Y(b.y) - 3, 7, 7, art ? ["#ff5a1f", "#ffc53d", "#ff4d6d", "#37b26b"][b.hue] : "#bdb6c8", 2);
    }
    pen.globalAlpha = 1;
  }

  function loop(now) {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (let t = dt; t > 0; t -= 1 / 120) tick(Math.min(t, 1 / 120));
    if (still && hero.over && !bits.length) { rest = 9; run(false); }
    draw();
  }
  function run(on) {
    if (on === running) return;
    running = on;
    cancelAnimationFrame(frame);
    if (on) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }
  // With reduced motion nothing moves until you touch a control, and then for one lap only.
  const playOnce = () => { reset(); run(visible); };

  function stopSearch() {
    clearTimeout(trying);
    trying = 0;
    ai.removeAttribute("aria-busy");
  }
  ai.addEventListener("click", () => {
    stopSearch();
    ai.setAttribute("aria-busy", "true");
    // Already good? Start from poor numbers, or there is nothing to see.
    if (lap(tuning) === 1) for (const [key, input] of Object.entries(sliders)) set(key, Number(input.dataset.start));
    const tries = search({ ...tuning });
    const next = () => {
      const { value, done } = tries.next();
      if (done) return;
      for (const key in value.tuning) set(key, value.tuning[key]);
      if (value.score === 1) {
        stopSearch();
        say(fill(words.found, { n: value.n }), "good");
        // Let the winning numbers be read before the lap's own message.
        trying = setTimeout(() => { trying = 0; }, 9000);
        return playOnce();
      }
      say(fill(words.try, { n: value.n, x: Math.round(value.score * 100) }));
      trying = setTimeout(next, Math.max(60, 300 - value.n * 12));
    };
    next();
  });

  for (const button of root.querySelectorAll("[data-look]")) {
    button.addEventListener("click", () => {
      art = button.dataset.look === "art";
      for (const other of root.querySelectorAll("[data-look]")) other.setAttribute("aria-pressed", String(other === button));
      draw();
    });
  }
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!still) run(visible && !document.hidden); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!still) run(visible && !document.hidden); });
  draw();
}
