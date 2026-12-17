// Phone and tablet controls: a fixed joystick under the left thumb, pedals and Drift under the right,
// and a full screen mode that turns the phone sideways where the browser allows it.
// Every control tracks its own pointerId, so steering, throttle and drift work at the same time.

const DEAD_ZONE = 0.1; // fixed: ignores a resting thumb
const CURVE = 2.2; // fixed: >1 softens corrections near the centre (half way is ~17% lock), full lock is still at the edge for drifts
const LEFTY_KEY = "brick-rally:lefty";
const IOS_TIP_KEY = "brick-rally:ios-tip-seen";

const buzz = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

// Stick deflection (-1..1, right positive) to game steer (-1..1, left positive).
export function stickToSteer(x) {
  const a = Math.min(1, Math.abs(x));
  if (a < DEAD_ZONE) return 0;
  return -Math.sign(x) * ((a - DEAD_ZONE) / (1 - DEAD_ZONE)) ** CURVE;
}

export const touchMarkup = (t, attr) => `
  <div class="touch" role="group" aria-label="${attr(t.touchControls)}">
    <div class="stick-zone" data-stick aria-label="${attr(t.stick)}" role="application">
      <div class="stick-base"><div class="stick-knob"></div></div>
    </div>
    <div class="pedals">
      <button type="button" class="drift" data-drift aria-label="${attr(t.drift)}">${t.drift}</button>
      <button type="button" class="brake" data-pedal="-1" aria-label="${attr(t.brake)}">▼</button>
      <button type="button" class="gas" data-pedal="1" aria-label="${attr(t.accelerate)}">▲</button>
    </div>
  </div>
  <div class="fs-cta" data-fs-cta hidden>
    <button type="button" class="fs-go" data-fs-enter>${t.fullscreen}</button>
  </div>
  <div class="fs-rotate" data-fs-rotate hidden>
    <span class="fs-phone" aria-hidden="true"></span>
    <p class="fs-rotate-title">${t.rotate}</p>
    <p class="fs-ios" data-fs-ios hidden>${t.iosHint}</p>
    <button type="button" data-fs-rotate-ok>${t.gotIt}</button>
  </div>
  <div class="fs-tip" data-fs-tip role="note" hidden>
    <p>${t.iosHint}</p>
    <button type="button" data-fs-tip-ok>${t.gotIt}</button>
  </div>`;

export function setupTouch(root, game, t, { onTouchStart, cta: offerFullscreen = true }) {
  const $ = (sel) => root.querySelector(sel);
  const setInput = (next) => game.setInput(next);
  const portrait = window.matchMedia("(orientation: portrait)");
  // Upright and not full screen, the game is part of a page that scrolls: until the player commits
  // (a pedal, Drift or full screen) the stick zone lets vertical swipes scroll the page.
  // Sideways or full screen, the stick is live straight away.
  const arm = () => root.classList.add("is-armed");
  const stickLive = () => root.classList.contains("is-fs") || root.classList.contains("is-armed") || !portrait.matches;

  // The base stays anchored. A swipe elsewhere on the left still works as
  // a relative input so the player can keep looking at the track.
  const zone = $("[data-stick]");
  const base = $(".stick-base");
  const knob = $(".stick-knob");
  let stick = null;
  let stickDrive = 0;
  const moveStick = (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    const dx = (e.clientX - stick.x) / stick.r;
    const dy = (e.clientY - stick.y) / stick.r;
    const scale = stick.r * 0.62 / Math.max(1, Math.hypot(dx, dy));
    knob.style.translate = `${dx * scale}px ${dy * scale}px`;
    stickDrive = -Math.sign(dy) * Math.min(1, Math.max(0, (Math.abs(dy) - 0.22) / 0.58));
    syncPedals();
    setInput({ steer: stickToSteer(dx) });
  };
  zone.addEventListener("pointerdown", (e) => {
    if (stick || (e.pointerType === "touch" && !stickLive() && !base.contains(e.target))) return;
    e.preventDefault();
    onTouchStart();
    arm();
    const rect = base.getBoundingClientRect();
    const r = rect.width / 2;
    const x = rect.left + r, y = rect.top + r;
    const onBase = Math.hypot(e.clientX - x, e.clientY - y) <= r;
    stick = { id: e.pointerId, x: onBase ? x : e.clientX, y: onBase ? y : e.clientY, r };
    try { zone.setPointerCapture(e.pointerId); } catch {}
    root.classList.add("is-steering");
    moveStick(e);
    buzz(6);
  });
  zone.addEventListener("pointermove", moveStick);
  const releaseStick = (e) => {
    if (!stick || e.pointerId !== stick.id) return;
    stick = null;
    stickDrive = 0;
    root.classList.remove("is-steering");
    knob.style.translate = "";
    setInput({ steer: 0 });
    syncPedals();
  };
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) zone.addEventListener(ev, releaseStick);

  // ---- Right thumb: pedals (a thumb can slide between ▲ and ▼) and Drift -------------------------
  const pedals = [...root.querySelectorAll("[data-pedal]")];
  const pressed = new Map(); // pointerId -> pedal element or null
  const pedalAt = (x, y) => pedals.find((p) => {
    const r = p.getBoundingClientRect();
    return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6;
  }) ?? null;
  const syncPedals = () => {
    const on = new Set(pressed.values());
    for (const p of pedals) p.toggleAttribute("data-on", on.has(p));
    // Brake wins when both pedals are held.
    setInput({ forward: on.has(pedals.find((p) => p.dataset.pedal === "-1")) ? -1 : on.has(pedals.find((p) => p.dataset.pedal === "1")) ? 1 : stickDrive });
  };
  for (const p of pedals) {
    p.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onTouchStart();
      arm();
      try {
        p.setPointerCapture(e.pointerId);
      } catch {}
      pressed.set(e.pointerId, p);
      buzz(10);
      syncPedals();
    });
    p.addEventListener("pointermove", (e) => {
      if (!pressed.has(e.pointerId)) return;
      const now = pedalAt(e.clientX, e.clientY);
      if (now === pressed.get(e.pointerId)) return;
      pressed.set(e.pointerId, now);
      if (now) buzz(8);
      syncPedals();
    });
    const up = (e) => {
      if (!pressed.delete(e.pointerId)) return;
      syncPedals();
    };
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) p.addEventListener(ev, up);
  }
  const drift = $("[data-drift]");
  let driftId = null;
  drift.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onTouchStart();
    arm();
    try {
      drift.setPointerCapture(e.pointerId);
    } catch {}
    driftId = e.pointerId;
    drift.toggleAttribute("data-on", true);
    buzz(14);
    setInput({ drift: true });
  });
  const driftUp = (e) => {
    if (e.pointerId !== driftId) return;
    driftId = null;
    drift.toggleAttribute("data-on", false);
    setInput({ drift: false });
  };
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) drift.addEventListener(ev, driftUp);
  for (const b of [drift, ...pedals]) b.addEventListener("contextmenu", (e) => e.preventDefault());

  const clearControls = () => {
    pressed.clear();
    if (stick) releaseStick({ pointerId: stick.id });
    if (driftId !== null) driftUp({ pointerId: driftId });
    syncPedals();
  };
  window.addEventListener("blur", clearControls);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearControls(); });
  portrait.addEventListener("change", clearControls);

  // ---- Swipes scroll the page unless they start on a control or the game is full screen ----------
  // A touch that began on the pedals, Drift or a live stick never scrolls; anywhere else on the game
  // (the canvas, the "Play full screen" overlay) the page scrolls as usual. No pinch or double-tap zoom.
  root.addEventListener("touchmove", (e) => {
    if (e.target.closest(".help, .fs-tip")) return;
    if (root.classList.contains("is-fs") || e.target.closest(".pedals") || (stick && e.target.closest("[data-stick]"))) e.preventDefault();
  }, { passive: false });
  for (const ev of ["gesturestart", "gesturechange", "dblclick"]) root.addEventListener(ev, (e) => e.preventDefault());

  // ---- Left-handed: swap the two sides -----------------------------------------------------------
  let lefty = false;
  try {
    lefty = localStorage.getItem(LEFTY_KEY) === "1";
  } catch {}
  const swap = $("[data-swap]");
  const syncLefty = () => {
    root.classList.toggle("is-lefty", lefty);
    swap?.setAttribute("aria-pressed", String(lefty));
  };
  syncLefty();
  swap?.addEventListener("click", () => {
    clearControls();
    lefty = !lefty;
    try {
      localStorage.setItem(LEFTY_KEY, lefty ? "1" : "0");
    } catch {}
    syncLefty();
  });

  // ---- Full screen and landscape -----------------------------------------------------------------
  const cta = $("[data-fs-cta]");
  const rotate = $("[data-fs-rotate]");
  const ios = $("[data-fs-ios]");
  const fsButton = $("[data-fs]");
  const tip = $("[data-fs-tip]");
  const standalone = window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone === true;
  const canFullscreen = () => !!(root.requestFullscreen || root.webkitRequestFullscreen);
  const fsElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
  let pseudo = false;
  let rotateDismissed = false;
  let tipSeen = false;
  try {
    tipSeen = localStorage.getItem(IOS_TIP_KEY) === "1";
  } catch {}

  // iPhone Safari has no element full screen: the fallback is a fixed layer the size of what is
  // actually visible (Safari's own bars stay, and can grow or shrink), so follow the visual viewport.
  const vv = window.visualViewport;
  const fitPseudo = () => {
    const s = document.documentElement.style;
    if (pseudo && vv) {
      s.setProperty("--vvh", `${Math.round(vv.height)}px`);
      s.setProperty("--vvw", `${Math.round(vv.width)}px`);
    } else {
      s.removeProperty("--vvh");
      s.removeProperty("--vvw");
    }
  };

  const sync = () => {
    const real = fsElement() === root;
    const on = real || pseudo;
    const touch = root.classList.contains("has-touch");
    root.classList.toggle("is-fs", on);
    root.classList.toggle("is-pseudo-fs", pseudo);
    document.documentElement.classList.toggle("game-fs", on);
    cta.hidden = !(offerFullscreen && touch && portrait.matches && !on && !standalone);
    rotate.hidden = !(on && portrait.matches && !rotateDismissed);
    ios.hidden = !pseudo || standalone;
    // Sideways in the fallback, say once (until dismissed) how to get real full screen on an iPhone.
    tip.hidden = !(pseudo && !standalone && !portrait.matches && !tipSeen);
    if (on) arm();
    fitPseudo();
    fsButton.hidden = !touch && !on;
    fsButton.textContent = on ? "✕" : "⤢";
    fsButton.setAttribute("aria-label", on ? t.exitFullscreen : t.enterFullscreen);
    fsButton.setAttribute("aria-pressed", String(on));
    if (!on) rotateDismissed = false;
  };

  async function enter() {
    onTouchStart();
    let real = false;
    if (canFullscreen()) {
      try {
        await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen());
        real = true;
      } catch {}
    }
    if (real) {
      try {
        await screen.orientation.lock("landscape");
      } catch {}
    } else pseudo = true;
    sync();
  }
  async function exit() {
    pseudo = false;
    try {
      screen.orientation?.unlock?.();
    } catch {}
    if (fsElement()) {
      try {
        await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
      } catch {}
    }
    sync();
  }

  $("[data-fs-enter]").addEventListener("click", enter);
  $("[data-fs-tip-ok]").addEventListener("click", () => {
    tipSeen = true;
    try {
      localStorage.setItem(IOS_TIP_KEY, "1");
    } catch {}
    sync();
  });
  vv?.addEventListener("resize", fitPseudo);
  $("[data-fs-rotate-ok]").addEventListener("click", () => {
    rotateDismissed = true;
    sync();
  });
  fsButton.addEventListener("click", (e) => {
    e.stopPropagation();
    (root.classList.contains("is-fs") ? exit : enter)();
  });
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, sync);
  portrait.addEventListener("change", sync);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && pseudo && $(".help").hidden) exit();
  });

  return { sync, enter, exit };
}
