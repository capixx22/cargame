import * as THREE from "three";
import type { Car } from "./car";
import { hashSeed, mulberry32 } from "./noise";
import type { World } from "./world";

function softGlow(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.22, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Beacon {
  pos: THREE.Vector3;
  group: THREE.Group;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  glow: THREE.Sprite;
  pad: THREE.Mesh;
  phase: number;
}

export class Beacons {
  readonly object3d = new THREE.Group();
  readonly targets: Beacon[] = [];
  collected = 0;
  private glowTex: THREE.Texture;
  private ringGeo: THREE.TorusGeometry;
  private ringGeoLarge: THREE.TorusGeometry;
  private beamGeo: THREE.CylinderGeometry;
  private padGeo: THREE.RingGeometry;
  private accent = new THREE.Color("#ffd166");
  private time = 0;

  constructor() {
    this.glowTex = softGlow();
    this.ringGeo = new THREE.TorusGeometry(2.6, 0.09, 6, 28);
    this.ringGeoLarge = new THREE.TorusGeometry(3.3, 0.035, 5, 30);
    this.beamGeo = new THREE.CylinderGeometry(0.28, 0.75, 60, 8, 1, true);
    this.padGeo = new THREE.RingGeometry(2.5, 3.4, 28);
    this.object3d.renderOrder = 5;
  }

  reset(world: World, carPos: THREE.Vector3, heading: number): void {
    this.clear();
    this.collected = 0;
    this.accent.set(world.palette.accent);
    const rng = mulberry32(hashSeed(world.seed, 4242));
    for (let i = 0; i < 3; i++) {
      this.spawn(rng, world, carPos, i === 0 ? heading : null);
    }
  }

  private clear(): void {
    for (const beacon of this.targets) {
      this.object3d.remove(beacon.group);
      beacon.group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    }
    this.targets.length = 0;
  }

  private spawn(
    rng: () => number,
    world: World,
    around: THREE.Vector3,
    heading: number | null,
  ): void {
    let x = 0;
    let z = 0;
    let y = 0;
    let ok = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      const angle =
        heading !== null && attempt < 30
          ? heading + (rng() - 0.5) * 0.9
          : rng() * Math.PI * 2;
      const dist = attempt < 8 ? 120 + rng() * 70 : 150 + rng() * 260;
      x = around.x + Math.sin(angle) * dist;
      z = around.z + Math.cos(angle) * dist;
      y = world.heightAt(x, z);
      if (y < 2.2 || y > world.snowLine - 2) continue;
      if (world.slopeAt(x, z) > 0.38) continue;
      let clash = false;
      for (const other of this.targets) {
        if (Math.hypot(other.pos.x - x, other.pos.z - z) < 55) clash = true;
      }
      if (clash) continue;
      ok = true;
      break;
    }
    if (!ok) {
      x = around.x + 140;
      z = around.z + 60;
      y = world.heightAt(x, z);
    }

    const group = new THREE.Group();
    const baseY = Math.max(y, 1) + 4.4;
    group.position.set(x, baseY, z);

    const bright = new THREE.MeshBasicMaterial({
      color: this.accent,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    const soft = new THREE.MeshBasicMaterial({
      color: this.accent,
      transparent: true,
      opacity: 0.38,
      toneMapped: false,
      depthWrite: false,
    });
    const ringA = new THREE.Mesh(this.ringGeo, bright);
    const ringB = new THREE.Mesh(this.ringGeoLarge, soft);
    ringB.rotation.set(0.6, 0.2, 0.4);
    group.add(ringA, ringB);

    const beamMat = new THREE.MeshBasicMaterial({
      color: this.accent,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const beam = new THREE.Mesh(this.beamGeo, beamMat);
    beam.position.y = 26;
    group.add(beam);

    const glowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: this.accent,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      opacity: 0.85,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(18);
    group.add(glow);

    const padMat = new THREE.MeshBasicMaterial({
      color: this.accent,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const pad = new THREE.Mesh(this.padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, -4.05, 0);
    group.add(pad);

    group.traverse((o) => {
      o.frustumCulled = false;
    });
    this.object3d.add(group);
    this.targets.push({
      pos: new THREE.Vector3(x, baseY, z),
      group,
      ringA,
      ringB,
      glow,
      pad,
      phase: rng() * Math.PI * 2,
    });
  }

  nearest(carPos: THREE.Vector3): { dist: number; bearing: number } {
    let best = Infinity;
    let bearing = 0;
    for (const beacon of this.targets) {
      const dx = beacon.pos.x - carPos.x;
      const dz = beacon.pos.z - carPos.z;
      const d = Math.hypot(dx, dz);
      if (d < best) {
        best = d;
        bearing = Math.atan2(dx, dz);
      }
    }
    return { dist: best === Infinity ? 0 : best, bearing };
  }

  update(dt: number, car: Car, world: World): boolean {
    this.time += dt;
    let collected = false;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const beacon = this.targets[i]!;
      beacon.ringA.rotation.y += dt * 0.55;
      beacon.ringB.rotation.z -= dt * 0.32;
      beacon.ringB.rotation.y += dt * 0.24;
      const bob = Math.sin(this.time * 1.3 + beacon.phase) * 0.35;
      beacon.group.position.y = beacon.pos.y + bob;
      beacon.glow.scale.setScalar(17 + Math.sin(this.time * 1.7 + beacon.phase) * 1.8);
      beacon.pad.rotation.z += dt * 0.2;

      const dx = car.pos.x - beacon.pos.x;
      const dz = car.pos.z - beacon.pos.z;
      if (dx * dx + dz * dz < 42) {
        this.object3d.remove(beacon.group);
        beacon.group.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
        });
        this.targets.splice(i, 1);
        this.collected++;
        collected = true;
        const rng = mulberry32(hashSeed(world.seed, this.collected * 17 + 5));
        this.spawn(rng, world, car.pos, null);
      }
    }
    return collected;
  }

  dispose(): void {
    this.clear();
    this.ringGeo.dispose();
    this.ringGeoLarge.dispose();
    this.beamGeo.dispose();
    this.padGeo.dispose();
    this.glowTex.dispose();
  }
}
