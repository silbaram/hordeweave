import { easeOutCubic, KeyCast, KeyShape, Sim } from './sim';

/**
 * proto-0.9: drawing of the key skills (design/content/skills.md 고른 것 '키 스킬', systems.json key_skill),
 * shared by the flat and the HD-2D look. All in world pixels on a 2D canvas already translated to the camera.
 * A ready key skill shows its real hit area faintly at the pointer (law 4). A cast is bigger and brighter than
 * the auto attack (law 12) but only at the moment it lands, and nothing stays on the floor afterwards.
 */

/** "r, g, b" of each weapon's key skill light: warm for the warrior, the element's colour for the mage */
const TONE: Record<string, { band: string; edge: string; core: string }> = {
  sword: { band: '255, 170, 90', edge: '255, 246, 225', core: '255, 255, 240' },
  axe: { band: '255, 150, 70', edge: '255, 236, 205', core: '255, 250, 235' },
  spear: { band: '255, 190, 110', edge: '255, 248, 230', core: '255, 255, 245' },
  frost: { band: '90, 190, 245', edge: '235, 252, 255', core: '245, 255, 255' },
  fire: { band: '255, 110, 40', edge: '255, 232, 200', core: '255, 250, 230' },
  lightning: { band: '230, 190, 40', edge: '255, 252, 220', core: '255, 255, 245' },
};
const tone = (c: { weapon: string }) => TONE[c.weapon] ?? TONE.sword;

function path(ctx: CanvasRenderingContext2D, s: KeyShape, upto = 1) {
  ctx.beginPath();
  if (s.kind === 'circle') ctx.arc(s.x, s.y, Math.max(0, s.r * upto), 0, Math.PI * 2);
  else if (s.kind === 'cone') {
    const f = Math.atan2(s.dy, s.dx);
    ctx.moveTo(s.x, s.y);
    ctx.arc(s.x, s.y, Math.max(0, s.r * upto), f - s.half, f + s.half);
    ctx.closePath();
  } else {
    const h = s.width / 2;
    const nx = -s.dy * h;
    const ny = s.dx * h;
    const len = s.len * upto;
    ctx.moveTo(s.x + nx, s.y + ny);
    ctx.lineTo(s.x + s.dx * len + nx, s.y + s.dy * len + ny);
    ctx.lineTo(s.x + s.dx * len - nx, s.y + s.dy * len - ny);
    ctx.lineTo(s.x - nx, s.y - ny);
    ctx.closePath();
  }
}

/** faint outlines of the ready key skills' real hit areas (right mouse: dashes, Q: dots) */
export function keyMarkers(ctx: CanvasRenderingContext2D, sim: Sim, strength = 1) {
  const ks = sim.keySkills;
  if (!ks || !sim.branch) return;
  const T = TONE[sim.branch];
  ctx.lineWidth = 1;
  for (let slot = 0; slot < 2; slot++) {
    if (!sim.keyReady(slot)) continue;
    const s = sim.keyShape(slot);
    if (!s) continue;
    ctx.setLineDash(slot === 0 ? [4, 3] : [1, 3]);
    ctx.strokeStyle = `rgba(${T.edge}, ${0.3 * strength})`;
    path(ctx, s);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/** floor light under the bodies while a cast lands (fills the struck area, then fades fast) */
export function keyFloor(ctx: CanvasRenderingContext2D, c: KeyCast, strength = 1) {
  const T = tone(c);
  const ks = c.skill;
  const k = Math.min(1, c.age / c.dur);
  const fade = 1 - k;
  if (ks.id === 'lightning_bolt' && c.age < ks.delay!) {
    // the warning before the bolt: the circle where it will fall, filling as it nears
    const w = c.age / ks.delay!;
    ctx.fillStyle = `rgba(${T.band}, ${(0.08 + 0.14 * w) * strength})`;
    path(ctx, c.shape);
    ctx.fill();
    ctx.strokeStyle = `rgba(${T.edge}, ${(0.4 + 0.4 * w) * strength})`;
    ctx.lineWidth = 1.5;
    path(ctx, c.shape);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${T.edge}, ${0.6 * strength})`;
    path(ctx, c.shape, w);
    ctx.stroke();
    return;
  }
  if (ks.id === 'axe_quake' && c.age < ks.windup!) return;
  // proto-0.10: the support skill only flashes its counting circle's edge (keyLight), no fill over the crowd
  if (ks.id === 'shout' || ks.id === 'drain') return;
  const line = c.shape.kind === 'line';
  const reach = line ? Math.min(1, c.age / (ks.fly ?? ks.thrust ?? 0.08)) : 1;
  ctx.fillStyle = `rgba(${T.band}, ${0.22 * fade * strength})`;
  path(ctx, c.shape, ks.id === 'axe_throw' && c.age > ks.fly! ? 1 : reach);
  ctx.fill();
}

/** the bright part of a cast: edges, streaks, the flying head, the bolt */
export function keyLight(ctx: CanvasRenderingContext2D, c: KeyCast) {
  const T = tone(c);
  const ks = c.skill;
  const s = c.shape;
  const k = Math.min(1, c.age / c.dur);
  const fade = 1 - k;
  switch (ks.id) {
    case 'shout':
    case 'drain': {
      // proto-0.10 support skills: one bright rim sweeping out to the counting circle (the shout outward from the
      // warrior, the drain inward to the mage), no bright centre over the character and the enemies near it (law 12)
      if (s.kind !== 'circle') return;
      const e = easeOutCubic(Math.min(1, k * 1.6));
      const r = ks.id === 'shout' ? s.r * (0.25 + 0.75 * e) : s.r * (1 - 0.75 * e);
      ctx.strokeStyle = `rgba(${T.band}, ${0.5 * fade})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0, r - 3), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * fade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(0, r), 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    case 'sword_spin': {
      if (s.kind !== 'circle') return;
      // two blades going round, a bright rim that is the real reach
      const turns = ks.spins! * (c.age / c.dur);
      for (const off of [0, Math.PI]) {
        const a = turns * Math.PI * 2 + off;
        ctx.strokeStyle = `rgba(${T.band}, ${0.6 * fade + 0.2})`;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r - 4, a - 0.9, a);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.edge}, 0.95)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, a - 0.5, a);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${T.edge}, ${0.35 * fade})`;
      ctx.lineWidth = 1;
      path(ctx, s);
      ctx.stroke();
      return;
    }
    case 'spear_barrage': {
      if (s.kind !== 'cone') return;
      // a bright thrust line at each stab, spread over the cone
      const n = ks.stabs!;
      const per = c.dur / n;
      const f = Math.atan2(s.dy, s.dx);
      for (let i = 0; i < n; i++) {
        const age = c.age - i * per;
        if (age < 0 || age > per * 1.6) continue;
        const a = f - s.half + ((i * 0.618) % 1) * 2 * s.half;
        const q = 1 - age / (per * 1.6);
        ctx.strokeStyle = `rgba(${T.band}, ${0.6 * q})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * 8, s.y + Math.sin(a) * 8);
        ctx.lineTo(s.x + Math.cos(a) * s.r, s.y + Math.sin(a) * s.r);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * q})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${T.edge}, ${0.4 * fade})`;
      ctx.lineWidth = 1.5;
      path(ctx, s);
      ctx.stroke();
      return;
    }
    case 'sword_pull': {
      if (s.kind !== 'cone') return;
      // the cone's rim sweeps in toward the warrior, the way the enemies are pulled
      const r = s.r * (1 - 0.75 * easeOutCubic(k));
      const f = Math.atan2(s.dy, s.dx);
      ctx.strokeStyle = `rgba(${T.band}, ${0.55 * fade})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, f - s.half, f + s.half);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * fade})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }
    case 'axe_throw':
    case 'frost_lance':
    case 'spear_hook':
    case 'lightning_mark': {
      if (s.kind !== 'line') return;
      // the head out along the line (the axe comes back), a streak behind it
      const go = ks.fly ?? ks.thrust ?? 0.06;
      let at = Math.min(1, c.age / go);
      if (ks.id === 'axe_throw' && c.age > go) at = Math.max(0, 1 - (c.age - go) / go);
      if (ks.id === 'spear_hook' && c.age > go) at = Math.max(0, 1 - (c.age - go) / (c.dur - go));
      const hx = s.x + s.dx * s.len * at;
      const hy = s.y + s.dy * s.len * at;
      ctx.strokeStyle = `rgba(${T.band}, ${0.5 * (ks.id === 'lightning_mark' ? fade : 1)})`;
      ctx.lineWidth = s.width * 0.6;
      ctx.beginPath();
      ctx.moveTo(s.x + s.dx * 6, s.y + s.dy * 6);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${T.edge}, 0.95)`;
      ctx.lineWidth = 2;
      ctx.stroke();
      const g = ctx.createRadialGradient(hx, hy - 2, 0, hx, hy - 2, 12);
      g.addColorStop(0, `rgba(${T.core}, 0.95)`);
      g.addColorStop(1, `rgba(${T.band}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hx, hy - 2, 12, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    case 'lightning_bolt': {
      if (s.kind !== 'circle' || c.age < ks.delay!) return;
      const q = 1 - (c.age - ks.delay!) / (c.dur - ks.delay!);
      // a column of light falling into the circle, then the circle's edge
      const g = ctx.createLinearGradient(0, s.y - 90, 0, s.y);
      g.addColorStop(0, `rgba(${T.band}, 0)`);
      g.addColorStop(1, `rgba(${T.core}, ${0.95 * q})`);
      ctx.fillStyle = g;
      const w = 6 + 10 * q;
      ctx.fillRect(s.x - w / 2, s.y - 90, w, 90);
      ring(ctx, s.x, s.y, s.r, q, T);
      return;
    }
    default: {
      // the bursts in a circle: axe_quake, frost_break, fire_seed, fire_blast
      if (s.kind !== 'circle') return;
      const start = ks.id === 'axe_quake' ? ks.windup! : 0;
      if (c.age < start) {
        // the axe rising before it comes down: a tightening rim
        const w = c.age / start;
        ctx.strokeStyle = `rgba(${T.edge}, ${0.3 + 0.5 * w})`;
        ctx.lineWidth = 1.5;
        path(ctx, s, 0.4 + 0.6 * w);
        ctx.stroke();
        return;
      }
      const q = 1 - (c.age - start) / Math.max(0.01, c.dur - start);
      ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, (1 - q) * 3)), q, T);
      return;
    }
  }
}

/** a fast ring burst: soft band, crisp edge (= the real reach once grown), bright centre */
function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, q: number, T: { band: string; edge: string; core: string }) {
  ctx.strokeStyle = `rgba(${T.band}, ${0.55 * q})`;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r - 4), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * q})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.stroke();
  const g = ctx.createRadialGradient(x, y - 3, 0, x, y - 3, Math.max(10, r * 0.6));
  g.addColorStop(0, `rgba(${T.core}, ${0.85 * q})`);
  g.addColorStop(1, `rgba(${T.band}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - 3, Math.max(10, r * 0.6), 0, Math.PI * 2);
  ctx.fill();
}
