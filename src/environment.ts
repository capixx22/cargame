import * as THREE from "three";
import type { Palette, World } from "./world";

function glowTexture(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.16, "rgba(255,240,205,0.95)");
  grad.addColorStop(0.34, "rgba(255,205,140,0.35)");
  grad.addColorStop(1, "rgba(255,180,110,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Environment {
  readonly scene: THREE.Scene;
  private readonly skyUniforms: {
    topColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
    sunColor: { value: THREE.Color };
    sunDirection: { value: THREE.Vector3 };
  };
  private readonly waterUniform = { value: 0 };
  private readonly waterMat: THREE.MeshPhongMaterial;
  private readonly water: THREE.Mesh;
  private readonly sky: THREE.Mesh;
  private readonly sunSprite: THREE.Sprite;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly sunTarget = new THREE.Object3D();
  private readonly hemi: THREE.HemisphereLight;
  private readonly glowTex: THREE.Texture;
  private readonly fog: THREE.Fog;

  constructor(renderer: THREE.WebGLRenderer) {
    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog(0xffffff, 80, 310);
    this.scene.fog = this.fog;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x333333, 1.15);
    this.scene.add(this.hemi);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 2.4);
    this.scene.add(this.sunLight, this.sunTarget);
    this.sunLight.target = this.sunTarget;

    const skyGeo = new THREE.SphereGeometry(2600, 32, 18);
    this.skyUniforms = {
      topColor: { value: new THREE.Color("#2b2a55") },
      horizonColor: { value: new THREE.Color("#f2a16b") },
      sunColor: { value: new THREE.Color("#ffe2b4") },
      sunDirection: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position.z = gl_Position.w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.48));
          float sd = max(dot(dir, normalize(sunDirection)), 0.0);
          col += sunColor * pow(sd, 420.0) * 2.2;
          col += sunColor * pow(sd, 9.0) * 0.24;
          col += horizonColor * pow(1.0 - h, 7.0) * 0.12;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.sky = new THREE.Mesh(skyGeo, skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    this.glowTex = glowTexture();
    const spriteMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: "#ffe2b4",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      fog: false,
      opacity: 0.55,
    });
    this.sunSprite = new THREE.Sprite(spriteMat);
    this.sunSprite.scale.setScalar(230);
    this.sunSprite.renderOrder = -9;
    this.scene.add(this.sunSprite);

    const waterGeo = new THREE.PlaneGeometry(2600, 2600, 64, 64);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshPhongMaterial({
      color: "#3d6478",
      specular: new THREE.Color("#ffe2b4"),
      shininess: 110,
      transparent: true,
      opacity: 0.93,
      flatShading: true,
    });
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniform;
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        /* glsl */ `
          vec3 transformed = vec3(position);
          transformed.y += sin(position.x * 0.085 + uTime * 0.9) * 0.30
            + cos(position.z * 0.12 - uTime * 0.7) * 0.22;
        `,
      );
    };
    this.water = new THREE.Mesh(waterGeo, this.waterMat);
    this.water.position.y = 0;
    this.water.receiveShadow = false;
    this.scene.add(this.water);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  }

  apply(world: World, startPos: THREE.Vector3): void {
    const p = world.palette;
    this.skyUniforms.topColor.value.set(p.skyTop);
    this.skyUniforms.horizonColor.value.set(p.horizon);
    this.skyUniforms.sunColor.value.set(p.sun);
    this.skyUniforms.sunDirection.value.copy(world.sunDir);
    this.fog.color.set(p.fog);
    this.fog.near = 70;
    this.fog.far = 320;

    this.hemi.color.set(p.hemiSky);
    this.hemi.groundColor.set(p.hemiGround);
    this.hemi.intensity = 1.2;
    this.sunLight.color.set(p.sun);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.copy(startPos).addScaledVector(world.sunDir, 160);
    this.sunTarget.position.copy(startPos);

    (this.sunSprite.material as THREE.SpriteMaterial).color.set(p.sun);
    this.sunSprite.material.opacity = 0.5;

    this.waterMat.color.set(p.water);
    this.waterMat.specular.set(p.sun);
    this.water.position.set(startPos.x, 0, startPos.z);
  }

  update(dt: number, camera: THREE.Camera, carPos: THREE.Vector3, world: World): void {
    this.waterUniform.value += dt;
    this.sky.position.copy(camera.position);
    this.sunSprite.position.copy(camera.position).addScaledVector(world.sunDir, 1500);
    this.sunSprite.scale.setScalar(240);
    this.water.position.x = carPos.x;
    this.water.position.z = carPos.z;
    this.sunLight.position.copy(carPos).addScaledVector(world.sunDir, 160);
    this.sunTarget.position.copy(carPos);
  }

  setFogEnabled(enabled: boolean): void {
    this.fog.near = enabled ? 70 : 2000;
    this.fog.far = enabled ? 320 : 4000;
  }

  dispose(): void {
    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.water.geometry.dispose();
    this.waterMat.dispose();
    this.glowTex.dispose();
    this.scene.clear();
  }
}

export function lighten(hex: string, amount: number): THREE.Color {
  return new THREE.Color(hex).offsetHSL(0, 0, amount);
}

export function paletteCss(p: Palette): string {
  return p.accent;
}
