import { easeOutCubic, KeyCast, KeyShape, Sim } from './sim';

/**
 * proto-0.9: drawing of the key skills (design/content/skills.md 고른 것 '키 스킬', systems.json key_skill),
 * shared by the flat and the HD-2D look. All in world pixels on a 2D canvas already translated to the camera.
 * A ready key skill shows its real hit area faintly at the pointer (law 4). A cast is bigger and brighter than
 * the auto attack (law 12) but only at the moment it lands, and nothing stays on the floor afterwards.
 * proto-0.13: the change and end cells (고른 것 '바꾸는 칸') draw in the same key skill's colour; what a cell adds to
 * the struck area is outlined faintly with the marker too (Sim.keyExtras).
 */

/** "r, g, b" of each weapon's key skill light: warm for the warrior, the element's colour for the mage, steel-cyan for iron_counter, violet for arcane_surge */
const TONE: Record<string, { band: string; edge: string; core: string }> = {
  sword: { band: '255, 170, 90', edge: '255, 246, 225', core: '255, 255, 240' },
  axe: { band: '255, 150, 70', edge: '255, 236, 205', core: '255, 250, 235' },
  spear: { band: '255, 190, 110', edge: '255, 248, 230', core: '255, 255, 245' },
  frost: { band: '90, 190, 245', edge: '235, 252, 255', core: '245, 255, 255' },
  fire: { band: '255, 110, 40', edge: '255, 232, 200', core: '255, 250, 230' },
  lightning: { band: '230, 190, 40', edge: '255, 252, 220', core: '255, 255, 245' },
  iron_counter: { band: '110, 205, 255', edge: '225, 248, 255', core: '245, 253, 255' },
  arcane_surge: { band: '175, 130, 255', edge: '240, 230, 255', core: '252, 248, 255' },
};
const tone = (c: { weapon: string; skill?: { id: string } }) => (c.skill?.id && TONE[c.skill.id]) || TONE[c.weapon] || TONE.sword;
type Tone = { band: string; edge: string; core: string };

function linePath(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, len: number, width: number) {
  const h = width / 2;
  const nx = -dy * h;
  const ny = dx * h;
  ctx.moveTo(x + nx, y + ny);
  ctx.lineTo(x + dx * len + nx, y + dy * len + ny);
  ctx.lineTo(x + dx * len - nx, y + dy * len - ny);
  ctx.lineTo(x - nx, y - ny);
  ctx.closePath();
}

function path(ctx: CanvasRenderingContext2D, s: KeyShape, upto = 1) {
  ctx.beginPath();
  if (s.kind === 'circle') ctx.arc(s.x, s.y, Math.max(0, s.r * upto), 0, Math.PI * 2);
  else if (s.kind === 'ring') {
    // proto-0.13 blast_ring: the outer edge, then the inner edge the other way round (the middle stays empty)
    ctx.arc(s.x, s.y, Math.max(0, s.r * upto), 0, Math.PI * 2);
    ctx.moveTo(s.x + s.inner, s.y);
    ctx.arc(s.x, s.y, s.inner, 0, Math.PI * 2, true);
  } else if (s.kind === 'pin') {
    // proto-0.13 barrage_point: the thin line and the small circle at its end
    const vx = s.tx - s.x;
    const vy = s.ty - s.y;
    const l = Math.hypot(vx, vy) || 1;
    linePath(ctx, s.x, s.y, vx / l, vy / l, l * upto, s.width);
    ctx.moveTo(s.tx + s.r, s.ty);
    ctx.arc(s.tx, s.ty, s.r, 0, Math.PI * 2);
  } else if (s.kind === 'cone') {
    const f = Math.atan2(s.dy, s.dx);
    ctx.moveTo(s.x, s.y);
    ctx.arc(s.x, s.y, Math.max(0, s.r * upto), f - s.half, f + s.half);
    ctx.closePath();
  } else linePath(ctx, s.x, s.y, s.dx, s.dy, s.len * upto, s.width);
}

/** faint outlines of the ready key skills' real hit areas (right mouse: dashes, Q: dots), and (proto-0.13) what their cells add */
export function keyMarkers(ctx: CanvasRenderingContext2D, sim: Sim, strength = 1) {
  const ks = sim.keySkills;
  if (!ks || !sim.branch) return;
  ctx.lineWidth = 1;
  for (let slot = 0; slot < 2; slot++) {
    // proto-0.25 iron_counter: also show the ending burst area while guarding (especially for 집중 방출 aim)
    const show = sim.keyReady(slot) || (slot === 1 && sim.guarding);
    if (!show) continue;
    const s = sim.keyShape(slot);
    if (!s) continue;
    const T = TONE[ks[slot].id] ?? TONE[sim.branch];
    const boostAlpha = slot === 1 && sim.guarding ? 1.4 : 1;
    ctx.setLineDash(slot === 0 ? [4, 3] : [2, 3]);
    ctx.strokeStyle = `rgba(${T.edge}, ${Math.min(0.75, 0.3 * strength * boostAlpha)})`;
    path(ctx, s);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${T.edge}, ${Math.min(0.5, 0.18 * strength * boostAlpha)})`;
    for (const x of sim.keyExtras(slot)) {
      path(ctx, x);
      ctx.stroke();
    }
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
  // proto-0.25: opening guard / surge flashes use only keyLight; iron_counter's ending burst fills its strike shape briefly
  if (ks.id === 'arcane_surge' || (ks.id === 'iron_counter' && !c.burst)) return;
  const line = c.shape.kind === 'line';
  const reach = line ? Math.min(1, c.age / (ks.fly ?? ks.thrust ?? 0.08)) : 1;
  ctx.fillStyle = `rgba(${T.band}, ${0.22 * fade * strength})`;
  path(ctx, c.shape, ks.id === 'axe_throw' && c.age > ks.fly! ? 1 : reach);
  ctx.fill();
  // proto-0.13: the back cone of barrage_frontback, and the cracks of quake_crack once the second quake lands
  for (const x of c.extras) {
    const crack = ks.id === 'axe_quake' && x.kind === 'line';
    // proto-0.14 break_band: the wide band that freezes, fainter than the path
    const band = ks.id === 'frost_break' && x.kind === 'line';
    if (!(ks.id === 'spear_barrage' && x.kind === 'cone') && !(crack && c.age >= c.t2) && !band) continue;
    if (band) ctx.fillStyle = `rgba(${T.band}, ${0.14 * fade * strength})`;
    path(ctx, x);
    ctx.fill();
  }
}

/** the bright part of a cast: edges, streaks, the flying head, the bolt */
export function keyLight(ctx: CanvasRenderingContext2D, c: KeyCast) {
  const T = tone(c);
  const ks = c.skill;
  const s = c.shape;
  const k = Math.min(1, c.age / c.dur);
  const fade = 1 - k;
  const has = (id: string) => c.cells.includes(id);
  switch (ks.id) {
    case 'iron_counter': {
      // proto-0.25 iron_counter: opening cast snaps a steel shield rim inward; ending burst flashes wave / double wave / beam
      if (!c.burst) {
        const e = easeOutCubic(Math.min(1, k * 2));
        rim(ctx, s.x, s.y, 34 - 20 * e, fade, T);
        return;
      }
      const ch = 0.55 + 0.45 * (c.charge ?? 0);
      if (s.kind === 'line') {
        const grow = easeOutCubic(Math.min(1, c.age / 0.1));
        ctx.strokeStyle = `rgba(${T.band}, ${0.65 * fade * ch})`;
        ctx.lineWidth = s.width * 0.75;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + s.dx * s.len * grow, s.y + s.dy * s.len * grow);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.core}, ${0.95 * fade})`;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.edge}, ${0.9 * fade})`;
        ctx.lineWidth = 2;
        path(ctx, s, grow);
        ctx.stroke();
        return;
      }
      if (s.kind === 'circle') {
        const end1 = c.t2 > 0 ? c.t2 + 0.18 : c.dur;
        if (c.age < end1) {
          const q = Math.max(0, 1 - c.age / Math.max(0.01, end1));
          ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, (1 - q) * 3)), q * ch, T, false);
        }
        if (c.t2 > 0 && c.age >= c.t2) {
          const outer = c.extras.find((x) => x.kind === 'circle');
          const r = outer && outer.kind === 'circle' ? outer.r : s.r * 1.5;
          const q2 = Math.max(0, 1 - (c.age - c.t2) / Math.max(0.01, c.dur - c.t2));
          ring(ctx, s.x, s.y, r * easeOutCubic(Math.min(1, (1 - q2) * 3.2)), q2 * ch, T, false);
        }
      }
      return;
    }
    case 'arcane_surge': {
      // proto-0.25 arcane_surge: crisp violet pulse rim expanding around the mage on cast
      const e = easeOutCubic(Math.min(1, k * 1.8));
      rim(ctx, s.x, s.y, 12 + 34 * e, fade, T);
      return;
    }
    case 'sword_spin': {
      if (s.kind !== 'circle') return;
      // two blades going round, a bright rim that is the real reach
      const turns = ks.spins! * (c.age / c.dur);
      // proto-0.13 spin_double: the blades take the inner round and the outer band in turn
      const dbl = has('spin_double');
      const innerR = dbl && c.extras[0]?.kind === 'circle' ? c.extras[0].r * (s.r / Math.max(1, c.r0)) : s.r;
      const pass = Math.min(c.times - 1, Math.floor(k * c.times));
      const bladeR = dbl && pass % 2 === 0 ? innerR : s.r;
      // proto-0.13 spin_tighten: the last round flashes brighter
      const last = has('spin_tighten') && pass === c.times - 1 ? 1 : 0;
      for (const off of [0, Math.PI]) {
        const a = turns * Math.PI * 2 * (dbl ? 2 : 1) + off;
        ctx.strokeStyle = `rgba(${T.band}, ${0.6 * fade + 0.2 + 0.2 * last})`;
        ctx.lineWidth = 7 + 4 * last;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0, bladeR - 4), a - 0.9, a);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.edge}, 0.95)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0, bladeR), a - 0.5, a);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${T.edge}, ${0.35 * fade + 0.3 * last})`;
      ctx.lineWidth = 1 + last;
      path(ctx, s);
      ctx.stroke();
      if (dbl) {
        ctx.strokeStyle = `rgba(${T.edge}, ${0.25 * fade})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0, innerR), 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    case 'spear_barrage': {
      // a bright thrust line at each stab, spread over the cone
      const n = c.times;
      const per = c.dur / n;
      for (let i = 0; i < n; i++) {
        const age = c.age - i * per;
        if (age < 0 || age > per * 1.6) continue;
        const q = 1 - age / (per * 1.6);
        let x0: number;
        let y0: number;
        let x1: number;
        let y1: number;
        if (s.kind === 'pin') {
          // proto-0.13 barrage_point: every thrust runs into the point, from a little to either side
          const side = (((i * 0.618) % 1) - 0.5) * 10;
          const vx = s.tx - s.x;
          const vy = s.ty - s.y;
          const l = Math.hypot(vx, vy) || 1;
          x0 = s.x + (vx / l) * 8 - (vy / l) * side;
          y0 = s.y + (vy / l) * 8 + (vx / l) * side;
          x1 = s.tx;
          y1 = s.ty;
        } else if (s.kind === 'cone') {
          const f = Math.atan2(s.dy, s.dx) + (has('barrage_frontback') && i % 2 === 1 ? Math.PI : 0);
          const a = f - s.half + ((i * 0.618) % 1) * 2 * s.half;
          x0 = s.x + Math.cos(a) * 8;
          y0 = s.y + Math.sin(a) * 8;
          x1 = s.x + Math.cos(a) * s.r;
          y1 = s.y + Math.sin(a) * s.r;
        } else continue;
        ctx.strokeStyle = `rgba(${T.band}, ${0.6 * q})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * q})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(${T.edge}, ${0.4 * fade})`;
      ctx.lineWidth = 1.5;
      path(ctx, s);
      ctx.stroke();
      if (s.kind === 'pin') ring(ctx, s.tx, s.ty, s.r, fade, T);
      for (const x of c.extras) {
        if (x.kind !== 'cone') continue;
        path(ctx, { ...x, x: s.x, y: s.y, ...(s.kind === 'cone' ? { dx: -s.dx, dy: -s.dy } : {}) });
        ctx.stroke();
      }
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
      if (s.kind !== 'circle') return;
      // proto-0.13 bolt_pull: during the warning a rim closes in from the wider circle, the way enemies are pulled
      const pull = has('bolt_pull') ? c.extras.find((x) => x.kind === 'circle') : undefined;
      if (pull && pull.kind === 'circle' && c.age < ks.delay!) {
        const w = easeOutCubic(c.age / ks.delay!);
        rim(ctx, s.x, s.y, pull.r - (pull.r - s.r) * w, 0.7 * (1 - w) + 0.2, T);
      }
      if (c.age < ks.delay!) return;
      column(ctx, s.x, s.y, s.r, 1 - (c.age - ks.delay!) / (c.dur - ks.delay!), T, c.t2 > 0 && c.age >= c.t2 ? 0.55 : 1);
      // proto-0.13 bolt_twice: the second bolt
      if (c.t2 > 0 && c.age >= c.t2) column(ctx, s.x, s.y, s.r, 1 - (c.age - c.t2) / Math.max(0.01, c.dur - c.t2), T, 1);
      return;
    }
    case 'axe_quake': {
      if (s.kind !== 'circle') return;
      if (c.age < ks.windup!) {
        // the axe rising before it comes down: a tightening rim
        const w = c.age / ks.windup!;
        ctx.strokeStyle = `rgba(${T.edge}, ${0.3 + 0.5 * w})`;
        ctx.lineWidth = 1.5;
        path(ctx, s, 0.4 + 0.6 * w);
        ctx.stroke();
        return;
      }
      // the first quake; (proto-0.13 quake_twice) a second one later, (quake_sink) in the middle only
      const end1 = c.t2 > 0 ? c.t2 + 0.15 : c.dur;
      if (c.age < end1) {
        const q = Math.max(0, 1 - (c.age - ks.windup!) / Math.max(0.01, end1 - ks.windup!));
        ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, (1 - q) * 3)), q, T);
      }
      if (c.t2 > 0 && c.age >= c.t2) {
        const q = 1 - (c.age - c.t2) / Math.max(0.01, c.dur - c.t2);
        const sink = has('quake_sink') ? c.extras.find((x) => x.kind === 'circle') : undefined;
        const r = sink && sink.kind === 'circle' ? sink.r : s.r;
        ring(ctx, s.x, s.y, r * easeOutCubic(Math.min(1, (1 - q) * 4)), q, T);
        for (const x of c.extras) {
          if (x.kind !== 'line') continue;
          ctx.strokeStyle = `rgba(${T.edge}, ${0.9 * q})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x.x + x.dx * s.r * 0.6, x.y + x.dy * s.r * 0.6);
          ctx.lineTo(x.x + x.dx * x.len, x.y + x.dy * x.len);
          ctx.stroke();
        }
      }
      return;
    }
    case 'frost_break': {
      const q = fade;
      if (s.kind === 'line') {
        // proto-0.14 break_block: the path flashes as it pulls, a block of ice grows at the point, then breaks apart
        const block = has('break_block') ? c.extras.find((x) => x.kind === 'circle') : undefined;
        const pull = block ? Math.max(0, 1 - c.age / Math.max(0.01, c.t2)) : q;
        // proto-0.13 break_path: the path's edge
        ctx.strokeStyle = `rgba(${T.band}, ${0.55 * pull})`;
        ctx.lineWidth = 6;
        path(ctx, s);
        ctx.stroke();
        ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * pull})`;
        ctx.lineWidth = 2;
        path(ctx, s);
        ctx.stroke();
        if (block && block.kind === 'circle') {
          if (c.age < c.t2) {
            const g = easeOutCubic(Math.min(1, c.age / Math.max(0.01, c.t2)));
            const r = block.r * (0.35 + 0.65 * g);
            ctx.fillStyle = `rgba(${T.band}, ${0.22 + 0.3 * g})`;
            ctx.beginPath();
            ctx.arc(block.x, block.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(${T.edge}, ${0.55 + 0.4 * g})`;
            ctx.lineWidth = 2;
            ctx.stroke();
            // facets of the block
            ctx.strokeStyle = `rgba(${T.core}, ${0.35 + 0.4 * g})`;
            ctx.lineWidth = 1;
            for (let i = 0; i < 5; i++) {
              const a = (i / 5) * Math.PI * 2 + 0.5;
              ctx.beginPath();
              ctx.moveTo(block.x, block.y - 2);
              ctx.lineTo(block.x + Math.cos(a) * r * 0.85, block.y + Math.sin(a) * r * 0.85 - 2);
              ctx.stroke();
            }
          } else {
            const q2 = Math.max(0, 1 - (c.age - c.t2) / Math.max(0.01, c.dur - c.t2));
            ring(ctx, block.x, block.y, block.r * (1 + 0.35 * (1 - q2)), q2, T);
            // shards flying out of the broken block
            ctx.strokeStyle = `rgba(${T.core}, ${0.95 * q2})`;
            ctx.lineWidth = 2;
            const out = block.r * (0.9 + 0.7 * (1 - q2));
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2 + 0.2;
              ctx.beginPath();
              ctx.moveTo(block.x + Math.cos(a) * out * 0.6, block.y + Math.sin(a) * out * 0.6 - 3);
              ctx.lineTo(block.x + Math.cos(a) * out, block.y + Math.sin(a) * out - 3);
              ctx.stroke();
            }
          }
        }
        // proto-0.14 break_band: the edges of the wide band that froze
        const band = has('break_band') ? c.extras.find((x) => x.kind === 'line') : undefined;
        if (band) {
          ctx.strokeStyle = `rgba(${T.edge}, ${0.75 * q})`;
          ctx.lineWidth = 1.5;
          path(ctx, band);
          ctx.stroke();
        }
        return;
      }
      if (s.kind === 'circle') ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, k * 3)), q, T);
      return;
    }
    case 'fire_blast': {
      const end1 = c.t2 > 0 ? c.t2 + 0.1 : 0.35;
      const q = Math.max(0, 1 - c.age / end1);
      if (s.kind === 'ring' && q > 0) {
        // proto-0.13 blast_ring: both edges of the ring light up, the middle stays dark
        ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, (1 - q) * 3)), q, T, false);
        ctx.strokeStyle = `rgba(${T.edge}, ${0.8 * q})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.inner, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.kind === 'circle' && q > 0) ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, (1 - q) * 3)), q, T);
      // proto-0.13 blast_pillar (back in proto-0.16): a column of fire in the middle, as wide as it hits
      if (has('blast_pillar') && c.t2 > 0 && c.age >= c.t2 && (s.kind === 'ring' || s.kind === 'circle')) {
        const at = c.extras.find((x) => x.kind === 'circle');
        const r = at && at.kind === 'circle' ? at.r : s.kind === 'ring' ? s.inner : s.r * 0.5;
        column(ctx, s.x, s.y, r, 1 - (c.age - c.t2) / Math.max(0.01, c.dur - c.t2), T, 1, 2);
      }
      // proto-0.15 blast_rain: small fireballs falling one after another, each a small burst where it lands
      if (c.drops) {
        const lead = 0.18;
        for (const d of c.drops) {
          const a = c.age - (d.t - lead);
          if (a < 0) continue;
          if (a < lead) {
            const k3 = a / lead;
            const mx = d.x - 40 * (1 - k3);
            const my = d.y - 4 - 70 * (1 - k3);
            ctx.strokeStyle = `rgba(${T.band}, 0.6)`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(mx - 10, my - 17);
            ctx.lineTo(mx, my);
            ctx.stroke();
            const g = ctx.createRadialGradient(mx, my, 0, mx, my, 5);
            g.addColorStop(0, `rgba(${T.core}, 1)`);
            g.addColorStop(1, `rgba(${T.band}, 0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(mx, my, 5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const q3 = Math.max(0, 1 - (a - lead) / 0.25);
            if (q3 > 0) ring(ctx, d.x, d.y, d.r * (0.6 + 0.4 * (1 - q3)), q3 * 0.8, T, false);
          }
        }
      }
      return;
    }
    default: {
      if (s.kind !== 'circle') return;
      const q = 1 - k;
      ring(ctx, s.x, s.y, s.r * easeOutCubic(Math.min(1, (1 - q) * 3)), q, T);
      return;
    }
  }
}

/** a thin bright rim (the support skills' sweep, the pulls of proto-0.13) */
function rim(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, q: number, T: Tone) {
  ctx.strokeStyle = `rgba(${T.band}, ${0.5 * q})`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r - 3), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(${T.edge}, ${0.95 * q})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.stroke();
}

/** a column of light falling into a circle, then its edge (the lightning bolt, and the fire pillar of proto-0.13) */
function column(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, q: number, T: Tone, edge: number, size = 1) {
  if (q <= 0) return;
  const h = 90 * (1 + 0.4 * (size - 1));
  const g = ctx.createLinearGradient(0, y - h, 0, y);
  g.addColorStop(0, `rgba(${T.band}, 0)`);
  g.addColorStop(1, `rgba(${T.core}, ${0.95 * q})`);
  ctx.fillStyle = g;
  const w = (6 + 10 * q) * size;
  ctx.fillRect(x - w / 2, y - h, w, h);
  ring(ctx, x, y, r, q * edge, T);
}

/** a fast ring burst: soft band, crisp edge (= the real reach once grown), bright centre (proto-0.13: or without it) */
function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, q: number, T: Tone, centre = true) {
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
  if (!centre) return;
  const g = ctx.createRadialGradient(x, y - 3, 0, x, y - 3, Math.max(10, r * 0.6));
  g.addColorStop(0, `rgba(${T.core}, ${0.85 * q})`);
  g.addColorStop(1, `rgba(${T.band}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - 3, Math.max(10, r * 0.6), 0, Math.PI * 2);
  ctx.fill();
}
