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
 * - latekite / misreadcircle (proto-0.4, readable_burst): kite and circle that miss what a player
 *   who cannot read the screen would miss: latekite sees enemies analysis.missLateSeconds late,
 *   misreadcircle takes the ring radius for analysis.missRadiusScale times the real one.
 *   They check whether the readable_burst metrics move when reading fails.
 */
export type PolicyName = 'idle' | 'kite' | 'random' | 'circle' | 'escape' | 'randuse' | 'dive' | 'latekite' | 'misreadcircle';
export const BASELINE_POLICIES: PolicyName[] = ['idle', 'kite', 'random'];
export const ALL_POLICIES: PolicyName[] = ['idle', 'kite', 'random', 'circle'];
export const MOVE_POLICIES: PolicyName[] = ['escape', 'randuse', 'dive'];
/** proto-0.4: each miss bot next to the bot it is compared with */
export const MISS_PAIRS: { base: PolicyName; miss: PolicyName }[] = [
  { base: 'kite', miss: 'latekite' },
  { base: 'circle', miss: 'misreadcircle' },
];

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

interface Seen { x: number; y: number }

/** away from nearby enemies, weighted by closeness (enemies: what the bot sees, default the real ones) */
function kiteDir(sim: Sim, enemies: readonly Seen[] = sim.enemies): Input {
  const p = sim.player;
  let vx = 0;
  let vy = 0;
  for (const e of enemies) {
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

/** orbit the crowd's centroid at about the ring radius (as the bot reads it), keep off contact, grab safe gems */
function circleDir(sim: Sim, radiusScale = 1): Input {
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
  const want = sim.ring.radius * radiusScale * 0.9;
  const radial = Math.max(-1, Math.min(1, (want - L) / want));
  const tx = -vy / L;
  const ty = vx / L;
  return norm(tx + (vx / L) * radial * 1.5 + rx * 2, ty + (vy / L) * radial * 1.5 + ry * 2);
}

/**
 * proto-0.10: a mage with bolts must aim, and bots give no pointer. In a bolt run the bot points at the nearest enemy
 * within reach (a bot's choice, not a game rule: the bolt itself still flies straight). Other runs are left as they were.
 */
function withAim(sim: Sim, inp: Input): Input {
  if (sim.attack !== 'bolt') return inp;
  const p = sim.player;
  let best = null as null | { x: number; y: number; d: number };
  for (const e of sim.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < 220 && (!best || d < best.d)) best = { x: e.x, y: e.y, d };
  }
  return best ? { ...inp, aim: { x: best.x, y: best.y } } : inp;
}

export function makeBot(name: PolicyName, seed: number): Bot {
  const bot = makePolicy(name, seed);
  return { ...bot, act: (sim, dt) => withAim(sim, bot.act(sim, dt)) };
}

function makePolicy(name: PolicyName, seed: number): Bot {
  let picks = 0;
  /** range -> speed -> damage, repeating */
  const choose = () => UPGRADES[picks++ % UPGRADES.length];
  const rng = new Rng(seed * 7919 + 17);

  switch (name) {
    case 'idle':
      return { name, choose, act: () => NO_INPUT };
    case 'kite':
      return { name, choose, act: (sim) => kiteDir(sim) };
    case 'circle':
      return { name, choose, act: (sim) => circleDir(sim) };
    case 'misreadcircle':
      return { name, choose, act: (sim) => circleDir(sim, CFG.analysis.missRadiusScale) };
    case 'latekite': {
      // what the bot saw missLateSeconds ago: older enemy positions, and no enemy that appeared since
      const seen: { t: number; enemies: Seen[] }[] = [];
      return {
        name,
        choose,
        act(sim) {
          seen.push({ t: sim.t, enemies: sim.enemies.map((e) => ({ x: e.x, y: e.y })) });
          while (seen.length > 1 && seen[1].t <= sim.t - CFG.analysis.missLateSeconds + 1e-9) seen.shift();
          const view = seen[0].t <= sim.t - CFG.analysis.missLateSeconds + 1e-9 ? seen[0].enemies : [];
          return kiteDir(sim, view);
        },
      };
    }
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
