/* Headless benchmark for the Classic engine.
 *
 * Runs light/game.js against a recording 2D context so we can see how much
 * drawing work each frame asks for, without a browser. Usage:
 *
 *   node scripts/bench-classic.mjs [frames] [quality]
 *
 * Quality defaults to 0 (the Android 2-4 profile) and also prints a table for
 * every level so regressions show up as numbers.
 */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "light/game.js"), "utf8");

function makeCtx(counters) {
  const noop = () => {};
  const ctx = {
    fillStyle: "#000",
    strokeStyle: "#000",
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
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
    fill: () => counters.fill++,
    stroke: () => counters.stroke++,
    fillRect: () => counters.fillRect++,
    strokeRect: noop,
    clearRect: noop,
    arc: noop,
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
    createPattern: () => null,
    measureText: () => ({ width: 8 }),
    fillText: () => counters.text++,
    strokeText: noop,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: noop
  };
  return ctx;
}

function run({ frames, quality, cssW, cssH, dpr, touch }) {
  const counters = { fill: 0, fillRect: 0, drawImage: 0, gradient: 0, stroke: 0, text: 0 };
  const ctx = makeCtx(counters);
  let raf = null;
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: cssW, height: cssH }),
    addEventListener: (name, fn) => {
      listeners[name] = fn;
    }
  };
  const listeners = {};
  const boot = { style: {} };
  const timers = [];
  const win = {
    innerWidth: cssW,
    innerHeight: cssH,
    devicePixelRatio: dpr,
    performance: { now: () => 0 },
    requestAnimationFrame: (cb) => {
      raf = cb;
      return 1;
    },
    setTimeout: (cb) => {
      timers.push(cb);
      return 1;
    },
    addEventListener: (name, fn) => {
      listeners["win:" + name] = fn;
    },
    navigator: { userAgent: "Mozilla/5.0 (Linux; Android 4.0.4)" },
    location: { search: "" },
    localStorage: { getItem: () => null, setItem: () => {} }
  };
  const doc = {
    getElementById: (id) => (id === "c" ? canvas : boot),
    addEventListener: (name, fn) => {
      listeners[name] = fn;
    },
    hidden: false,
    documentElement: { style: {} },
    body: { appendChild: () => {}, style: {} },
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
    setTimeout: win.setTimeout,
    clearTimeout: () => {},
    parseInt,
    parseFloat,
    isNaN,
    Uint8ClampedArray,
    Float32Array,
    Array,
    Object,
    String,
    Number,
    RegExp,
    JSON
  };
  sandbox.window.document = doc;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: "light/game.js" });

  const api = sandbox.window.ElsewhereClassic;
  api.setQuality(quality);
  api.start();
  if (touch) touch(listeners, api, canvas);

  // Reset counters after setup, so only steady-state frames are measured.
  const boot_ = { ...counters };
  for (const k of Object.keys(counters)) counters[k] = 0;

  let t = 1000;
  const started = process.hrtime.bigint();
  for (let i = 0; i < frames; i++) {
    t += 16.7;
    if (typeof raf !== "function") throw new Error("the engine stopped asking for frames");
    const cb = raf;
    raf = null;
    cb(t);
  }
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  const s = api.stats();
  return { counters, ms, stats: s };
}

const frames = Number(process.argv[2] || 120);
const rows = [];
for (const quality of [0, 1, 2, 3]) {
  const r = run({ frames, quality, cssW: 320, cssH: 569, dpr: 1.5 });
  rows.push({ quality, ...r });
}
console.log("quality  canvas      fill fillRect image grad  text   js ms/frame");
for (const r of rows) {
  const c = r.counters;
  console.log(
    String(r.quality).padEnd(8) +
      (r.stats.width + "x" + r.stats.height).padEnd(12) +
      String(Math.round(c.fill / frames)).padStart(5) +
      String(Math.round(c.fillRect / frames)).padStart(8) +
      String(Math.round(c.drawImage / frames)).padStart(6) +
      String(Math.round(c.gradient / frames)).padStart(5) +
      String(Math.round(c.text / frames)).padStart(6) +
      (r.ms / frames).toFixed(2).padStart(10) +
      "   quads " + Math.round(r.stats.quads)
  );
}
