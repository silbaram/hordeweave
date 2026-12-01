import { CFG } from './config';
import { hash2, Rng } from './rng';
import { BurstTone, easeOutCubic, Sim } from './sim';
import { runeBodies, runeLights, runeShots, thrownAxes } from './runedraw';
import { burstRing, markerOpts, ringTint, slashFloor, slashLight, slashMarker, statusTint, tinted, zapLine } from './slashdraw';
import { keyFloor, keyLight, keyMarkers } from './keydraw';
import { boltLight, boltMarker, boostMark } from './boltdraw';
import { buildSprites, Sprite, Sprites } from './sprites';

const W = CFG.view.w;
const H = CFG.view.h;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  /** motes fly toward the player instead of using velocity */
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

function layer(w = W, h = H) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x] as const;
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

/**
 * Draws the game at 640x360 and scales it up with nearest-neighbour.
 * Order follows the brief: ground -> floor light/afterglow (under bodies) -> bodies ->
 * ring edge, sparks (light layer + bloom) -> readability pass (player and near enemies
 * redrawn over the light) -> depth haze, tilt-shift, vignette.
 */
export class Renderer {
  private scene = layer();
  private light = layer();
  private bloom = layer();
  private tilt = layer();
  private ground: CanvasPattern;
  private sp: Sprites;
  private parts: Particle[] = [];
  private bursts: Burst[] = [];
  private flakes: Flake[] = [];
  private rng = new Rng(777);
  private hurt = 0;
  private time = 0;
  private lastCam: [number, number] | null = null;
  /** turn off to compare against the readability pass (debug key) */
  readabilityPass = true;

  constructor() {
    this.sp = buildSprites();
    this.ground = this.makeGround();
    for (let i = 0; i < 70; i++) {
      this.flakes.push({ x: this.rng.range(0, W), y: this.rng.range(0, H), z: this.rng.range(0.3, 1), sway: this.rng.range(0, 6) });
    }
  }

  private makeGround(): CanvasPattern {
    const [c, x] = layer(128, 128);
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
    return this.scene[1].createPattern(c, 'repeat')!;
  }

  /** Turn simulation events into visual bursts and particles. */
  consume(sim: Sim) {
    for (const f of sim.fx) {
      switch (f.kind) {
        case 'fire':
          this.bursts.push({ kind: 'fire', x: f.x, y: f.y, age: 0, max: 0.18 });
          break;
        case 'hit':
          this.bursts.push({ kind: 'hit', x: f.x, y: f.y - 5, age: 0, max: 0.12 });
          this.sparks(f.x, f.y - 5, 2, ['#ffffff', '#bff4ff'], 50, 0.18);
          break;
        case 'kill':
          this.sparks(f.x, f.y - 5, 7, ['#b48cff', '#8ff3ff', '#ffffff'], 80, 0.35);
          break;
        case 'hurt':
          this.hurt = 0.25;
          break;
        case 'pickup':
          this.bursts.push({ kind: 'pickup', x: f.x, y: f.y, age: 0, max: 0.15 });
          break;
        case 'land':
          this.bursts.push({ kind: 'land', x: f.x, y: f.y, age: 0, max: 0.25 });
          this.sparks(f.x, f.y, 6, ['#dfe8f5', '#b9c8dc'], 40, 0.3);
          break;
        case 'levelup':
          this.bursts.push({ kind: 'levelup', x: f.x, y: f.y, age: 0, max: 0.6 });
          break;
        case 'shock':
          this.bursts.push({ kind: 'shock', x: f.x, y: f.y, age: 0, max: 0.22, r: f.r });
          this.sparks(f.x, f.y - 2, 8, ['#ffffff', '#bff4ff', '#dfe8f5'], 70, 0.25);
          break;
        case 'jump':
          this.sparks(f.x, f.y, 5, ['#dfe8f5'], 35, 0.25);
          break;
        // proto-0.7: a fire burst and a lightning bolt
        case 'burst':
          this.bursts.push({ kind: 'burst', x: f.x, y: f.y, age: 0, max: 0.2, r: f.r, tone: f.tone });
          this.sparks(f.x, f.y - 2, 5, ['#ffd9a0', '#ff9a50', '#ffffff'], 60, 0.25);
          break;
        case 'zap':
          this.bursts.push({ kind: 'zap', x: f.x, y: f.y, age: 0, max: 0.14, tx: f.tx, ty: f.ty });
          break;
        case 'teleport':
          this.bursts.push({ kind: 'teleport', x: f.x, y: f.y, age: 0, max: 0.3 });
          this.bursts.push({ kind: 'teleport', x: f.tx, y: f.ty, age: 0, max: 0.3 });
          this.sparks(f.tx, f.ty - 8, 8, ['#8ff3ff', '#ffffff'], 60, 0.3);
          break;
      }
    }
    sim.fx.length = 0;
  }

  private sparks(x: number, y: number, n: number, colors: string[], speed: number, life: number) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const s = this.rng.range(0.4, 1) * speed;
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 10, life, max: life, color: colors[i % colors.length], size: this.rng.next() < 0.3 ? 2 : 1 });
    }
  }

  /** Advance visuals by one simulation step (frozen while the game is paused). */
  update(dt: number, sim: Sim) {
    this.time += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    const p = sim.player;
    // light gathering: motes fly into the caster before the ring fires (not before a slash: law 5)
    if (sim.charge > 0 && sim.attack === 'ring') {
      for (let i = 0; i < 2; i++) {
        const a = this.rng.range(0, Math.PI * 2);
        const r = this.rng.range(24, 46);
        const life = Math.max(0.08, sim.ring.timer);
        this.parts.push({ x: p.x + Math.cos(a) * r, y: p.y - 6 + Math.sin(a) * r * 0.8, vx: 0, vy: 0, life, max: life, color: i ? '#7fd0ff' : '#d6f6ff', size: 1, homing: true });
      }
    }
    for (const q of this.parts) {
      q.life -= dt;
      if (q.homing) {
        const k = Math.min(1, dt / Math.max(dt, q.life + dt));
        q.x += (p.x - q.x) * k;
        q.y += (p.y - 6 - q.y) * k;
      } else {
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vx *= 0.92;
        q.vy = q.vy * 0.92 + 40 * dt;
      }
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const b of this.bursts) b.age += dt;
    this.bursts = this.bursts.filter((b) => b.age < b.max);
  }

  private drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, opts: { flip?: boolean; white?: boolean; outline?: boolean; tint?: string | null; scale?: number } = {}) {
    // proto-0.19: an elite is drawn bigger (anchored at its feet)
    const k = opts.scale ?? 1;
    const dx = Math.round(x - (s.w * k) / 2);
    const dy = Math.round(y - s.h * k + 1);
    if (opts.outline) ctx.drawImage(s.outline, dx - 1, dy - 1);
    const img = opts.white ? s.white : opts.flip ? s.flip : s.img;
    // proto-0.7: frozen, burning or knocked-down enemies are tinted
    ctx.drawImage(opts.tint && !opts.white ? tinted(img, opts.tint) : img, dx, dy, Math.round(s.w * k), Math.round(s.h * k));
  }

  private shadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number) {
    ctx.fillStyle = 'rgba(18, 22, 48, 0.35)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), rx, rx * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawDecor(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    const cell = 72;
    const gx0 = Math.floor((cx - 40) / cell);
    const gy0 = Math.floor((cy - 40) / cell);
    const gx1 = Math.floor((cx + W + 40) / cell);
    const gy1 = Math.floor((cy + H + 40) / cell);
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const h = hash2(gx, gy, 1);
        if (h > 0.26) continue;
        const x = gx * cell + hash2(gx, gy, 3) * cell;
        const y = gy * cell + hash2(gx, gy, 4) * cell;
        const kind = hash2(gx, gy, 2);
        if (kind < 0.22) {
          this.shadow(ctx, x + 3, y, 8);
          this.drawSprite(ctx, this.sp.pine, x, y);
        } else if (kind < 0.45) {
          this.shadow(ctx, x, y, 6);
          this.drawSprite(ctx, this.sp.rock, x, y);
        } else if (kind < 0.8) {
          ctx.fillStyle = 'rgba(214, 226, 242, 0.35)';
          ctx.beginPath();
          ctx.ellipse(Math.round(x), Math.round(y), 14 + kind * 10, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(90, 104, 140, 0.25)';
          ctx.fillRect(Math.round(x - 10), Math.round(y + 4), 20, 1);
        } else {
          this.drawSprite(ctx, this.sp.tuft, x, y);
        }
      }
    }
  }

  draw(sim: Sim, out: CanvasRenderingContext2D, ow: number, oh: number) {
    const [scene, s] = this.scene;
    const [light, l] = this.light;
    const [bloom, b] = this.bloom;
    const [tilt, tc] = this.tilt;
    const p = sim.player;
    const cx = Math.round(p.x - W / 2);
    const cy = Math.round(p.y - H / 2);
    const charge = sim.charge;

    // ---- ground
    s.globalCompositeOperation = 'source-over';
    s.globalAlpha = 1;
    s.save();
    s.translate(-cx, -cy);
    s.fillStyle = this.ground;
    s.fillRect(cx, cy, W, H);
    this.drawDecor(s, cx, cy);

    // ---- floor light and afterglow, under the bodies
    s.globalCompositeOperation = 'lighter';
    for (const pu of sim.pulses) {
      if (pu.kind === 'slash') {
        slashFloor(s, pu);
        continue;
      }
      const k = Math.min(1, pu.age / pu.expand);
      const r = pu.radius * easeOutCubic(k);
      const T = ringTint(pu.branch);
      if (k < 1) {
        const g = s.createRadialGradient(pu.x, pu.y, 0, pu.x, pu.y, r + 6);
        g.addColorStop(0, `rgba(${T.floorIn}, 0.10)`);
        g.addColorStop(0.8, `rgba(${T.floorOut}, 0.16)`);
        g.addColorStop(1, `rgba(${T.floorOut}, 0)`);
        s.fillStyle = g;
        circle(s, pu.x, pu.y, r + 6);
        s.fill();
      } else {
        const a = Math.max(0, 1 - (pu.age - pu.expand) / pu.afterglow);
        s.strokeStyle = `rgba(${T.after}, ${0.3 * a})`;
        s.lineWidth = 4;
        circle(s, pu.x, pu.y, pu.radius - 1);
        s.stroke();
        s.strokeStyle = `rgba(${T.after}, ${0.1 * a})`;
        s.lineWidth = 2;
        circle(s, pu.x, pu.y, pu.radius * 0.6);
        s.stroke();
      }
    }
    // proto-0.9: key skills landing
    for (const c of sim.casts) keyFloor(s, c);
    for (const bu of this.bursts) {
      if (bu.kind !== 'shock') continue;
      // floor flash under the shockwave
      const a = 1 - bu.age / bu.max;
      const r = (bu.r ?? 40) * easeOutCubic(Math.min(1, bu.age / (bu.max * 0.6)));
      const g = s.createRadialGradient(bu.x, bu.y, 0, bu.x, bu.y, r + 4);
      g.addColorStop(0, `rgba(200, 240, 255, ${0.25 * a})`);
      g.addColorStop(1, 'rgba(120, 200, 255, 0)');
      s.fillStyle = g;
      circle(s, bu.x, bu.y, r + 4);
      s.fill();
    }
    if (charge > 0 && sim.attack === 'ring') {
      const g = s.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10 + 16 * charge);
      g.addColorStop(0, `rgba(120, 200, 255, ${0.35 * charge})`);
      g.addColorStop(1, 'rgba(120, 200, 255, 0)');
      s.fillStyle = g;
      circle(s, p.x, p.y, 10 + 16 * charge);
      s.fill();
    }
    s.globalCompositeOperation = 'source-over';

    // ---- range indicator: the real hit area, brighter while light gathers (slash: just before it sweeps)
    s.setLineDash([2, 3]);
    s.lineWidth = 1;
    if (sim.attack === 'slash') {
      slashMarker(s, Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, p.fx, p.fy, sim.ring.radius, 0.2 + 0.55 * charge, sim.branch, markerOpts(sim));
    } else if (sim.attack === 'bolt') {
      // proto-0.10: where the next bolt flies and how big its splash or burst is
      boltMarker(s, sim, 0.2 + 0.55 * charge);
    } else {
      s.strokeStyle = `rgba(${ringTint(sim.branch).marker}, ${0.16 + 0.5 * charge})`;
      circle(s, Math.round(p.x) + 0.5, Math.round(p.y) + 0.5, sim.ring.radius);
      s.stroke();
    }
    // landing marker: where the special move would arrive and how wide its shockwave is
    if (sim.setting !== 'none' && p.moveCd <= 0 && !p.jump) {
      const land = sim.landing();
      const lx = Math.round(land.x) + 0.5;
      const ly = Math.round(land.y) + 0.5;
      const shock = sim.setting === 'jump' ? CFG.move.jump.shockwave : CFG.move.teleport.shockwave;
      if (shock) {
        s.setLineDash([1, 3]);
        s.strokeStyle = 'rgba(235, 245, 255, 0.45)';
        circle(s, lx, ly, CFG.move.shockwave.radius);
        s.stroke();
        s.setLineDash([]);
      }
      s.fillStyle = 'rgba(235, 245, 255, 0.45)';
      s.fillRect(Math.round(lx - 2), Math.round(ly), 5, 1);
      s.fillRect(Math.round(lx), Math.round(ly - 2), 1, 5);
    }
    // proto-0.9: where the ready key skills would strike
    keyMarkers(s, sim);
    boostMark(s, sim);
    s.setLineDash([]);

    // ---- gems
    for (const g of sim.gems) {
      const bob = Math.sin(this.time * 5 + g.id) * 1;
      this.drawSprite(s, this.sp.gem, g.x, g.y + bob);
    }
    // proto-0.19: technique runes on the ground
    runeBodies(s, sim, this.time);
    thrownAxes(s, sim);
    runeShots(s, sim);

    // ---- bodies, y-sorted
    const bodies: { y: number; draw: () => void }[] = [];
    const blink = p.iframe > 0 && Math.floor(this.time * 20) % 2 === 0;
    for (const e of sim.enemies) {
      if (e.x < cx - 20 || e.x > cx + W + 20 || e.y < cy - 20 || e.y > cy + H + 30) continue;
      bodies.push({
        y: e.y,
        draw: () => {
          this.shadow(s, e.x, e.y, e.elite ? 6 * CFG.elite.scale : 6);
          const frame = Math.floor(e.phase * 4) % 2 ? this.sp.enemyB : this.sp.enemyA;
          this.drawSprite(s, frame, e.x, e.y, { white: e.flash > 0, flip: e.x > p.x, tint: statusTint(e), scale: e.elite ? CFG.elite.scale : 1 });
        },
      });
    }
    bodies.push({
      y: p.y,
      draw: () => {
        this.shadow(s, p.x, p.y, 6 - p.z * 0.08);
        if (!blink) this.drawSprite(s, sim.cls === 'warrior' ? this.sp.warrior : this.sp.player, p.x, p.y - p.z, { flip: p.fx < 0, outline: true });
      },
    });
    bodies.sort((a, bb) => a.y - bb.y);
    for (const body of bodies) body.draw();
    s.restore();

    // ---- light layer: ring edge, bright core, sparks
    l.globalCompositeOperation = 'source-over';
    l.clearRect(0, 0, W, H);
    l.save();
    l.translate(-cx, -cy);
    l.globalCompositeOperation = 'lighter';
    for (const pu of sim.pulses) {
      if (pu.kind === 'slash') {
        slashLight(l, pu);
        continue;
      }
      const k = Math.min(1, pu.age / pu.expand);
      if (k >= 1) continue;
      const r = pu.radius * easeOutCubic(k);
      const fade = 1 - k * 0.5;
      const T = ringTint(pu.branch);
      // bright centre that fades as the ring leaves it
      const g = l.createRadialGradient(pu.x, pu.y - 4, 0, pu.x, pu.y - 4, Math.max(8, r * 0.55));
      g.addColorStop(0, `rgba(${T.coreIn}, ${0.8 * (1 - k)})`);
      g.addColorStop(0.4, `rgba(${T.coreMid}, ${0.35 * (1 - k)})`);
      g.addColorStop(1, `rgba(${T.coreOut}, 0)`);
      l.fillStyle = g;
      circle(l, pu.x, pu.y - 4, Math.max(8, r * 0.55));
      l.fill();
      // soft outer band
      l.strokeStyle = `rgba(${T.band}, ${0.45 * fade})`;
      l.lineWidth = 9;
      circle(l, pu.x, pu.y, r - 3);
      l.stroke();
      // crisp edge = the real hit front
      l.strokeStyle = `rgba(${T.edge}, ${0.95 * fade})`;
      l.lineWidth = 2;
      circle(l, pu.x, pu.y, r);
      l.stroke();
    }
    for (const c of sim.casts) keyLight(l, c);
    // proto-0.19: the runes' glow and drop pillars
    runeLights(l, sim, this.time);
    for (const b of sim.bolts) boltLight(l, b);
    for (const bu of this.bursts) {
      const a = 1 - bu.age / bu.max;
      if (bu.kind === 'hit') {
        const len = 3 + 5 * a;
        l.fillStyle = `rgba(255, 255, 255, ${a})`;
        l.fillRect(Math.round(bu.x - len), Math.round(bu.y), Math.round(len * 2), 1);
        l.fillRect(Math.round(bu.x), Math.round(bu.y - len), 1, Math.round(len * 2));
        l.fillStyle = `rgba(150, 230, 255, ${0.6 * a})`;
        circle(l, bu.x, bu.y, 3 * a + 1);
        l.fill();
      } else if (bu.kind === 'fire') {
        const g = l.createRadialGradient(bu.x, bu.y - 6, 0, bu.x, bu.y - 6, 22);
        g.addColorStop(0, `rgba(255, 255, 255, ${0.9 * a})`);
        g.addColorStop(1, 'rgba(120, 200, 255, 0)');
        l.fillStyle = g;
        circle(l, bu.x, bu.y - 6, 22);
        l.fill();
      } else if (bu.kind === 'teleport') {
        const g = l.createLinearGradient(0, bu.y - 40, 0, bu.y);
        g.addColorStop(0, 'rgba(140, 240, 255, 0)');
        g.addColorStop(1, `rgba(170, 245, 255, ${0.8 * a})`);
        l.fillStyle = g;
        const w = 3 + 6 * a;
        l.fillRect(Math.round(bu.x - w / 2), Math.round(bu.y - 40), Math.round(w), 40);
      } else if (bu.kind === 'shock') {
        // small, fast ring: crisp white edge = the real hit radius, soft band behind it
        const r = (bu.r ?? 40) * easeOutCubic(Math.min(1, bu.age / (bu.max * 0.6)));
        l.strokeStyle = `rgba(90, 170, 255, ${0.45 * a})`;
        l.lineWidth = 6;
        circle(l, bu.x, bu.y, Math.max(0, r - 2));
        l.stroke();
        l.strokeStyle = `rgba(245, 252, 255, ${0.95 * a})`;
        l.lineWidth = 2;
        circle(l, bu.x, bu.y, r);
        l.stroke();
        const g = l.createRadialGradient(bu.x, bu.y - 3, 0, bu.x, bu.y - 3, 14);
        g.addColorStop(0, `rgba(255, 255, 255, ${0.8 * a})`);
        g.addColorStop(1, 'rgba(140, 210, 255, 0)');
        l.fillStyle = g;
        circle(l, bu.x, bu.y - 3, 14);
        l.fill();
      } else if (bu.kind === 'burst') {
        burstRing(l, bu.x, bu.y, bu.r ?? 28, bu.age, bu.max, bu.tone);
      } else if (bu.kind === 'zap') {
        zapLine(l, bu.x, bu.y - 3, bu.tx ?? bu.x, (bu.ty ?? bu.y) - 4, a, bu.x + bu.y);
      } else if (bu.kind === 'pickup') {
        l.fillStyle = `rgba(140, 255, 120, ${0.7 * a})`;
        circle(l, bu.x, bu.y - 2, 2 + 3 * (1 - a));
        l.fill();
      } else if (bu.kind === 'levelup') {
        l.strokeStyle = `rgba(255, 220, 120, ${0.8 * a})`;
        l.lineWidth = 2;
        circle(l, bu.x, bu.y - 8, 8 + 30 * (1 - a));
        l.stroke();
      }
    }
    for (const q of this.parts) {
      l.globalAlpha = Math.max(0, q.life / q.max);
      l.fillStyle = q.color;
      l.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
    }
    l.globalAlpha = 1;
    l.restore();

    s.globalCompositeOperation = 'lighter';
    s.drawImage(light, 0, 0);
    b.clearRect(0, 0, W, H);
    b.filter = 'blur(5px)';
    b.drawImage(light, 0, 0);
    b.filter = 'none';
    s.globalAlpha = 0.9;
    s.drawImage(bloom, 0, 0);
    s.globalAlpha = 1;
    s.globalCompositeOperation = 'source-over';

    // ---- readability pass: the player and nearby enemies stay legible over the light
    if (this.readabilityPass) {
      s.save();
      s.translate(-cx, -cy);
      const near = sim.ring.radius + 70;
      s.globalAlpha = 0.6;
      for (const e of sim.enemies) {
        if (e.flash > 0) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) > near) continue;
        const frame = Math.floor(e.phase * 4) % 2 ? this.sp.enemyB : this.sp.enemyA;
        this.drawSprite(s, frame, e.x, e.y, { flip: e.x > p.x, tint: statusTint(e), scale: e.elite ? CFG.elite.scale : 1 });
      }
      s.globalAlpha = 1;
      if (!blink) this.drawSprite(s, sim.cls === 'warrior' ? this.sp.warrior : this.sp.player, p.x, p.y - p.z, { flip: p.fx < 0, outline: true });
      s.restore();
    }

    // ---- falling snow (screen space, parallax with the camera)
    if (this.lastCam) {
      const dx = cx - this.lastCam[0];
      const dy = cy - this.lastCam[1];
      for (const f of this.flakes) {
        f.x -= dx * f.z * 0.5;
        f.y -= dy * f.z * 0.5;
      }
    }
    this.lastCam = [cx, cy];
    for (const f of this.flakes) {
      f.y += 0.25 * f.z + 0.05;
      f.x += Math.sin(this.time * 0.8 + f.sway) * 0.15 - 0.1 * f.z;
      f.x = ((f.x % W) + W) % W;
      f.y = ((f.y % H) + H) % H;
      s.fillStyle = `rgba(240, 246, 255, ${0.25 + 0.45 * f.z})`;
      s.fillRect(Math.round(f.x), Math.round(f.y), f.z > 0.8 ? 2 : 1, 1);
    }

    // ---- depth haze (far = top), tilt-shift blur, vignette
    const haze = s.createLinearGradient(0, 0, 0, H);
    haze.addColorStop(0, 'rgba(26, 34, 70, 0.42)');
    haze.addColorStop(0.35, 'rgba(26, 34, 70, 0)');
    haze.addColorStop(0.85, 'rgba(20, 20, 40, 0)');
    haze.addColorStop(1, 'rgba(20, 20, 40, 0.3)');
    s.fillStyle = haze;
    s.fillRect(0, 0, W, H);

    tc.globalCompositeOperation = 'source-over';
    tc.clearRect(0, 0, W, H);
    tc.filter = 'blur(1.6px)';
    tc.drawImage(scene, 0, 0);
    tc.filter = 'none';
    tc.globalCompositeOperation = 'destination-in';
    const mask = tc.createLinearGradient(0, 0, 0, H);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.22, 'rgba(0,0,0,0)');
    mask.addColorStop(0.8, 'rgba(0,0,0,0)');
    mask.addColorStop(1, 'rgba(0,0,0,1)');
    tc.fillStyle = mask;
    tc.fillRect(0, 0, W, H);
    s.drawImage(tilt, 0, 0);

    const vig = s.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, 'rgba(8, 8, 20, 0)');
    vig.addColorStop(1, 'rgba(8, 8, 20, 0.55)');
    s.fillStyle = vig;
    s.fillRect(0, 0, W, H);
    if (this.hurt > 0) {
      s.fillStyle = `rgba(200, 30, 40, ${this.hurt * 0.5})`;
      s.fillRect(0, 0, W, H);
    }

    // ---- scale to the window
    const scale = Math.min(ow / W, oh / H);
    // proto-0.11: fill the window (사용자 2026-11-28 "꽉 차게"); was whole multiples only, which left wide empty borders
    const k = scale;
    const dw = W * k;
    const dh = H * k;
    const ox = Math.floor((ow - dw) / 2);
    const oy = Math.floor((oh - dh) / 2);
    out.imageSmoothingEnabled = false;
    out.fillStyle = '#0b0e18';
    out.fillRect(0, 0, ow, oh);
    out.drawImage(scene, ox, oy, dw, dh);
    this.placed = { ox, oy, k };
    return { ox, oy, scale: k, w: dw, h: dh };
  }

  /** where the last drawn image sits in the window (canvas pixels) */
  private placed = { ox: 0, oy: 0, k: 1 };

  /** proto-0.6: a window point (canvas pixels) to the world point under it, with the view centred on the player */
  toWorld(sim: Sim, sx: number, sy: number): { x: number; y: number } {
    const { ox, oy, k } = this.placed;
    const p = sim.player;
    return { x: Math.round(p.x - W / 2) + (sx - ox) / k, y: Math.round(p.y - H / 2) + (sy - oy) / k };
  }
}
