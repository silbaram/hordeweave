import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { HorizontalTiltShiftShader } from 'three/examples/jsm/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/examples/jsm/shaders/VerticalTiltShiftShader.js';
import { CFG } from './config';
import { hash2, Rng } from './rng';
import { BurstTone, easeOutCubic, Sim } from './sim';
import { BURST_TONES, burstRing, markerOpts, ringTint, slashCore, slashFloor, slashLight, slashLit, slashMarker, statusTint, tinted, zapLine } from './slashdraw';
import { keyFloor, keyLight, keyMarkers } from './keydraw';
import { runeBodies, runePillar, runeShots, thrownAxes } from './runedraw';
import { boltLight, boltMarker, boostMark } from './boltdraw';
import { buildSprites, Sprite, Sprites } from './sprites';

/**
 * proto-0.4 HD-2D look (design/systems.json battlefield.look_settings / look_only).
 * The same game as render.ts, drawn on a tilted 3D floor: the ground is a lit plane, characters are the
 * same 2D sprites standing on it as camera-facing cards, the ring's light lights the floor and the sprites,
 * and the frame gets depth blur (tilt-shift) and bloom. Rules are untouched: this only reads the Sim.
 *
 * Same information as the flat look: the camera distance is chosen so the flat view (640x360 world px
 * around the player) fits on screen, and anything outside that rectangle is hidden and its ground darkened,
 * so neither look shows enemies the other does not. The meaning-carrying marks of the flat look are kept:
 * the dashed range circle, the landing marker, the crisp ring edge, and the readability pass.
 *
 * World mapping: sim (x, y) -> three (x, 0, y); height is +y. One world pixel is one unit.
 */
const W = CFG.view.w;
const H = CFG.view.h;
const HC = CFG.hd2d;
const deg = Math.PI / 180;

/** camera distance so the flat view rectangle (halfW x halfH around the target) is fully on screen */
function cameraDistance(pitch: number, fov: number, aspect: number, halfW: number, halfH: number): number {
  const f = fov / 2;
  const s = Math.sin(pitch);
  const c = Math.cos(pitch);
  const near = c - s / Math.tan(pitch + f); // ground distance from the target to the bottom edge, per unit D
  const far = s / Math.tan(pitch - f) - c; // ... to the top edge
  const bottomRay = s / Math.sin(pitch + f);
  const bottomHalf = bottomRay * Math.cos(f) * aspect * Math.tan(f); // half width of the bottom edge
  return Math.max(halfH / near, halfH / far, halfW / bottomHalf) * 1.01;
}

function canvas2d(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

function pixelTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  color: THREE.Color;
  homing?: boolean;
}
interface Burst {
  kind: 'hit' | 'fire' | 'teleport' | 'land' | 'levelup' | 'pickup' | 'shock' | 'burst' | 'zap';
  x: number;
  y: number;
  age: number;
  max: number;
  r?: number;
  /** zap: the pulled enemy's position */
  tx?: number;
  ty?: number;
  /** proto-0.8: burst colour */
  tone?: BurstTone;
}
interface Flake { x: number; y: number; z: number; sway: number }

/** decal canvas: world area around the player, 1 px per world unit */
const DECAL_W = 1024;
const DECAL_H = 640;
const DECAL_UP = 352; // world units above (farther than) the player that the decal covers
const MAX_PARTICLES = 3000;

export class Hd2dRenderer {
  readabilityPass = true;
  private gl: THREE.WebGLRenderer;
  private glCanvas: HTMLCanvasElement;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private tiltH: ShaderPass;
  private tiltV: ShaderPass;
  private scene = new THREE.Scene();
  private overlay = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private dist: number;
  private pitch = HC.pitchDeg * deg;
  private size = { w: 0, h: 0 };

  private sp: Sprites;
  private ground: THREE.Mesh;
  private floor: { c: HTMLCanvasElement; x: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mesh: THREE.Mesh };
  private glow: { c: HTMLCanvasElement; x: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mesh: THREE.Mesh };
  private frameMask: HTMLCanvasElement;
  private cardGeo: THREE.PlaneGeometry;
  private lit = new Map<HTMLCanvasElement, THREE.MeshLambertMaterial>();
  private flat = new Map<HTMLCanvasElement, THREE.MeshBasicMaterial>();
  private cards: THREE.Mesh[] = [];
  private overCards: THREE.Mesh[] = [];
  private glows: THREE.Sprite[] = [];
  private glowTex: THREE.CanvasTexture;
  private crossTex: THREE.CanvasTexture;
  private playerCanvas = new Map<Sprite, { img: HTMLCanvasElement; flip: HTMLCanvasElement }>();
  private ringLight: THREE.PointLight;
  private chargeLight: THREE.PointLight;
  private flashLight: THREE.PointLight;
  private points: THREE.Points;
  private pointPos: Float32Array;
  private pointCol: Float32Array;

  private parts: Particle[] = [];
  private bursts: Burst[] = [];
  private flakes: Flake[] = [];
  private rng = new Rng(777);
  private hurt = 0;
  private time = 0;
  private lastCam: [number, number] | null = null;

  constructor() {
    this.glCanvas = document.createElement('canvas');
    this.gl = new THREE.WebGLRenderer({ canvas: this.glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1);
    this.gl.toneMapping = THREE.NoToneMapping;
    this.sp = buildSprites();

    // ---- camera: fixed pitch, follows the player; distance fits the flat view rectangle
    this.dist = cameraDistance(this.pitch, HC.fovDeg * deg, W / H, W / 2, H / 2);
    this.camera = new THREE.PerspectiveCamera(HC.fovDeg, W / H, 10, this.dist * 3);
    this.placeCamera(0, 0);
    this.scene.fog = new THREE.Fog(HC.fog.color, this.dist * HC.fog.near, this.dist * HC.fog.far);
    this.scene.background = new THREE.Color(HC.fog.color);

    // ---- light: dim dusk everywhere, the ring adds the bright light
    const A = HC.ambient;
    this.scene.add(new THREE.HemisphereLight(A.sky, A.ground, A.intensity));
    const moon = new THREE.DirectionalLight(HC.moon.color, HC.moon.intensity);
    moon.position.set(-0.5, 1, 0.3);
    this.scene.add(moon);
    const point = (c: number) => {
      const l = new THREE.PointLight(c, 0, 1, 0);
      this.scene.add(l);
      return l;
    };
    this.ringLight = point(HC.ringLight.color);
    this.chargeLight = point(HC.chargeLight.color);
    this.flashLight = point(HC.shockLight.color);

    // ---- ground: the flat look's snow pattern on a lit plane
    const gtex = new THREE.CanvasTexture(this.makeGround());
    gtex.colorSpace = THREE.SRGBColorSpace;
    gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping;
    gtex.magFilter = THREE.NearestFilter;
    gtex.minFilter = THREE.LinearMipmapLinearFilter;
    gtex.anisotropy = this.gl.capabilities.getMaxAnisotropy();
    gtex.repeat.set(2048 / 128, 2048 / 128);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(2048, 2048), new THREE.MeshLambertMaterial({ map: gtex }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.renderOrder = 0;
    this.scene.add(this.ground);

    // ---- floor decals: shadows, snow mounds, range marker (normal blend) and floor light (additive)
    const decal = (blending: THREE.Blending, order: number, y: number) => {
      const [c, x] = canvas2d(DECAL_W, DECAL_H);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = THREE.LinearFilter;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(DECAL_W, DECAL_H),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending, toneMapped: false }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.renderOrder = order;
      this.scene.add(mesh);
      return { c, x, tex, mesh };
    };
    this.floor = decal(THREE.NormalBlending, 1, 0.05);
    this.glow = decal(THREE.AdditiveBlending, 2, 0.1);
    this.frameMask = this.makeFrameMask();

    // ---- cards: camera-facing sprites standing on the floor; normals point up so the ring light pools
    this.cardGeo = new THREE.PlaneGeometry(1, 1);
    this.cardGeo.translate(0, 0.5, 0);
    const nObj = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion.clone().invert());
    const nrm = this.cardGeo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, nObj.x, nObj.y, nObj.z);
    nrm.needsUpdate = true;
    for (const s of [this.sp.player, this.sp.warrior]) this.playerCanvas.set(s, this.outlined(s));

    // ---- glow sprites (ring centre, fire flash, hit crosses) and particles
    this.glowTex = this.makeGlowTexture();
    this.crossTex = this.makeCrossTexture();
    this.pointPos = new Float32Array(MAX_PARTICLES * 3);
    this.pointCol = new Float32Array(MAX_PARTICLES * 3);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pointPos, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(this.pointCol, 3));
    this.points = new THREE.Points(
      pg,
      new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 2e7 + 1;
    this.scene.add(this.points);

    // ---- frame: render -> bloom -> readability pass -> depth blur -> output
    this.composer = new EffectComposer(this.gl);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 144), HC.bloom.strength, HC.bloom.radius, HC.bloom.threshold);
    this.composer.addPass(this.bloomPass);
    const over = new RenderPass(this.overlay, this.camera);
    over.clear = false;
    this.composer.addPass(over);
    this.tiltH = new ShaderPass(HorizontalTiltShiftShader);
    this.tiltV = new ShaderPass(VerticalTiltShiftShader);
    this.tiltH.uniforms.r.value = 0.5;
    this.tiltV.uniforms.r.value = 0.5;
    this.composer.addPass(this.tiltH);
    this.composer.addPass(this.tiltV);
    this.composer.addPass(new OutputPass());

    for (let i = 0; i < 70; i++) this.flakes.push({ x: this.rng.range(0, W), y: this.rng.range(0, H), z: this.rng.range(0.3, 1), sway: this.rng.range(0, 6) });
  }

  private placeCamera(x: number, z: number) {
    this.camera.position.set(x, this.dist * Math.sin(this.pitch), z + this.dist * Math.cos(this.pitch));
    this.camera.lookAt(x, 0, z);
  }

  private makeGround(): HTMLCanvasElement {
    // same pattern as render.ts makeGround (seed 31)
    const [c, x] = canvas2d(128, 128);
    const r = new Rng(31);
    x.fillStyle = '#7f92ae';
    x.fillRect(0, 0, 128, 128);
    const tones = ['#7689a6', '#8597b3', '#8b9eba', '#7a8eab'];
    for (let i = 0; i < 1600; i++) {
      x.fillStyle = tones[i % tones.length];
      x.fillRect(Math.floor(r.range(0, 128)), Math.floor(r.range(0, 128)), 1, 1);
    }
    for (let i = 0; i < 26; i++) {
      x.fillStyle = '#93a6c2';
      x.fillRect(Math.floor(r.range(0, 120)), Math.floor(r.range(0, 128)), Math.floor(r.range(3, 9)), 1);
    }
    for (let i = 0; i < 30; i++) {
      x.fillStyle = '#c7d5e8';
      x.fillRect(Math.floor(r.range(0, 128)), Math.floor(r.range(0, 128)), 1, 1);
    }
    return c;
  }

  /** darkens the floor outside the flat view rectangle (fixed relative to the decal canvas) */
  private makeFrameMask(): HTMLCanvasElement {
    const [c, x] = canvas2d(DECAL_W, DECAL_H);
    const [m, mx] = canvas2d(DECAL_W, DECAL_H);
    mx.fillStyle = 'rgba(5, 7, 18, 0.88)';
    mx.beginPath();
    mx.rect(0, 0, DECAL_W, DECAL_H);
    mx.rect(DECAL_W / 2 - W / 2, DECAL_UP - H / 2, W, H);
    mx.fill('evenodd');
    x.filter = 'blur(6px)';
    x.drawImage(m, 0, 0);
    x.filter = 'none';
    return c;
  }

  private outlined(s: Sprite) {
    const make = (img: HTMLCanvasElement) => {
      const [c, x] = canvas2d(s.w + 2, s.h + 2);
      x.drawImage(s.outline, 0, 0);
      x.drawImage(img, 1, 1);
      return c;
    };
    return { img: make(s.img), flip: make(s.flip) };
  }

  private makeGlowTexture(): THREE.CanvasTexture {
    const [c, x] = canvas2d(64, 64);
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  private makeCrossTexture(): THREE.CanvasTexture {
    const [c, x] = canvas2d(17, 17);
    x.fillStyle = '#ffffff';
    x.fillRect(0, 8, 17, 1);
    x.fillRect(8, 0, 1, 17);
    x.fillStyle = 'rgba(150, 230, 255, 0.6)';
    circle(x, 8.5, 8.5, 3);
    x.fill();
    return pixelTexture(c);
  }

  private litMat(c: HTMLCanvasElement): THREE.MeshLambertMaterial {
    let m = this.lit.get(c);
    if (!m) {
      m = new THREE.MeshLambertMaterial({ map: pixelTexture(c), transparent: true, alphaTest: 0.5, depthWrite: false });
      this.lit.set(c, m);
    }
    return m;
  }

  private flatMat(c: HTMLCanvasElement, opacity: number): THREE.MeshBasicMaterial {
    const key = c;
    let m = this.flat.get(key);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ map: (this.litMat(c).map as THREE.Texture) ?? null, transparent: true, alphaTest: 0.05, depthWrite: false, depthTest: false });
      this.flat.set(key, m);
    }
    m.opacity = opacity;
    return m;
  }

  // ---------- the same visual events as render.ts
  consume(sim: Sim) {
    for (const f of sim.fx) {
      switch (f.kind) {
        case 'fire':
          this.bursts.push({ kind: 'fire', x: f.x, y: f.y, age: 0, max: 0.18 });
          break;
        case 'hit':
          this.bursts.push({ kind: 'hit', x: f.x, y: f.y, age: 0, max: 0.12 });
          this.sparks(f.x, f.y, 5, 2, ['#ffffff', '#bff4ff'], 50, 0.18);
          break;
        case 'kill':
          this.sparks(f.x, f.y, 5, 7, ['#b48cff', '#8ff3ff', '#ffffff'], 80, 0.35);
          break;
        case 'hurt':
          this.hurt = 0.25;
          break;
        case 'pickup':
          this.bursts.push({ kind: 'pickup', x: f.x, y: f.y, age: 0, max: 0.15 });
          break;
        case 'land':
          this.bursts.push({ kind: 'land', x: f.x, y: f.y, age: 0, max: 0.25 });
          this.sparks(f.x, f.y, 1, 6, ['#dfe8f5', '#b9c8dc'], 40, 0.3);
          break;
        case 'levelup':
          this.bursts.push({ kind: 'levelup', x: f.x, y: f.y, age: 0, max: 0.6 });
          break;
        case 'shock':
          this.bursts.push({ kind: 'shock', x: f.x, y: f.y, age: 0, max: 0.22, r: f.r });
          this.sparks(f.x, f.y, 2, 8, ['#ffffff', '#bff4ff', '#dfe8f5'], 70, 0.25);
          break;
        case 'jump':
          this.sparks(f.x, f.y, 1, 5, ['#dfe8f5'], 35, 0.25);
          break;
        // proto-0.7: a fire burst and a lightning bolt
        case 'burst':
          this.bursts.push({ kind: 'burst', x: f.x, y: f.y, age: 0, max: 0.2, r: f.r, tone: f.tone });
          break;
        case 'zap':
          this.bursts.push({ kind: 'zap', x: f.x, y: f.y, age: 0, max: 0.14, tx: f.tx, ty: f.ty });
          break;
        case 'teleport':
          this.bursts.push({ kind: 'teleport', x: f.x, y: f.y, age: 0, max: 0.3 });
          this.bursts.push({ kind: 'teleport', x: f.tx, y: f.ty, age: 0, max: 0.3 });
          this.sparks(f.tx, f.ty, 8, 8, ['#8ff3ff', '#ffffff'], 60, 0.3);
          break;
      }
    }
    sim.fx.length = 0;
  }

  private sparks(x: number, z: number, h: number, n: number, colors: string[], speed: number, life: number) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const s = this.rng.range(0.4, 1) * speed;
      this.parts.push({ x, y: h, z, vx: Math.cos(a) * s * 0.7, vy: this.rng.range(10, 40) + s * 0.3, vz: Math.sin(a) * s * 0.7, life, max: life, color: new THREE.Color(colors[i % colors.length]) });
    }
  }

  update(dt: number, sim: Sim) {
    this.time += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    const p = sim.player;
    // gathering motes before the ring (not before a slash: law 5 in design/content/classes.md)
    if (sim.charge > 0 && sim.attack === 'ring') {
      for (let i = 0; i < 2; i++) {
        const a = this.rng.range(0, Math.PI * 2);
        const r = this.rng.range(24, 46);
        const life = Math.max(0.08, sim.ring.timer);
        this.parts.push({ x: p.x + Math.cos(a) * r, y: this.rng.range(3, 16), z: p.y + Math.sin(a) * r, vx: 0, vy: 0, vz: 0, life, max: life, color: new THREE.Color(i ? '#7fd0ff' : '#d6f6ff'), homing: true });
      }
    }
    for (const q of this.parts) {
      q.life -= dt;
      if (q.homing) {
        const k = Math.min(1, dt / Math.max(dt, q.life + dt));
        q.x += (p.x - q.x) * k;
        q.y += (6 + p.z - q.y) * k;
        q.z += (p.y - q.z) * k;
      } else {
        q.x += q.vx * dt;
        q.y = Math.max(0.5, q.y + q.vy * dt);
        q.z += q.vz * dt;
        q.vx *= 0.92;
        q.vz *= 0.92;
        q.vy -= 120 * dt;
      }
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    if (this.parts.length > MAX_PARTICLES) this.parts.splice(0, this.parts.length - MAX_PARTICLES);
    for (const b of this.bursts) b.age += dt;
    this.bursts = this.bursts.filter((b) => b.age < b.max);
  }

  // ---------- drawing
  private resize(w: number, h: number) {
    if (w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.gl.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
    this.tiltH.uniforms.h.value = HC.tiltBlur / w;
    this.tiltV.uniforms.v.value = HC.tiltBlur / h;
  }

  draw(sim: Sim, out: CanvasRenderingContext2D, ow: number, oh: number) {
    const scale = Math.min(ow / W, oh / H);
    // proto-0.11: fill the window (사용자 2026-11-28 "꽉 차게"); was whole multiples only, which left wide empty borders
    const k = scale;
    const dw = W * k;
    const dh = H * k;
    const ox = Math.floor((ow - dw) / 2);
    const oy = Math.floor((oh - dh) / 2);
    const rw = Math.max(320, Math.round(Math.min(dw, HC.maxRenderW)));
    this.resize(rw, Math.round((rw * H) / W));

    const p = sim.player;
    this.placeCamera(p.x, p.y);
    this.ground.position.set(Math.round(p.x / 128) * 128, 0, Math.round(p.y / 128) * 128);
    const x0 = Math.round(p.x) - DECAL_W / 2;
    const z0 = Math.round(p.y) - DECAL_UP;
    for (const d of [this.floor, this.glow]) d.mesh.position.set(x0 + DECAL_W / 2, d.mesh.position.y, z0 + DECAL_H / 2);
    /** inside the flat view rectangle around the player (what the flat look shows) */
    const inView = (x: number, z: number) => Math.abs(x - p.x) <= W / 2 && Math.abs(z - p.y) <= H / 2;

    this.drawFloor(sim, x0, z0, inView);
    this.drawGlow(sim, x0, z0);
    this.placeLights(sim);
    this.placeCards(sim, inView);
    this.placeGlows(sim);
    this.placeParticles();

    this.composer.render();

    out.imageSmoothingEnabled = true;
    out.fillStyle = '#0b0e18';
    out.fillRect(0, 0, ow, oh);
    out.drawImage(this.glCanvas, ox, oy, dw, dh);
    this.drawScreen(out, ox, oy, dw, dh, p.x, p.y);
    this.placed = { ox, oy, dw, dh };
    return { ox, oy, scale: k, w: dw, h: dh };
  }

  /** where the last drawn image sits in the window (canvas pixels) */
  private placed = { ox: 0, oy: 0, dw: W, dh: H };

  /**
   * proto-0.6: a window point (canvas pixels) to the point of the ground under it. The camera is placed over
   * the player as in draw, and the ray through the point is cut with the ground plane (world y = three z).
   */
  toWorld(sim: Sim, sx: number, sy: number): { x: number; y: number } | null {
    const { ox, oy, dw, dh } = this.placed;
    this.placeCamera(sim.player.x, sim.player.y);
    this.camera.updateMatrixWorld();
    const v = new THREE.Vector3(((sx - ox) / dw) * 2 - 1, -(((sy - oy) / dh) * 2 - 1), 0.5).unproject(this.camera);
    const o = this.camera.position;
    const dir = v.sub(o);
    if (dir.y >= -1e-6) return null;
    const t = -o.y / dir.y;
    return { x: o.x + dir.x * t, y: o.z + dir.z * t };
  }

  private drawFloor(sim: Sim, x0: number, z0: number, inView: (x: number, z: number) => boolean) {
    const { x: f, tex } = this.floor;
    const p = sim.player;
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.clearRect(0, 0, DECAL_W, DECAL_H);
    f.translate(-x0, -z0);
    const shadow = (x: number, z: number, rx: number) => {
      f.fillStyle = 'rgba(18, 22, 48, 0.4)';
      f.beginPath();
      f.ellipse(x, z, rx, rx * 0.55, 0, 0, Math.PI * 2);
      f.fill();
    };
    // snow mounds and decoration shadows (same placement as render.ts drawDecor)
    this.eachDecor(x0, z0, (x, z, kind) => {
      if (!inView(x, z)) return;
      if (kind < 0.22) shadow(x + 3, z, 8);
      else if (kind < 0.45) shadow(x, z, 6);
      else if (kind < 0.8) {
        f.fillStyle = 'rgba(214, 226, 242, 0.35)';
        f.beginPath();
        f.ellipse(x, z, 14 + kind * 10, 7, 0, 0, Math.PI * 2);
        f.fill();
      }
    });
    for (const e of sim.enemies) if (inView(e.x, e.y)) shadow(e.x, e.y, e.elite ? 6 * CFG.elite.scale : 6);
    // proto-0.19: technique runes lie on the floor; their glow is on the glow decal and an upright sprite
    shadow(p.x, p.y, 6 - p.z * 0.08);
    // range indicator: the real hit radius, brighter while light gathers
    const charge = sim.charge;
    f.setLineDash([2, 3]);
    f.lineWidth = 1.2;
    if (sim.attack === 'slash') slashMarker(f, p.x, p.y, p.fx, p.fy, sim.ring.radius, 0.26 + 0.6 * charge, sim.branch, markerOpts(sim));
    else if (sim.attack === 'bolt') boltMarker(f, sim, 0.26 + 0.6 * charge);
    else {
      f.strokeStyle = `rgba(${ringTint(sim.branch).marker}, ${0.22 + 0.55 * charge})`;
      circle(f, p.x, p.y, sim.ring.radius);
      f.stroke();
    }
    if (sim.setting !== 'none' && p.moveCd <= 0 && !p.jump) {
      const { x: lx, y: ly } = sim.landing();
      const shock = sim.setting === 'jump' ? CFG.move.jump.shockwave : CFG.move.teleport.shockwave;
      if (shock) {
        f.setLineDash([1, 3]);
        f.strokeStyle = 'rgba(235, 245, 255, 0.5)';
        circle(f, lx, ly, CFG.move.shockwave.radius);
        f.stroke();
      }
      f.setLineDash([]);
      f.fillStyle = 'rgba(235, 245, 255, 0.5)';
      f.fillRect(lx - 2.5, ly - 0.5, 5, 1);
      f.fillRect(lx - 0.5, ly - 2.5, 1, 5);
    }
    // proto-0.9: where the ready key skills would strike
    keyMarkers(f, sim, 1.2);
    boostMark(f, sim);
    f.setLineDash([]);
    runeBodies(f, sim, this.time, 0);
    thrownAxes(f, sim);
    runeShots(f, sim);
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.drawImage(this.frameMask, 0, 0);
    tex.needsUpdate = true;
  }

  private drawGlow(sim: Sim, x0: number, z0: number) {
    const { x: l, tex } = this.glow;
    const p = sim.player;
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.clearRect(0, 0, DECAL_W, DECAL_H);
    l.translate(-x0, -z0);
    for (const pu of sim.pulses) {
      if (pu.kind === 'slash') {
        slashFloor(l, pu, 1.2);
        slashLight(l, pu);
        continue;
      }
      const k = Math.min(1, pu.age / pu.expand);
      const r = pu.radius * easeOutCubic(k);
      const T = ringTint(pu.branch);
      if (k < 1) {
        const g = l.createRadialGradient(pu.x, pu.y, 0, pu.x, pu.y, r + 6);
        g.addColorStop(0, `rgba(${T.floorIn}, 0.14)`);
        g.addColorStop(0.8, `rgba(${T.floorOut}, 0.22)`);
        g.addColorStop(1, `rgba(${T.floorOut}, 0)`);
        l.fillStyle = g;
        circle(l, pu.x, pu.y, r + 6);
        l.fill();
        const fade = 1 - k * 0.5;
        l.strokeStyle = `rgba(${T.band}, ${0.45 * fade})`;
        l.lineWidth = 9;
        circle(l, pu.x, pu.y, r - 3);
        l.stroke();
        // crisp edge = the real hit front
        l.strokeStyle = `rgba(${T.edge}, ${0.95 * fade})`;
        l.lineWidth = 2;
        circle(l, pu.x, pu.y, r);
        l.stroke();
      } else {
        const a = Math.max(0, 1 - (pu.age - pu.expand) / pu.afterglow);
        l.strokeStyle = `rgba(${T.after}, ${0.32 * a})`;
        l.lineWidth = 4;
        circle(l, pu.x, pu.y, pu.radius - 1);
        l.stroke();
        l.strokeStyle = `rgba(${T.after}, ${0.1 * a})`;
        l.lineWidth = 2;
        circle(l, pu.x, pu.y, pu.radius * 0.6);
        l.stroke();
      }
    }
    // proto-0.9: key skills landing
    for (const c of sim.casts) {
      keyFloor(l, c, 1.2);
      keyLight(l, c);
    }
    for (const b of sim.bolts) boltLight(l, b);
    for (const bu of this.bursts) {
      const a = 1 - bu.age / bu.max;
      if (bu.kind === 'shock') {
        const r = (bu.r ?? 40) * easeOutCubic(Math.min(1, bu.age / (bu.max * 0.6)));
        const g = l.createRadialGradient(bu.x, bu.y, 0, bu.x, bu.y, r + 4);
        g.addColorStop(0, `rgba(200, 240, 255, ${0.25 * a})`);
        g.addColorStop(1, 'rgba(120, 200, 255, 0)');
        l.fillStyle = g;
        circle(l, bu.x, bu.y, r + 4);
        l.fill();
        l.strokeStyle = `rgba(90, 170, 255, ${0.45 * a})`;
        l.lineWidth = 6;
        circle(l, bu.x, bu.y, Math.max(0, r - 2));
        l.stroke();
        l.strokeStyle = `rgba(245, 252, 255, ${0.95 * a})`;
        l.lineWidth = 2;
        circle(l, bu.x, bu.y, r);
        l.stroke();
      } else if (bu.kind === 'burst') {
        burstRing(l, bu.x, bu.y, bu.r ?? 28, bu.age, bu.max, bu.tone);
      } else if (bu.kind === 'zap') {
        zapLine(l, bu.x, bu.y, bu.tx ?? bu.x, bu.ty ?? bu.y, a, bu.x + bu.y);
      } else if (bu.kind === 'levelup') {
        l.strokeStyle = `rgba(255, 220, 120, ${0.8 * a})`;
        l.lineWidth = 2;
        circle(l, bu.x, bu.y, 8 + 30 * (1 - a));
        l.stroke();
      } else if (bu.kind === 'pickup') {
        l.fillStyle = `rgba(140, 255, 120, ${0.7 * a})`;
        circle(l, bu.x, bu.y, 2 + 3 * (1 - a));
        l.fill();
      }
    }
    const charge = sim.charge;
    if (charge > 0 && sim.attack === 'ring') {
      const g = l.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10 + 16 * charge);
      g.addColorStop(0, `rgba(120, 200, 255, ${0.35 * charge})`);
      g.addColorStop(1, 'rgba(120, 200, 255, 0)');
      l.fillStyle = g;
      circle(l, p.x, p.y, 10 + 16 * charge);
      l.fill();
    }
    tex.needsUpdate = true;
  }

  private placeLights(sim: Sim) {
    const p = sim.player;
    const L = HC.ringLight;
    this.ringLight.intensity = 0;
    let newest = null as null | (typeof sim.pulses)[number];
    for (const pu of sim.pulses) if (!newest || pu.age < newest.age) newest = pu;
    if (newest) {
      const k = Math.min(1, newest.age / newest.expand);
      const a = k < 1 ? 1 - 0.5 * k : 0.5 * Math.max(0, 1 - (newest.age - newest.expand) / newest.afterglow);
      // the slash lights the ground where the blade is, in a warmer colour than the ring
      const slash = newest.kind === 'slash';
      const [lx, lz] = slash ? slashCore(newest) : [newest.x, newest.y];
      // proto-0.7: the ring's light takes its element's colour; the axe lights up only when it lands
      this.ringLight.color.setHex(slash ? HC.slashLight.color : newest.branch ? ringTint(newest.branch).hex : L.color);
      this.ringLight.position.set(lx, L.height, lz);
      this.ringLight.distance = newest.radius * L.reach;
      this.ringLight.intensity = slash && !slashLit(newest) ? 0 : L.intensity * a * (slash ? HC.slashLight.scale : 1);
    }
    const C = HC.chargeLight;
    this.chargeLight.position.set(p.x, C.height + p.z, p.y);
    this.chargeLight.distance = C.reach;
    this.chargeLight.intensity = sim.attack === 'ring' ? C.intensity * sim.charge : 0;
    const S = HC.shockLight;
    this.flashLight.intensity = 0;
    for (const bu of this.bursts) {
      if (bu.kind !== 'shock' && bu.kind !== 'fire' && bu.kind !== 'burst') continue;
      const a = 1 - bu.age / bu.max;
      this.flashLight.position.set(bu.x, S.height, bu.y);
      this.flashLight.distance = S.reach;
      this.flashLight.intensity = Math.max(this.flashLight.intensity, S.intensity * a);
    }
  }

  private eachDecor(x0: number, z0: number, fn: (x: number, z: number, kind: number) => void) {
    const cell = 72;
    for (let gy = Math.floor((z0 - 40) / cell); gy <= Math.floor((z0 + DECAL_H + 40) / cell); gy++) {
      for (let gx = Math.floor((x0 - 40) / cell); gx <= Math.floor((x0 + DECAL_W + 40) / cell); gx++) {
        if (hash2(gx, gy, 1) > 0.26) continue;
        fn(gx * cell + hash2(gx, gy, 3) * cell, gy * cell + hash2(gx, gy, 4) * cell, hash2(gx, gy, 2));
      }
    }
  }

  private card(i: number, list: THREE.Mesh[], scene: THREE.Scene): THREE.Mesh {
    let m = list[i];
    if (!m) {
      m = new THREE.Mesh(this.cardGeo);
      m.frustumCulled = false;
      list[i] = m;
      scene.add(m);
    }
    m.visible = true;
    m.quaternion.copy(this.camera.quaternion);
    return m;
  }

  private placeCards(sim: Sim, inView: (x: number, z: number) => boolean) {
    const p = sim.player;
    let n = 0;
    let o = 0;
    const put = (c: HTMLCanvasElement, w: number, h: number, x: number, y: number, z: number, anchorDown = 0) => {
      const m = this.card(n++, this.cards, this.scene);
      m.material = this.litMat(c);
      m.scale.set(w, h, 1);
      m.position.set(x, y - anchorDown, z);
      m.renderOrder = 1e6 + z;
    };
    const putOver = (c: HTMLCanvasElement, w: number, h: number, x: number, y: number, z: number, opacity: number, anchorDown = 0) => {
      const m = this.card(o++, this.overCards, this.overlay);
      m.material = this.flatMat(c, opacity);
      m.scale.set(w, h, 1);
      m.position.set(x, y - anchorDown, z);
      m.renderOrder = 1e6 + z;
    };
    const x0 = Math.round(p.x) - DECAL_W / 2;
    const z0 = Math.round(p.y) - DECAL_UP;
    this.eachDecor(x0, z0, (x, z, kind) => {
      if (!inView(x, z) || (kind >= 0.45 && kind < 0.8)) return;
      const s = kind < 0.22 ? this.sp.pine : kind < 0.45 ? this.sp.rock : this.sp.tuft;
      put(s.img, s.w, s.h, x, 0, z);
    });
    for (const g of sim.gems) {
      if (!inView(g.x, g.y)) continue;
      const bob = 1 + Math.sin(this.time * 5 + g.id);
      put(this.sp.gem.img, this.sp.gem.w, this.sp.gem.h, g.x, bob, g.y);
    }
    const near = sim.ring.radius + 70;
    for (const e of sim.enemies) {
      if (!inView(e.x, e.y)) continue;
      const fr = Math.floor(e.phase * 4) % 2 ? this.sp.enemyB : this.sp.enemyA;
      const flip = e.x > p.x;
      // proto-0.7: frozen, burning or knocked-down enemies are tinted
      const tint = e.flash > 0 ? null : statusTint(e);
      const img = e.flash > 0 ? fr.white : flip ? fr.flip : fr.img;
      // proto-0.19: an elite is drawn bigger
      const k = e.elite ? CFG.elite.scale : 1;
      put(tint ? tinted(img, tint) : img, fr.w * k, fr.h * k, e.x, 0, e.y);
      if (this.readabilityPass && e.flash <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= near) putOver(flip ? fr.flip : fr.img, fr.w * k, fr.h * k, e.x, 0, e.y, 0.6);
    }
    const blink = p.iframe > 0 && Math.floor(this.time * 20) % 2 === 0;
    if (!blink) {
      const s = sim.cls === 'warrior' ? this.sp.warrior : this.sp.player;
      const pc = this.playerCanvas.get(s)!;
      const c = p.fx < 0 ? pc.flip : pc.img;
      put(c, s.w + 2, s.h + 2, p.x, p.z, p.y, 1);
      if (this.readabilityPass) putOver(c, s.w + 2, s.h + 2, p.x, p.z, p.y, 1, 1);
    }
    for (let i = n; i < this.cards.length; i++) this.cards[i].visible = false;
    for (let i = o; i < this.overCards.length; i++) this.overCards[i].visible = false;
  }

  private glowSprite(i: number, tex: THREE.Texture): THREE.Sprite {
    let s = this.glows[i];
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      s.renderOrder = 2e7;
      this.glows[i] = s;
      this.scene.add(s);
    }
    const mat = s.material as THREE.SpriteMaterial;
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    s.visible = true;
    return s;
  }

  private placeGlows(sim: Sim) {
    let n = 0;
    const put = (tex: THREE.Texture, x: number, y: number, z: number, sx: number, sy: number, color: string, alpha: number) => {
      const s = this.glowSprite(n++, tex);
      s.position.set(x, y, z);
      s.scale.set(sx, sy, 1);
      const mat = s.material as THREE.SpriteMaterial;
      mat.color.set(color);
      mat.opacity = alpha;
    };
    for (const pu of sim.pulses) {
      const k = Math.min(1, pu.age / pu.expand);
      if (pu.kind === 'slash') {
        if (!slashLit(pu)) continue;
        const [gx, gz] = slashCore(pu);
        put(this.glowTex, gx, 5, gz, 26, 26, '#fff1d6', 0.8 * (1 - 0.5 * k));
        continue;
      }
      if (k >= 1) continue;
      const r = Math.max(8, pu.radius * easeOutCubic(k) * 0.55);
      put(this.glowTex, pu.x, 4, pu.y, r * 2, r * 2, ringTint(pu.branch).glow, 0.8 * (1 - k));
    }
    for (const bu of this.bursts) {
      const a = 1 - bu.age / bu.max;
      if (bu.kind === 'hit') put(this.crossTex, bu.x, 5, bu.y, 6 + 10 * a, 6 + 10 * a, '#ffffff', a);
      else if (bu.kind === 'fire') put(this.glowTex, bu.x, 6, bu.y, 44, 44, '#ffffff', 0.9 * a);
      else if (bu.kind === 'shock') put(this.glowTex, bu.x, 3, bu.y, 28, 28, '#ffffff', 0.8 * a);
      else if (bu.kind === 'burst') put(this.glowTex, bu.x, 3, bu.y, 22, 22, BURST_TONES[bu.tone ?? 'fire'].glow, 0.8 * a);
      else if (bu.kind === 'teleport') put(this.glowTex, bu.x, 20, bu.y, 3 + 6 * a, 40, '#aaf5ff', 0.8 * a);
    }
    // proto-0.19: each rune's halo and, as it drops, an upright light pillar in its rarity colour
    for (const g of sim.groundRunes) {
      const c = CFG.runes.color[g.rarity];
      const k = 0.5 + 0.5 * Math.sin(this.time * 4 + g.id);
      const r = (g.rarity === 'legend' ? 30 : g.rarity === 'rare' ? 24 : 18) * (0.85 + 0.25 * k);
      put(this.glowTex, g.x, 4, g.y, r, r, c, 0.5 + 0.35 * k);
      const P = runePillar(sim, g);
      if (P) put(this.glowTex, g.x, P.h / 2, g.y, P.w * 2, P.h, c, 0.9 * P.a);
    }
    for (let i = n; i < this.glows.length; i++) this.glows[i].visible = false;
  }

  private placeParticles() {
    const n = Math.min(this.parts.length, MAX_PARTICLES);
    for (let i = 0; i < n; i++) {
      const q = this.parts[i];
      const a = Math.max(0, q.life / q.max);
      this.pointPos[i * 3] = q.x;
      this.pointPos[i * 3 + 1] = q.y;
      this.pointPos[i * 3 + 2] = q.z;
      this.pointCol[i * 3] = q.color.r * a;
      this.pointCol[i * 3 + 1] = q.color.g * a;
      this.pointCol[i * 3 + 2] = q.color.b * a;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  /** screen-space touches shared with the flat look: falling snow, vignette, hurt flash */
  private drawScreen(out: CanvasRenderingContext2D, ox: number, oy: number, dw: number, dh: number, px: number, py: number) {
    const k = dw / W;
    if (this.lastCam) {
      const dx = px - this.lastCam[0];
      const dy = py - this.lastCam[1];
      for (const f of this.flakes) {
        f.x -= dx * f.z * 0.5;
        f.y -= dy * f.z * 0.5;
      }
    }
    this.lastCam = [px, py];
    for (const f of this.flakes) {
      f.y += 0.25 * f.z + 0.05;
      f.x += Math.sin(this.time * 0.8 + f.sway) * 0.15 - 0.1 * f.z;
      f.x = ((f.x % W) + W) % W;
      f.y = ((f.y % H) + H) % H;
      out.fillStyle = `rgba(240, 246, 255, ${0.25 + 0.45 * f.z})`;
      out.fillRect(ox + Math.round(f.x) * k, oy + Math.round(f.y) * k, (f.z > 0.8 ? 2 : 1) * k, k);
    }
    const vig = out.createRadialGradient(ox + dw / 2, oy + dh / 2, dh * 0.35, ox + dw / 2, oy + dh / 2, dw * 0.62);
    vig.addColorStop(0, 'rgba(8, 8, 20, 0)');
    vig.addColorStop(1, 'rgba(8, 8, 20, 0.55)');
    out.fillStyle = vig;
    out.fillRect(ox, oy, dw, dh);
    if (this.hurt > 0) {
      out.fillStyle = `rgba(200, 30, 40, ${this.hurt * 0.5})`;
      out.fillRect(ox, oy, dw, dh);
    }
  }
}
