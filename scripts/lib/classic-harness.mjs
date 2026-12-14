/* Shared headless harness for the Classic engine.
 *
 * Boots light/game.js in a VM with a stub canvas so scripts can drive frames
 * and touch events the way a browser would. No browser or canvas library is
 * needed, which keeps the checks runnable in the workspace.
 */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export function makeHarness({
  cssW = 320,
  cssH = 569,
  dpr = 1.5,
  ua = "Mozilla/5.0 (Linux; Android 4.0.4; Sony) AppleWebKit/534.30 Mobile Safari/534.30"
} = {}) {
  const src = fs.readFileSync(path.join(root, "light/game.js"), "utf8");
  const counters = { fill: 0, fillRect: 0, drawImage: 0, gradient: 0, stroke: 0, text: 0, arc: 0 };
  const noop = () => {};
  const ctx = {
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    globalAlpha: 1,
    font: "10px sans-serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    lineCap: "butt",
    lineJoin: "miter",
    shadowBlur: 0,
    shadowColor: "transparent",
    imageSmoothingEnabled: true,
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    fill: () => counters.fill++,
    stroke: () => counters.stroke++,
    fillRect: () => counters.fillRect++,
    strokeRect: noop,
    clearRect: noop,
    arc: () => counters.arc++,
    ellipse: () => counters.arc++,
    rect: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setTransform: noop,
    drawImage: () => counters.drawImage++,
    clip: noop,
    createLinearGradient: () => {
      counters.gradient++;
      return { addColorStop: noop };
    },
    createRadialGradient: () => {
      counters.gradient++;
      return { addColorStop: noop };
    },
    measureText: () => ({ width: 8 }),
    fillText: () => counters.text++,
    strokeText: noop,
    putImageData: noop,
    getImageData: (x, y, w, h) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(Math.max(1, w * h * 4))
    }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })
  };

  const listeners = {};
  const add = (prefix) => (name, fn) => {
    listeners[prefix + name] = fn;
  };
  let raf = null;
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: cssW, height: cssH }),
    addEventListener: add("")
  };
  const boot = { style: {} };
  const win = {
    innerWidth: cssW,
    innerHeight: cssH,
    devicePixelRatio: dpr,
    performance: { now: () => 0 },
    requestAnimationFrame: (cb) => {
      raf = cb;
      return 1;
    },
    setTimeout: (cb) => cb(0),
    addEventListener: add("win:"),
    navigator: { userAgent: ua },
    localStorage: { getItem: () => null, setItem: noop }
  };
  const doc = {
    getElementById: (id) => (id === "c" ? canvas : boot),
    addEventListener: add("doc:"),
    hidden: false,
    documentElement: { style: {} },
    createElement: () => ({ style: {}, getContext: () => ctx })
  };
  const sandbox = {
    window: win,
    document: doc,
    navigator: win.navigator,
    localStorage: win.localStorage,
    Math,
    Date,
    console,
    parseInt,
    parseFloat,
    isNaN,
    Uint8ClampedArray,
    Object,
    Array,
    String,
    Number,
    RegExp,
    JSON
  };
  sandbox.window.document = doc;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: "light/game.js" });

  const api = sandbox.window.ElsewhereClassic;
  let clock = 1000;

  return {
    api,
    counters,
    listeners,
    cssW,
    cssH,
    resetCounters() {
      for (const k of Object.keys(counters)) counters[k] = 0;
    },
    /* run one frame; step defaults to a 60 Hz tick */
    step(ms = 16.7) {
      clock += ms;
      if (typeof raf !== "function") throw new Error("engine stopped requesting frames");
      const cb = raf;
      raf = null;
      cb(clock);
      return api.stats();
    },
    run(frames, ms = 16.7) {
      for (let i = 0; i < frames; i++) this.step(ms);
    },
    /* canvas-space coordinates of a pad's centre */
    padCentre(id) {
      const ui = api.ui();
      const b = ui.buttons.find((x) => x.id === id);
      if (!b) throw new Error("no pad " + id);
      return { x: b.x + b.w / 2, y: b.y + b.h / 2, w: ui.width, h: ui.height };
    },
    toClient(x, y, w, h) {
      return { clientX: (x / w) * cssW, clientY: (y / h) * cssH };
    },
    /* touches: fingers still down; changed: fingers in this event. Browsers
       disagree about these, which is what the pad bug was about. */
    touchRaw(type, touches = [], changed = touches) {
      const fn = listeners[type];
      if (!fn) throw new Error("no listener for " + type);
      const map = (p) => ({ identifier: p.id, clientX: p.clientX, clientY: p.clientY });
      let prevented = false;
      fn({
        touches: touches.map(map),
        changedTouches: changed.map(map),
        preventDefault: () => {
          prevented = true;
        },
        cancelable: true
      });
      return prevented;
    },
    touch(type, points) {
      return this.touchRaw(type, points);
    },
    mouseDown(point) {
      listeners.mousedown({ clientX: point.clientX, clientY: point.clientY, button: 0 });
    }
  };
}
