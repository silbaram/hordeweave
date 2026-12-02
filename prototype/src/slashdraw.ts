import { CFG } from './config';
import { bladeAngle, BranchId, BurstTone, chopDirs, easeOutCubic, Enemy, Pulse, Sim, sweepPass } from './sim';

/**
 * Drawing of the auto attacks' shapes, shared by the flat and the HD-2D look. All in world pixels on a 2D
 * canvas already translated to the camera.
 * proto-0.5: the warrior's front slash, in warm colours to keep it apart from the mage's ring.
 * proto-0.7: the branches (design/content/skills.md): sword (the arc swept and back), axe (a short thick
 * line chopped once), spear (a narrow line thrust forward), and the ring's elements (frost, fire,
 * lightning) by colour. Effects stay only at the moment of the hit and on the hit enemies (law 4).
 */

const facing = (pu: Pulse) => Math.atan2(pu.dy, pu.dx);

function arc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), Math.min(a0, a1), Math.max(a0, a1));
}

function sector(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a0: number, a1: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, Math.max(0, r), Math.min(a0, a1), Math.max(a0, a1));
  ctx.closePath();
}

/** a rectangle starting at (x, y) and running `len` along the unit direction (dx, dy), `width` across */
function line(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, len: number, width: number) {
  const h = width / 2;
  const nx = -dy * h;
  const ny = dx * h;
  ctx.beginPath();
  ctx.moveTo(x + nx, y + ny);
  ctx.lineTo(x + dx * len + nx, y + dy * len + ny);
  ctx.lineTo(x + dx * len - nx, y + dy * len - ny);
  ctx.lineTo(x - nx, y - ny);
  ctx.closePath();
}

/** the arc swept so far in the current pass and where the blade is; null between the sword's two passes */
function swept(pu: Pulse): { a0: number; a1: number; blade: number; k: number } | null {
  const sw = sweepPass(pu);
  if (!sw) return null;
  const f = facing(pu);
  const blade = bladeAngle(pu, sw.pass, sw.k);
  return { a0: sw.pass === 0 ? f - pu.half : f + pu.half, a1: blade, blade, k: sw.k };
}

/** floor light under the bodies: the part of the arc (or line) the attack has covered, then a fading outline */
export function slashFloor(ctx: CanvasRenderingContext2D, pu: Pulse, strength = 1) {
  // proto-0.24: sword_ghost's phantom pass and axe_after's eruption are drawn paler
  if (pu.look) strength *= LOOK[pu.look];
  if (pu.branch === 'axe' || pu.branch === 'spear') return lineFloor(ctx, pu, strength);
  if (pu.inner > 0) return waveFloor(ctx, pu, strength);
  const f = facing(pu);
  if (pu.age < pu.expand) {
    const s = swept(pu);
    if (!s) {
      // between the sword's passes: the whole arc stays faintly lit
      ctx.strokeStyle = `rgba(255, 200, 130, ${0.25 * strength})`;
      ctx.lineWidth = 2;
      arc(ctx, pu.x, pu.y, pu.radius - 1, f - pu.half, f + pu.half);
      ctx.stroke();
      return;
    }
    const g = ctx.createRadialGradient(pu.x, pu.y, 0, pu.x, pu.y, pu.radius);
    g.addColorStop(0, `rgba(255, 200, 120, ${0.05 * strength})`);
    g.addColorStop(0.85, `rgba(255, 210, 140, ${0.2 * strength})`);
    g.addColorStop(1, 'rgba(255, 210, 140, 0)');
    ctx.fillStyle = g;
    sector(ctx, pu.x, pu.y, pu.radius, s.a0, s.a1);
    ctx.fill();
  } else {
    const a = Math.max(0, 1 - (pu.age - pu.expand) / pu.afterglow);
    ctx.strokeStyle = `rgba(255, 200, 130, ${0.3 * a * strength})`;
    ctx.lineWidth = 3;
    arc(ctx, pu.x, pu.y, pu.radius - 1, f - pu.half, f + pu.half);
    ctx.stroke();
  }
}

/** axe and spear on the floor: the axe darkens its line while it drops then flashes it; the spear lights the line as it extends */
function lineFloor(ctx: CanvasRenderingContext2D, pu: Pulse, strength: number) {
  const axe = pu.branch === 'axe';
  // proto-0.8 axe_split: every chop line
  const dirs: [number, number][] = axe ? chopDirs(pu) : [[pu.dx, pu.dy]];
  for (const [dx, dy] of dirs) {
    if (pu.age < pu.expand) {
      const k = pu.age / pu.expand;
      ctx.fillStyle = axe ? `rgba(255, 190, 120, ${(0.06 + 0.12 * k) * strength})` : `rgba(255, 215, 150, ${0.22 * strength})`;
      line(ctx, pu.x, pu.y, dx, dy, axe ? pu.len : pu.len * easeOutCubic(k), pu.width);
      ctx.fill();
    } else {
      const a = Math.max(0, 1 - (pu.age - pu.expand) / pu.afterglow);
      if (axe) {
        ctx.fillStyle = `rgba(255, 200, 130, ${0.28 * a * strength})`;
        line(ctx, pu.x, pu.y, dx, dy, pu.len, pu.width);
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(255, 200, 130, ${0.3 * a * strength})`;
      ctx.lineWidth = 2;
      line(ctx, pu.x, pu.y, dx, dy, pu.len, pu.width);
      ctx.stroke();
    }
  }
}

/** proto-0.8 sword_wave: the band just outside the sword's reach, lit as its pass sweeps, then fading */
function waveFloor(ctx: CanvasRenderingContext2D, pu: Pulse, strength: number) {
  const f = facing(pu);
  const mid = (pu.inner + pu.radius) / 2;
  ctx.lineWidth = Math.max(2, pu.radius - pu.inner);
  if (pu.age < pu.expand) {
    const s = swept(pu);
    if (!s) return;
    ctx.strokeStyle = `rgba(255, 215, 150, ${0.22 * strength})`;
    arc(ctx, pu.x, pu.y, mid, s.a0, s.a1);
  } else {
    const a = Math.max(0, 1 - (pu.age - pu.expand) / pu.afterglow);
    ctx.strokeStyle = `rgba(255, 200, 130, ${0.16 * a * strength})`;
    arc(ctx, pu.x, pu.y, mid, f - pu.half, f + pu.half);
  }
  ctx.stroke();
}

/** proto-0.24: how strongly a phantom pass (sword_ghost) and an eruption (axe_after) are drawn */
const LOOK: Record<'ghost' | 'after', number> = { ghost: 0.55, after: 0.75 };

/** light layer while the attack lands: a warm band and the crisp edge of the real hit front */
export function slashLight(ctx: CanvasRenderingContext2D, pu: Pulse) {
  if (pu.look) {
    ctx.save();
    ctx.globalAlpha *= LOOK[pu.look];
    slashLight(ctx, { ...pu, look: undefined });
    ctx.restore();
    return;
  }
  if (pu.branch === 'axe' || pu.branch === 'spear') return lineLight(ctx, pu);
  if (pu.age >= pu.expand) return;
  const s = swept(pu);
  if (!s) return;
  if (pu.inner > 0) {
    // proto-0.8 sword_wave: only the crisp outer edge of the band (the real reach)
    ctx.strokeStyle = `rgba(255, 246, 225, ${0.8 * (1 - 0.4 * s.k)})`;
    ctx.lineWidth = 1.5;
    arc(ctx, pu.x, pu.y, pu.radius, s.a0, s.a1);
    ctx.stroke();
    return;
  }
  const fade = 1 - 0.4 * s.k;
  const back = s.a1 > s.a0 ? Math.max(s.a0, s.a1 - 0.9) : Math.min(s.a0, s.a1 + 0.9);
  ctx.strokeStyle = `rgba(255, 170, 90, ${0.45 * fade})`;
  ctx.lineWidth = 7;
  arc(ctx, pu.x, pu.y, pu.radius - 3, back, s.a1);
  ctx.stroke();
  // crisp edge and blade = the real hit front
  ctx.strokeStyle = `rgba(255, 246, 225, ${0.95 * fade})`;
  ctx.lineWidth = 2;
  arc(ctx, pu.x, pu.y, pu.radius, s.a0, s.a1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pu.x + Math.cos(s.blade) * 8, pu.y + Math.sin(s.blade) * 8);
  ctx.lineTo(pu.x + Math.cos(s.blade) * pu.radius, pu.y + Math.sin(s.blade) * pu.radius);
  ctx.stroke();
}

/** how long the axe's and spear's flash lasts after the hit, seconds */
const LINE_FLASH = 0.12;

function lineLight(ctx: CanvasRenderingContext2D, pu: Pulse) {
  const axe = pu.branch === 'axe';
  if (axe && pu.age < pu.expand) return;
  const after = pu.age - pu.expand;
  if (after > LINE_FLASH) return;
  const a = after <= 0 ? 1 : 1 - after / LINE_FLASH;
  const len = axe ? pu.len : pu.len * easeOutCubic(Math.min(1, pu.age / pu.expand));
  const dirs: [number, number][] = axe ? chopDirs(pu) : [[pu.dx, pu.dy]];
  for (const [dx, dy] of dirs) {
    ctx.fillStyle = `rgba(255, 170, 90, ${0.4 * a})`;
    line(ctx, pu.x, pu.y, dx, dy, len, pu.width + 4);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 246, 225, ${0.95 * a})`;
    ctx.lineWidth = 2;
    line(ctx, pu.x, pu.y, dx, dy, len, pu.width);
    ctx.stroke();
    if (axe) {
      // the crack down the middle of the chop
      ctx.beginPath();
      ctx.moveTo(pu.x + dx * 6, pu.y + dy * 6);
      ctx.lineTo(pu.x + dx * pu.len, pu.y + dy * pu.len);
      ctx.stroke();
    }
  }
}

/** where the bright core of the attack sits right now (for glow sprites and lights) */
export function slashCore(pu: Pulse): [number, number] {
  if (pu.branch === 'axe') return [pu.x + pu.dx * pu.len * 0.55, pu.y + pu.dy * pu.len * 0.55];
  if (pu.branch === 'spear') {
    const t = pu.len * easeOutCubic(Math.min(1, pu.age / pu.expand));
    return [pu.x + pu.dx * t, pu.y + pu.dy * t];
  }
  const s = swept(pu);
  const a1 = s ? s.blade : facing(pu);
  return [pu.x + Math.cos(a1) * pu.radius * 0.6, pu.y + Math.sin(a1) * pu.radius * 0.6];
}

/** is the attack's light up right now (the axe only flashes after its drop) */
export function slashLit(pu: Pulse): boolean {
  if (pu.branch === 'axe') return pu.age >= pu.expand && pu.age < pu.expand + LINE_FLASH;
  if (pu.branch === 'spear') return pu.age < pu.expand + LINE_FLASH;
  return pu.age < pu.expand;
}

/** dashed outline of what the next attack will cover, in front of the warrior (an arc, or the axe's or spear's line) */
export function slashMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fx: number,
  fy: number,
  r: number,
  alpha: number,
  branch: BranchId | null = null,
  opts: { spread?: number; tip?: number } = {},
) {
  ctx.strokeStyle = `rgba(255, 236, 200, ${alpha})`;
  if (branch === 'axe' || branch === 'spear') {
    const B = CFG.branches[branch];
    const len = r * B.lengthScale;
    // proto-0.8: axe_split adds two lines; spear_tip marks the burst at the end of the thrust
    const angles = opts.spread ? [0, opts.spread, -opts.spread] : [0];
    for (const s of angles) {
      const c = Math.cos(s);
      const n = Math.sin(s);
      line(ctx, x, y, fx * c - fy * n, fx * n + fy * c, len, B.width);
      ctx.stroke();
    }
    if (opts.tip) {
      ctx.beginPath();
      ctx.arc(x + fx * len, y + fy * len, opts.tip, 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }
  const half = (CFG.slash.arcDeg * Math.PI) / 360;
  const b = Math.atan2(fy, fx);
  sector(ctx, x, y, r, b - half, b + half);
  ctx.stroke();
}

/** proto-0.7: colours of the mage's ring per element ("r, g, b" strings); the base ring keeps its blue */
export interface RingTint {
  floorIn: string;
  floorOut: string;
  after: string;
  band: string;
  edge: string;
  coreIn: string;
  coreMid: string;
  coreOut: string;
  marker: string;
  /** css colour for glow sprites and hex for lights (HD-2D) */
  glow: string;
  hex: number;
}
const TINTS: Record<'base' | 'frost' | 'fire' | 'lightning', RingTint> = {
  base: { floorIn: '70, 150, 255', floorOut: '80, 170, 255', after: '90, 180, 255', band: '40, 120, 255', edge: '225, 252, 255', coreIn: '230, 250, 255', coreMid: '90, 170, 255', coreOut: '60, 120, 255', marker: '185, 230, 255', glow: '#e6faff', hex: 0x7fc4ff },
  // light colours bloom more than the base blue, so the floor and core stay darker than their edge (readability)
  frost: { floorIn: '70, 175, 235', floorOut: '90, 195, 245', after: '120, 210, 250', band: '50, 160, 230', edge: '235, 252, 255', coreIn: '215, 245, 255', coreMid: '90, 190, 240', coreOut: '50, 150, 220', marker: '200, 240, 255', glow: '#d8f6ff', hex: 0x8fdcff },
  fire: { floorIn: '255, 120, 50', floorOut: '255, 150, 70', after: '255, 150, 80', band: '255, 95, 30', edge: '255, 238, 210', coreIn: '255, 245, 220', coreMid: '255, 160, 80', coreOut: '255, 100, 40', marker: '255, 205, 165', glow: '#fff0dc', hex: 0xff9a50 },
  lightning: { floorIn: '190, 140, 30', floorOut: '210, 165, 45', after: '230, 195, 80', band: '200, 150, 20', edge: '255, 252, 225', coreIn: '255, 245, 200', coreMid: '220, 180, 60', coreOut: '170, 120, 10', marker: '255, 236, 165', glow: '#fff3c8', hex: 0xffd45a },
};
export function ringTint(branch: BranchId | null): RingTint {
  return branch === 'frost' || branch === 'fire' || branch === 'lightning' ? TINTS[branch] : TINTS.base;
}

/** proto-0.7: the tint over an enemy's sprite while frozen, burning (flickering) or knocked down; null if none */
export function statusTint(e: Enemy): string | null {
  if (e.frozen > 0) return 'rgba(180, 236, 255, 0.7)';
  if (e.burn > 0) return Math.floor(e.phase * 12) % 2 ? 'rgba(255, 120, 40, 0.55)' : 'rgba(255, 175, 60, 0.45)';
  // proto-0.25: quake_brand (분쇄의 흔적) blinks gold-orange; charged (대전) blinks electric yellow-cyan
  if (e.quakeBrand && e.quakeBrand > 0) return Math.floor(e.phase * 6) % 2 ? 'rgba(255, 195, 70, 0.65)' : 'rgba(255, 120, 50, 0.45)';
  // proto-0.26 bolt_overload (과전류): marked for the next electric bolt, a quick violet blink
  if (e.overload && e.overload > 0) return Math.floor(e.phase * 10) % 2 ? 'rgba(200, 140, 255, 0.7)' : 'rgba(120, 220, 255, 0.5)';
  if (e.charged && e.charged > 0) return Math.floor(e.phase * 8) % 2 ? 'rgba(255, 240, 90, 0.65)' : 'rgba(170, 235, 255, 0.45)';
  if (e.stun > 0) return 'rgba(236, 236, 246, 0.5)';
  // proto-0.9: the lightning mark (the next ring strikes and pulls it), a slow yellow blink
  if (e.mark > 0) return Math.floor(e.phase * 4) % 2 ? 'rgba(255, 230, 90, 0.6)' : 'rgba(255, 245, 170, 0.4)';
  // proto-0.19: the spin's mark (칼집) blinks red; a cracked enemy (깨진 갑옷) is orange; bleeding dark red; rune-slowed pale blue
  if (e.nick && e.nick > 0) return Math.floor(e.phase * 6) % 2 ? 'rgba(255, 70, 70, 0.6)' : 'rgba(255, 150, 140, 0.4)';
  if (e.armor && e.armor > 0) return 'rgba(255, 150, 60, 0.45)';
  // proto-0.24 sword_wound
  if (e.wound && e.wound > 0) return 'rgba(170, 20, 40, 0.45)';
  if (e.bleed && e.bleed > 0) return 'rgba(170, 20, 40, 0.45)';
  if (e.slowScale && e.slow && e.slow > 0) return 'rgba(150, 190, 255, 0.4)';
  // proto-0.19: an elite has a red cast of its own
  if (e.elite) return 'rgba(255, 70, 60, 0.38)';
  return null;
}

const tintCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
/** a copy of a sprite canvas with a colour laid over its opaque pixels (cached per canvas and colour) */
export function tinted(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  let m = tintCache.get(src);
  if (!m) tintCache.set(src, (m = new Map()));
  let c = m.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const x = c.getContext('2d')!;
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    m.set(color, c);
  }
  return c;
}

/** proto-0.7: the lightning's bolt from the ring's centre to a pulled enemy (a jagged line), alpha 0..1 */
export function zapLine(ctx: CanvasRenderingContext2D, x: number, y: number, tx: number, ty: number, a: number, seed: number) {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  ctx.beginPath();
  ctx.moveTo(x, y);
  const n = 4;
  for (let i = 1; i < n; i++) {
    const j = Math.sin(seed * 7.3 + i * 2.1) * 4;
    ctx.lineTo(x + (dx * i) / n + nx * j, y + (dy * i) / n + ny * j);
  }
  ctx.lineTo(tx, ty);
  ctx.strokeStyle = `rgba(255, 230, 110, ${0.5 * a})`;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 255, 235, ${0.95 * a})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** proto-0.8: band and edge colours of the small bursts per tone ("r, g, b"), and the glow sprite colour (HD-2D) */
export const BURST_TONES: Record<BurstTone, { band: string; edge: string; glow: string }> = {
  fire: { band: '255, 110, 40', edge: '255, 238, 210', glow: '#ffd2a0' },
  warm: { band: '255, 170, 90', edge: '255, 246, 225', glow: '#fff1d6' },
  ice: { band: '90, 190, 245', edge: '235, 252, 255', glow: '#d8f6ff' },
  zap: { band: '220, 180, 40', edge: '255, 252, 225', glow: '#fff3c8' },
};

/** proto-0.7: a fire burst where a burning enemy died: a small fast ring, crisp edge = the real hit radius (proto-0.8: any tone) */
export function burstRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, age: number, max: number, tone: BurstTone = 'fire') {
  const T = BURST_TONES[tone];
  const a = 1 - age / max;
  const rr = r * easeOutCubic(Math.min(1, age / (max * 0.6)));
  ctx.strokeStyle = `rgba(${T.band}, ${0.5 * a})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, rr - 2), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * a})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, rr, 0, Math.PI * 2);
  ctx.stroke();
}

/** proto-0.8: what the warrior's marker shows of the taken shape cells (axe_split's lines, spear_tip's burst) */
export function markerOpts(sim: Sim): { spread?: number; tip?: number } {
  return {
    spread: sim.has('axe_split') ? (CFG.shapes.axe_split.angleDeg * Math.PI) / 180 : 0,
    tip: sim.has('spear_tip') ? CFG.shapes.spear_tip.radius : 0,
  };
}
