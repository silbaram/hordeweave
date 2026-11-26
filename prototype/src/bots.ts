import { CFG } from './config';
import { Rng } from './rng';
import { ClassId, Input, NO_INPUT, RunLog, Setting, Sim, UPGRADES, UpgradeKind } from './sim';

/**
 * Baseline policies.
 * - idle / kite / random: never aim the ring, never use the special move (herd_and_burst baseline).
 * - circle: a plausible herding policy, to check the ring metric can tell herding apart.
 * - escape / randuse / dive (proto-0.2): kite or circle movement plus the special move, used
 *   only to flee (escape), whenever ready in a random direction (randuse), or into the crowd (dive).
 *   They check whether the move_reshapes_route metrics separate "attack use" from other uses.
 */
export type PolicyName = 'idle' | 'kite' | 'random' | 'circle' | 'escape' | 'randuse' | 'dive';
export const BASELINE_POLICIES: PolicyName[] = ['idle', 'kite', 'random'];
export const ALL_POLICIES: PolicyName[] = ['idle', 'kite', 'random', 'circle'];
export const MOVE_POLICIES: PolicyName[] = ['escape', 'randuse', 'dive'];

export interface Bot {
  name: PolicyName;
  act(sim: Sim, dt: number): Input;
  choose(sim: Sim): UpgradeKind;
}

const norm = (x: number, y: number, special = false): Input => {
  const l = Math.hypot(x, y);
  return l < 1e-6 ? { ...NO_INPUT, special } : { x: x / l, y: y / l, special };
};

const moveReady = (sim: Sim) => sim.setting !== 'none' && sim.player.moveCd <= 0 && !sim.player.jump;

/** away from nearby enemies, weighted by closeness */
function kiteDir(sim: Sim): Input {
  const p = sim.player;
  let vx = 0;
  let vy = 0;
  for (const e of sim.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d > 180 || d < 1e-6) continue;
    const w = 1 / Math.max(d, 8) ** 2;
    vx += (dx / d) * w;
    vy += (dy / d) * w;
  }
  return norm(vx, vy);
}

/** centroid of enemies within r of the player */
function crowd(sim: Sim, r: number) {
  const p = sim.player;
  let cx = 0;
  let cy = 0;
  let n = 0;
  for (const e of sim.enemies) {
    if (Math.hypot(p.x - e.x, p.y - e.y) >= r) continue;
    cx += e.x;
    cy += e.y;
    n++;
  }
  return n ? { x: cx / n, y: cy / n, n } : null;
}

/** orbit the crowd's centroid at about the ring radius, keep off contact, grab safe gems */
function circleDir(sim: Sim): Input {
  const p = sim.player;
  let rx = 0;
  let ry = 0;
  for (const e of sim.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 22 && d > 1e-6) {
      rx += dx / d;
      ry += dy / d;
    }
  }
  const c = crowd(sim, 240);
  if (!c) {
    let best = null as null | { x: number; y: number; d: number };
    for (const g of sim.gems) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < 200 && (!best || d < best.d)) best = { x: g.x, y: g.y, d };
    }
    return best ? norm(best.x - p.x, best.y - p.y) : NO_INPUT;
  }
  const vx = p.x - c.x;
  const vy = p.y - c.y;
  const L = Math.hypot(vx, vy) || 1;
  const want = sim.ring.radius * 0.9;
  const radial = Math.max(-1, Math.min(1, (want - L) / want));
  const tx = -vy / L;
  const ty = vx / L;
  return norm(tx + (vx / L) * radial * 1.5 + rx * 2, ty + (vy / L) * radial * 1.5 + ry * 2);
}

export function makeBot(name: PolicyName, seed: number): Bot {
  let picks = 0;
  /** range -> speed -> damage, repeating */
  const choose = () => UPGRADES[picks++ % UPGRADES.length];
  const rng = new Rng(seed * 7919 + 17);

  switch (name) {
    case 'idle':
      return { name, choose, act: () => NO_INPUT };
    case 'kite':
      return { name, choose, act: kiteDir };
    case 'circle':
      return { name, choose, act: circleDir };
    case 'random': {
      let timer = 0;
      let dir: Input = NO_INPUT;
      return {
        name,
        choose,
        act(_sim, dt) {
          timer -= dt;
          if (timer <= 0) {
            timer += 1;
            const a = rng.next() * Math.PI * 2;
            dir = { x: Math.cos(a), y: Math.sin(a), special: false };
          }
          return dir;
        },
      };
    }
    case 'escape':
      // kite, and use the special move away from danger when an enemy is about to touch
      return {
        name,
        choose,
        act(sim) {
          const dir = kiteDir(sim);
          const threatened = sim.nearestEnemyDist(sim.player.x, sim.player.y) < 20 || sim.t - sim.player.lastHitT < CFG.analysis.escapeHitWindow;
          return moveReady(sim) && threatened ? { ...dir, special: true } : dir;
        },
      };
    case 'randuse':
      // kite, and use the special move as soon as it is ready, in a random direction
      return {
        name,
        choose,
        act(sim) {
          if (!moveReady(sim)) return kiteDir(sim);
          const a = rng.next() * Math.PI * 2;
          return { x: Math.cos(a), y: Math.sin(a), special: true };
        },
      };
    case 'dive':
      // circle the crowd, and use the special move into the crowd's centre when a crowd is near
      return {
        name,
        choose,
        act(sim) {
          const c = crowd(sim, CFG.analysis.crowdRadius);
          if (moveReady(sim) && c && c.n >= 5) return norm(c.x - sim.player.x, c.y - sim.player.y, true);
          return circleDir(sim);
        },
      };
  }
}

export function runBot(seed: number, setting: Setting, name: PolicyName, dt = 1 / 60, cls: ClassId | null = null): RunLog {
  const sim = new Sim(seed, setting, name, cls);
  sim.recordFx = false;
  const bot = makeBot(name, seed);
  while (!sim.over) {
    if (sim.pendingLevelUps > 0) {
      sim.choose(bot.choose(sim));
      continue;
    }
    sim.step(dt, bot.act(sim, dt));
  }
  return sim.log;
}
