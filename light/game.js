/* Elsewhere — Classic edition.
 * A self-contained 2.5D endless driving game in ES5 so it runs on
 * Android 4 WebView, Windows XP Chromium and other low-power machines.
 */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ *
   * helpers
   * ------------------------------------------------------------------ */

  var canvas = document.getElementById("c");
  var ctx = canvas.getContext("2d");
  var boot = document.getElementById("boot");

  var RAF =
    window.requestAnimationFrame ||
    window.webkitRequestAnimationFrame ||
    function (cb) {
      return window.setTimeout(function () {
        cb(new Date().getTime());
      }, 16);
    };

  function now() {
    return window.performance && window.performance.now
      ? window.performance.now()
      : new Date().getTime();
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function hash2(a, b) {
    return hash(a * 37.13 + b * 91.77 + 17.31);
  }

  function noise(n) {
    var i = Math.floor(n);
    var f = n - i;
    var t = f * f * (3 - 2 * f);
    return lerp(hash(i), hash(i + 1), t) * 2 - 1;
  }

  function rgba(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function pad(n) {
    return n < 10 ? "0" + n : "" + n;
  }

  function storageGet(key, fallback) {
    try {
      var v = window.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      /* private mode or old webview */
    }
  }

  /* ------------------------------------------------------------------ *
   * worlds
   * ------------------------------------------------------------------ */

  var PALETTES = [
    {
      id: "Dusk Mesa",
      skyA: "#221f42",
      skyB: "#f0a273",
      sun: "#ffe2b4",
      glow: "#ffb877",
      cloud: "rgba(255,214,180,0.22)",
      far: "#8a6070",
      near: "#5c4a54",
      grassA: "#6f7448",
      grassB: "#7d7f4f",
      road: "#3a3331",
      roadAlt: "#403936",
      rumbleA: "#e6d3b4",
      rumbleB: "#b9634b",
      lane: "#efe2c8",
      tree: "#44523d",
      treeAlt: "#586346",
      rock: "#7d6152",
      accent: "#ffd166",
      stars: true,
      density: 0.42,
      hill: 1.0,
      curve: 1.0
    },
    {
      id: "Alpine Quiet",
      skyA: "#2f4f6b",
      skyB: "#cfe0dd",
      sun: "#fff6e2",
      glow: "#ffeccb",
      cloud: "rgba(255,255,255,0.4)",
      far: "#8fa3a8",
      near: "#5b6f6a",
      grassA: "#5f7650",
      grassB: "#6c8459",
      road: "#3b3b3a",
      roadAlt: "#434342",
      rumbleA: "#e9eee8",
      rumbleB: "#8f9c9c",
      lane: "#f4f6ef",
      tree: "#2c4535",
      treeAlt: "#38604a",
      rock: "#6f7476",
      accent: "#ffb347",
      stars: false,
      density: 0.5,
      hill: 1.35,
      curve: 0.85
    },
    {
      id: "Neon Fen",
      skyA: "#1b1533",
      skyB: "#ff879e",
      sun: "#ffd0c4",
      glow: "#ffa0b6",
      cloud: "rgba(255,181,206,0.24)",
      far: "#7d5677",
      near: "#4a3b55",
      grassA: "#4f5a52",
      grassB: "#59645a",
      road: "#33303a",
      roadAlt: "#38353f",
      rumbleA: "#ecd8e2",
      rumbleB: "#a6537a",
      lane: "#f2dfe8",
      tree: "#332b48",
      treeAlt: "#463a5c",
      rock: "#5f4c62",
      accent: "#7cf2ff",
      stars: true,
      density: 0.38,
      hill: 0.8,
      curve: 1.25
    },
    {
      id: "Gold Steppe",
      skyA: "#3c6a84",
      skyB: "#f6dca6",
      sun: "#fff6d6",
      glow: "#ffe7ad",
      cloud: "rgba(255,247,225,0.35)",
      far: "#a89473",
      near: "#7d7257",
      grassA: "#9c965a",
      grassB: "#aaa264",
      road: "#403a32",
      roadAlt: "#463f37",
      rumbleA: "#f3ebd7",
      rumbleB: "#b8834f",
      lane: "#f6efdc",
      tree: "#6a7c44",
      treeAlt: "#7f8c4f",
      rock: "#94825f",
      accent: "#ff7a59",
      stars: false,
      density: 0.3,
      hill: 1.5,
      curve: 0.7
    },
    {
      id: "Ember Ash",
      skyA: "#1e171f",
      skyB: "#d4664a",
      sun: "#ffd2a6",
      glow: "#ff9a63",
      cloud: "rgba(255,170,130,0.2)",
      far: "#6c4a4a",
      near: "#4a3838",
      grassA: "#5c5042",
      grassB: "#655847",
      road: "#34302f",
      roadAlt: "#3a3533",
      rumbleA: "#d8c8ba",
      rumbleB: "#9a4b36",
      lane: "#e8d9c8",
      tree: "#3d332c",
      treeAlt: "#4d4136",
      rock: "#4e4348",
      accent: "#ff8a5c",
      stars: true,
      density: 0.24,
      hill: 1.2,
      curve: 1.1
    },
    {
      id: "Verdant Rain",
      skyA: "#26414a",
      skyB: "#a8c6bc",
      sun: "#f2ffe9",
      glow: "#d8f5cf",
      cloud: "rgba(235,255,240,0.38)",
      far: "#6b8b7c",
      near: "#44604f",
      grassA: "#4c6a44",
      grassB: "#58764c",
      road: "#353b36",
      roadAlt: "#3b423c",
      rumbleA: "#dfe8d8",
      rumbleB: "#7f9c72",
      lane: "#eef4e6",
      tree: "#254234",
      treeAlt: "#31513d",
      rock: "#617066",
      accent: "#ffe26b",
      stars: false,
      density: 0.58,
      hill: 1.1,
      curve: 0.95
    }
  ];

  var NAME_A = [
    "Amber", "Quiet", "Glass", "Hollow", "Velvet", "Copper", "Slow", "Wandering",
    "Pale", "Long", "Soft", "Salt", "Distant", "Golden", "Still", "Open", "Low",
    "Bright", "Far", "Mellow"
  ];
  var NAME_B = [
    "Reach", "Basin", "Flats", "Pass", "Meadow", "Ridge", "Expanse", "Harbor",
    "Drift", "Valley", "Plateau", "Shore", "Run", "Field", "Crossing", "Terrace",
    "Rest", "Approach", "Bend", "Horizon"
  ];

  var seed = 0;
  var worldSeed = 1;

  function randomSeed() {
    var s = Math.floor(Math.random() * 16777215) + 1;
    return s;
  }

  var world = null;

  function makeWorld(s) {
    seed = s >>> 0;
    worldSeed = seed || 1;
    var r = hash(seed * 0.0001 + 0.13);
    var pal = PALETTES[Math.floor(r * PALETTES.length) % PALETTES.length];
    var a = NAME_A[Math.floor(hash(seed + 0.7) * NAME_A.length) % NAME_A.length];
    var b = NAME_B[Math.floor(hash(seed + 3.3) * NAME_B.length) % NAME_B.length];
    world = {
      seed: seed,
      name: a + " " + b,
      palette: pal,
      curveScale: 2.3 * pal.curve,
      hillScale: pal.hill,
      density: pal.density,
      glowSprite: makeGlow(pal.accent),
      sunSprite: makeGlow(pal.glow),
      sky: null,
      skyW: 0,
      skyH: 0,
      stars: []
    };
    var i;
    for (i = 0; i < 46; i++) {
      world.stars.push({ x: hash(seed + i * 1.7), y: hash(seed + i * 4.3) * 0.42, r: 0.5 + hash(seed + i * 9.1) * 1.2 });
    }
    segCache = {};
    signals = [];
    lastSignalIndex = 0;
    pos = 0;
    speed = 0;
    playerX = 0;
    distMeters = 0;
    collected = 0;
    missed = 0;
    shake = 0;
    toastText = "";
    toastUntil = 0;
    titleSpeed = 5600;
    lastBaseIndex = 0;
  }

  /* ------------------------------------------------------------------ *
   * procedural track
   * ------------------------------------------------------------------ */

  var SEG = 200;
  var ROAD_HALF = 1000;
  var DRAW = 165;
  var CAM_H = 1080;
  var CAM_D = 1.34;
  var CAR_FWD = 1420;
  var MAX_SPEED = 13200;
  var OFFROAD_SPEED = 4200;
  var ACCEL = 5400;
  var BRAKE = 17000;
  var UNITS_TO_M = 0.011;

  var segCache = {};
  var segKeys = 0;
  var signals = [];
  var lastSignalIndex = 0;

  function getSeg(i) {
    var s = segCache[i];
    if (s) return s;
    var c = noise(i * 0.031 + worldSeed * 0.13) * world.curveScale + noise(i * 0.0093 - worldSeed * 0.07) * 0.9;
    var y =
      noise(i * 0.016 + worldSeed * 0.031) * 1500 * world.hillScale +
      noise(i * 0.071 - worldSeed * 0.017) * 210;
    s = { i: i, curve: c, y: y };
    segCache[i] = s;
    segKeys++;
    if (segKeys > 4000) pruneSegs(i);
    return s;
  }

  function pruneSegs(center) {
    var keep = {};
    var n = 0;
    var k;
    for (k in segCache) {
      if (!segCache.hasOwnProperty(k)) continue;
      var idx = parseInt(k, 10);
      if (idx >= center - 40) {
        keep[k] = segCache[k];
        n++;
      }
    }
    segCache = keep;
    segKeys = n;
  }

  function propAt(i) {
    if (hash2(i, 3) > world.density) return null;
    var side = hash2(i, 7) < 0.5 ? -1 : 1;
    var offset = side * (1.18 + hash2(i, 11) * 1.9);
    var kind = hash2(i, 13) < 0.66 ? 0 : 1;
    var size = 0.62 + hash2(i, 17) * 0.95;
    return { offset: offset, kind: kind, size: size };
  }

  function ensureSignals(baseIndex) {
    if (!signals.length) {
      lastSignalIndex = baseIndex + 55;
      signals.push({ idx: lastSignalIndex, offset: (hash2(lastSignalIndex, 5) - 0.5) * 1.2, got: false });
    }
    var guard = 0;
    while (lastSignalIndex < baseIndex + DRAW + 260 && guard < 12) {
      lastSignalIndex += 70 + Math.floor(hash2(lastSignalIndex, 19) * 90);
      signals.push({ idx: lastSignalIndex, offset: (hash2(lastSignalIndex, 5) - 0.5) * 1.2, got: false });
      guard++;
    }
    var keep = [];
    var i;
    for (i = 0; i < signals.length; i++) {
      if (signals[i].idx >= baseIndex - 6) keep.push(signals[i]);
    }
    signals = keep;
  }

  /* ------------------------------------------------------------------ *
   * state
   * ------------------------------------------------------------------ */

  var W = 640;
  var H = 360;
  var dpr = 1;
  var U = 6;
  var pos = 0;
  var speed = 0;
  var playerX = 0;
  var steer = 0;
  var distMeters = 0;
  var collected = 0;
  var missed = 0;
  var shake = 0;
  var lastBaseIndex = 0;
  var titleSpeed = 5600;
  var state = "title";
  var timeS = 0;
  var bestKm = parseFloat(storageGet("elsewhere:classic:best", "0")) || 0;
  var toastText = "";
  var toastUntil = 0;
  var lastFrame = now();
  var lastCssW = 0;
  var lastCssH = 0;
  var frameCount = 0;
  var fps = 60;
  var fpsTime = 0;
  var fpsFrames = 0;
  var steerTouches = {};
  var brakeTouches = {};
  var keys = { left: false, right: false, brake: false };
  var buttons = [];
  var soundOn = storageGet("elsewhere:classic:sound", "1") !== "0";
  var renderList = [];
  var screenMap = {};

  /* ------------------------------------------------------------------ *
   * audio (guarded; silently unavailable is fine)
   * ------------------------------------------------------------------ */

  var audio = {
    ctx: null,
    osc: null,
    osc2: null,
    gain: null,
    filter: null,
    dead: false,
    init: function () {
      if (this.ctx || this.dead) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) {
          this.dead = true;
          return;
        }
        var c = new AC();
        this.ctx = c;
        var g = c.createGain();
        g.gain.value = soundOn ? 0.4 : 0;
        g.connect(c.destination);
        this.gain = g;
        var f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 420;
        f.connect(g);
        this.filter = f;
        var o = c.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = 48;
        var o2 = c.createOscillator();
        o2.type = "square";
        o2.frequency.value = 24;
        var g2 = c.createGain();
        g2.gain.value = 0.32;
        o.connect(f);
        o2.connect(g2);
        g2.connect(f);
        try {
          o.start(0);
          o2.start(0);
        } catch (e) {
          /* ignore */
        }
        this.osc = o;
        this.osc2 = o2;
      } catch (e) {
        this.dead = true;
      }
    },
    update: function (ratio) {
      if (!this.ctx) return;
      var t = this.ctx.currentTime;
      var g = soundOn ? 0.06 + ratio * 0.05 : 0;
      try {
        this.gain.gain.value = g;
        this.osc.frequency.value = 44 + ratio * 105;
        this.osc2.frequency.value = 22 + ratio * 52;
        this.filter.frequency.value = 330 + ratio * 1000;
      } catch (e) {
        /* ignore */
      }
    },
    tone: function (freq, dur, vol, type) {
      if (!this.ctx || !soundOn) return;
      try {
        var c = this.ctx;
        var t = c.currentTime;
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = type || "sine";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
      } catch (e) {
        /* ignore */
      }
    },
    chime: function () {
      this.tone(880, 0.5, 0.09, "sine");
      this.tone(1320, 0.7, 0.06, "sine");
    },
    thud: function () {
      this.tone(90, 0.22, 0.13, "triangle");
    },
    setOn: function (on) {
      soundOn = on;
      storageSet("elsewhere:classic:sound", on ? "1" : "0");
      if (this.ctx) {
        try {
          this.gain.gain.value = on ? 0.06 : 0;
        } catch (e) {
          /* ignore */
        }
      }
    }
  };

  /* ------------------------------------------------------------------ *
   * cached art
   * ------------------------------------------------------------------ */

  function makeGlow(color) {
    var c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, rgba(color, 1));
    grad.addColorStop(0.22, rgba(color, 0.55));
    grad.addColorStop(0.55, rgba(color, 0.14));
    grad.addColorStop(1, rgba(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  }

  function buildSky() {
    if (!world) return;
    var c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    var g = c.getContext("2d");
    var p = world.palette;
    var grad = g.createLinearGradient(0, 0, 0, H * 0.62);
    grad.addColorStop(0, p.skyA);
    grad.addColorStop(0.62, p.skyB);
    grad.addColorStop(1, p.glow);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    world.sky = c;
  }

  function layout() {
    U = Math.min(W, H) / 100;
    buttons = [];
    var pad = U * 4.2;

    if (state === "title") {
      var bw = Math.min(W * 0.62, 330);
      buttons.push({ id: "drive", label: "TAP TO DRIVE", x: (W - bw) / 2, y: H * 0.69, w: bw, h: Math.max(46, U * 8) , primary: true });
      buttons.push({ id: "new", label: "NEW LAND", x: (W - bw) / 2, y: H * 0.69 + Math.max(46, U * 8) + U * 2.2, w: bw, h: Math.max(34, U * 5.6), primary: false });
    } else if (state === "paused") {
      var cw = Math.min(W * 0.7, 340);
      var cy = H * 0.42;
      buttons.push({ id: "resume", label: "KEEP DRIVING", x: (W - cw) / 2, y: cy, w: cw, h: Math.max(44, U * 7.6), primary: true });
      buttons.push({ id: "new", label: "NEW LAND", x: (W - cw) / 2, y: cy + Math.max(44, U * 7.6) + U * 2, w: cw, h: Math.max(36, U * 5.8) });
      buttons.push({ id: "sound", label: soundOn ? "SOUND ON" : "SOUND OFF", x: (W - cw) / 2, y: cy + Math.max(44, U * 7.6) + U * 2 + Math.max(36, U * 5.8) + U * 2, w: cw, h: Math.max(36, U * 5.8) });
    }

    var br = clamp(Math.min(W, H) * 0.082, 22, 52);
    var pbr = clamp(Math.min(W, H) * 0.045, 17, 30);
    buttons.push({ id: "brake", x: W / 2 - br, y: H - pad - br * 2, w: br * 2, h: br * 2, round: true });
    buttons.push({ id: "pause", x: W - pad - pbr * 2, y: pad, w: pbr * 2, h: pbr * 2, round: true });
  }

  function resize() {
    lastCssW = window.innerWidth || 0;
    lastCssH = window.innerHeight || 0;
    var cssW = Math.max(320, window.innerWidth || 0);
    var cssH = Math.max(240, window.innerHeight || 0);
    dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    var maxW = 1000;
    W = Math.min(Math.round(cssW * dpr), maxW);
    var ratio = W / cssW;
    H = Math.round(cssH * ratio);
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    buildSky();
    layout();
  }

  /* ------------------------------------------------------------------ *
   * game flow
   * ------------------------------------------------------------------ */

  function newLand(s) {
    makeWorld(s || randomSeed());
    state = "title";
    pos = 0;
    speed = 0;
    playerX = 0;
    steer = 0;
    distMeters = 0;
    collected = 0;
    missed = 0;
    shake = 0;
    titleSpeed = 5600;
    lastBaseIndex = 0;
    layout();
    buildSky();
    audio.update(0.2);
  }

  function startDrive() {
    audio.init();
    state = "play";
    speed = Math.max(speed, 2600);
    playerX = clamp(playerX, -0.85, 0.85);
    distMeters = 0;
    pos = 0;
    lastBaseIndex = 0;
    signals = [];
    collected = 0;
    missed = 0;
    ensureSignals(0);
    toast("Stay on the road. Follow the signals.", 2.6);
    layout();
  }

  function pauseGame() {
    if (state !== "play") return;
    state = "paused";
    saveBest();
    layout();
    audio.update(0);
  }

  function resumeGame() {
    state = "play";
    lastFrame = now();
    layout();
  }

  function toast(text, seconds) {
    toastText = text;
    toastUntil = timeS + (seconds || 2.2);
  }

  function saveBest() {
    var km = distMeters / 1000;
    if (km > bestKm + 0.02) {
      bestKm = km;
      storageSet("elsewhere:classic:best", String(bestKm));
    }
  }

  /* ------------------------------------------------------------------ *
   * input
   * ------------------------------------------------------------------ */

  function pointFromEvent(e) {
    var r = canvas.getBoundingClientRect();
    var cx = (e.touches && e.touches.length ? e.touches[0].clientX : e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientX : e.clientX);
    var cy = (e.touches && e.touches.length ? e.touches[0].clientY : e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientY : e.clientY);
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  }

  function inButton(b, x, y) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }

  function buttonAt(x, y) {
    var i;
    for (i = buttons.length - 1; i >= 0; i--) {
      if (inButton(buttons[i], x, y)) return buttons[i];
    }
    return null;
  }

  function handleTap(x, y) {
    var b = buttonAt(x, y);
    if (state === "title") {
      if (b && b.id === "new") {
        newLand();
        return;
      }
      startDrive();
      return;
    }
    if (state === "paused") {
      if (b && b.id === "resume") {
        resumeGame();
        return;
      }
      if (b && b.id === "new") {
        newLand();
        return;
      }
      if (b && b.id === "sound") {
        audio.init();
        audio.setOn(!soundOn);
        layout();
        return;
      }
      return;
    }
    if (state === "play") {
      if (b && b.id === "pause") {
        pauseGame();
        return;
      }
      if (!(b && b.id === "brake")) {
        /* steering is handled by touch tracking */
      }
    }
  }

  function updateSteerFromTouches() {
    var total = 0;
    for (var id in steerTouches) {
      if (steerTouches.hasOwnProperty(id)) total += steerTouches[id];
    }
    steer = clamp(total, -1, 1);
  }

  function anyBrake() {
    for (var id in brakeTouches) {
      if (brakeTouches.hasOwnProperty(id)) return true;
    }
    return false;
  }

  function onTouchStart(e) {
    audio.init();
    var i;
    if (state !== "play") {
      var p = pointFromEvent(e);
      handleTap(p.x, p.y);
      e.preventDefault();
      return;
    }
    var touches = e.changedTouches || [];
    for (i = 0; i < touches.length; i++) {
      var r = canvas.getBoundingClientRect();
      var x = ((touches[i].clientX - r.left) / r.width) * W;
      var y = ((touches[i].clientY - r.top) / r.height) * H;
      var b = buttonAt(x, y);
      var id = touches[i].identifier;
      if (b && b.id === "brake") {
        brakeTouches[id] = true;
      } else if (b && b.id === "pause") {
        pauseGame();
      } else {
        steerTouches[id] = x < W / 2 ? -1 : 1;
      }
    }
    updateSteerFromTouches();
    e.preventDefault();
  }

  function onTouchMove(e) {
    if (state !== "play") return;
    var touches = e.changedTouches || [];
    var r = canvas.getBoundingClientRect();
    for (var i = 0; i < touches.length; i++) {
      var id = touches[i].identifier;
      if (steerTouches.hasOwnProperty(id)) {
        var x = ((touches[i].clientX - r.left) / r.width) * W;
        steerTouches[id] = x < W / 2 ? -1 : 1;
      }
    }
    updateSteerFromTouches();
    e.preventDefault();
  }

  function onTouchEnd(e) {
    var touches = e.changedTouches || [];
    for (var i = 0; i < touches.length; i++) {
      var id = touches[i].identifier;
      delete steerTouches[id];
      delete brakeTouches[id];
    }
    updateSteerFromTouches();
    if (e.cancelable) e.preventDefault();
  }

  var mouseDown = false;

  function onMouseDown(e) {
    audio.init();
    var p = pointFromEvent(e);
    if (state !== "play") {
      handleTap(p.x, p.y);
      return;
    }
    var b = buttonAt(p.x, p.y);
    if (b && b.id === "brake") {
      brakeTouches.mouse = true;
    } else if (b && b.id === "pause") {
      pauseGame();
    } else {
      steerTouches.mouse = p.x < W / 2 ? -1 : 1;
      mouseDown = true;
      updateSteerFromTouches();
    }
  }

  function onMouseUp() {
    delete steerTouches.mouse;
    delete brakeTouches.mouse;
    mouseDown = false;
    updateSteerFromTouches();
  }

  function onKeyDown(e) {
    var k = e.keyCode;
    if (k === 37 || k === 65) keys.left = true;
    if (k === 39 || k === 68) keys.right = true;
    if (k === 40 || k === 83) keys.brake = true;
    if (k === 32 || k === 13) {
      if (state === "title") startDrive();
      else if (state === "paused") resumeGame();
      else pauseGame();
      e.preventDefault();
    }
    if (k === 27) {
      if (state === "play") pauseGame();
      else if (state === "paused") resumeGame();
    }
    if (k === 78 && (state === "title" || state === "paused")) newLand();
    if (k === 77) {
      audio.init();
      audio.setOn(!soundOn);
      layout();
    }
  }

  function onKeyUp(e) {
    var k = e.keyCode;
    if (k === 37 || k === 65) keys.left = false;
    if (k === 39 || k === 68) keys.right = false;
    if (k === 40 || k === 83) keys.brake = false;
  }

  /* ------------------------------------------------------------------ *
   * simulation
   * ------------------------------------------------------------------ */

  function update(dt) {
    timeS += dt;

    var baseIndex = Math.floor(pos / SEG);
    ensureSignals(baseIndex);

    if (state === "title") {
      titleSpeed = lerp(titleSpeed, 5800, clamp(dt * 0.6, 0, 1));
      speed = titleSpeed;
      pos += speed * dt;
      var wob = Math.sin(pos * 0.00055) * 0.45;
      playerX = lerp(playerX, wob, clamp(dt * 0.7, 0, 1));
      var segT = getSeg(baseIndex);
      playerX -= segT.curve * 0.00022 * speed * dt;
      playerX = clamp(playerX, -0.9, 0.9);
      audio.update(0.25);
      return;
    }

    if (state === "paused") {
      audio.update(0);
      return;
    }

    /* steering */
    var steerTarget = steer;
    if (keys.left) steerTarget -= 1;
    if (keys.right) steerTarget += 1;
    steerTarget = clamp(steerTarget, -1, 1);

    var ratio = speed / MAX_SPEED;
    playerX += steerTarget * dt * (1.62 - ratio * 0.55);

    var baseSeg = getSeg(baseIndex);
    playerX -= baseSeg.curve * ratio * dt * 0.17;

    var offroad = Math.abs(playerX) > 1.02;
    var braking = keys.brake || anyBrake();

    if (braking) {
      speed -= BRAKE * dt;
      if (speed < 0) speed = 0;
    } else {
      var target = offroad ? OFFROAD_SPEED : MAX_SPEED;
      var accel = ACCEL * (1 - clamp(speed / MAX_SPEED, 0, 1) * 0.45);
      speed += accel * dt;
      if (speed > target) speed = Math.max(target, speed - 6200 * dt);
    }

    /* hills affect speed a little */
    var aheadIndex = baseIndex + 9;
    var slope = (getSeg(aheadIndex).y - baseSeg.y) / (9 * SEG);
    speed -= clamp(slope, -1, 1) * speed * dt * 1.5;

    if (speed < 0) speed = 0;

    /* move */
    var previousIndex = baseIndex;
    pos += speed * dt;
    baseIndex = Math.floor(pos / SEG);
    distMeters = pos * UNITS_TO_M;

    /* soft boundaries */
    if (playerX < -2.6) playerX = -2.6;
    if (playerX > 2.6) playerX = 2.6;

    /* collisions on the segments we just crossed */
    if (previousIndex < baseIndex) {
      var from = previousIndex;
      var to = Math.min(baseIndex, previousIndex + 6);
      if (to - from > 6) from = to - 6;
      for (var i = from; i <= to; i++) {
        var prop = propAt(i);
        if (!prop) continue;
        var reach = prop.kind === 0 ? 0.2 : 0.16;
        if (Math.abs(playerX - prop.offset) < reach) {
          speed *= prop.kind === 0 ? 0.32 : 0.55;
          shake = 1;
          playerX += playerX > prop.offset ? 0.09 : -0.09;
          audio.thud();
          toast("Watch the roadside", 1.2);
        }
      }
    }

    /* signals */
    var j;
    for (j = 0; j < signals.length; j++) {
      var sig = signals[j];
      if (sig.got || sig.idx > baseIndex) continue;
      sig.got = true;
      if (Math.abs(playerX - sig.offset) < 0.36) {
        collected++;
        speed = Math.min(MAX_SPEED, speed + 1200);
        audio.chime();
        toast("Signal " + collected + " found", 1.8);
      } else {
        missed++;
      }
    }

    audio.update(ratio);
    shake = Math.max(0, shake - dt * 2.4);
    lastBaseIndex = baseIndex;
  }

  /* ------------------------------------------------------------------ *
   * rendering
   * ------------------------------------------------------------------ */

  function poly(x1, y1, x2, y2, x3, y3, x4, y4) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSky() {
    var p = world.palette;
    if (world.sky) {
      ctx.drawImage(world.sky, 0, 0);
    } else {
      ctx.fillStyle = p.skyB;
      ctx.fillRect(0, 0, W, H);
    }

    var i;
    if (p.stars) {
      ctx.fillStyle = "rgba(255,246,226,0.65)";
      for (i = 0; i < world.stars.length; i++) {
        var st = world.stars[i];
        var tw = 0.55 + 0.45 * Math.sin(timeS * 0.9 + i);
        ctx.globalAlpha = tw * 0.8;
        ctx.fillRect(st.x * W, st.y * H, st.r, st.r);
      }
      ctx.globalAlpha = 1;
    }

    /* sun */
    var sunX = W * 0.7 - playerX * W * 0.035;
    var sunY = H * 0.3 - H * 0.02;
    var sunR = Math.min(W, H) * 0.085;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(world.sunSprite, sunX - sunR * 3.4, sunY - sunR * 3.4, sunR * 6.8, sunR * 6.8);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 0.5, 0, Math.PI * 2);
    ctx.fill();

    /* clouds */
    ctx.fillStyle = p.cloud;
    for (i = 0; i < 5; i++) {
      var cx = ((i * 0.29 + 0.05) * W - pos * 0.0035) % (W * 1.4);
      if (cx < -W * 0.2) cx += W * 1.4;
      var cy = H * (0.1 + i * 0.045);
      var cw = W * (0.16 + hash(i + worldSeed) * 0.14);
      ctx.beginPath();
      ctx.ellipse
        ? ctx.ellipse(cx, cy, cw * 0.5, cw * 0.11, 0, 0, Math.PI * 2)
        : ctx.arc(cx, cy, cw * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMountains() {
    var p = world.palette;
    var layers = 2;
    for (var l = 0; l < layers; l++) {
      var baseY = H * (0.5 + l * 0.012);
      var amp = H * (l === 0 ? 0.13 : 0.075);
      var off = pos * (l === 0 ? 0.0016 : 0.0034) + playerX * W * (l === 0 ? 0.03 : 0.05) + worldSeed * 0.01;
      var step = W / 30;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (var x = 0; x <= W + step; x += step) {
        var t = (x / W) * 6.2 + off;
        var n =
          Math.sin(t * 1.7 + l * 2.1) * 0.42 +
          Math.sin(t * 0.71 + 1.3 + l) * 0.34 +
          Math.sin(t * 2.9 + 4.2) * 0.14;
        var y = baseY - amp * (0.55 + n * 0.75);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, baseY + 2);
      ctx.lineTo(0, baseY + 2);
      ctx.closePath();
      ctx.fillStyle = l === 0 ? p.far : p.near;
      ctx.fill();
    }
  }

  function render() {
    if (!world) return;
    var p = world.palette;
    var baseIndex = Math.floor(pos / SEG);
    var basePercent = pos / SEG - baseIndex;
    var carIndex = baseIndex + Math.round(CAR_FWD / SEG);
    var carSeg = getSeg(carIndex);
    var camY = carSeg.y + CAM_H;
    var playerOffset = playerX * ROAD_HALF;

    var shakeX = shake * Math.sin(timeS * 51) * 5;
    var shakeY = shake * Math.cos(timeS * 43) * 4;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    drawSky();
    drawMountains();

    /* ground base under the horizon */
    ctx.fillStyle = p.grassA;
    ctx.fillRect(-20, H * 0.5 - H * 0.001, W + 40, H * 0.52);

    renderList.length = 0;
    screenMap = {};
    var xAcc = 0;
    var dx = -(getSeg(baseIndex).curve * basePercent);
    var maxy = H;

    for (var n = 0; n < DRAW; n++) {
      var i = baseIndex + n;
      var s1 = getSeg(i);
      var s2 = getSeg(i + 1);
      var relZ1 = i * SEG - pos;
      var relZ2 = (i + 1) * SEG - pos;
      if (relZ2 < 80) {
        xAcc += dx;
        dx += s1.curve;
        continue;
      }
      var scale1 = CAM_D / relZ1;
      var scale2 = CAM_D / relZ2;
      var sx1 = W / 2 + (xAcc - playerOffset) * scale1 * (W / 2);
      var sx2 = W / 2 + (xAcc + dx - playerOffset) * scale2 * (W / 2);
      var half1 = scale1 * ROAD_HALF * (W / 2);
      var half2 = scale2 * ROAD_HALF * (W / 2);
      var sy1 = H / 2 - scale1 * (s1.y - camY) * (H / 2);
      var sy2 = H / 2 - scale2 * (s2.y - camY) * (H / 2);

      xAcc += dx;
      dx += s1.curve;

      if (sy2 >= sy1 || sy2 >= maxy || half2 < 0.6) continue;
      if (sx1 + half1 * 1.2 < 0 && sx2 + half2 * 1.2 < 0) continue;
      if (sx1 - half1 * 1.2 > W && sx2 - half2 * 1.2 > W) continue;

      var band = ((i / 3) | 0) % 2;
      ctx.fillStyle = band ? p.grassB : p.grassA;
      ctx.fillRect(-20, sy2 - 0.5, W + 40, sy1 - sy2 + 1.4);

      ctx.fillStyle = ((i / 4) | 0) % 2 ? p.rumbleA : p.rumbleB;
      poly(
        sx1 - half1 * 1.15, sy1,
        sx1 + half1 * 1.15, sy1,
        sx2 + half2 * 1.15, sy2,
        sx2 - half2 * 1.15, sy2
      );

      ctx.fillStyle = band ? p.road : p.roadAlt;
      poly(sx1 - half1, sy1, sx1 + half1, sy1, sx2 + half2, sy2, sx2 - half2, sy2);

      if (((i / 4) | 0) % 2 === 0 && sy1 - sy2 > 1.3) {
        ctx.fillStyle = p.lane;
        var lw1 = Math.max(0.8, half1 * 0.022);
        var lw2 = Math.max(0.6, half2 * 0.022);
        poly(sx1 - lw1, sy1, sx1 + lw1, sy1, sx2 + lw2, sy2, sx2 - lw2, sy2);
      }

      maxy = sy2;
      var rec = { i: i, sx: sx1, sy: sy1, half: half1, scale: scale1 };
      renderList.push(rec);
      screenMap[i] = rec;
    }

    /* roadside posts + scenery, far to near so near things overlap */
    var k;
    for (k = renderList.length - 1; k >= 0; k--) {
      var r = renderList[k];
      if (r.half < 1.2) continue;
      var post = ((r.i % 7) + 7) % 7 === 0;
      if (post) {
        ctx.fillStyle = ((r.i / 7) | 0) % 2 ? p.lane : p.rumbleB;
        var ph = Math.max(1, r.half * 0.055);
        var pw = Math.max(1, r.half * 0.014);
        ctx.fillRect(r.sx - r.half * 1.2 - pw, r.sy - ph, pw * 2, ph);
        ctx.fillRect(r.sx + r.half * 1.2 - pw, r.sy - ph, pw * 2, ph);
      }
      var prop = propAt(r.i);
      if (!prop) continue;
      var px = r.sx + prop.offset * r.half;
      if (px < -W * 0.4 || px > W * 1.4) continue;
      var size = r.half * 0.42 * prop.size;
      if (size < 0.9) continue;
      drawProp(prop, px, r.sy, size);
    }

    /* signals */
    for (k = renderList.length - 1; k >= 0; k--) {
      var rr = renderList[k];
      for (var s = 0; s < signals.length; s++) {
        var sg = signals[s];
        if (sg.got || sg.idx !== rr.i) continue;
        drawSignal(rr, sg);
      }
    }

    drawCar(carIndex, playerX);

    /* haze near the horizon */
    var fog = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.62);
    fog.addColorStop(0, rgba(p.glow, 0.5));
    fog.addColorStop(0.45, rgba(p.glow, 0.16));
    fog.addColorStop(1, rgba(p.glow, 0));
    ctx.fillStyle = fog;
    ctx.fillRect(0, H * 0.34, W, H * 0.28);

    ctx.restore();

    drawHud();
  }

  function drawProp(prop, x, y, size) {
    var p = world.palette;
    if (prop.kind === 0) {
      var trunk = Math.max(1, size * 0.1);
      ctx.fillStyle = rgba("#2b2320", 0.9);
      ctx.fillRect(x - trunk / 2, y - size * 0.42, trunk, size * 0.42);
      ctx.fillStyle = prop.size > 1.1 ? p.treeAlt : p.tree;
      var w = size * 0.42;
      ctx.beginPath();
      ctx.moveTo(x, y - size * 1.55);
      ctx.lineTo(x + w * 0.55, y - size * 0.95);
      ctx.lineTo(x - w * 0.55, y - size * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y - size * 1.18);
      ctx.lineTo(x + w, y - size * 0.5);
      ctx.lineTo(x - w, y - size * 0.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = p.rock;
      ctx.beginPath();
      var m = size * 0.5;
      ctx.moveTo(x - m, y);
      ctx.lineTo(x - m * 0.55, y - m * 0.75);
      ctx.lineTo(x + m * 0.2, y - m * 0.95);
      ctx.lineTo(x + m, y - m * 0.2);
      ctx.lineTo(x + m * 0.8, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawSignal(rec, sig) {
    var p = world.palette;
    var x = rec.sx + sig.offset * rec.half;
    var y = rec.sy - rec.half * 0.45;
    var r = Math.max(3, rec.half * 0.12);
    var pulse = 0.72 + Math.sin(timeS * 3 + sig.idx) * 0.22;
    ctx.globalAlpha = 0.5 * pulse;
    ctx.drawImage(world.glowSprite, x - r * 4, y - r * 4, r * 8, r * 8);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.55);
    ctx.lineTo(x + r * 0.42, y);
    ctx.lineTo(x, y + r * 0.55);
    ctx.lineTo(x - r * 0.42, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawCar(carIndex, px) {
    var p = world.palette;
    var rec = screenMap[carIndex];
    var baseX = rec ? rec.sx + px * rec.half : W / 2;
    var baseY = rec ? rec.sy : H * 0.76;
    var carW = clamp((rec ? rec.half : W * 0.16) * 0.72, W * 0.14, W * 0.34);
    var carH = carW * 0.62;
    var bob = Math.sin(timeS * 17) * (speed / MAX_SPEED) * carH * 0.035;
    var lean = steer * 0.05 + (playerX > 1 ? 0.03 : 0);

    baseY = Math.min(baseY, H * 0.9) + bob;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(lean);

    /* shadow */
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.beginPath();
    if (ctx.ellipse) ctx.ellipse(0, 4, carW * 0.56, carH * 0.12, 0, 0, Math.PI * 2);
    else ctx.arc(0, 4, carW * 0.2, 0, Math.PI * 2);
    ctx.fill();

    /* wheels */
    ctx.fillStyle = "#1d1a1b";
    ctx.fillRect(-carW * 0.53, -carH * 0.34, carW * 0.16, carH * 0.38);
    ctx.fillRect(carW * 0.37, -carH * 0.34, carW * 0.16, carH * 0.38);

    /* body */
    ctx.fillStyle = "#efe2c8";
    ctx.beginPath();
    ctx.moveTo(-carW * 0.5, 0);
    ctx.lineTo(-carW * 0.46, -carH * 0.52);
    ctx.lineTo(-carW * 0.28, -carH * 0.72);
    ctx.lineTo(carW * 0.28, -carH * 0.72);
    ctx.lineTo(carW * 0.46, -carH * 0.52);
    ctx.lineTo(carW * 0.5, 0);
    ctx.closePath();
    ctx.fill();

    /* rear window */
    ctx.fillStyle = "#31434a";
    ctx.beginPath();
    ctx.moveTo(-carW * 0.24, -carH * 0.66);
    ctx.lineTo(carW * 0.24, -carH * 0.66);
    ctx.lineTo(carW * 0.3, -carH * 0.48);
    ctx.lineTo(-carW * 0.3, -carH * 0.48);
    ctx.closePath();
    ctx.fill();

    /* accent stripe + lights */
    ctx.fillStyle = p.accent;
    ctx.fillRect(-carW * 0.5, -carH * 0.16, carW, carH * 0.07);
    ctx.fillStyle = "#ff5a45";
    ctx.fillRect(-carW * 0.43, -carH * 0.28, carW * 0.15, carH * 0.08);
    ctx.fillRect(carW * 0.28, -carH * 0.28, carW * 0.15, carH * 0.08);

    ctx.restore();

    /* dust when off-road */
    if (Math.abs(playerX) > 1.02 && speed > 900) {
      ctx.fillStyle = rgba(p.grassB, 0.35);
      for (var d = 0; d < 5; d++) {
        var a = timeS * 6 + d * 1.7;
        var dxp = Math.sin(a) * carW * 0.7;
        var dyp = Math.cos(a * 1.3) * carH * 0.2;
        var rad = carW * (0.06 + hash(d + Math.floor(timeS * 8)) * 0.08);
        ctx.beginPath();
        if (ctx.arc) ctx.arc(baseX + dxp, baseY + dyp, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * HUD + menus
   * ------------------------------------------------------------------ */

  function chip(x, y, w, h, alpha) {
    ctx.fillStyle = "rgba(12,9,15," + (alpha === undefined ? 0.34 : alpha) + ")";
    ctx.fillRect(x, y, w, h);
  }

  function drawHud() {
    var p = world.palette;
    var pad = U * 4.2;
    var small = Math.max(9, U * 2.1);
    var tiny = Math.max(8, U * 1.75);

    /* top-left identity */
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(12,9,15,0.3)";
    ctx.fillRect(pad - U * 1.2, pad - U * 1.5, Math.min(W * 0.56, U * 52), U * 12);
    ctx.fillStyle = "rgba(245,236,217,0.95)";
    ctx.font = "italic " + Math.round(U * 3.6) + "px Georgia, 'Times New Roman', serif";
    ctx.fillText("elsewhere", pad, pad - U * 0.6);
    ctx.font = Math.round(tiny) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.55)";
    ctx.fillText(world.name.toUpperCase() + "  ·  CLASSIC", pad, pad + U * 3.4);

    /* speed */
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(245,236,217,0.95)";
    ctx.font = "600 " + Math.round(U * 8.4) + "px Arial, sans-serif";
    var kmh = Math.round(speed * UNITS_TO_M * 3.6);
    ctx.fillText(kmh, W - pad - U * 8.5, pad - U * 1.8);
    ctx.font = Math.round(tiny) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.55)";
    ctx.fillText("KM/H", W - pad - U * 8.5, pad + U * 7.4);

    /* trip strip */
    var stripY = H - pad - U * 15;
    ctx.textAlign = "left";
    ctx.font = Math.round(tiny) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.8)";
    ctx.fillText((distMeters / 1000).toFixed(2) + " KM", pad, stripY);
    ctx.textAlign = "center";
    ctx.fillText(collected + (collected === 1 ? " SIGNAL" : " SIGNALS"), W / 2, stripY);
    ctx.textAlign = "right";
    var nearest = null;
    for (var i = 0; i < signals.length; i++) {
      if (!signals[i].got) {
        if (!nearest || signals[i].idx < nearest.idx) nearest = signals[i];
      }
    }
    if (nearest) {
      var d = Math.max(0, (nearest.idx - Math.floor(pos / SEG)) * SEG * UNITS_TO_M);
      var arrow = nearest.offset < playerX - 0.06 ? "◀ " : nearest.offset > playerX + 0.06 ? "▶ " : "▲ ";
      ctx.fillStyle = p.accent;
      ctx.fillText(arrow + Math.round(d) + " M", W - pad - U * 9.6, stripY);
    }

    /* brake pad */
    var br = clamp(Math.min(W, H) * 0.082, 22, 52);
    var bx = W / 2;
    var by = H - pad - br;
    ctx.globalAlpha = anyBrake() ? 0.9 : 0.5;
    ctx.strokeStyle = "rgba(245,236,217,0.85)";
    ctx.lineWidth = Math.max(1, U * 0.35);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(16,12,19,0.42)";
    ctx.fill();
    ctx.fillStyle = "rgba(245,236,217,0.9)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 " + Math.round(tiny) + "px Arial, sans-serif";
    ctx.fillText("BRAKE", bx, by + 1);
    ctx.globalAlpha = 1;

    /* pause */
    var pbr = clamp(Math.min(W, H) * 0.045, 17, 30);
    var px2 = W - pad - pbr;
    var py2 = pad + pbr;
    ctx.strokeStyle = "rgba(245,236,217,0.6)";
    ctx.beginPath();
    ctx.arc(px2, py2, pbr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(16,12,19,0.34)";
    ctx.fill();
    ctx.fillStyle = "rgba(245,236,217,0.92)";
    ctx.fillRect(px2 - pbr * 0.24, py2 - pbr * 0.34, Math.max(1.4, pbr * 0.15), pbr * 0.7);
    ctx.fillRect(px2 + pbr * 0.09, py2 - pbr * 0.34, Math.max(1.4, pbr * 0.15), pbr * 0.7);

    /* steering hints */
    var hintY = H - pad - br * 2 - U * 7;
    ctx.globalAlpha = 0.35 + (steer < 0 ? 0.4 : 0);
    ctx.fillStyle = "rgba(245,236,217,0.9)";
    ctx.beginPath();
    ctx.moveTo(pad + U * 2, hintY);
    ctx.lineTo(pad + U * 7, hintY - U * 2.2);
    ctx.lineTo(pad + U * 7, hintY + U * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.35 + (steer > 0 ? 0.4 : 0);
    ctx.beginPath();
    ctx.moveTo(W - pad - U * 2, hintY);
    ctx.lineTo(W - pad - U * 7, hintY - U * 2.2);
    ctx.lineTo(W - pad - U * 7, hintY + U * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.textBaseline = "alphabetic";

    if (toastText && timeS < toastUntil) {
      ctx.textAlign = "center";
      ctx.font = Math.round(small) + "px Arial, sans-serif";
      var tw = ctx.measureText(toastText).width;
      ctx.fillStyle = "rgba(12,9,15,0.72)";
      ctx.fillRect(W / 2 - tw / 2 - U * 2.4, H * 0.28 - U * 3.6, tw + U * 4.8, U * 6.4);
      ctx.fillStyle = "rgba(245,236,217,0.94)";
      ctx.fillText(toastText, W / 2, H * 0.28);
    }

    if (state === "title") drawTitle();
    if (state === "paused") drawPaused();
  }

  function drawButton(b) {
    var radius = Math.min(b.h / 2, U * 3);
    ctx.beginPath();
    if (ctx.moveTo) {
      var x = b.x, y = b.y, w = b.w, h = b.h, r = radius;
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    } else {
      ctx.rect(b.x, b.y, b.w, b.h);
    }
    if (b.primary) {
      ctx.fillStyle = "#f5ecd9";
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(12,9,15,0.44)";
      ctx.fill();
      ctx.strokeStyle = "rgba(245,236,217,0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = b.primary ? "#171319" : "rgba(245,236,217,0.86)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = (b.primary ? "600 " : "500 ") + Math.round(Math.max(10, U * 2.2)) + "px Arial, sans-serif";
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    ctx.textBaseline = "alphabetic";
  }

  function drawTitle() {
    var p = world.palette;
    var g = ctx.createLinearGradient(0, H * 0.22, 0, H);
    g.addColorStop(0, "rgba(9,7,11,0)");
    g.addColorStop(0.45, "rgba(9,7,11,0.62)");
    g.addColorStop(1, "rgba(9,7,11,0.95)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var pad = U * 7;
    var nameFont = Math.round(Math.min(U * 11.5, W * 0.115));
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(245,236,217,0.6)";
    ctx.font = Math.round(Math.max(9, U * 2)) + "px Arial, sans-serif";
    ctx.fillText("WORLD GENERATED  ·  CLASSIC BUILD", pad, H * 0.4);
    ctx.fillStyle = "#f5ecd9";
    ctx.font = "italic " + nameFont + "px Georgia, 'Times New Roman', serif";
    ctx.fillText(world.name, pad, H * 0.49);

    ctx.font = Math.round(Math.max(9, U * 2)) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.6)";
    ctx.fillText(p.id + "  ·  SEED " + world.seed.toString(16).toUpperCase(), pad, H * 0.49 + U * 4.4);

    for (var i = 0; i < buttons.length; i++) drawButton(buttons[i]);

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(245,236,217,0.42)";
    ctx.font = Math.round(Math.max(8, U * 1.8)) + "px Arial, sans-serif";
    ctx.fillText(
      "STEER WITH THE LEFT + RIGHT OF THE SCREEN  ·  BRAKE IN THE MIDDLE",
      W / 2,
      H - U * 4.5
    );
    if (bestKm > 0.05) {
      ctx.fillText("LONGEST DRIVE  " + bestKm.toFixed(1) + " KM", W / 2, H - U * 10.5);
    }
  }

  function drawPaused() {
    ctx.fillStyle = "rgba(8,6,10,0.62)";
    ctx.fillRect(0, 0, W, H);
    var pad = U * 8;
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(245,236,217,0.56)";
    ctx.font = Math.round(Math.max(9, U * 2)) + "px Arial, sans-serif";
    ctx.fillText("ENGINE IDLING", pad, H * 0.24);
    ctx.fillStyle = "#f5ecd9";
    ctx.font = "italic " + Math.round(Math.min(U * 10, W * 0.1)) + "px Georgia, 'Times New Roman', serif";
    ctx.fillText("Take a breath.", pad, H * 0.31);

    ctx.font = Math.round(Math.max(9, U * 2.2)) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.72)";
    ctx.fillText((distMeters / 1000).toFixed(1) + " KM DRIVEN", pad, H * 0.36);
    ctx.fillText(collected + " SIGNALS FOUND", pad + Math.min(W * 0.44, U * 40), H * 0.36);

    for (var i = 0; i < buttons.length; i++) {
      if (buttons[i].id === "brake" || buttons[i].id === "pause") continue;
      drawButton(buttons[i]);
    }
  }

  /* ------------------------------------------------------------------ *
   * loop
   * ------------------------------------------------------------------ */

  function frame(t) {
    RAF(frame);
    if (canvas.width < 8 || canvas.height < 8 ||
        Math.abs(window.innerWidth - lastCssW) > 2 ||
        Math.abs(window.innerHeight - lastCssH) > 2) {
      resize();
    }
    var dt = (t - lastFrame) / 1000;
    lastFrame = t;
    if (dt > 0.06) dt = 0.06;
    if (dt < 0.001) dt = 0.001;

    fpsFrames++;
    fpsTime += dt;
    if (fpsTime > 1) {
      fps = Math.round(fpsFrames / fpsTime);
      fpsTime = 0;
      fpsFrames = 0;
    }

    frameCount++;
    update(dt);
    render();
  }

  /* ------------------------------------------------------------------ *
   * boot
   * ------------------------------------------------------------------ */

  resize();
  newLand();
  if (boot) boot.style.display = "none";

  if (canvas.addEventListener) {
    canvas.addEventListener("touchstart", onTouchStart, false);
    canvas.addEventListener("touchmove", onTouchMove, false);
    canvas.addEventListener("touchend", onTouchEnd, false);
    canvas.addEventListener("touchcancel", onTouchEnd, false);
    canvas.addEventListener("mousedown", onMouseDown, false);
    document.addEventListener("mouseup", onMouseUp, false);
    document.addEventListener("keydown", onKeyDown, false);
    document.addEventListener("keyup", onKeyUp, false);
    document.addEventListener("touchmove", function (e) { if (e.preventDefault) e.preventDefault(); }, false);
    window.addEventListener("resize", resize, false);
    window.addEventListener("orientationchange", function () {
      window.setTimeout(resize, 180);
    }, false);
    window.addEventListener("blur", function () {
      if (state === "play") pauseGame();
      onMouseUp();
    }, false);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && state === "play") pauseGame();
    }, false);
  }

  if (typeof window.addEventListener === "function") {
    window.addEventListener("load", function () {
      resize();
    }, false);
  }
  resize();
  lastFrame = now();
  RAF(frame);

  /* tiny debug surface used by automated checks */
  window.ElsewhereClassic = {
    start: startDrive,
    newLand: newLand,
    pause: pauseGame,
    resume: resumeGame,
    stats: function () {
      return {
        state: state,
        seed: world.seed,
        name: world.name,
        palette: world.palette.id,
        speed: Math.round(speed * UNITS_TO_M * 3.6),
        meters: Math.round(distMeters),
        signals: collected,
        fps: fps,
        width: W,
        height: H,
        bestKm: bestKm
      };
    }
  };
})();
