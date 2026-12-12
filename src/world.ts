import * as THREE from "three";
import { clamp, hashSeed, mulberry32, Perlin, smoothstep } from "./noise";

export interface Palette {
  id: string;
  skyTop: string;
  horizon: string;
  sun: string;
  fog: string;
  hemiSky: string;
  hemiGround: string;
  grass: string;
  grassAlt: string;
  sand: string;
  rock: string;
  snow: string;
  water: string;
  tree: string;
  treeAlt: string;
  trunk: string;
  accent: string;
  sunIntensity: number;
  elevation: number;
  conifer: boolean;
}

const PALETTES: Palette[] = [
  {
    id: "Dusk Mesa",
    skyTop: "#2b2a55",
    horizon: "#f2a16b",
    sun: "#ffe2b4",
    fog: "#d59a78",
    hemiSky: "#ffc59c",
    hemiGround: "#4b3c31",
    grass: "#7b7f4d",
    grassAlt: "#99935a",
    sand: "#c6a06a",
    rock: "#8a6a55",
    snow: "#efddc6",
    water: "#3d6478",
    tree: "#4f6244",
    treeAlt: "#6b7a4c",
    trunk: "#4a3a2e",
    accent: "#ffd166",
    sunIntensity: 2.35,
    elevation: 13,
    conifer: false,
  },
  {
    id: "Alpine Quiet",
    skyTop: "#33536f",
    horizon: "#cfe0dd",
    sun: "#fff6e2",
    fog: "#b9cdd0",
    hemiSky: "#d9e9ec",
    hemiGround: "#3b4a40",
    grass: "#6c8459",
    grassAlt: "#879a6b",
    sand: "#b5ae8c",
    rock: "#767b7c",
    snow: "#f1f4f2",
    water: "#466f80",
    tree: "#2f4b3b",
    treeAlt: "#3e6047",
    trunk: "#4b3f33",
    accent: "#ffb347",
    sunIntensity: 1.95,
    elevation: 27,
    conifer: true,
  },
  {
    id: "Neon Fen",
    skyTop: "#211b3f",
    horizon: "#ff879e",
    sun: "#ffd0c4",
    fog: "#b77c96",
    hemiSky: "#ff9fb8",
    hemiGround: "#33283f",
    grass: "#5f6a60",
    grassAlt: "#7d7a6d",
    sand: "#b08e84",
    rock: "#6a5a6e",
    snow: "#f0dde8",
    water: "#5a4b7a",
    tree: "#3c3352",
    treeAlt: "#554268",
    trunk: "#3a2e3e",
    accent: "#7cf2ff",
    sunIntensity: 2.2,
    elevation: 9,
    conifer: false,
  },
  {
    id: "Gold Steppe",
    skyTop: "#3e6b85",
    horizon: "#f6dca6",
    sun: "#fff6d6",
    fog: "#e4d0a2",
    hemiSky: "#f7e4b9",
    hemiGround: "#5c5138",
    grass: "#a9a35f",
    grassAlt: "#bcb06b",
    sand: "#d5c28d",
    rock: "#9a8865",
    snow: "#f3ebd7",
    water: "#6d9ea6",
    tree: "#73864c",
    treeAlt: "#8a9859",
    trunk: "#5a4832",
    accent: "#ff7a59",
    sunIntensity: 2.6,
    elevation: 31,
    conifer: false,
  },
  {
    id: "Ember Ash",
    skyTop: "#241c28",
    horizon: "#d4664a",
    sun: "#ffd2a6",
    fog: "#94605a",
    hemiSky: "#dd8a6b",
    hemiGround: "#2c2429",
    grass: "#6b5b4c",
    grassAlt: "#82705a",
    sand: "#8c7860",
    rock: "#4c4247",
    snow: "#c9bcb5",
    water: "#3c3b48",
    tree: "#463a34",
    treeAlt: "#5b4a40",
    trunk: "#332b28",
    accent: "#ff8a5c",
    sunIntensity: 2.25,
    elevation: 7,
    conifer: true,
  },
];

const NAME_A = [
  "Amber",
  "Quiet",
  "Glass",
  "Hollow",
  "Velvet",
  "Copper",
  "Slow",
  "Wandering",
  "Pale",
  "Long",
  "Soft",
  "Salt",
  "Distant",
  "Golden",
  "Still",
  "Open",
  "Low",
  "Bright",
  "Far",
  "Mellow",
];
const NAME_B = [
  "Reach",
  "Basin",
  "Flats",
  "Pass",
  "Meadow",
  "Ridge",
  "Expanse",
  "Harbor",
  "Drift",
  "Valley",
  "Plateau",
  "Shore",
  "Run",
  "Field",
  "Crossing",
  "Terrace",
  "Rest",
  "Approach",
  "Bend",
  "Horizon",
];

export interface Prop {
  x: number;
  z: number;
  y: number;
  radius: number;
  kind: "tree" | "rock";
}

interface Chunk {
  group: THREE.Group;
  props: Prop[];
}

export const CHUNK_SIZE = 100;
const CHUNK_SEGMENTS = 22;
const VIEW_RADIUS = 3;

export class World {
  readonly seed: number;
  readonly palette: Palette;
  readonly name: string;
  readonly snowLine: number;
  readonly sunDir = new THREE.Vector3();
  readonly spawn = new THREE.Vector3();

  private readonly terrain: Perlin;
  private readonly detail: Perlin;
  private readonly ridgeNoise: Perlin;
  private readonly maskNoise: Perlin;
  private readonly forest: Perlin;
  private readonly tint: Perlin;
  private readonly baseOffset: number;

  private readonly terrainMaterial: THREE.MeshLambertMaterial;
  private readonly trunkGeo: THREE.CylinderGeometry;
  private readonly foliageGeo: THREE.BufferGeometry;
  private readonly rockGeo: THREE.DodecahedronGeometry;
  private readonly trunkMat: THREE.MeshLambertMaterial;
  private readonly foliageMat: THREE.MeshLambertMaterial;
  private readonly rockMat: THREE.MeshLambertMaterial;

  private readonly root = new THREE.Group();
  private readonly chunks = new Map<string, Chunk>();
  private readonly queue: string[] = [];
  private readonly queued = new Set<string>();

  constructor(seed: number) {
    this.seed = seed >>> 0;
    const rng = mulberry32(this.seed);
    this.palette = PALETTES[Math.floor(rng() * PALETTES.length)] ?? PALETTES[0]!;
    const a = NAME_A[Math.floor(rng() * NAME_A.length)] ?? "Long";
    const b = NAME_B[Math.floor(rng() * NAME_B.length)] ?? "Reach";
    this.name = `${a} ${b}`;
    this.snowLine = 27 + rng() * 13;
    this.terrain = new Perlin(hashSeed(this.seed, 11));
    this.detail = new Perlin(hashSeed(this.seed, 23));
    this.ridgeNoise = new Perlin(hashSeed(this.seed, 37));
    this.maskNoise = new Perlin(hashSeed(this.seed, 53));
    this.forest = new Perlin(hashSeed(this.seed, 71));
    this.tint = new Perlin(hashSeed(this.seed, 97));
    this.baseOffset = 12 + rng() * 4;

    const az = rng() * Math.PI * 2;
    const el = THREE.MathUtils.degToRad(this.palette.elevation + rng() * 7);
    this.sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).normalize();

    this.terrainMaterial = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
    });
    this.trunkGeo = new THREE.CylinderGeometry(0.2, 0.32, 2.4, 5, 1);
    this.trunkGeo.translate(0, 1.2, 0);
    if (this.palette.conifer) {
      const cone = new THREE.ConeGeometry(1.85, 6, 7, 1);
      cone.translate(0, 4.9, 0);
      this.foliageGeo = cone;
    } else {
      const blob = new THREE.IcosahedronGeometry(2, 0);
      blob.scale(1, 1.15, 1);
      blob.translate(0, 3.9, 0);
      this.foliageGeo = blob;
    }
    this.rockGeo = new THREE.DodecahedronGeometry(1, 0);
    this.trunkMat = new THREE.MeshLambertMaterial({ color: this.palette.trunk });
    this.foliageMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    this.rockMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });

    const found = this.findSpawn(rng);
    this.spawn.copy(found);
  }

  get object3d(): THREE.Object3D {
    return this.root;
  }

  heightAt(x: number, z: number): number {
    const broad = this.terrain.fbm(x * 0.0021, z * 0.0021, 4) * 54;
    const detail = this.detail.fbm(x * 0.012 + 30.5, z * 0.012 - 21.3, 3) * 4.2;
    const mask = smoothstep(0.02, 0.72, this.maskNoise.fbm(x * 0.0013 + 9, z * 0.0013 - 4, 2));
    const ridged = this.ridgeNoise.ridge(x * 0.0042, z * 0.0042, 4);
    return broad + detail + mask * ridged * ridged * 62 - this.baseOffset;
  }

  normalAt(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
    const d = 1.6;
    const hx = this.heightAt(x + d, z) - this.heightAt(x - d, z);
    const hz = this.heightAt(x, z + d) - this.heightAt(x, z - d);
    return target.set(-hx, 2 * d, -hz).normalize();
  }

  slopeAt(x: number, z: number): number {
    const d = 1.6;
    const hx = this.heightAt(x + d, z) - this.heightAt(x - d, z);
    const hz = this.heightAt(x, z + d) - this.heightAt(x, z - d);
    return Math.min(1, Math.hypot(hx, hz) / (2 * d));
  }

  findLandSpot(rng: () => number, minH = 2.5, maxH = this.snowLine): THREE.Vector3 {
    const point = new THREE.Vector3();
    for (let i = 0; i < 160; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = i < 24 ? rng() * 60 : 60 + rng() * 1200;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const h = this.heightAt(x, z);
      if (h > minH && h < maxH && this.slopeAt(x, z) < 0.34) {
        point.set(x, h, z);
        return point;
      }
    }
    return point.set(0, Math.max(2, this.heightAt(0, 0)), 0);
  }

  private findSpawn(rng: () => number): THREE.Vector3 {
    const point = this.findLandSpot(rng, 4, this.snowLine - 8);
    point.y = this.heightAt(point.x, point.z);
    return point;
  }

  /** Build the inner chunks immediately so the first frame is solid ground. */
  prime(x: number, z: number): void {
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) this.buildChunk(pcx + dx, pcz + dz);
    }
    this.update(x, z, 0);
  }

  update(x: number, z: number, budget = 2): void {
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);

    const wanted: { key: string; d: number }[] = [];
    for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
      for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        const key = `${cx},${cz}`;
        if (this.chunks.has(key) || this.queued.has(key)) continue;
        wanted.push({ key, d: dx * dx + dz * dz });
      }
    }
    wanted.sort((a, b) => a.d - b.d);
    for (const item of wanted) {
      this.queue.push(item.key);
      this.queued.add(item.key);
    }

    let built = 0;
    while (built < budget && this.queue.length > 0) {
      const key = this.queue.shift()!;
      this.queued.delete(key);
      const [cx, cz] = key.split(",").map(Number) as [number, number];
      if (Math.abs(cx - pcx) > VIEW_RADIUS + 1 || Math.abs(cz - pcz) > VIEW_RADIUS + 1) continue;
      this.buildChunk(cx, cz);
      built++;
    }

    for (const [key, chunk] of this.chunks) {
      const [cx, cz] = key.split(",").map(Number) as [number, number];
      if (Math.abs(cx - pcx) > VIEW_RADIUS + 1 || Math.abs(cz - pcz) > VIEW_RADIUS + 1) {
        this.root.remove(chunk.group);
        chunk.group.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.geometry && mesh.geometry !== this.foliageGeo && mesh.geometry !== this.trunkGeo) {
            mesh.geometry.dispose();
          }
        });
        this.chunks.delete(key);
      }
    }
  }

  propsNear(x: number, z: number, out: Prop[]): Prop[] {
    out.length = 0;
    const pcx = Math.floor(x / CHUNK_SIZE);
    const pcz = Math.floor(z / CHUNK_SIZE);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(`${pcx + dx},${pcz + dz}`);
        if (!chunk) continue;
        for (const prop of chunk.props) {
          if (Math.abs(prop.x - x) < 4 && Math.abs(prop.z - z) < 4) out.push(prop);
        }
      }
    }
    return out;
  }

  private buildChunk(cx: number, cz: number): void {
    const key = `${cx},${cz}`;
    if (this.chunks.has(key)) return;

    const group = new THREE.Group();
    const seg = CHUNK_SEGMENTS;
    const count = (seg + 1) * (seg + 1);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const heights = new Float32Array(count);
    const size = CHUNK_SIZE;
    const step = size / seg;
    const ox = cx * size;
    const oz = cz * size;

    for (let iz = 0; iz <= seg; iz++) {
      for (let ix = 0; ix <= seg; ix++) {
        const i = iz * (seg + 1) + ix;
        const x = ox + ix * step;
        const z = oz + iz * step;
        const h = this.heightAt(x, z);
        heights[i] = h;
        positions[i * 3] = x;
        positions[i * 3 + 1] = h;
        positions[i * 3 + 2] = z;
      }
    }

    const index: number[] = [];
    for (let iz = 0; iz < seg; iz++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = iz * (seg + 1) + ix;
        const b = a + 1;
        const c = a + seg + 1;
        const d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }

    const grass = new THREE.Color(this.palette.grass);
    const grassAlt = new THREE.Color(this.palette.grassAlt);
    const sand = new THREE.Color(this.palette.sand);
    const rock = new THREE.Color(this.palette.rock);
    const snow = new THREE.Color(this.palette.snow);
    const wet = sand.clone().multiplyScalar(0.62);
    const tmp = new THREE.Color();
    const tmp2 = new THREE.Color();

    for (let iz = 0; iz <= seg; iz++) {
      for (let ix = 0; ix <= seg; ix++) {
        const i = iz * (seg + 1) + ix;
        const h = heights[i]!;
        const hl = heights[iz * (seg + 1) + Math.max(0, ix - 1)]!;
        const hr = heights[iz * (seg + 1) + Math.min(seg, ix + 1)]!;
        const hd = heights[Math.max(0, iz - 1) * (seg + 1) + ix]!;
        const hu = heights[Math.min(seg, iz + 1) * (seg + 1) + ix]!;
        const gx = (hr - hl) / (2 * step);
        const gz = (hu - hd) / (2 * step);
        const flat = 1 / Math.sqrt(1 + gx * gx + gz * gz);
        const x = ox + ix * step;
        const z = oz + iz * step;
        const n = this.tint.noise(x * 0.045, z * 0.045);

        tmp.copy(grass).lerp(grassAlt, clamp(n * 0.75 + 0.5, 0, 1));
        tmp.lerp(sand, 1 - smoothstep(1.4, 4.4, h));
        if (h > this.snowLine) tmp.lerp(snow, smoothstep(this.snowLine, this.snowLine + 9, h));
        tmp.lerp(rock, smoothstep(0.2, 0.48, 1 - flat));
        if (h < 0.9) tmp.lerp(wet, 1 - smoothstep(-2.5, 0.9, h));
        tmp.offsetHSL(0, 0, n * 0.035);

        // a second, lower-frequency tint keeps large areas from banding
        tmp2.copy(tmp).offsetHSL(0, 0, this.tint.noise(x * 0.006 + 5, z * 0.006 - 3) * 0.03);
        colors[i * 3] = tmp2.r;
        colors[i * 3 + 1] = tmp2.g;
        colors[i * 3 + 2] = tmp2.b;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.terrainMaterial);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);

    const props: Prop[] = [];
    const propRng = mulberry32(hashSeed(this.seed, cx, cz));
    const treeSpots: { x: number; z: number; y: number; s: number; rot: number; shade: number }[] = [];
    const rockSpots: { x: number; z: number; y: number; s: number; rot: number; shade: number }[] = [];

    const attempts = 26 + Math.floor(propRng() * 16);
    for (let i = 0; i < attempts; i++) {
      const x = ox + propRng() * size;
      const z = oz + propRng() * size;
      if (Math.hypot(x - this.spawn.x, z - this.spawn.z) < 13) continue;
      const y = this.heightAt(x, z);
      if (y < 1.6 || y > this.snowLine + 3) continue;
      const slope = this.slopeAt(x, z);
      const forest = this.forest.noise(x * 0.012, z * 0.012);
      const treeChance = smoothstep(-0.08, 0.4, forest);
      const r = propRng();
      if (slope > 0.52) {
        if (r < 0.55) rockSpots.push({ x, z, y, s: 0.6 + propRng() * 1.7, rot: propRng() * 6.3, shade: propRng() });
      } else if (r < treeChance * 0.72) {
        const scale = 0.7 + propRng() * 0.9;
        treeSpots.push({ x, z, y, s: scale, rot: propRng() * 6.3, shade: propRng() });
        props.push({ x, z, y, radius: 0.55 * scale + 0.25, kind: "tree" });
      } else if (r > 0.94) {
        rockSpots.push({ x, z, y, s: 0.45 + propRng() * 1.3, rot: propRng() * 6.3, shade: propRng() });
      }
    }

    if (treeSpots.length > 0) {
      const trunks = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, treeSpots.length);
      const crowns = new THREE.InstancedMesh(this.foliageGeo, this.foliageMat, treeSpots.length);
      trunks.frustumCulled = false;
      crowns.frustumCulled = false;
      const matrix = new THREE.Matrix4();
      const quat = new THREE.Quaternion();
      const pos = new THREE.Vector3();
      const scale = new THREE.Vector3();
      const treeA = new THREE.Color(this.palette.tree);
      const treeB = new THREE.Color(this.palette.treeAlt);
      const shade = new THREE.Color();
      for (let i = 0; i < treeSpots.length; i++) {
        const t = treeSpots[i]!;
        pos.set(t.x, t.y - 0.15, t.z);
        quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot);
        scale.set(t.s, t.s * (0.9 + t.shade * 0.3), t.s);
        matrix.compose(pos, quat, scale);
        trunks.setMatrixAt(i, matrix);
        crowns.setMatrixAt(i, matrix);
        shade.copy(treeA).lerp(treeB, t.shade).offsetHSL(0, 0, (t.shade - 0.5) * 0.05);
        crowns.setColorAt(i, shade);
      }
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
      group.add(trunks, crowns);
    }

    if (rockSpots.length > 0) {
      const rocks = new THREE.InstancedMesh(this.rockGeo, this.rockMat, rockSpots.length);
      rocks.frustumCulled = false;
      const matrix = new THREE.Matrix4();
      const quat = new THREE.Quaternion();
      const pos = new THREE.Vector3();
      const scale = new THREE.Vector3();
      const base = new THREE.Color(this.palette.rock);
      const shade = new THREE.Color();
      const axis = new THREE.Vector3();
      for (let i = 0; i < rockSpots.length; i++) {
        const r = rockSpots[i]!;
        pos.set(r.x, r.y + r.s * 0.15, r.z);
        axis.set(Math.sin(r.rot), 1, Math.cos(r.rot * 1.7)).normalize();
        quat.setFromAxisAngle(axis, r.rot);
        scale.set(r.s * (0.8 + r.shade * 0.6), r.s * (0.5 + r.shade * 0.7), r.s);
        matrix.compose(pos, quat, scale);
        rocks.setMatrixAt(i, matrix);
        shade.copy(base).offsetHSL(0, 0, (r.shade - 0.5) * 0.09);
        rocks.setColorAt(i, shade);
        props.push({ x: r.x, z: r.z, y: r.y, radius: r.s * 0.6, kind: "rock" });
      }
      rocks.instanceMatrix.needsUpdate = true;
      if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
      group.add(rocks);
    }

    this.root.add(group);
    this.chunks.set(key, { group, props });
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) {
      this.root.remove(chunk.group);
      chunk.group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry && mesh.geometry !== this.foliageGeo && mesh.geometry !== this.trunkGeo) {
          mesh.geometry.dispose();
        }
      });
    }
    this.chunks.clear();
    this.queue.length = 0;
    this.queued.clear();
    this.terrainMaterial.dispose();
    this.trunkGeo.dispose();
    this.foliageGeo.dispose();
    this.rockGeo.dispose();
    this.trunkMat.dispose();
    this.foliageMat.dispose();
    this.rockMat.dispose();
    this.root.removeFromParent();
  }
}

export function paletteStyle(p: Palette): {
  horizon: THREE.Color;
  fog: THREE.Color;
  accent: THREE.Color;
} {
  return {
    horizon: new THREE.Color(p.horizon),
    fog: new THREE.Color(p.fog),
    accent: new THREE.Color(p.accent),
  };
}

export { PALETTES };
