import * as THREE from "three";
import type { World } from "./world";

interface MapTarget {
  pos: THREE.Vector3;
}

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

export class Hud {
  private readonly start = el("start");
  private readonly pauseScreen = el("pause");
  private readonly hud = el("hud");
  private readonly loading = el("loading");
  private readonly startName = el("world-name");
  private readonly startMeta = el("world-meta");
  private readonly startStatus = el("world-status");
  private readonly driveButton = el<HTMLButtonElement>("btn-drive");
  private readonly newButton = el<HTMLButtonElement>("btn-new");
  private readonly hudWorld = el("hud-world");
  private readonly speedValue = el("speed-value");
  private readonly speedBar = el("speed-bar");
  private readonly signalCount = el("signal-count");
  private readonly distanceLabel = el("distance-label");
  private readonly beaconLabel = el("beacon-label");
  private readonly beaconArrow = el("beacon-arrow");
  private readonly toastEl = el("toast");
  private readonly map = el<HTMLCanvasElement>("minimap");
  private readonly pauseWorld = el("pause-world");
  private readonly pauseDistance = el("pause-distance");
  private readonly pauseBeacons = el("pause-beacons");
  private readonly bestLabel = el("best-label");
  private readonly soundButtons = [
    el<HTMLButtonElement>("btn-sound"),
    el<HTMLButtonElement>("btn-sound-pause"),
  ];

  private accent = "#ffd166";
  private toastTimer = 0;
  private lastSpeedText = "";
  private lastSignalText = "";
  private lastDistanceText = "";
  private lastBeaconText = "";
  private trail: { x: number; z: number }[] = [];

  setWorld(world: World): void {
    const seed = world.seed.toString(16).toUpperCase().padStart(6, "0");
    this.startName.textContent = world.name;
    this.startMeta.textContent = `Seed ${seed} · ${world.palette.id} · the land never ends`;
    this.hudWorld.textContent = world.name;
    this.pauseWorld.textContent = `${world.name} · ${world.palette.id} · seed ${seed}`;
    this.accent = world.palette.accent;
    document.getElementById("app")?.style.setProperty("--accent", this.accent);
    this.trail = [];
  }

  setStatus(text: string): void {
    this.startStatus.textContent = text;
    this.start.classList.remove("is-ready");
  }

  ready(): void {
    this.driveButton.disabled = false;
    this.newButton.disabled = false;
    this.startStatus.textContent = "World generated";
    this.start.classList.add("is-ready");
    this.loading.classList.add("is-gone");
  }

  generating(): void {
    this.driveButton.disabled = true;
    this.newButton.disabled = true;
    this.startStatus.textContent = "Generating world";
    this.loading.classList.remove("is-gone");
  }

  showStart(): void {
    this.start.hidden = false;
    this.start.style.removeProperty("display");
    this.hud.hidden = true;
    this.pauseScreen.hidden = true;
    this.driveButton.disabled = false;
    this.newButton.disabled = false;
  }

  hideStart(): void {
    this.start.hidden = true;
  }

  showDriving(): void {
    this.start.hidden = true;
    this.pauseScreen.hidden = true;
    this.hud.hidden = false;
  }

  showPause(): void {
    this.pauseScreen.hidden = false;
  }

  hidePause(): void {
    this.pauseScreen.hidden = true;
  }

  showLoading(): void {
    this.loading.classList.remove("is-gone");
  }

  setSound(muted: boolean): void {
    for (const button of this.soundButtons) {
      button.classList.toggle("is-muted", muted);
      button.setAttribute("aria-pressed", String(muted));
      if (button.id === "btn-sound-pause") button.textContent = muted ? "Sound off" : "Sound on";
    }
  }

  setBest(km: number): void {
    this.bestLabel.textContent = `Longest drive ${km.toFixed(1)} km`;
  }

  setSpeed(kmh: number): void {
    const rounded = Math.round(kmh);
    const text = String(rounded);
    if (text !== this.lastSpeedText) {
      this.speedValue.textContent = text;
      this.lastSpeedText = text;
      this.speedBar.style.width = `${Math.min(100, (kmh / 135) * 100)}%`;
    }
  }

  setTrip(distanceKm: number, signals: number, nearestDist: number, bearing: number, heading: number): void {
    const distText = `${distanceKm.toFixed(2)} km`;
    if (distText !== this.lastDistanceText) {
      this.distanceLabel.textContent = distText;
      this.lastDistanceText = distText;
    }
    const signalText = `${signals} ${signals === 1 ? "signal" : "signals"}`;
    if (signalText !== this.lastSignalText) {
      this.signalCount.textContent = signalText;
      this.pauseBeacons.textContent = String(signals);
      this.lastSignalText = signalText;
    }
    this.pauseDistance.textContent = distanceKm.toFixed(1);

    const beaconText = `Signal ${Math.round(nearestDist)} m`;
    if (beaconText !== this.lastBeaconText) {
      this.beaconLabel.textContent = beaconText;
      this.lastBeaconText = beaconText;
    }
    let diff = bearing - heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.beaconArrow.style.transform = `rotate(${(diff * 180) / Math.PI}deg)`;
  }

  toast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add("show");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove("show"), 2400);
  }

  updateTrail(carPos: THREE.Vector3): void {
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(last.x - carPos.x, last.z - carPos.z) > 16) {
      this.trail.push({ x: carPos.x, z: carPos.z });
      if (this.trail.length > 120) this.trail.shift();
    }
  }

  drawMinimap(carPos: THREE.Vector3, heading: number, targets: readonly MapTarget[]): void {
    const ctx = this.map.getContext("2d");
    if (!ctx) return;
    const w = this.map.width;
    const c = w / 2;
    const radius = w / 2 - 6;
    ctx.clearRect(0, 0, w, w);

    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, radius, 0, Math.PI * 2);
    ctx.clip();

    const bg = ctx.createRadialGradient(c, c, 4, c, c, radius);
    bg.addColorStop(0, "rgba(24,19,27,0.55)");
    bg.addColorStop(1, "rgba(12,9,14,0.8)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, w);

    ctx.strokeStyle = "rgba(245,236,217,0.12)";
    ctx.lineWidth = 1;
    for (const ring of [0.34, 0.66, 1]) {
      ctx.beginPath();
      ctx.arc(c, c, radius * ring, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(c, 0);
    ctx.lineTo(c, w);
    ctx.moveTo(0, c);
    ctx.lineTo(w, c);
    ctx.strokeStyle = "rgba(245,236,217,0.06)";
    ctx.stroke();

    const scale = radius / 300;
    if (this.trail.length > 1) {
      ctx.beginPath();
      for (let i = 0; i < this.trail.length; i++) {
        const p = this.trail[i]!;
        const x = c + (p.x - carPos.x) * scale;
        const y = c - (p.z - carPos.z) * scale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(245,236,217,0.24)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    for (const target of targets) {
      const dx = target.pos.x - carPos.x;
      const dz = target.pos.z - carPos.z;
      const dist = Math.hypot(dx, dz);
      let x = c + dx * scale;
      let y = c - dz * scale;
      if (dist > 290) {
        const k = radius / dist / scale;
        x = c + dx * scale * k;
        y = c - dz * scale * k;
      }
      ctx.beginPath();
      ctx.arc(x, y, dist > 290 ? 3 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = this.accent;
      ctx.shadowColor = this.accent;
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.translate(c, c);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.4, 8);
    ctx.lineTo(0, 4.6);
    ctx.lineTo(-6.4, 8);
    ctx.closePath();
    ctx.fillStyle = "#f5ecd9";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.restore();
  }

  get elements() {
    return {
      driveButton: this.driveButton,
      newButton: this.newButton,
      start: this.start,
      pauseScreen: this.pauseScreen,
      hud: this.hud,
    };
  }
}
