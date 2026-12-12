import * as THREE from "three";
import type { Palette, Prop, World } from "./world";
import { clamp, lerp } from "./noise";

export interface DriveInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
}

export const NEUTRAL_INPUT: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };

// Metres per second. The HUD shows km/h, so 56 is about 200 km/h flat out.
const MAX_FORWARD = 56;
const MAX_REVERSE = 14;

function radialTexture(inner: string, outer: string): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.55, outer);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Car {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly pos = new THREE.Vector3();
  heading = 0;
  vf = 0;
  vl = 0;
  steer = 0;
  speedRatio = 0;
  drifting = false;
  bumped = 0;
  bumpEvent = false;
  onLand = true;

  private readonly wheels: { pivot: THREE.Group; spin: THREE.Group }[] = [];
  private readonly shadow: THREE.Mesh;
  private readonly particles: THREE.Points;
  private readonly pPos: Float32Array;
  private readonly pCol: Float32Array;
  private readonly pVel: Float32Array;
  private readonly pLife: Float32Array;
  private readonly pBase: Float32Array;
  private readonly pMax = 90;
  private pCursor = 0;
  private readonly scratch: Prop[] = [];
  private readonly normal = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly qTarget = new THREE.Quaternion();
  private readonly mTarget = new THREE.Matrix4();
  private collisionCooldown = 0;
  private prevVf = 0;
  private dustTimer = 0;
  private bobTime = 0;
  private smokeColor = new THREE.Color("#c9b28b");
  private readonly headlight: THREE.SpotLight;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly shadowTex: THREE.Texture;

  constructor() {
    this.root.add(this.body);
    this.body.rotation.order = "YXZ";

    const paint = new THREE.MeshStandardMaterial({
      color: "#efe2c8",
      roughness: 0.52,
      metalness: 0.18,
      flatShading: true,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: "#e8743b",
      roughness: 0.5,
      metalness: 0.1,
    });
    const dark = new THREE.MeshStandardMaterial({ color: "#262624", roughness: 0.8 });
    const glass = new THREE.MeshStandardMaterial({
      color: "#37505a",
      roughness: 0.18,
      metalness: 0.55,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.5, 3.9), paint);
    chassis.position.y = 0.66;
    this.body.add(chassis);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.28, 3.5), this.accentMat);
    lower.position.y = 0.38;
    this.body.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.54, 1.75), paint);
    cabin.position.set(0, 1.13, -0.22);
    this.body.add(cabin);

    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 0.06), glass);
    wind.position.set(0, 1.12, 0.69);
    wind.rotation.x = -0.32;
    this.body.add(wind);
    const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 1.3), glass);
    roofGlass.position.set(0, 1.41, -0.16);
    this.body.add(roofGlass);

    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 3.86), this.accentMat);
    hoodStripe.position.set(0, 0.92, 0);
    this.body.add(hoodStripe);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.2, 0.25), dark);
    bumper.position.set(0, 0.46, 1.92);
    this.body.add(bumper);

    const lampMat = new THREE.MeshStandardMaterial({
      color: "#fff0c4",
      emissive: "#ffd899",
      emissiveIntensity: 2.4,
    });
    for (const sx of [-0.63, 0.63]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.08), lampMat);
      lamp.position.set(sx, 0.71, 1.98);
      this.body.add(lamp);
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.14, 0.07),
        new THREE.MeshStandardMaterial({ color: "#ff4b3e", emissive: "#ff2d1e", emissiveIntensity: 1.5 }),
      );
      tail.position.set(sx, 0.72, -1.98);
      this.body.add(tail);
    }

    const tireGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.36, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.39, 8);
    hubGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: "#232323", roughness: 0.95 });
    const hubMat = new THREE.MeshStandardMaterial({ color: "#dfd3bb", roughness: 0.6 });

    const wheelPositions: [number, number][] = [
      [-0.98, 1.32],
      [0.98, 1.32],
      [-0.98, -1.3],
      [0.98, -1.3],
    ];
    for (const [wx, wz] of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.5, wz);
      const spin = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      spin.add(tire, hub);
      pivot.add(spin);
      this.body.add(pivot);
      this.wheels.push({ pivot, spin });
    }

    const shadowTex = radialTexture("rgba(0,0,0,0.55)", "rgba(0,0,0,0.22)");
    this.shadowTex = shadowTex;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.6), shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.1;
    this.shadow.renderOrder = 1;
    this.root.add(this.shadow);

    this.headlight = new THREE.SpotLight("#ffe7b0", 55, 70, 0.6, 0.65, 1.4);
    this.headlight.position.set(0, 1.05, 2.2);
    this.headlight.target.position.set(0, -1.2, 22);
    this.root.add(this.headlight, this.headlight.target);

    this.pPos = new Float32Array(this.pMax * 3);
    this.pCol = new Float32Array(this.pMax * 3);
    this.pVel = new Float32Array(this.pMax * 3);
    this.pLife = new Float32Array(this.pMax);
    this.pBase = new Float32Array(this.pMax * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(this.pPos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(this.pCol, 3));
    for (let i = 0; i < this.pMax; i++) this.pPos[i * 3 + 1] = -999;
    const pMat = new THREE.PointsMaterial({
      size: 0.5,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.particles = new THREE.Points(pGeo, pMat);
    this.particles.frustumCulled = false;
    this.root.add(this.particles);

    this.root.traverse((o) => {
      o.frustumCulled = false;
    });
  }

  get speedKmh(): number {
    return Math.abs(this.vf) * 3.6;
  }

  setPalette(palette: Palette): void {
    this.accentMat.color.set(palette.accent);
    this.smokeColor.set(palette.sand).lerp(new THREE.Color("#ffffff"), 0.25);
  }

  reset(pos: THREE.Vector3, heading = 0): void {
    this.pos.copy(pos);
    this.heading = heading;
    this.vf = 0;
    this.vl = 0;
    this.steer = 0;
    this.bumped = 0;
    this.root.position.copy(pos);
    this.root.quaternion.identity();
    this.body.rotation.set(0, 0, 0);
    this.pLife.fill(0);
    for (let i = 0; i < this.pMax; i++) this.pPos[i * 3 + 1] = -999;
    this.root.visible = true;
  }

  placeOnTerrain(world: World): void {
    const ground =
      (world.heightAt(this.pos.x, this.pos.z) +
        world.heightAt(this.pos.x + 1.3, this.pos.z) +
        world.heightAt(this.pos.x - 1.3, this.pos.z) +
        world.heightAt(this.pos.x, this.pos.z + 1.3) +
        world.heightAt(this.pos.x, this.pos.z - 1.3)) /
      5;
    this.pos.y = ground + 0.5;
    this.root.position.copy(this.pos);
    world.normalAt(this.pos.x, this.pos.z, this.normal);
    this.alignToGround(world, 1);
  }

  private alignToGround(world: World, blend: number): void {
    world.normalAt(this.pos.x, this.pos.z, this.normal);
    this.forward.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    const along = this.forward.dot(this.normal);
    this.forward.addScaledVector(this.normal, -along).normalize();
    this.right.crossVectors(this.normal, this.forward).normalize();
    this.mTarget.makeBasis(this.right, this.normal, this.forward);
    this.qTarget.setFromRotationMatrix(this.mTarget);
    this.root.quaternion.slerp(this.qTarget, blend);
  }

  update(dt: number, input: DriveInput, world: World): void {
    this.prevVf = this.vf;
    this.collisionCooldown -= dt;
    this.bumped = Math.max(0, this.bumped - dt * 2.2);

    const fwd = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    const ahead = world.heightAt(this.pos.x + fwd * 2, this.pos.z + fwdZ * 2);
    const behind = world.heightAt(this.pos.x - fwd * 2, this.pos.z - fwdZ * 2);
    const slopeForward = (ahead - behind) / 4;
    const groundHere = world.heightAt(this.pos.x, this.pos.z);
    const waterDepth = -groundHere;
    const inWater = waterDepth > 0.05;
    const slope = world.slopeAt(this.pos.x, this.pos.z);
    const offroad = slope > 0.28 || inWater || groundHere < 1.2;
    this.onLand = !inWater;

    this.steer += (input.steer - this.steer) * Math.min(1, dt * 10);

    const speed = Math.abs(this.vf);
    this.speedRatio = clamp(speed / MAX_FORWARD, 0, 1);
    const waterDrag = waterDepth > 0.45 ? 1.9 : inWater ? 0.8 : 0;
    const grip = input.handbrake ? 1.05 : 6.2 - this.speedRatio * 1.4;
    this.drifting = input.handbrake && speed > 6;

    if (input.throttle > 0) {
      const power = inWater ? 8 : 30;
      const taper = 1 - clamp(this.vf / MAX_FORWARD, 0, 1) * 0.6;
      this.vf += input.throttle * power * taper * (offroad && !inWater ? 0.78 : 1) * dt;
    }
    if (input.brake > 0) {
      if (this.vf > 0.6) this.vf = Math.max(0, this.vf - 34 * input.brake * dt);
      else this.vf -= 8 * input.brake * dt;
    }

    const rolling = 0.12 + this.speedRatio * 0.1 + waterDrag;
    this.vf -= this.vf * rolling * dt;
    this.vf -= Math.sign(this.vf) * Math.min(Math.abs(this.vf), 0.55 * dt);
    this.vf += -slopeForward * 12.5 * dt;
    this.vf = clamp(this.vf, -MAX_REVERSE, MAX_FORWARD);

    const turnRate = lerp(1.65, 0.92, this.speedRatio) * (input.handbrake ? 1.32 : 1);
    const turnGrip = clamp(speed / 5, 0, 1);
    const dHeading = this.steer * turnRate * turnGrip * dt * Math.sign(this.vf || 1);
    this.heading += dHeading;

    const cos = Math.cos(dHeading);
    const sin = Math.sin(dHeading);
    const nvf = this.vf * cos + this.vl * sin;
    const nvl = this.vl * cos - this.vf * sin;
    this.vf = nvf;
    this.vl = nvl * Math.exp(-grip * dt);

    const velX = fwd * this.vf + rightX * this.vl;
    const velZ = fwdZ * this.vf + rightZ * this.vl;

    let nx = this.pos.x + velX * dt;
    let nz = this.pos.z + velZ * dt;
    const deep = (x: number, z: number): boolean => world.heightAt(x, z) < -1.05;
    if (!deep(nx, nz)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else if (!deep(nx, this.pos.z)) {
      this.pos.z += velZ * dt * 0.5;
      this.vf *= 0.55;
    } else if (!deep(this.pos.x, nz)) {
      this.pos.x += velX * dt * 0.5;
      this.vf *= 0.55;
    } else {
      this.vf *= -0.12;
      this.vl *= 0.2;
    }
    nx = this.pos.x;
    nz = this.pos.z;

    // Soft collisions with trees and boulders.
    const nearby = world.propsNear(nx, nz, this.scratch);
    const carRadius = 1.05;
    for (const prop of nearby) {
      const dx = nx - prop.x;
      const dz = nz - prop.z;
      const min = prop.radius + carRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 > min * min || d2 < 0.0001) continue;
      const d = Math.sqrt(d2);
      nx += (dx / d) * (min - d);
      nz += (dz / d) * (min - d);
      if (this.collisionCooldown <= 0) {
        this.collisionCooldown = 0.35;
        this.bumped = 1;
        this.bumpEvent = true;
        this.vf *= 0.45;
        this.vl *= 0.4;
        this.emit(6, nx, world.heightAt(nx, nz) + 0.7, nz, this.smokeColor, 2.5);
      }
    }
    this.pos.x = nx;
    this.pos.z = nz;

    const hCenter = world.heightAt(this.pos.x, this.pos.z);
    const hF = world.heightAt(this.pos.x + fwd * 1.35, this.pos.z + fwdZ * 1.35);
    const hB = world.heightAt(this.pos.x - fwd * 1.35, this.pos.z - fwdZ * 1.35);
    const hR = world.heightAt(this.pos.x + rightX * 0.98, this.pos.z + rightZ * 0.98);
    const hL = world.heightAt(this.pos.x - rightX * 0.98, this.pos.z - rightZ * 0.98);
    const targetY = (hCenter * 2 + hF + hB + hR + hL) / 6 + 0.5;
    this.pos.y = lerp(this.pos.y, targetY, Math.min(1, dt * 12));
    this.root.position.copy(this.pos);
    this.alignToGround(world, Math.min(1, dt * 8));

    this.bobTime += dt * (2 + speed * 0.25);
    const bumpAmount = Math.sin(this.bobTime * 2.3) * 0.012 * speed * (offroad ? 0.8 : 0.25);
    this.body.position.y = bumpAmount + this.bumped * 0.05;
    const lean = -this.steer * this.speedRatio * (this.drifting ? 0.2 : 0.09);
    this.body.rotation.z = lerp(this.body.rotation.z, lean + this.vl * 0.008, Math.min(1, dt * 5));
    const accel = (this.vf - this.prevVf) / Math.max(dt, 0.001);
    this.body.rotation.x = lerp(
      this.body.rotation.x,
      clamp(-accel * 0.0035, -0.055, 0.055) + this.bumped * 0.02,
      Math.min(1, dt * 5),
    );

    for (let i = 0; i < this.wheels.length; i++) {
      const wheel = this.wheels[i]!;
      const spinSpeed = this.vf / 0.5;
      wheel.spin.rotation.x += spinSpeed * dt;
      if (i < 2) wheel.pivot.rotation.y = this.steer * 0.42;
    }

    this.shadow.position.y = 0.02 + (0.5 - (this.pos.y - hCenter)) * 0.2;

    if (speed > 3) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0 && (offroad || this.drifting)) {
        this.dustTimer = this.drifting ? 0.025 : 0.05;
        const back = -1.65;
        const px = this.pos.x + fwd * back + rightX * (Math.random() - 0.5) * 1.8;
        const pz = this.pos.z + fwdZ * back + rightZ * (Math.random() - 0.5) * 1.8;
        const py = world.heightAt(px, pz) + 0.25;
        const color = inWater ? new THREE.Color("#cfeef5") : this.smokeColor;
        this.emit(1, px, py, pz, color, inWater ? 3.2 : 1.4);
      }
    }
    this.updateParticles(dt);

    if (inWater) this.vf *= Math.exp(-1.4 * dt);
    this.headlight.intensity = 55;
  }

  private emit(
    count: number,
    x: number,
    y: number,
    z: number,
    color: THREE.Color,
    power: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const idx = this.pCursor;
      this.pCursor = (this.pCursor + 1) % this.pMax;
      this.pPos[idx * 3] = x + (Math.random() - 0.5) * 0.8;
      this.pPos[idx * 3 + 1] = y + Math.random() * 0.3;
      this.pPos[idx * 3 + 2] = z + (Math.random() - 0.5) * 0.8;
      this.pVel[idx * 3] = (Math.random() - 0.5) * power;
      this.pVel[idx * 3 + 1] = 0.6 + Math.random() * power * 0.6;
      this.pVel[idx * 3 + 2] = (Math.random() - 0.5) * power;
      this.pLife[idx] = 0.55 + Math.random() * 0.5;
      this.pBase[idx * 3] = color.r;
      this.pBase[idx * 3 + 1] = color.g;
      this.pBase[idx * 3 + 2] = color.b;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.pMax; i++) {
      if (this.pLife[i]! <= 0) continue;
      this.pLife[i] = this.pLife[i]! - dt;
      if (this.pLife[i]! <= 0) {
        this.pPos[i * 3 + 1] = -999;
        this.pCol[i * 3] = 0;
        this.pCol[i * 3 + 1] = 0;
        this.pCol[i * 3 + 2] = 0;
        continue;
      }
      const drag = Math.exp(-dt * 1.6);
      this.pVel[i * 3] = this.pVel[i * 3]! * drag;
      this.pVel[i * 3 + 2] = this.pVel[i * 3 + 2]! * drag;
      this.pVel[i * 3 + 1] = this.pVel[i * 3 + 1]! * drag + 0.7 * dt;
      this.pPos[i * 3] = this.pPos[i * 3]! + this.pVel[i * 3]! * dt;
      this.pPos[i * 3 + 1] = this.pPos[i * 3 + 1]! + this.pVel[i * 3 + 1]! * dt;
      this.pPos[i * 3 + 2] = this.pPos[i * 3 + 2]! + this.pVel[i * 3 + 2]! * dt;
      const fade = clamp(this.pLife[i]! / 0.65, 0, 1) * 0.85;
      this.pCol[i * 3] = this.pBase[i * 3]! * fade;
      this.pCol[i * 3 + 1] = this.pBase[i * 3 + 1]! * fade;
      this.pCol[i * 3 + 2] = this.pBase[i * 3 + 2]! * fade;
    }
    const geo = this.particles.geometry;
    geo.attributes.position!.needsUpdate = true;
    geo.attributes.color!.needsUpdate = true;
  }

  dispose(): void {
    this.shadowTex.dispose();
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
  }
}
