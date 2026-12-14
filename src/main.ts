import "./style.css";
import * as THREE from "three";
import { Beacons } from "./beacons";
import { Car } from "./car";
import { Controls } from "./controls";
import { EngineAudio } from "./audio";
import { Environment } from "./environment";
import { clamp, lerp } from "./noise";
import { Hud } from "./ui";
import { World } from "./world";

type Mode = "title" | "driving" | "paused";

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const controlsEl = document.getElementById("controls")!;
const hud = new Hud();
const controls = new Controls(controlsEl);
const audio = new EngineAudio();
const beacons = new Beacons();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: window.devicePixelRatio < 2,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const env = new Environment(renderer);
const camera = new THREE.PerspectiveCamera(64, 1, 0.2, 3600);
const car = new Car();

env.scene.add(car.root);
env.scene.add(beacons.object3d);
beacons.object3d.visible = false;

let world: World | null = null;
let mode: Mode = "title";
let generating = false;
let distanceMeters = 0;
let bestKm = 0;
let muted = false;
let elapsed = 0;
let lastHudUpdate = 0;
let lastMapDraw = 0;
let lastFrame = performance.now();
let quality = Math.min(window.devicePixelRatio || 1, 2);
let perfTime = 0;
let perfFrames = 0;

const prevPos = new THREE.Vector3();
const cameraLook = new THREE.Vector3();
const desired = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();

try {
  bestKm = Number(localStorage.getItem("elsewhere:best") ?? "0") || 0;
  muted = localStorage.getItem("elsewhere:muted") === "1";
} catch {
  bestKm = 0;
}
hud.setBest(bestKm);
hud.setSound(muted);

function makeSeed(): number {
  if (window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    window.crypto.getRandomValues(buf);
    return (buf[0]! & 0xffffff) >>> 0;
  }
  return (Math.random() * 0xffffff) >>> 0;
}

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(quality);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function chooseHeading(): number {
  return Math.random() * Math.PI * 2;
}

function snapTitleCamera(): void {
  if (!world) return;
  const orbit = car.heading + 2.35;
  desired.set(
    car.pos.x + Math.sin(orbit) * 8.6,
    car.pos.y + 2.9,
    car.pos.z + Math.cos(orbit) * 8.6,
  );
  desired.y = Math.max(desired.y, world.heightAt(desired.x, desired.z) + 1.3);
  camera.position.copy(desired);
  cameraLook.set(car.pos.x, car.pos.y + 1.05, car.pos.z);
  camera.lookAt(cameraLook);
  camera.fov = 54;
  camera.updateProjectionMatrix();
}

function setCameraSnap(): void {
  if (!world) return;
  if (mode === "title") {
    snapTitleCamera();
    return;
  }
  updateCamera(1, true);
}

async function generateWorld(seed: number): Promise<void> {
  if (generating) return;
  generating = true;
  hud.generating();
  beacons.object3d.visible = false;
  controlsEl.hidden = true;

  await new Promise<void>((resolve) => setTimeout(resolve, 40));

  if (world) {
    env.scene.remove(world.object3d);
    world.dispose();
    world = null;
  }

  const next = new World(seed);
  world = next;
  next.prime(next.spawn.x, next.spawn.z);
  env.scene.add(next.object3d);
  env.apply(next, next.spawn);

  car.setPalette(next.palette);
  const heading = chooseHeading();
  car.reset(next.spawn, heading);
  car.placeOnTerrain(next);
  beacons.reset(next, car.pos, heading);
  beacons.object3d.visible = true;

  distanceMeters = 0;
  prevPos.copy(car.pos);
  mode = "title";
  hud.setWorld(next);
  hud.showStart();
  hud.ready();
  snapTitleCamera();

  generating = false;
}

function beginDriving(): void {
  if (!world) return;
  mode = "driving";
  controls.clear();
  controlsEl.hidden = false;
  hud.showDriving();
  audio.start();
  audio.setMuted(muted);
  prevPos.copy(car.pos);
  car.vf = 0;
  car.vl = 0;
  beacons.object3d.visible = true;
  setCameraSnap();
  hud.toast("Follow the glowing signal");
}

function pauseGame(): void {
  if (mode !== "driving") return;
  mode = "paused";
  controls.clear();
  controlsEl.hidden = true;
  hud.showPause();
  audio.silence();
  saveBest();
}

function resumeGame(): void {
  if (!world) return;
  mode = "driving";
  hud.hidePause();
  controlsEl.hidden = false;
  audio.start();
  audio.setMuted(muted);
  prevPos.copy(car.pos);
}

function newWorld(): void {
  if (generating) return;
  hud.hidePause();
  hud.showStart();
  hud.showLoading();
  void generateWorld(makeSeed());
}

function unstick(): void {
  if (!world) return;
  let place = car.pos.clone();
  place.y = world.heightAt(place.x, place.z);
  if (place.y < 0.4 || world.slopeAt(place.x, place.z) > 0.6) {
    place = world.spawn.clone();
  }
  car.reset(place, car.heading);
  car.placeOnTerrain(world);
  prevPos.copy(car.pos);
  if (mode === "paused") resumeGame();
  hud.toast("Car set back on solid ground");
}

function toggleSound(): void {
  muted = !muted;
  audio.start();
  audio.setMuted(muted);
  hud.setSound(muted);
  try {
    localStorage.setItem("elsewhere:muted", muted ? "1" : "0");
  } catch {
    /* storage can be unavailable in private mode */
  }
  if (!muted) audio.chime();
}

function saveBest(): void {
  const km = distanceMeters / 1000;
  if (km > bestKm + 0.05) {
    bestKm = km;
    hud.setBest(bestKm);
    try {
      localStorage.setItem("elsewhere:best", String(bestKm));
    } catch {
      /* ignore */
    }
  }
}

function updateCamera(dt: number, snap = false): void {
  if (!world) return;
  const t = elapsed;
  if (mode === "title") {
    const orbit = car.heading + 2.35 + Math.sin(t * 0.11) * 0.5;
    const radius = 8.6 + Math.sin(t * 0.07) * 0.6;
    desired.set(
      car.pos.x + Math.sin(orbit) * radius,
      car.pos.y + 2.9 + Math.sin(t * 0.23) * 0.3,
      car.pos.z + Math.cos(orbit) * radius,
    );
    lookTarget.set(car.pos.x, car.pos.y + 1.0, car.pos.z);
  } else {
    const speedR = car.speedRatio;
    const portrait = camera.aspect < 0.95;
    const back = 8.4 + speedR * 1.8 + (portrait ? 1.5 : 0);
    const height = 3.35 + speedR * 0.5 + (portrait ? 0.45 : 0);
    forward.set(Math.sin(car.heading), 0, Math.cos(car.heading));
    right.set(Math.cos(car.heading), 0, -Math.sin(car.heading));
    desired
      .copy(car.pos)
      .addScaledVector(forward, -back)
      .addScaledVector(right, -car.steer * 0.45);
    desired.y = car.pos.y + height;
    const floor = world.heightAt(desired.x, desired.z) + 1.45;
    if (desired.y < floor) desired.y = floor;
    lookTarget
      .copy(car.pos)
      .addScaledVector(forward, 5.6 + speedR * 4.2)
      .setY(car.pos.y + 1.45);

    const shake = car.bumped * 0.1 + speedR * 0.03;
    desired.x += Math.sin(t * 43) * shake;
    desired.y += Math.sin(t * 57) * shake * 0.7;
    desired.z += Math.cos(t * 39) * shake;
  }

  const posBlend = snap ? 1 : 1 - Math.exp(-dt * 5.6);
  const lookBlend = snap ? 1 : 1 - Math.exp(-dt * 8.5);
  camera.position.lerp(desired, posBlend);
  cameraLook.lerp(lookTarget, lookBlend);
  const floor = world.heightAt(camera.position.x, camera.position.z) + 0.9;
  if (camera.position.y < floor) camera.position.y = floor;
  camera.lookAt(cameraLook);

  const targetFov = mode === "title" ? 54 : 62 + car.speedRatio * 9 + (camera.aspect < 0.95 ? 4 : 0);
  camera.fov = lerp(camera.fov, targetFov, snap ? 1 : Math.min(1, dt * 3.5));
  camera.updateProjectionMatrix();
}

function tick(now: number): void {
  requestAnimationFrame(tick);
  const rawDt = (now - lastFrame) / 1000;
  lastFrame = now;
  const dt = clamp(rawDt, 0.001, 0.05);
  elapsed += dt;

  if (perfFrames > 0 && rawDt < 0.2) {
    perfTime += rawDt;
    if (perfTime > 2.2) {
      const avg = perfTime / perfFrames;
      if (avg > 0.026 && quality > 1.02) {
        quality = Math.max(1, quality - 0.3);
        resize();
      }
      perfTime = 0;
      perfFrames = 0;
    }
  }
  perfFrames++;

  if (world) {
    if (mode === "driving") {
      const input = controls.sample();
      car.update(dt, input, world);
      world.update(car.pos.x, car.pos.z, 2);

      const moved = Math.hypot(car.pos.x - prevPos.x, car.pos.z - prevPos.z);
      distanceMeters += moved;

      prevPos.copy(car.pos);
      if (beacons.update(dt, car, world)) {
        audio.chime();
        hud.toast(`Signal ${beacons.collected} found`);
      }
      if (car.bumpEvent) {
        car.bumpEvent = false;
        if (!audio.muted) audio.thud();
      }
      audio.update(car.speedKmh, input.throttle, true);
    } else if (mode === "title") {
      world.update(car.pos.x, car.pos.z, 1);
      beacons.update(dt, car, world);
      audio.update(0, 0, false);
    } else {
      audio.update(0, 0, false);
      beacons.update(0.0001, car, world);
    }

    updateCamera(dt);

    if (mode !== "title") {
      hud.setSpeed(car.speedKmh);
      if (now - lastHudUpdate > 110) {
        lastHudUpdate = now;
        const nearest = beacons.nearest(car.pos);
        hud.setTrip(distanceMeters / 1000, beacons.collected, nearest.dist, nearest.bearing, car.heading);
      }
      if (now - lastMapDraw > 110) {
        lastMapDraw = now;
        hud.updateTrail(car.pos);
        hud.drawMinimap(car.pos, car.heading, beacons.targets);
      }
    }

    env.update(dt, camera, car.pos, world);
  }

  renderer.render(env.scene, camera);
}

// ---------- wiring ----------

hud.elements.driveButton.addEventListener("click", () => {
  hud.elements.driveButton.blur();
  beginDriving();
});
hud.elements.newButton.addEventListener("click", (event) => {
  (event.currentTarget as HTMLElement).blur();
  newWorld();
});

document.getElementById("btn-pause")!.addEventListener("click", () => {
  pauseGame();
});
document.getElementById("btn-sound")!.addEventListener("click", () => {
  toggleSound();
});
document.getElementById("btn-sound-pause")!.addEventListener("click", () => {
  toggleSound();
});
document.getElementById("btn-resume")!.addEventListener("click", () => {
  resumeGame();
});
document.getElementById("btn-new-pause")!.addEventListener("click", () => {
  newWorld();
});
document.getElementById("btn-reset")!.addEventListener("click", () => {
  unstick();
});

controls.onPause = () => {
  if (mode === "driving") pauseGame();
  else if (mode === "paused") resumeGame();
};
controls.onToggleSound = toggleSound;

document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "driving") pauseGame();
  if (document.hidden) saveBest();
});
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => {
  window.setTimeout(resize, 250);
});
document.addEventListener("gesturestart", (event) => event.preventDefault());

window.addEventListener("error", (event) => {
  console.error(event.error ?? event.message);
});

// Read-only state hook. Handy for checking that a build behaves (and for
// anybody poking at the game in devtools); it never changes the game.
Object.defineProperty(window, "Elsewhere", {
  value: {
    get mode() {
      return mode;
    },
    get heading() {
      return car.heading;
    },
    get speedKmh() {
      return car.speedKmh;
    },
    get steer() {
      return car.steer;
    },
    get position() {
      return { x: car.pos.x, y: car.pos.y, z: car.pos.z };
    },
  },
});

resize();
hud.setStatus("Generating world");
void generateWorld(makeSeed());
requestAnimationFrame(tick);

