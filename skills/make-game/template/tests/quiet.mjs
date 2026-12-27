// The one way a tool opens a browser: quiet(chromium).launch(...) in place of chromium.launch(...). The tests take theirs from test.js.
//
// The full Chrome (`channel: "chromium"`, which draws with the real graphics card) has no window, and still takes the mouse of
// whoever sits at this computer: when a page that held it lets go, macOS puts the real pointer back where it was taken, across
// the screen (seen in December 2026: 422 px). So there the page holds a mouse made up here, and never asks macOS.
// The small browser without a window (no `channel`) and WebKit refuse the mouse by themselves, and are left as they are.
// Sound: Playwright mutes Chrome, and not WebKit, so WebKit is muted here. This file needs nothing installed.

/** The same browser type, with a launch that reaches neither the real mouse nor the speakers. */
export const quiet = (type) => ({
  name: () => type.name(),
  executablePath: () => type.executablePath(),
  launch: async (options = {}) => calm(await type.launch(options), options),
});

/** For a test runner, which opens its browser by itself: test.extend({ browser: quietBrowser }). */
export const quietBrowser = [async ({ browser, channel, headless, launchOptions }, use) => { await use(calm(browser, { channel, headless, ...launchOptions })); }, { scope: "worker" }];

function calm(browser, { channel, executablePath, headless }) {
  const kind = browser.browserType().name(), script = kind === "webkit" ? mute : kind === "chromium" && (channel || executablePath || headless === false) ? madeUpMouse : null;
  if (!script) return browser;
  const open = browser.newContext.bind(browser);
  browser.newContext = async (options) => { // newPage() goes through it too
    const context = await open(options);
    await context.addInitScript(script);
    if (script === madeUpMouse) context.on("page", longArm);
    return context;
  };
  return browser;
}

/** Chrome tells a page of what happens past the edge of its window only when it holds the real mouse. Here the hand moves inside, and the page is told how far it went. */
function longArm(page) {
  const { mouse } = page, move = mouse.move.bind(mouse);
  let away = false;
  mouse.move = async (x, y, options = {}) => {
    const size = page.viewportSize(), inside = !size || (x >= 0 && y >= 0 && x < size.width && y < size.height);
    if (inside && !away) return move(x, y, options);
    const { steps = 1 } = options;
    for (let i = steps; i > 0; i--) {
      const spot = await page.evaluate((to) => window[Symbol.for("quiet mouse")]?.(...to), [x, y, i]);
      away = Boolean(spot);
      if (!spot) return move(x, y, { steps: i });
      await move(...spot);
    }
  };
}

/** Runs in the page, before the game: what goes to the speakers goes through a volume of 0. Sound drawn offline, to be measured, stays as it is. */
function mute() {
  const silent = new WeakMap(), { connect, disconnect } = AudioNode.prototype;
  const instead = (to) => {
    if (!(to instanceof AudioDestinationNode) || to.context instanceof OfflineAudioContext) return to;
    if (!silent.has(to)) { const none = to.context.createGain(); none.gain.value = 0; connect.call(none, to); silent.set(to, none); }
    return silent.get(to);
  };
  AudioNode.prototype.connect = function (to, ...rest) { connect.call(this, instead(to), ...rest); return to instanceof AudioNode ? to : undefined; };
  AudioNode.prototype.disconnect = function (...to) { return disconnect.apply(this, to.map(instead)); };
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this); };
}

/** Runs in the page, before the game. It keeps the rules of Chrome: a click to ask, every event for whoever holds, Escape lets go. The page hears that key too, as a key sent by a test always was; a person's Chrome keeps it. */
function madeUpMouse() {
  let held = null, free = false; // free: the page let go by itself, so it may ask again without a click
  let at = [0, 0], next = null, odd = 0; // for longArm(): where the hand is, and how far the movement on its way went
  const far = new WeakMap();
  window[Symbol.for("quiet mouse")] = (x, y, steps) => {
    if (!held) return null;
    next = [(x - at[0]) / steps, (y - at[1]) / steps];
    at = [at[0] + next[0], at[1] + next[1]];
    odd = 1 - odd; // never twice the same place: that is no movement
    return [Math.floor(innerWidth / 2) + odd, Math.floor(innerHeight / 2)];
  };
  for (const type of ["pointermove", "mousemove"]) addEventListener(type, (e) => {
    if (!e.isTrusted) return;
    if (next) far.set(e, next); else at = [e.clientX, e.clientY];
    if (type === "mousemove") next = null; // it comes after the other
  }, true);
  for (const [i, name] of ["movementX", "movementY"].entries()) {
    const { get } = Object.getOwnPropertyDescriptor(MouseEvent.prototype, name);
    Object.defineProperty(MouseEvent.prototype, name, { configurable: true, enumerable: true, get() { return far.get(this)?.[i] ?? get.call(this); } });
  }
  const later = setTimeout, sheet = new CSSStyleSheet();
  sheet.replaceSync("*{pointer-events:none!important}[data-holds-mouse]{pointer-events:auto!important}");
  const say = (type) => later(() => document.dispatchEvent(new Event(type, { bubbles: true })), 0);
  const change = (to) => {
    held?.removeAttribute("data-holds-mouse");
    held = to;
    held?.setAttribute("data-holds-mouse", "");
    document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((s) => s !== sheet), ...(held ? [sheet] : [])];
    say("pointerlockchange");
  };
  Object.defineProperty(Document.prototype, "pointerLockElement", { configurable: true, get: () => (held?.isConnected ? held : null) });
  Element.prototype.requestPointerLock = async function () {
    const able = free || navigator.userActivation.isActive;
    await new Promise((ok) => later(ok, 0)); // never at once: Chrome asks the system first
    const no = !this.isConnected ? "WrongDocumentError" : !able ? "NotAllowedError" : "";
    if (no) { say("pointerlockerror"); throw new DOMException("the made-up mouse of quiet.mjs", no); }
    if (held !== this) change(this);
  };
  Document.prototype.exitPointerLock = () => { if (held) { free = true; change(null); } };
  // Who is under a point does not depend on who holds the mouse: a game with a pointer of its own asks it.
  for (const ask of ["elementFromPoint", "elementsFromPoint"]) {
    const real = Document.prototype[ask];
    Document.prototype[ask] = function (...at) {
      sheet.disabled = true;
      try { return real.apply(this, at); } finally { sheet.disabled = false; }
    };
  }
  addEventListener("keydown", (e) => {
    if (!held || !e.isTrusted || e.key !== "Escape") return;
    free = false;
    change(null);
  }, true);
}
