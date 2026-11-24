import { Rng } from './rng';
import { Input, NO_INPUT, RunLog, Setting, Sim, UPGRADES, UpgradeKind } from './sim';

/**
 * Baseline policies. idle/kite/random do not aim the ring (the brief's baseline);
 * circle is a plausible "herding" policy used to check the metric can tell herding apart.
 * Bots never use the special move.
 */
export type PolicyName = 'idle' | 'kite' | 'random' | 'circle';
export const BASELINE_POLICIES: PolicyName[] = ['idle', 'kite', 'random'];
export const ALL_POLICIES: PolicyName[] = ['idle', 'kite', 'random', 'circle'];

export interface Bot {
  name: PolicyName;
  act(sim: Sim, dt: number): Input;
  choose(sim: Sim): UpgradeKind;
}

const norm = (x: number, y: number): Input => {
  const l = Math.hypot(x, y);
  return l < 1e-6 ? NO_INPUT : { x: x / l, y: y / l, special: false };
};

export function makeBot(name: PolicyName, seed: number): Bot {
  let picks = 0;
  /** range -> speed -> damage, repeating */
  const choose = () => UPGRADES[picks++ % UPGRADES.length];
  const rng = new Rng(seed * 7919 + 17);

  if (name === 'idle') return { name, choose, act: () => NO_INPUT };

  if (name === 'kite') {
    return {
      name,
      choose,
      act(sim) {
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
      },
    };
  }

  if (name === 'random') {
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

  // circle: orbit the crowd's centroid at about the ring radius, keep off contact, grab safe gems
  return {
    name,
    choose,
    act(sim) {
      const p = sim.player;
      let cx = 0;
      let cy = 0;
      let n = 0;
      let rx = 0;
      let ry = 0;
      for (const e of sim.enemies) {
        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d < 240) {
          cx += e.x;
          cy += e.y;
          n++;
        }
        if (d < 22 && d > 1e-6) {
          rx += dx / d;
          ry += dy / d;
        }
      }
      if (n === 0) {
        let best = null as null | { x: number; y: number; d: number };
        for (const g of sim.gems) {
          const d = Math.hypot(g.x - p.x, g.y - p.y);
          if (d < 200 && (!best || d < best.d)) best = { x: g.x, y: g.y, d };
        }
        return best ? norm(best.x - p.x, best.y - p.y) : NO_INPUT;
      }
      cx /= n;
      cy /= n;
      const vx = p.x - cx;
      const vy = p.y - cy;
      const L = Math.hypot(vx, vy) || 1;
      const want = sim.ring.radius * 0.9;
      const radial = Math.max(-1, Math.min(1, (want - L) / want));
      const tx = -vy / L;
      const ty = vx / L;
      return norm(tx + (vx / L) * radial * 1.5 + rx * 2, ty + (vy / L) * radial * 1.5 + ry * 2);
    },
  };
}

export function runBot(seed: number, setting: Setting, name: PolicyName, dt = 1 / 60): RunLog {
  const sim = new Sim(seed, setting, name);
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
