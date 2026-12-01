import { Bolt, Sim } from './sim';

/**
 * proto-0.10: drawing of the mage bolts (design/content/skills.md 고른 것 '마법사 기본 공격', systems.json classes
 * bolt_*) and of the support skill while it is on, shared by the flat and the HD-2D look. World pixels on a 2D canvas
 * already translated to the camera. The marker shows where the next bolt would fly and how big its splash or burst is
 * (bolt_marker); a bolt in flight is small (bolt_light); the splash, burst and the lightning line flash through the
 * views' own burst and zap effects, at the moment they hit.
 */

const TONE: Record<string, { band: string; edge: string; core: string }> = {
  frost: { band: '90, 190, 245', edge: '235, 252, 255', core: '245, 255, 255' },
  fire: { band: '255, 110, 40', edge: '255, 232, 200', core: '255, 250, 230' },
  lightning: { band: '230, 190, 40', edge: '255, 252, 220', core: '255, 255, 245' },
  warrior: { band: '255, 170, 90', edge: '255, 246, 225', core: '255, 255, 240' },
  mage: { band: '170, 140, 255', edge: '240, 232, 255', core: '250, 248, 255' },
};

/** where the next bolt would fly (dashes up to its reach) and its splash or burst size at the end (dots) */
export function boltMarker(ctx: CanvasRenderingContext2D, sim: Sim, alpha: number) {
  const g = sim.boltGeom;
  if (!g) return;
  const p = sim.player;
  const T = TONE[g.weapon];
  const ex = p.x + p.fx * g.reach;
  const ey = p.y + p.fy * g.reach;
  // the element's own colour: a near-white line would vanish on the snow
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `rgba(${T.band}, ${Math.min(1, alpha * 1.4)})`;
  if (g.weapon === 'lightning') {
    // the struck line, as wide as it really is
    const nx = -p.fy * g.size;
    const ny = p.fx * g.size;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(p.x + nx, p.y + ny);
    ctx.lineTo(ex + nx, ey + ny);
    ctx.moveTo(p.x - nx, p.y - ny);
    ctx.lineTo(ex - nx, ey - ny);
    ctx.stroke();
  } else {
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p.x + p.fx * 8, p.y + p.fy * 8);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([1, 3]);
    ctx.beginPath();
    ctx.arc(ex, ey, g.burst, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** a bolt in flight: a small bright head with a short streak (the lightning line while it runs out) */
export function boltLight(ctx: CanvasRenderingContext2D, b: Bolt) {
  const T = TONE[b.weapon];
  if (b.weapon === 'lightning') {
    // the line runs out fast, then fades within the afterglow
    const q = b.doneAt < 0 ? 1 : Math.max(0, 1 - (b.age - b.doneAt) / 0.25);
    if (q <= 0) return;
    ctx.strokeStyle = `rgba(${T.band}, ${0.45 * q})`;
    ctx.lineWidth = b.size * 1.4;
    ctx.beginPath();
    ctx.moveTo(b.x + b.dx * 6, b.y + b.dy * 6 - 3);
    ctx.lineTo(b.x + b.dx * b.dist, b.y + b.dy * b.dist - 3);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${T.core}, ${0.9 * q})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return;
  }
  if (b.doneAt >= 0) return;
  // proto-0.14 drain_store: the big bolt is drawn as much bigger as it is
  const big = b.scale ?? 1;
  const hx = b.x + b.dx * b.dist;
  const hy = b.y + b.dy * b.dist - 4;
  const tail = Math.min(b.dist, (b.weapon === 'fire' ? 16 : 22) * big);
  ctx.strokeStyle = `rgba(${T.band}, 0.55)`;
  ctx.lineWidth = b.size * 1.2;
  ctx.beginPath();
  ctx.moveTo(hx - b.dx * tail, hy - b.dy * tail);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  const r = (b.weapon === 'fire' ? 7 : 5) * big;
  const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, r);
  g.addColorStop(0, `rgba(${T.core}, 0.95)`);
  g.addColorStop(1, `rgba(${T.band}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.fill();
}

/** proto-0.10 / proto-0.25: while a Q skill is on, only a small mark around the character (law 12) */
export function boostMark(ctx: CanvasRenderingContext2D, sim: Sim) {
  if (!sim.cls) return;
  const p = sim.player;
  // proto-0.25 iron_counter: steel-cyan shield ring + charging arc around the warrior while guarding
  if (sim.guarding) {
    const left = Math.max(0, sim.boost.until - sim.t);
    const total = sim.keySkills?.[1].duration ?? 3;
    const k = left / total;
    const ch = Math.min(1, sim.boost.charge ?? 0);
    ctx.strokeStyle = `rgba(110, 210, 255, ${0.45 + 0.45 * ch})`;
    ctx.lineWidth = 2 + 1.5 * ch;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 5, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.08, ch));
    ctx.stroke();
    ctx.strokeStyle = `rgba(225, 248, 255, ${0.4 + 0.4 * k})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1, 12, 5.5, 0, 0, Math.PI * 2 * Math.max(0.15, k));
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  // proto-0.25 counter_surge: warm golden ring while the post-counter damage boost lasts
  if (sim.t < sim.counterSurgeUntil) {
    const k = Math.min(1, (sim.counterSurgeUntil - sim.t) / 4);
    const turn = (sim.t * 4) % (Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 220, 120, ${0.4 + 0.4 * k})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1, 11, 5, 0, turn, turn + Math.PI * 2 * Math.max(0.15, k));
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  if (!sim.boosted) return;
  const T = TONE[sim.cls];
  const left = Math.max(0, sim.boost.until - sim.t);
  const total = sim.keySkills?.[1].duration ?? 1;
  const k = Math.min(1, left / total);
  const turn = (sim.t * 3) % (Math.PI * 2);
  ctx.strokeStyle = `rgba(${T.edge}, ${0.35 + 0.35 * k})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 1, 11, 5, 0, turn, turn + Math.PI * 2 * Math.max(0.15, k));
  ctx.stroke();
  ctx.setLineDash([]);
  // proto-0.25 surge_store: a growing orb above the mage (bigger as time charges; bright ring once Q can fire it)
  if (sim.boost.store && !sim.boost.fired) {
    const W = TONE[sim.branch ?? sim.cls] ?? T;
    const frac = Math.min(1, Math.max(0, (sim.t - sim.boost.start) / total));
    const r = 3 + 6.5 * frac;
    const oy = p.y - 22;
    const g = ctx.createRadialGradient(p.x, oy, 0, p.x, oy, r * 1.8);
    g.addColorStop(0, `rgba(${W.core}, 0.95)`);
    g.addColorStop(0.5, `rgba(${W.band}, 0.65)`);
    g.addColorStop(1, `rgba(${W.band}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, oy, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sim.canReleaseStore ? 'rgba(255, 255, 255, 0.9)' : `rgba(${W.edge}, 0.75)`;
    ctx.lineWidth = sim.canReleaseStore ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(p.x, oy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}
