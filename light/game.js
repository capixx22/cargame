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
  /* ------------------------------------------------------------------ *
   * world names + palettes
   * ------------------------------------------------------------------ */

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
  var world = null;

  function randomSeed() {
    return Math.floor(Math.random() * 16777215) + 1;
  }

  /* ------------------------------------------------------------------ *
   * terrain: value noise, cached per grid point
   *
   * The open world has no road. Height comes from three octaves of value
   * noise seeded by the world, so every seed is a different place and any
   * direction is drivable. Heights are cached by integer grid index: a
   * vertex is sampled once and reused for as long as it stays in range,
   * which keeps the frame cost flat on weak hardware.
   * ------------------------------------------------------------------ */

  var heightCache = {};
  var heightKeys = 0;

  function noise2(x, z) {
    var ix = Math.floor(x);
    var iz = Math.floor(z);
    var fx = x - ix;
    var fz = z - iz;
    var tx = fx * fx * (3 - 2 * fx);
    var tz = fz * fz * (3 - 2 * fz);
    var a = hash2(ix, iz);
    var b = hash2(ix + 1, iz);
    var c = hash2(ix, iz + 1);
    var d = hash2(ix + 1, iz + 1);
    var top = a + (b - a) * tx;
    var bottom = c + (d - c) * tx;
    return (top + (bottom - top) * tz) * 2 - 1;
  }

  function heightAt(i, j) {
    var key = (i + 100000) * 200003 + (j + 100000);
    var h = heightCache[key];
    if (h !== undefined) return h;
    var x = i * CELL;
    var z = j * CELL;
    var s = worldSeed * 0.00019;
    h =
      noise2(x * 0.0016 + s, z * 0.0016 - s) * 58 * world.hillScale +
      noise2(x * 0.0062 - s * 3, z * 0.0062 + s * 2) * 14 * world.hillScale +
      noise2(x * 0.021 + s * 7, z * 0.021 - s * 5) * 3.1 +
      noise2(x * 0.085 - s * 11, z * 0.085 + s * 9) * 0.9;
    heightCache[key] = h;
    heightKeys++;
    if (heightKeys > 26000) pruneHeights(i, j);
    return h;
  }

  function pruneHeights(ci, cj) {
    var keep = {};
    var n = 0;
    var k;
    var span = 900;
    for (k in heightCache) {
      if (!heightCache.hasOwnProperty(k)) continue;
      var i = Math.floor(k / 200003) - 100000;
      var j = (k % 200003) - 100000;
      if (i > ci - span && i < ci + span && j > cj - span && j < cj + span) {
        keep[k] = heightCache[k];
        n++;
      }
    }
    heightCache = keep;
    heightKeys = n;
  }

  /* height of the land at a fractional world position (bilinear) */
  function groundAt(x, z) {
    var i = Math.floor(x / CELL);
    var j = Math.floor(z / CELL);
    var fx = x / CELL - i;
    var fz = z / CELL - j;
    var h00 = heightAt(i, j);
    var h10 = heightAt(i + 1, j);
    var h01 = heightAt(i, j + 1);
    var h11 = heightAt(i + 1, j + 1);
    var top = h00 + (h10 - h00) * fx;
    var bottom = h01 + (h11 - h01) * fx;
    return top + (bottom - top) * fz;
  }

  /* ------------------------------------------------------------------ *
   * colours: pre-shaded lookup tables, so drawing a cell never builds
   * a string. [terrain type][light level][fog level]
   * ------------------------------------------------------------------ */

  function hexToRgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mixRgb(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }

  function rgbStr(c) {
    return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
  }

  var LIGHT_STEPS = 5;
  var FOG_STEPS = 6;
  var FOG_RANGE = 1050;

  function buildColours(pal) {
    var bases = [
      hexToRgb(pal.rumbleA),  /* sand flats */
      hexToRgb(pal.grassA),
      hexToRgb(pal.grassB),
      hexToRgb(pal.rock),
      hexToRgb(pal.tree)
    ];
    var shadow = [10, 8, 12];
    var light = [255, 246, 226];
    var fog = hexToRgb(pal.far);
    var lut = [];
    var t, l, f;
    for (t = 0; t < bases.length; t++) {
      var shades = [];
      for (l = 0; l < LIGHT_STEPS; l++) {
        var lit = l / (LIGHT_STEPS - 1);
        var shaded = lit < 0.5
          ? mixRgb(bases[t], shadow, (0.5 - lit) * 0.9)
          : mixRgb(bases[t], light, (lit - 0.5) * 0.42);
        var row = [];
        for (f = 0; f < FOG_STEPS; f++) {
          row.push(rgbStr(mixRgb(shaded, fog, (f / (FOG_STEPS - 1)) * 0.92)));
        }
        shades.push(row);
      }
      lut.push(shades);
    }
    return lut;
  }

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
      hillScale: pal.hill,
      density: pal.density,
      glowSprite: makeGlow(pal.accent),
      sunSprite: makeGlow(pal.glow),
      sky: null,
      skyW: 0,
      skyH: 0,
      stars: [],
      lut: buildColours(pal)
    };
    var i;
    for (i = 0; i < 46; i++) {
      world.stars.push({
        x: hash(seed + i * 1.7),
        y: hash(seed + i * 4.3) * 0.42,
        r: 0.5 + hash(seed + i * 9.1) * 1.2
      });
    }

    heightCache = {};
    heightKeys = 0;
    beacons = [];
    lastBeaconCell = "";
    carX = 0;
    carZ = 0;
    heading = 0;
    speed = 0;
    steer = 0;
    odometer = 0;
    distMeters = 0;
    collected = 0;
    missed = 0;
    shake = 0;
    slide = 0;
    toastText = "";
    toastUntil = 0;
    ensureBeacons();
  }

  /* ------------------------------------------------------------------ *
   * beacons: hash-placed signals, spawned in cells around the car
   * ------------------------------------------------------------------ */

  var BEACON_CELL = 210;
  var beacons = [];
  var lastBeaconCell = "";

  function ensureBeacons() {
    var ci = Math.floor(carX / BEACON_CELL);
    var cj = Math.floor(carZ / BEACON_CELL);
    var key = ci + ":" + cj;
    if (key === lastBeaconCell) return;
    lastBeaconCell = key;
    var list = [];
    var i, j, k;
    for (i = ci - 6; i <= ci + 6; i++) {
      for (j = cj - 6; j <= cj + 6; j++) {
        /* two candidate signals in some cells, none in most */
        for (k = 0; k < 2; k++) {
          var roll = hash2(i * 2 + k, j * 3 - k);
          if (roll > 0.34) continue;
          var ox = hash2(i + k * 5, j - k * 2);
          var oz = hash2(i - k * 3, j + k * 7);
          list.push({
            x: i * BEACON_CELL + ox * BEACON_CELL,
            z: j * BEACON_CELL + oz * BEACON_CELL,
            id: i * 131 + j * 7 + k,
            got: false
          });
        }
      }
    }
    beacons = list;
  }

  /* ------------------------------------------------------------------ *
   * scramble state
   * ------------------------------------------------------------------ */

  var W = 640;
  var H = 360;
  var dpr = 1;
  var U = 6;
  var CELL = 8;

  /* Old phones (Android 4, 2012 GPUs) cannot fill a 720p canvas at 30 fps, so
     the canvas resolution and the amount of world drawn both follow a quality
     level that is measured on the device, not guessed. */
  var ua = navigator.userAgent || "";
  /* Android 2-4 phones are the reason this build exists, so they start low and
     climb only if they turn out to be quick. */
  var oldAndroid = /Android\s+[2-4]\./.test(ua);
  /* Desktop keeps the 1000 px canvas it always had; phones start below it. */
  var quality = oldAndroid ? 0 : (/Android|Mobile|Silk/i.test(ua) ? 1 : 3);
  var QUALITY_W = [420, 560, 760, 1000];
  /* Pixel budget, not just width: a tall 420 px canvas is still ~300k pixels
     of software rasterising on Android 4, which was most of the cost. Width
     and height both scale down until the canvas fits the budget. */
  var QUALITY_PX = [150000, 320000, 620000, 1100000];
  var QUALITY_PROP = [200, 360, 520, 640];
  var qFrames = 0;
  var qMs = 0;
  var qUpgrades = 0;
  var lastAvg = 0;
  var carX = 0;
  var carZ = 0;
  var heading = 0;
  var speed = 0;
  var steer = 0;
  var odometer = 0;
  var distMeters = 0;
  var collected = 0;
  var missed = 0;
  var shake = 0;
  var slide = 0;
  var titleSpeed = 0;
  var state = "title";
  var timeS = 0;
  var bestKm = parseFloat(storageGet("elsewhere:classic:best", "0")) || 0;
  var toastText = "";
  var toastUntil = 0;
  var lastFrame = now();
  var lastCssW = 0;
  var uiScale = 1;
  var lastCssH = 0;
  var frameCount = 0;
  var fps = 60;
  var fpsTime = 0;
  var fpsFrames = 0;
  var steerTouches = {};
  var brakeTouches = {};
  var gasTouches = {};
  var keys = { left: false, right: false, brake: false, gas: false };
  var buttons = [];
  var soundOn = storageGet("elsewhere:classic:sound", "1") !== "0";

  var MAX_SPEED = 56;
  var MAX_REVERSE = 9;
  var ACCEL = 14;
  var BRAKE = 30;
  var GRIP = 1.0;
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
  /* ------------------------------------------------------------------ *
   * driving: free steering across the terrain
   * ------------------------------------------------------------------ */

  var TURN_RATE = 1.55;
  var taken = {};

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function slopeAhead() {
    var s = Math.sin(heading);
    var c = Math.cos(heading);
    var ahead = groundAt(carX + s * 12, carZ + c * 12);
    var here = groundAt(carX, carZ);
    return clamp((ahead - here) / 12, -1.2, 1.2);
  }

  function collectBeacons() {
    var k;
    for (k = 0; k < beacons.length; k++) {
      var b = beacons[k];
      if (b.got) continue;
      var dx = b.x - carX;
      var dz = b.z - carZ;
      if (dx * dx + dz * dz > 15 * 15) continue;
      b.got = true;
      if (taken[b.id]) continue;
      taken[b.id] = true;
      collected++;
      speed = Math.min(MAX_SPEED * 1.12, speed + 3.4);
      audio.chime();
      toast("Signal " + collected + " found", 1.8);
      shake = Math.max(shake, 0.25);
    }
  }

  function update(dt) {
    timeS += dt;
    ensureBeacons();

    if (state === "paused") {
      audio.update(0);
      return;
    }

    /* steering */
    var steerTarget = steer;
    if (keys.left) steerTarget -= 1;
    if (keys.right) steerTarget += 1;
    steerTarget = clamp(steerTarget, -1, 1);
    steer = lerp(steer, steerTarget, clamp(dt * 9, 0, 1));

    var braking = keys.brake || anyBrake();

    if (state === "title") {
      /* attract mode: the land drifts past at walking pace */
      speed = lerp(speed, 9, clamp(dt * 0.8, 0, 1));
      heading += Math.sin(timeS * 0.21) * dt * 0.16;
      steer = Math.sin(timeS * 0.21) * 0.35;
    } else {
      var ratio = clamp(speed / MAX_SPEED, 0, 1);
      var throttling = keys.gas || anyGas();
      if (braking) {
        speed -= BRAKE * dt;
        if (speed < 0) speed = -MAX_REVERSE;
      } else if (throttling) {
        var power = ACCEL * (1 - ratio * 0.72);
        speed += power * dt;
        if (speed > MAX_SPEED) speed = Math.max(MAX_SPEED, speed - 6 * dt);
      } else {
        /* coasting: rolling drag, and gravity down the hill keeps you moving */
        speed -= (2.6 + ratio * 3.2) * dt;
        if (speed < 0) speed = 0;
      }
      /* turning needs speed, and tightens as you slow */
      var grip = clamp(speed / 9, 0, 1) * (1 - ratio * 0.34);
      heading += steer * TURN_RATE * grip * dt * (speed < 0 ? -1 : 1);
      slide = lerp(slide, Math.abs(steer) * ratio, clamp(dt * 4, 0, 1));
    }

    /* hills: climbing costs speed, rolling downhill gains it */
    var slope = slopeAhead();
    speed -= slope * 9 * dt;
    if (speed < -MAX_REVERSE) speed = -MAX_REVERSE;
    if (speed > MAX_SPEED * 1.15) speed = MAX_SPEED * 1.15;

    /* move */
    var step = speed * dt;
    carX += Math.sin(heading) * step;
    carZ += Math.cos(heading) * step;
    odometer += Math.abs(step);
    if (state !== "title") distMeters += Math.abs(step);

    if (state === "play") collectBeacons();

    shake = Math.max(0, shake - dt * 2.4);
    audio.update(clamp(Math.abs(speed) / MAX_SPEED, 0, 1));
  }

  /* ------------------------------------------------------------------ *
   * game flow
   * ------------------------------------------------------------------ */

  function newLand(s) {
    makeWorld(s || randomSeed());
    taken = {};
    state = "title";
    speed = 4;
    ensureBeacons();
    layout();
    buildSky();
    audio.update(0.2);
  }

  function startDrive() {
    audio.init();
    clearTouchPads();
    state = "play";
    speed = Math.max(speed, 7);
    distMeters = 0;
    odometer = 0;
    collected = 0;
    taken = {};
    beacons = [];
    lastBeaconCell = "";
    ensureBeacons();
    toast("Open land. Find the signals.", 2.6);
    layout();
  }

  function pauseGame() {
    if (state !== "play") return;
    clearTouchPads();
    state = "paused";
    saveBest();
    layout();
    audio.update(0);
  }

  function resumeGame() {
    clearTouchPads();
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
   * camera + projection
   *
   * One perspective camera sits behind and above the car. Every terrain
   * vertex is projected with two dot products and one divide, so the cost
   * per frame scales with the number of visible cells, not the world size.
   * ------------------------------------------------------------------ */

  var CAM_BACK = 13.5;
  var CAM_HEIGHT = 6.4;
  var NEAR = 2.2;
  var VIEW_FAR = 1080;
  var BUCKETS = 34;

  var camX = 0;
  var camY = 0;
  var camZ = 0;
  var sinH = 0;
  var cosH = 1;
  var focal = 600;
  var horizonY = 0;

  var _px = 0;
  var _py = 0;
  var _pd = 0;

  function projectCam(l, d, y) {
    _px = W * 0.5 + (l / d) * focal;
    _py = horizonY + ((camY - y) / d) * focal;
  }

  function project(wx, wy, wz) {
    var dx = wx - camX;
    var dz = wz - camZ;
    var d = dx * sinH + dz * cosH;
    var l = dx * cosH - dz * sinH;
    if (d < NEAR) {
      if (d < -NEAR) {
        _pd = d;
        return d;
      }
      d = NEAR;
    }
    _pd = d;
    _px = W * 0.5 + (l / d) * focal;
    _py = horizonY + ((camY - wy) / d) * focal;
    return d;
  }

  /* ------------------------------------------------------------------ *
   * draw queues: fixed buffers, bucketed by depth, drawn far to near
   * ------------------------------------------------------------------ */

  var MAX_POLYS = 160;
  var polyPool = [];
  var polyCount = 0;

  var MAX_QUADS = 1500;
  var MAX_SPRITES = 500;
  var quadPool = [];
  var spritePool = [];
  var buckets = [];
  var i;

  for (i = 0; i < MAX_POLYS; i++) polyPool.push({ n: 0, xs: [0, 0, 0, 0, 0, 0], ys: [0, 0, 0, 0, 0, 0], c: "#000" });
  for (i = 0; i < MAX_QUADS; i++) quadPool.push({ ax: 0, ay: 0, bx: 0, by: 0, cx: 0, cy: 0, dx: 0, dy: 0, c: "#000", k: 0 });
  for (i = 0; i < MAX_SPRITES; i++) spritePool.push({ x: 0, y: 0, size: 0, kind: 0, color: "#000", alpha: 1, extra: 0 });
  for (i = 0; i < BUCKETS; i++) buckets.push({ quads: [], sprites: [], polys: [] });
  var quadCount = 0;
  var spriteCount = 0;

  function resetQueues() {
    var b;
    for (b = 0; b < BUCKETS; b++) {
      buckets[b].quads.length = 0;
      buckets[b].sprites.length = 0;
      buckets[b].polys.length = 0;
    }
    quadCount = 0;
    spriteCount = 0;
    polyCount = 0;
  }

  function bucketOf(depth) {
    var b = Math.floor((depth / VIEW_FAR) * BUCKETS);
    if (b < 0) b = 0;
    if (b >= BUCKETS) b = BUCKETS - 1;
    return b;
  }

  function addQuad(ax, ay, bx, by, cx, cy, dx, dy, color, depth, key) {
    if (quadCount >= MAX_QUADS) return;
    var q = quadPool[quadCount++];
    q.ax = ax; q.ay = ay;
    q.bx = bx; q.by = by;
    q.cx = cx; q.cy = cy;
    q.dx = dx; q.dy = dy;
    q.c = color;
    q.k = key || 0;
    buckets[bucketOf(depth)].quads.push(q);
  }

  function addSprite(x, y, size, kind, color, alpha, extra, depth) {
    if (spriteCount >= MAX_SPRITES) return;
    var s = spritePool[spriteCount++];
    s.x = x; s.y = y; s.size = size; s.kind = kind;
    s.color = color; s.alpha = alpha; s.extra = extra;
    buckets[bucketOf(depth)].sprites.push(s);
  }

  function fillQuad(q) {
    ctx.beginPath();
    ctx.moveTo(q.ax, q.ay);
    ctx.lineTo(q.bx, q.by);
    ctx.lineTo(q.cx, q.cy);
    ctx.lineTo(q.dx, q.dy);
    ctx.closePath();
    ctx.fill();
  }

  /* Counting sort of one depth bucket by palette key. Colours come from a
     small LUT, so this is O(n) with no comparator and no allocation, and it
     turns a bucket's scattered colours into one fill per colour instead of
     one per run. On Android 4 every fillStyle assignment re-parses the CSS
     colour, so this is most of the terrain cost. */
  var COLOR_KEYS = 256;
  var colorCounts = [];
  var colorStart = [];
  var sortedQuads = [];
  var sortTmp = [];
  for (i = 0; i < COLOR_KEYS; i++) colorCounts.push(0);
  for (i = 0; i < MAX_QUADS; i++) sortedQuads.push(null);

  var sortN = 0;

  function sortBucket(list) {
    var n = list.length;
    sortN = n;
    if (n < 6) return list;
    var k, q;
    for (k = 0; k < COLOR_KEYS; k++) colorCounts[k] = 0;
    for (k = 0; k < n; k++) {
      q = list[k];
      var key = q.k;
      if (key < 0 || key >= COLOR_KEYS) key = COLOR_KEYS - 1;
      q.k = key;
      colorCounts[key]++;
    }
    var sum = 0;
    for (k = 0; k < COLOR_KEYS; k++) {
      colorStart[k] = sum;
      sum += colorCounts[k];
    }
    for (k = 0; k < n; k++) {
      q = list[k];
      sortedQuads[colorStart[q.k]++] = q;
    }
    return sortedQuads;
  }

  function flushQueues() {
    var b, k, list;
    for (b = BUCKETS - 1; b >= 0; b--) {
      list = sortBucket(buckets[b].quads);
      var len = sortN;
      /* the sorted buffer is shared and stays allocated, so only the first
         len entries belong to this bucket */
      k = 0;
      while (k < len) {
        var c = list[k].c;
        ctx.fillStyle = c;
        ctx.beginPath();
        while (k < len && list[k].c === c) {
          var qq = list[k++];
          ctx.moveTo(qq.ax, qq.ay);
          ctx.lineTo(qq.bx, qq.by);
          ctx.lineTo(qq.cx, qq.cy);
          ctx.lineTo(qq.dx, qq.dy);
          ctx.closePath();
        }
        ctx.fill();
      }
      list = buckets[b].polys;
      for (k = 0; k < list.length; k++) {
        var poly = list[k];
        ctx.fillStyle = poly.c;
        ctx.beginPath();
        ctx.moveTo(poly.xs[0], poly.ys[0]);
        for (var v = 1; v < poly.n; v++) ctx.lineTo(poly.xs[v], poly.ys[v]);
        ctx.closePath();
        ctx.fill();
      }
      list = buckets[b].sprites;
      for (k = 0; k < list.length; k++) drawSprite(list[k]);
    }
  }

  /* ------------------------------------------------------------------ *
   * terrain
   * ------------------------------------------------------------------ */

  function terrainType(h, i, j) {
    if (h < -7) return 0;
    if (h < 20) return 1 + (((i * 2 + j * 3) & 1) ? 1 : 0);
    if (h < 44) return 3;
    return 4;
  }

  var _cl = [0, 0, 0, 0];
  var _cd = [0, 0, 0, 0];
  var _cy = [0, 0, 0, 0];
  var _cpolyL = [0, 0, 0, 0, 0, 0];
  var _cpolyD = [0, 0, 0, 0, 0, 0];
  var _cpolyY = [0, 0, 0, 0, 0, 0];

  /* scratch input for the clipper: this ran once per clipped quad, and three
     fresh arrays per call was a steady stream of garbage on old Android */
  var _cql = [0, 0, 0, 0];
  var _cqd = [0, 0, 0, 0];
  var _cqy = [0, 0, 0, 0];

  /* clip the quad against d >= NEAR and add the resulting polygon */
  function addClippedQuad(l0, d0, y0, l1, d1, y1, l2, d2, y2, l3, d3, y3, color, key) {
    var inL = _cql;
    var inD = _cqd;
    var inY = _cqy;
    inL[0] = l0; inD[0] = d0; inY[0] = y0;
    inL[1] = l1; inD[1] = d1; inY[1] = y1;
    inL[2] = l2; inD[2] = d2; inY[2] = y2;
    inL[3] = l3; inD[3] = d3; inY[3] = y3;
    var outN = 0;
    var k, nxt, dl, t;
    for (k = 0; k < 4; k++) {
      nxt = (k + 1) & 3;
      var curIn = inD[k] >= NEAR;
      var nxtIn = inD[nxt] >= NEAR;
      if (curIn) {
        _cpolyL[outN] = inL[k];
        _cpolyD[outN] = inD[k];
        _cpolyY[outN] = inY[k];
        outN++;
      }
      if (curIn !== nxtIn) {
        dl = inD[nxt] - inD[k];
        t = Math.abs(dl) < 0.0001 ? 0 : (NEAR - inD[k]) / dl;
        _cpolyL[outN] = inL[k] + (inL[nxt] - inL[k]) * t;
        _cpolyD[outN] = NEAR;
        _cpolyY[outN] = inY[k] + (inY[nxt] - inY[k]) * t;
        outN++;
        if (outN >= 6) break;
      }
    }
    if (outN < 3 || polyCount >= MAX_POLYS) return;
    var poly = polyPool[polyCount++];
    poly.n = outN;
    poly.c = color;
    poly.k = key || 0;
    for (k = 0; k < outN; k++) {
      projectCam(_cpolyL[k], _cpolyD[k], _cpolyY[k]);
      poly.xs[k] = _px;
      poly.ys[k] = _py;
    }
    buckets[0].polys.push(poly);
  }

  function drawTerrainPass(cell, reach, skipInside) {
    var step = cell / CELL;
    var i0 = Math.floor((camX - reach) / cell);
    var i1 = Math.floor((camX + reach) / cell);
    var j0 = Math.floor((camZ - reach) / cell);
    var j1 = Math.floor((camZ + reach) / cell);
    var i, j;
    for (i = i0; i <= i1; i++) {
      var x0 = i * cell;
      var x1 = x0 + cell;
      for (j = j0; j <= j1; j++) {
        var z0 = j * cell;
        var z1 = z0 + cell;

        /* depth of the cell centre: cheap reject before any projection */
        var mx = x0 + cell * 0.5 - camX;
        var mz = z0 + cell * 0.5 - camZ;
        var depth = mx * sinH + mz * cosH;
        if (depth < -cell) continue;
        if (depth > VIEW_FAR) continue;
        if (skipInside > 0 && depth < skipInside) continue;

        var lateral = mx * cosH - mz * sinH;
        if (lateral < -depth * 1.25 - cell * 2 || lateral > depth * 1.25 + cell * 2) continue;

        var gi = i * step;
        var gj = j * step;
        var h00 = heightAt(gi, gj);
        var h10 = heightAt(gi + step, gj);
        var h11 = heightAt(gi + step, gj + step);
        var h01 = heightAt(gi, gj + step);

        /* camera space for the four corners */
        var ddx = x0 - camX;
        var ddz = z0 - camZ;
        var dl0 = ddx * sinH + ddz * cosH;
        var ll0 = ddx * cosH - ddz * sinH;
        ddx = x1 - camX;
        var dl1 = ddx * sinH + ddz * cosH;
        var ll1 = ddx * cosH - ddz * sinH;
        ddz = z1 - camZ;
        var dl2 = ddx * sinH + ddz * cosH;
        var ll2 = ddx * cosH - ddz * sinH;
        ddx = x0 - camX;
        var dl3 = ddx * sinH + ddz * cosH;
        var ll3 = ddx * cosH - ddz * sinH;

        var behind = (dl0 < NEAR ? 1 : 0) + (dl1 < NEAR ? 1 : 0) + (dl2 < NEAR ? 1 : 0) + (dl3 < NEAR ? 1 : 0);
        if (behind === 4) continue;

        /* shade from the cell's slope, fog from its distance */
        var slopeX = ((h10 + h11) - (h00 + h01)) * 0.5 / cell;
        var slopeZ = ((h01 + h11) - (h00 + h10)) * 0.5 / cell;
        var lightAmt = 0.5 + (-slopeX * 0.55 - slopeZ * 0.38);
        if (lightAmt < 0) lightAmt = 0;
        if (lightAmt > 1) lightAmt = 1;
        var li = Math.round(lightAmt * (LIGHT_STEPS - 1));
        var avgH = (h00 + h10 + h11 + h01) * 0.25;
        var type = terrainType(avgH, gi, gj);
        var f = depth / FOG_RANGE;
        if (f > 1) f = 1;
        var fi = Math.round(f * (FOG_STEPS - 1));
        var color = world.lut[type][li][fi];
        var ckey = (type * LIGHT_STEPS + li) * FOG_STEPS + fi;

        if (behind === 0) {
          projectCam(ll0, dl0, h00);
          var ax = _px, ay = _py;
          projectCam(ll1, dl1, h10);
          var bx = _px, by = _py;
          projectCam(ll2, dl2, h11);
          var cx = _px, cy = _py;
          projectCam(ll3, dl3, h01);
          var dx = _px, dy = _py;
          if (ay > H + 60 && by > H + 60 && cy > H + 60 && dy > H + 60) continue;
          if (ay < -40 && by < -40 && cy < -40 && dy < -40) continue;
          addQuad(ax, ay, bx, by, cx, cy, dx, dy, color, depth, ckey);
        } else {
          addClippedQuad(ll0, dl0, h00, ll1, dl1, h10, ll2, dl2, h11, ll3, dl3, h01, color, ckey);
        }
      }
    }
  }

  function drawTerrain() {
    /* fine near the car, coarse in the distance: same look, a fraction of
       the polygons, and no screen-filling 26 m patches under the camera.
       On the lowest level the two near passes are cut back as well: the far
       cells shrink to a few pixels, so drawing less of them is invisible. */
    if (quality === 0) {
      drawTerrainPass(CELL, CELL * 14, CELL * 4);
      drawTerrainPass(CELL * 4, CELL * 24, CELL * 15);
      return;
    }
    drawTerrainPass(CELL, CELL * 20, CELL * 5);
    drawTerrainPass(CELL * 3, quality >= 2 ? CELL * 55 : CELL * 34, CELL * 17);
    if (quality >= 1) {
      drawTerrainPass(CELL * 9, VIEW_FAR, CELL * 52);
    }
  }

  /* ------------------------------------------------------------------ *
   * scenery: trees and rocks on a hash lattice, drawn as flat sprites
   * ------------------------------------------------------------------ */

  var PROP_CELL = 47;

  function drawScenery() {
    var reach = QUALITY_PROP[quality];
    var i0 = Math.floor((camX - reach) / PROP_CELL);
    var i1 = Math.floor((camX + reach) / PROP_CELL);
    var j0 = Math.floor((camZ - reach) / PROP_CELL);
    var j1 = Math.floor((camZ + reach) / PROP_CELL);
    var i, j, k;
    for (i = i0; i <= i1; i++) {
      for (j = j0; j <= j1; j++) {
        var roll = hash2(i, j);
        var isTree = roll < world.density * 0.62;
        var isRock = !isTree && roll > 0.93;
        if (!isTree && !isRock) continue;

        var px = i * PROP_CELL + hash2(i + 17, j - 3) * PROP_CELL;
        var pz = j * PROP_CELL + hash2(i - 7, j + 29) * PROP_CELL;
        var ddx = px - camX;
        var ddz = pz - camZ;
        var depth = ddx * sinH + ddz * cosH;
        if (depth < 12 || depth > reach) continue;

        var gy = groundAt(px, pz);
        var tall = isTree ? 7 + hash2(i + 5, j + 11) * 8 : 2.4 + hash2(i + 3, j + 5) * 3;
        project(px, gy, pz);
        if (_px < -120 || _px > W + 120) continue;
        var baseY = _py;
        var size = (focal * tall) / depth;
        if (size < 1.2) continue;
        var color = isTree
          ? (hash2(i + 2, j + 9) > 0.5 ? world.palette.tree : world.palette.treeAlt)
          : world.palette.rock;
        addSprite(_px, baseY, size, isTree ? 0 : 1, color, 1, i + j, depth);
      }
    }
  }

  function drawBeacons() {
    var k;
    for (k = 0; k < beacons.length; k++) {
      var b = beacons[k];
      if (b.got) continue;
      var ddx = b.x - camX;
      var ddz = b.z - camZ;
      var depth = ddx * sinH + ddz * cosH;
      if (depth < 10 || depth > 820) continue;
      var gy = groundAt(b.x, b.z) + 3.2;
      project(b.x, gy, b.z);
      if (_px < -100 || _px > W + 100) continue;
      var size = (focal * 9) / depth;
      if (size < 2) continue;
      addSprite(_px, _py, size, 2, world.palette.accent, 1, b.id, depth);
    }
  }

  function drawSprite(s) {
    var pulse;
    if (s.kind === 0) {
      /* tree: trunk plus two flat canopy triangles */
      var trunk = Math.max(1, s.size * 0.1);
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = "rgba(32,26,24,0.92)";
      ctx.fillRect(s.x - trunk * 0.5, s.y - s.size * 0.42, trunk, s.size * 0.42);
      ctx.fillStyle = s.color;
      var w = s.size * 0.38;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.size);
      ctx.lineTo(s.x + w, s.y - s.size * 0.46);
      ctx.lineTo(s.x - w, s.y - s.size * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.size * 0.7);
      ctx.lineTo(s.x + w * 1.2, s.y - s.size * 0.18);
      ctx.lineTo(s.x - w * 1.2, s.y - s.size * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (s.kind === 1) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.color;
      var m = s.size * 0.5;
      ctx.beginPath();
      ctx.moveTo(s.x - m, s.y);
      ctx.lineTo(s.x - m * 0.5, s.y - m * 0.9);
      ctx.lineTo(s.x + m * 0.25, s.y - m);
      ctx.lineTo(s.x + m, s.y - m * 0.2);
      ctx.lineTo(s.x + m * 0.75, s.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      /* signal: soft glow, ring and a diamond */
      pulse = 0.72 + Math.sin(timeS * 3 + s.extra) * 0.22;
      ctx.globalAlpha = 0.55 * pulse;
      ctx.drawImage(world.glowSprite, s.x - s.size * 1.7, s.y - s.size * 1.7, s.size * 3.4, s.size * 3.4);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1, s.size * 0.08);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.size * 0.55);
      ctx.lineTo(s.x + s.size * 0.36, s.y);
      ctx.lineTo(s.x, s.y + s.size * 0.55);
      ctx.lineTo(s.x - s.size * 0.36, s.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  /* ------------------------------------------------------------------ *
   * sky and the horizon
   * ------------------------------------------------------------------ */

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

    var sunX = W * 0.68 - Math.sin(heading) * W * 0.12 + Math.sin(heading * 0.37) * W * 0.02;
    var sunY = H * 0.26;
    var sunR = Math.min(W, H) * 0.075;
    ctx.globalAlpha = 0.8;
    ctx.drawImage(world.sunSprite, sunX - sunR * 3.4, sunY - sunR * 3.4, sunR * 6.8, sunR * 6.8);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.cloud;
    for (i = 0; i < 6; i++) {
      var cx = ((i * 0.29 + 0.05) * W - odometer * 0.35 - Math.sin(heading) * W * 1.1) % (W * 1.5);
      if (cx < -W * 0.25) cx += W * 1.5;
      var cy = H * (0.08 + i * 0.04);
      var cw = W * (0.16 + hash(i + worldSeed) * 0.14);
      ctx.beginPath();
      if (ctx.ellipse) ctx.ellipse(cx, cy, cw * 0.5, cw * 0.1, 0, 0, Math.PI * 2);
      else ctx.arc(cx, cy, cw * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRidges() {
    var p = world.palette;
    var layers = 2;
    for (var l = 0; l < layers; l++) {
      var baseY = horizonY + H * (0.012 + l * 0.012);
      var amp = H * (l === 0 ? 0.1 : 0.06);
      var off = heading * (l === 0 ? 1.5 : 2.4) + worldSeed * 0.01 + carX * 0.0004;
      var step = W / 26;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 2);
      for (var x = 0; x <= W + step; x += step) {
        var t = (x / W) * 6.2 + off;
        var n =
          Math.sin(t * 1.7 + l * 2.1) * 0.42 +
          Math.sin(t * 0.71 + 1.3 + l) * 0.34 +
          Math.sin(t * 2.9 + 4.2) * 0.14;
        ctx.lineTo(x, baseY - amp * (0.55 + n * 0.75));
      }
      ctx.lineTo(W, baseY + 2);
      ctx.closePath();
      ctx.fillStyle = l === 0 ? p.far : p.near;
      ctx.fill();
    }
  }

  /* ------------------------------------------------------------------ *
   * the car
   * ------------------------------------------------------------------ */

  function drawCar() {
    var p = world.palette;
    /* draw the car where its own patch of ground projects, so it sits on the
       terrain instead of floating at a fixed screen position */
    var cd = (carX - camX) * sinH + (carZ - camZ) * cosH;
    if (cd < NEAR) cd = NEAR;
    project(carX, groundAt(carX, carZ), carZ);
    var carW = clamp((focal * 2.1) / cd, 40, W * 0.46);
    var carH = carW * 0.6;
    var baseX = _px;
    var baseY = _py + Math.sin(timeS * 21) * (speed / MAX_SPEED) * carH * 0.03;
    var lean = steer * 0.045;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(lean);

    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    if (ctx.ellipse) ctx.ellipse(0, 4, carW * 0.56, carH * 0.12, 0, 0, Math.PI * 2);
    else ctx.arc(0, 4, carW * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1d1a1b";
    ctx.fillRect(-carW * 0.53, -carH * 0.34, carW * 0.16, carH * 0.38);
    ctx.fillRect(carW * 0.37, -carH * 0.34, carW * 0.16, carH * 0.38);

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

    ctx.fillStyle = "#31434a";
    ctx.beginPath();
    ctx.moveTo(-carW * 0.24, -carH * 0.66);
    ctx.lineTo(carW * 0.24, -carH * 0.66);
    ctx.lineTo(carW * 0.3, -carH * 0.48);
    ctx.lineTo(-carW * 0.3, -carH * 0.48);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.accent;
    ctx.fillRect(-carW * 0.5, -carH * 0.16, carW, carH * 0.07);
    ctx.fillStyle = "#ff5a45";
    ctx.fillRect(-carW * 0.43, -carH * 0.28, carW * 0.15, carH * 0.08);
    ctx.fillRect(carW * 0.28, -carH * 0.28, carW * 0.15, carH * 0.08);

    ctx.restore();

    if (slide > 0.2 && speed > 12) {
      ctx.fillStyle = rgba(p.rumbleA, 0.22 * slide);
      for (var d = 0; d < 6; d++) {
        var a = timeS * 7 + d * 1.4;
        var dxp = Math.sin(a) * carW * 0.75;
        var dyp = Math.cos(a * 1.3) * carH * 0.16;
        var rad = carW * (0.05 + hash(d + Math.floor(timeS * 9)) * 0.07);
        ctx.beginPath();
        if (ctx.arc) ctx.arc(baseX + dxp, baseY + dyp, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * frame
   * ------------------------------------------------------------------ */

  /* Gradients depend only on the canvas size and the palette, but rebuilding
     them cost a pair of objects every single frame (slow on Android 4). */
  var floorGradCache = null;
  var hazeGradCache = null;
  var gradKey = "";

  function ensureGradients() {
    var key = W + "x" + H + ":" + world.palette.id;
    if (key === gradKey) return;
    gradKey = key;
    var p = world.palette;
    var g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    g.addColorStop(0, p.far);
    g.addColorStop(0.35, p.grassA);
    g.addColorStop(1, p.grassB);
    floorGradCache = g;
    var hz = ctx.createLinearGradient(0, H * 0.3 - 4, 0, H * 0.3 + H * 0.16);
    hz.addColorStop(0, rgba(p.glow, 0.55));
    hz.addColorStop(0.5, rgba(p.glow, 0.14));
    hz.addColorStop(1, rgba(p.glow, 0));
    hazeGradCache = hz;
  }

  function floorGradient() {
    ensureGradients();
    return floorGradCache;
  }

  function hazeGradient() {
    ensureGradients();
    return hazeGradCache;
  }

  function render() {
    if (!world) return;

    var shakeX = shake * Math.sin(timeS * 51) * 5;
    var shakeY = shake * Math.cos(timeS * 43) * 4;

    cosH = Math.cos(heading);
    sinH = Math.sin(heading);
    camX = carX - sinH * CAM_BACK;
    camZ = carZ - cosH * CAM_BACK;
    camY = groundAt(carX, carZ) + CAM_HEIGHT;
    focal = H * 0.82;
    horizonY = H * 0.3;

    ctx.save();
    ctx.translate(shakeX, shakeY);

    drawSky();
    drawRidges();

    ctx.fillStyle = floorGradient();
    ctx.fillRect(-20, horizonY - 1, W + 40, H - horizonY + 20);

    resetQueues();
    drawTerrain();
    drawScenery();
    drawBeacons();
    flushQueues();

    drawCar();

    /* haze at the horizon */
    ctx.fillStyle = hazeGradient();
    ctx.fillRect(0, horizonY - 4, W, H * 0.17);

    ctx.restore();

    drawHud();
  }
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

    /* compact speed cluster, top centre */
    var kmh = Math.round(Math.abs(speed) * 3.6);
    var cx = W / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(12,9,15,0.26)";
    ctx.fillRect(cx - U * 9, pad - U * 1.4, U * 18, U * 8.4);
    ctx.fillStyle = "rgba(245,236,217,0.96)";
    ctx.font = "600 " + Math.round(U * 5) + "px Arial, sans-serif";
    ctx.fillText(kmh, cx, pad - U * 1);
    ctx.font = Math.round(tiny * 0.9) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.5)";
    ctx.fillText("KM/H", cx + U * 6.4, pad + U * 2.4);

    var gaugeW = U * 14;
    var gaugeY = pad + U * 5.4;
    ctx.fillStyle = "rgba(245,236,217,0.2)";
    ctx.fillRect(cx - gaugeW / 2, gaugeY, gaugeW, Math.max(1, U * 0.28));
    var fill = clamp(Math.abs(speed) / MAX_SPEED, 0, 1) * gaugeW;
    ctx.fillStyle = p.accent;
    ctx.fillRect(cx - gaugeW / 2, gaugeY, fill, Math.max(1, U * 0.28));

    /* trip strip */
    var stripY = H - pad - U * 15;
    ctx.textAlign = "left";
    ctx.font = Math.round(tiny) + "px Arial, sans-serif";
    ctx.fillStyle = "rgba(245,236,217,0.8)";
    ctx.fillText((distMeters / 1000).toFixed(2) + " KM", pad, stripY);
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(245,236,217,0.72)";
    ctx.fillText(collected + (collected === 1 ? " SIGNAL" : " SIGNALS"), W / 2, stripY);

    /* nearest signal: distance and which way to turn */
    var nearest = null;
    var nearestD = 0;
    for (var i = 0; i < beacons.length; i++) {
      if (beacons[i].got) continue;
      var bdx = beacons[i].x - carX;
      var bdz = beacons[i].z - carZ;
      var d2 = bdx * bdx + bdz * bdz;
      if (!nearest || d2 < nearestD) {
        nearest = beacons[i];
        nearestD = d2;
      }
    }
    if (nearest) {
      var rel = angleDiff(Math.atan2(nearest.x - carX, nearest.z - carZ), heading);
      var arrow = rel > 0.18 ? "\u25B6 " : rel < -0.18 ? "\u25C0 " : "\u25B2 ";
      ctx.textAlign = "right";
      ctx.fillStyle = p.accent;
      ctx.fillText(arrow + Math.round(Math.sqrt(nearestD)) + " M", W - pad - U * 9.6, stripY);
    }

    /* pads: identical set to the full build */
    for (var bi = 0; bi < buttons.length; bi++) drawButton(buttons[bi]);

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

  function padHeld(id) {
    if (id === "gas") return anyGas();
    if (id === "brake") return anyBrake();
    if (id === "left") return steer < -0.18;
    if (id === "right") return steer > 0.18;
    return false;
  }

  function drawPad(b) {
    var p = world.palette;
    var held = padHeld(b.id);
    var cx = b.x + b.w / 2;
    var cy = b.y + b.h / 2;
    var r = Math.min(b.w, b.h) / 2;
    var gas = b.tone === "gas";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = gas
      ? p.accent
      : (held ? "rgba(245,236,217,0.26)" : "rgba(17,13,20,0.44)");
    ctx.fill();
    if (!gas) {
      ctx.strokeStyle = "rgba(245,236,217," + (held ? 0.52 : 0.26) + ")";
      ctx.lineWidth = Math.max(1, U * 0.25);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (gas) {
      ctx.fillStyle = "rgba(23,19,25,0.92)";
      ctx.font = "600 " + Math.round(r * 0.42) + "px Arial, sans-serif";
      ctx.fillText("GAS", cx, cy + 1);
    } else if (b.tone === "brake") {
      ctx.fillStyle = "rgba(245,236,217," + (held ? 1 : 0.86) + ")";
      ctx.font = "600 " + Math.round(Math.max(8, U * 1.7)) + "px Arial, sans-serif";
      ctx.fillText("BRAKE", cx, cy + 1);
    } else if (b.tone === "steer") {
      ctx.fillStyle = "rgba(245,236,217,0.94)";
      ctx.font = Math.round(r * 0.8) + "px Arial, sans-serif";
      ctx.fillText(b.label, cx, cy + 1);
    } else if (b.tone === "pause") {
      ctx.fillStyle = "rgba(245,236,217,0.92)";
      ctx.fillRect(cx - r * 0.3, cy - r * 0.34, Math.max(1.4, r * 0.14), r * 0.68);
      ctx.fillRect(cx + r * 0.16, cy - r * 0.34, Math.max(1.4, r * 0.14), r * 0.68);
    }
    ctx.textBaseline = "alphabetic";
  }

  function drawButton(b) {
    if (b.tone) {
      drawPad(b);
      return;
    }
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
      "STEER WITH THE ARROWS  ·  GAS AND BRAKE ON THE RIGHT",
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

    /* the same layout as the full build: steer pads bottom-left, pedals
       bottom-right, pause top-right. Sizes are in CSS px scaled to the canvas.
       Only while driving: the title and pause screens have their own buttons. */
    if (state !== "play") return;
    var s2 = uiScale || 1;
    var edge = 14 * s2;
    var gap = 10 * s2;
    var steerD = Math.round(68 * s2);
    var gasD = Math.round(82 * s2);
    var brakeH = Math.round(42 * s2);
    var room = W * 0.44 - gap;
    if (steerD * 2 > room) steerD = Math.round(room / 2);
    if (steerD < 34) steerD = 34;
    var gy = H - edge - steerD;
    buttons.push({ id: "left", label: "\u25C0", tone: "steer", x: edge, y: gy, w: steerD, h: steerD, round: true });
    buttons.push({ id: "right", label: "\u25B6", tone: "steer", x: edge + steerD + gap, y: gy, w: steerD, h: steerD, round: true });

    var pedalX = W - edge - gasD;
    buttons.push({ id: "brake", label: "BRAKE", tone: "brake", x: pedalX, y: H - edge - gasD - gap - brakeH, w: gasD, h: brakeH, round: true });
    buttons.push({ id: "gas", label: "GAS", tone: "gas", x: pedalX, y: H - edge - gasD, w: gasD, h: gasD, round: true });

    var pbr = Math.round(clamp(Math.min(W, H) * 0.045, 17, 30));
    buttons.push({ id: "pause", tone: "pause", x: W - edge - pbr * 2, y: edge, w: pbr * 2, h: pbr * 2, round: true });
  }

  function resize() {
    lastCssW = window.innerWidth || 0;
    lastCssH = window.innerHeight || 0;
    var cssW = Math.max(320, window.innerWidth || 0);
    var cssH = Math.max(240, window.innerHeight || 0);
    dpr = clamp(window.devicePixelRatio || 1, 1, 2);
    var maxW = QUALITY_W[quality];
    W = Math.min(Math.round(cssW * dpr), maxW);
    var ratio = W / cssW;
    H = Math.round(cssH * ratio);
    var budget = QUALITY_PX[quality];
    if (W * H > budget) {
      var shrink = Math.sqrt(budget / (W * H));
      /* never go below 260 px wide: the pads need the room */
      var minScale = 260 / W;
      if (shrink < minScale) shrink = minScale;
      W = Math.round(W * shrink);
      H = Math.round(H * shrink);
    }
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    uiScale = W / cssW;
    buildSky();
    layout();
  }

  function pointFromEvent(e) {
    var r = canvas.getBoundingClientRect();
    var cx = (e.touches && e.touches.length ? e.touches[0].clientX : e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientX : e.clientX);
    var cy = (e.touches && e.touches.length ? e.touches[0].clientY : e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientY : e.clientY);
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  }

  function inButton(b, x, y) {
    if (b.round) {
      var cx = b.x + b.w / 2;
      var cy = b.y + b.h / 2;
      var r = Math.min(b.w, b.h) / 2 + 4;
      var dx = x - cx;
      var dy = y - cy;
      return dx * dx + dy * dy <= r * r;
    }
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

  function anyGas() {
    for (var id in gasTouches) {
      if (gasTouches.hasOwnProperty(id)) return true;
    }
    return false;
  }

  function anyBrake() {
    for (var id in brakeTouches) {
      if (brakeTouches.hasOwnProperty(id)) return true;
    }
    return false;
  }

  /* Old Android browsers are unreliable about touch identifiers: a release can
     arrive with the wrong id, an empty changedTouches, or no touchend at all.
     So every event reconciles what we hold against e.touches, which is the
     browser's own list of fingers currently down. */
  var lastTouchAt = 0;

  function liveTouchIds(e) {
    var live = {};
    var t = e && e.touches;
    if (t) for (var i = 0; i < t.length; i++) live[t[i].identifier] = true;
    return live;
  }

  function dropMissing(map, live) {
    for (var id in map) {
      if (map.hasOwnProperty(id) && id !== "mouse" && !live[id]) delete map[id];
    }
  }

  function clearTouchPads() {
    steerTouches = {};
    brakeTouches = {};
    gasTouches = {};
    steer = 0;
  }

  function reconcileTouches(e) {
    var live = liveTouchIds(e);
    var any = false;
    for (var id in live) {
      if (live.hasOwnProperty(id)) {
        any = true;
        break;
      }
    }
    if (!any) {
      clearTouchPads();
      return;
    }
    dropMissing(steerTouches, live);
    dropMissing(brakeTouches, live);
    dropMissing(gasTouches, live);
    updateSteerFromTouches();
  }

  function onTouchStart(e) {
    audio.init();
    lastTouchAt = now();
    var i;
    if (state !== "play") {
      var p = pointFromEvent(e);
      handleTap(p.x, p.y);
      e.preventDefault();
      return;
    }
    /* a finger that is down now but was never recorded means we lost an
       earlier release; this also clears pads left over from before a pause */
    reconcileTouches(e);
    var touches = e.changedTouches || e.touches || [];
    for (i = 0; i < touches.length; i++) {
      var r = canvas.getBoundingClientRect();
      var x = ((touches[i].clientX - r.left) / r.width) * W;
      var y = ((touches[i].clientY - r.top) / r.height) * H;
      var b = buttonAt(x, y);
      var id = touches[i].identifier;
      if (b && b.id === "gas") {
        gasTouches[id] = true;
      } else if (b && b.id === "brake") {
        brakeTouches[id] = true;
      } else if (b && b.id === "left") {
        steerTouches[id] = -1;
      } else if (b && b.id === "right") {
        steerTouches[id] = 1;
      } else if (b && b.id === "pause") {
        pauseGame();
      }
    }
    updateSteerFromTouches();
    e.preventDefault();
  }

  function onTouchMove(e) {
    /* A finger stays on the pad it started on, like the full build's pointer
       capture, so sliding off a pad does not flip the steering. */
    lastTouchAt = now();
    if (state === "play") reconcileTouches(e);
    if (e.preventDefault) e.preventDefault();
  }

  function onTouchEnd(e) {
    lastTouchAt = now();
    var touches = e.changedTouches || [];
    for (var i = 0; i < touches.length; i++) {
      var id = touches[i].identifier;
      delete steerTouches[id];
      delete brakeTouches[id];
      delete gasTouches[id];
    }
    /* whatever the browser says is still down wins over our bookkeeping */
    reconcileTouches(e);
    if (e.cancelable) e.preventDefault();
  }

  function onTouchCancel() {
    clearTouchPads();
  }

  var mouseDown = false;

  function onMouseDown(e) {
    /* a tap also produces a synthetic mousedown on Android; without this the
       pad would be held by a mouseup that never comes */
    if (now() - lastTouchAt < 700) return;
    audio.init();
    var p = pointFromEvent(e);
    if (state !== "play") {
      handleTap(p.x, p.y);
      return;
    }
    var b = buttonAt(p.x, p.y);
    if (b && b.id === "gas") {
      gasTouches.mouse = true;
    } else if (b && b.id === "brake") {
      brakeTouches.mouse = true;
    } else if (b && b.id === "left") {
      steerTouches.mouse = -1;
      updateSteerFromTouches();
    } else if (b && b.id === "right") {
      steerTouches.mouse = 1;
      updateSteerFromTouches();
    } else if (b && b.id === "pause") {
      pauseGame();
    }
  }

  function onMouseUp() {
    delete steerTouches.mouse;
    delete brakeTouches.mouse;
    delete gasTouches.mouse;
    mouseDown = false;
    updateSteerFromTouches();
  }

  function onKeyDown(e) {
    var k = e.keyCode;
    if (k === 37 || k === 65) keys.left = true;
    if (k === 39 || k === 68) keys.right = true;
    if (k === 40 || k === 83) keys.brake = true;
    if (k === 38 || k === 87) keys.gas = true;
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
    if (k === 38 || k === 87) keys.gas = false;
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

    /* Quality follows how long frames actually take. Each 40-frame window is
       judged on its own: slow windows step down, fast windows step up (at most
       twice), so it settles in about a second instead of thrashing. */
    qFrames++;
    qMs += dt * 1000;
    if (qFrames >= 40) {
      var avg = qMs / qFrames;
      lastAvg = Math.round(avg);
      qFrames = 0;
      qMs = 0;
      if (avg > 34 && quality > 0) {
        quality--;
        resize();
      } else if (avg < 20 && quality < 3 && qUpgrades < 2) {
        quality++;
        qUpgrades++;
        resize();
      }
    }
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
    canvas.addEventListener("touchcancel", onTouchCancel, false);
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
      clearTouchPads();
      onMouseUp();
    }, false);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (state === "play") pauseGame();
        clearTouchPads();
      }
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
    setQuality: function (q) {
      quality = clamp(q | 0, 0, 3);
      qUpgrades = 2;
      resize();
    },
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
        speed: Math.round(Math.abs(speed) * 3.6),
        meters: Math.round(distMeters),
        signals: collected,
        fps: fps,
        width: W,
        height: H,
        bestKm: bestKm,
        x: Math.round(carX * 10) / 10,
        z: Math.round(carZ * 10) / 10,
        heading: Math.round(heading * 1000) / 1000,
        steer: Math.round(steer * 100) / 100,
        quality: quality,
        avgMs: lastAvg,
        quads: quadCount
      };
    },
    /* canvas-space rect of every on-screen pad, for checks and automation */
    ui: function () {
      var out = [];
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        out.push({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h });
      }
      return { width: W, height: H, buttons: out };
    }
  };
})();
