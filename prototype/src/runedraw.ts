import { CFG } from './config';
import type { GroundRune, Sim } from './sim';

/**
 * proto-0.19: technique runes on the ground (design/content/skills.md 정할 것 '룬 다듬기', 사용자 결정 "룬이 떨어지면
 * 빛나게해"). Each glows in its rarity colour until picked up, a slow pulse inside a small circle around it (law 4:
 * only around the rune), and a light pillar stands for a moment as it drops, taller and longer the rarer (law 14).
 * Shared by both looks: the flat look draws on its scene and light layers, the HD-2D look on its floor decal.
 */

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

/** 0..1 pulse of a lying rune */
const pulse = (g: GroundRune, time: number) => 0.5 + 0.5 * Math.sin(time * 4 + g.id);

/** the rune itself: a small diamond in its colour with a dark edge, bobbing a little (scene layer / floor decal) */
export function runeBodies(ctx: CanvasRenderingContext2D, sim: Sim, time: number, lift = 1) {
  for (const g of sim.groundRunes) {
    const c = CFG.runes.color[g.rarity];
    const y = g.y - (2 + Math.sin(time * 5 + g.id)) * lift;
    const s = g.rarity === 'legend' ? 5 : g.rarity === 'rare' ? 4.5 : 4;
    ctx.fillStyle = 'rgba(10, 12, 26, 0.85)';
    ctx.beginPath();
    ctx.moveTo(g.x, y - s * 1.5 - 1);
    ctx.lineTo(g.x + s + 1, y);
    ctx.lineTo(g.x, y + s * 1.5 + 1);
    ctx.lineTo(g.x - s - 1, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(g.x, y - s * 1.5);
    ctx.lineTo(g.x + s, y);
    ctx.lineTo(g.x, y + s * 1.5);
    ctx.lineTo(g.x - s, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(Math.round(g.x - 1), Math.round(y - s * 0.8), 1, 2);
  }
}

/** the glow: a pulsing halo in the rune's colour, and the drop pillar while it stands (additive light layer) */
export function runeLights(ctx: CanvasRenderingContext2D, sim: Sim, time: number, pillars = true) {
  for (const g of sim.groundRunes) {
    const [r, gg, b] = rgb(CFG.runes.color[g.rarity]);
    const k = pulse(g, time);
    const rad = (g.rarity === 'legend' ? 16 : g.rarity === 'rare' ? 13 : 10) * (0.85 + 0.25 * k);
    const halo = ctx.createRadialGradient(g.x, g.y - 3, 0, g.x, g.y - 3, rad);
    halo.addColorStop(0, `rgba(${r}, ${gg}, ${b}, ${0.55 + 0.3 * k})`);
    halo.addColorStop(0.5, `rgba(${r}, ${gg}, ${b}, ${0.22 + 0.15 * k})`);
    halo.addColorStop(1, `rgba(${r}, ${gg}, ${b}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(g.x, g.y - 3, rad, 0, Math.PI * 2);
    ctx.fill();
    if (!pillars) continue;
    const P = CFG.runes.pillar[g.rarity];
    const age = sim.t - g.dropT;
    if (age < 0 || age > P.time) continue;
    const a = 1 - age / P.time;
    const w = g.rarity === 'legend' ? 9 : g.rarity === 'rare' ? 6 : 4;
    const h = P.height * (0.6 + 0.4 * Math.min(1, age / 0.12));
    const col = ctx.createLinearGradient(0, g.y, 0, g.y - h);
    col.addColorStop(0, `rgba(${r}, ${gg}, ${b}, ${0.85 * a})`);
    col.addColorStop(0.7, `rgba(${r}, ${gg}, ${b}, ${0.35 * a})`);
    col.addColorStop(1, `rgba(${r}, ${gg}, ${b}, 0)`);
    ctx.fillStyle = col;
    ctx.fillRect(g.x - w / 2, g.y - h, w, h);
  }
}

/** HD-2D: where a pillar stands now (for an upright glow sprite): its height and strength, or null */
export function runePillar(sim: Sim, g: GroundRune): { h: number; w: number; a: number } | null {
  const P = CFG.runes.pillar[g.rarity];
  const age = sim.t - g.dropT;
  if (age < 0 || age > P.time) return null;
  return { h: P.height * (0.6 + 0.4 * Math.min(1, age / 0.12)), w: g.rarity === 'legend' ? 9 : g.rarity === 'rare' ? 6 : 4, a: 1 - age / P.time };
}

/**
 * proto-0.20 axe_throw: a thrown axe spinning in flight, with a short streak behind it (scene layer / floor decal).
 * Drawn only while it flies; what it hits shows by the hit flash and the knockdown tint as for a chop (law 4)
 */
export function thrownAxes(ctx: CanvasRenderingContext2D, sim: Sim) {
  for (const a of sim.thrown) {
    const x = a.back ? a.x : a.x + a.dx * a.dist;
    const y = a.back ? a.y : a.y + a.dy * a.dist;
    const spin = a.age * 20;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.5, 1.5);
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#ffd9a0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 7, spin - 1.4, spin);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.rotate(spin);
    ctx.fillStyle = 'rgba(10, 12, 26, 0.9)';
    ctx.fillRect(-6, -1.5, 12, 3);
    ctx.fillStyle = '#8a5a32';
    ctx.fillRect(-5.5, -0.75, 11, 1.5);
    ctx.fillStyle = 'rgba(10, 12, 26, 0.9)';
    ctx.beginPath();
    ctx.moveTo(2.5, -1);
    ctx.lineTo(7, -5.5);
    ctx.lineTo(8.5, 0);
    ctx.lineTo(7, 5.5);
    ctx.lineTo(2.5, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dfe6f0';
    ctx.beginPath();
    ctx.moveTo(3.2, -0.6);
    ctx.lineTo(6.6, -4.4);
    ctx.lineTo(7.6, 0);
    ctx.lineTo(6.6, 4.4);
    ctx.lineTo(3.2, 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/**
 * proto-0.24: what runes send along the floor (sword_crescent's arc, axe_spray's stones, axe_rift's crack) and the
 * spear shaft's sweeps (spear_swing). Short and small (law 4, law 12: the basic attack does not flash like a key skill)
 */
export function runeShots(ctx: CanvasRenderingContext2D, sim: Sim) {
  for (const sh of sim.shots) {
    const fade = sh.doneAt < 0 ? 1 : Math.max(0, 1 - (sh.age - sh.doneAt) / 0.25);
    const hx = sh.x + sh.dx * sh.dist;
    const hy = sh.y + sh.dy * sh.dist;
    const f = Math.atan2(sh.dy, sh.dx);
    ctx.save();
    if (sh.kind === 'crescent') {
      if (sh.doneAt >= 0) {
        ctx.restore();
        continue;
      }
      // a thin pale arc bowed forward, as wide as what it hits
      const r = sh.half * 1.6;
      const open = Math.asin(Math.min(1, sh.half / r));
      ctx.strokeStyle = 'rgba(255, 170, 90, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(hx - sh.dx * r, hy - sh.dy * r, r - 2, f - open, f + open);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 246, 225, 0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx - sh.dx * r, hy - sh.dy * r, r, f - open, f + open);
      ctx.stroke();
    } else if (sh.kind === 'spike' || sh.kind === 'spark') {
      // proto-0.26: the mage's ice spike (a short pale-blue shard) and fire spark (an orange ember with a short trail)
      if (sh.doneAt >= 0) {
        ctx.restore();
        continue;
      }
      const ice = sh.kind === 'spike';
      ctx.strokeStyle = ice ? 'rgba(150, 220, 255, 0.55)' : 'rgba(255, 140, 50, 0.55)';
      ctx.lineWidth = ice ? 2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(hx - sh.dx * (ice ? 9 : 6), hy - sh.dy * (ice ? 9 : 6));
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = ice ? 'rgba(235, 250, 255, 0.95)' : 'rgba(255, 220, 120, 0.95)';
      ctx.fillRect(Math.round(hx - 1), Math.round(hy - 1), 2, 2);
    } else if (sh.kind === 'stone') {
      if (sh.doneAt >= 0) {
        ctx.restore();
        continue;
      }
      ctx.strokeStyle = 'rgba(255, 200, 130, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - sh.dx * 8, hy - sh.dy * 8);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(10, 12, 26, 0.9)';
      ctx.fillRect(Math.round(hx - 2), Math.round(hy - 2), 4, 4);
      ctx.fillStyle = '#c9b8a2';
      ctx.fillRect(Math.round(hx - 1), Math.round(hy - 1), 2, 2);
    } else {
      // the crack: a jagged dark line from where it started to its head, lit at the head while it runs
      const n = Math.max(2, Math.round(sh.dist / 8));
      ctx.strokeStyle = `rgba(20, 14, 10, ${0.85 * fade})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const t = (sh.dist * i) / n;
        const j = i === 0 || i === n ? 0 : (((i * 7919 + Math.round(sh.x)) % 7) - 3) * 1.2;
        const x = sh.x + sh.dx * t - sh.dy * j;
        const y = sh.y + sh.dy * t + sh.dx * j;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 200, 130, ${0.35 * fade})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (sh.doneAt < 0) {
        ctx.fillStyle = 'rgba(255, 220, 160, 0.8)';
        ctx.beginPath();
        ctx.arc(hx, hy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  for (const w of sim.swings) {
    const a = 1 - w.age / 0.18;
    ctx.strokeStyle = `rgba(255, 170, 90, ${0.4 * a})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r - 3, w.a - w.half, w.a + w.half);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 246, 225, ${0.9 * a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, w.a - w.half, w.a + w.half);
    ctx.stroke();
  }
}
