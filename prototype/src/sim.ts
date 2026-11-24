import { BUILD, CFG } from './config';
import { Rng } from './rng';

export type Setting = 'none' | 'jump' | 'teleport';
export type UpgradeKind = 'range' | 'speed' | 'damage';
export const UPGRADES: UpgradeKind[] = ['range', 'speed', 'damage'];

export interface Input {
  x: number;
  y: number;
  /** true only on the step the special-move key was pressed */
  special: boolean;
}
export const NO_INPUT: Input = { x: 0, y: 0, special: false };

export interface Enemy {
  id: number;
  x: number;
  y: number;
  kx: number;
  ky: number;
  hp: number;
  maxHp: number;
  flash: number;
  phase: number;
}
export interface Gem {
  id: number;
  x: number;
  y: number;
  dropT: number;
  value: number;
  pulled: boolean;
}
export interface Pulse {
  id: number;
  t: number;
  x: number;
  y: number;
  radius: number;
  age: number;
  hits: number;
  kills: number;
  hit: Set<number>;
  logged: boolean;
}

export type Fx =
  | { kind: 'hit' | 'kill' | 'hurt' | 'pickup' | 'fire' | 'land' | 'levelup'; x: number; y: number }
  | { kind: 'jump' | 'teleport'; x: number; y: number; tx: number; ty: number };

export interface PulseLog { t: number; x: number; y: number; radius: number; hits: number; kills: number }
export interface HitLog { t: number; dmg: number; enemy: number; hpAfter: number }
export interface MoveLog {
  t: number;
  kind: 'jump' | 'teleport';
  from: [number, number];
  to: [number, number];
  /** distance to the nearest enemy at the moment of use */
  nearestEnemy: number;
  /** player was hit within analysis.escapeHitWindow seconds before use */
  hitWithin: boolean;
}
export interface GemLog { dropT: number; pickT: number | null }
export interface LevelLog { t: number; level: number; choice: UpgradeKind | null }
export interface RunLog {
  format: 'hordeweave-run';
  version: 1;
  build: string;
  policy: string;
  setting: Setting;
  seed: number;
  startedAt: string;
  duration: number;
  result: 'clear' | 'dead' | 'quit' | null;
  level: number;
  kills: number;
  pulses: PulseLog[];
  hits: HitLog[];
  moves: MoveLog[];
  gems: GemLog[];
  levelups: LevelLog[];
  answers?: Record<string, string>;
  deviation?: string;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
export const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);

interface Jump { sx: number; sy: number; tx: number; ty: number; age: number; dur: number }

/** Deterministic game rules. No DOM; shared by the browser game and the headless bot baseline. */
export class Sim {
  rng: Rng;
  t = 0;
  over = false;
  player = {
    x: 0,
    y: 0,
    z: 0,
    hp: CFG.player.hp,
    maxHp: CFG.player.hp,
    iframe: 0,
    fx: 0,
    fy: 1,
    moving: false,
    moveCd: 0,
    jump: null as Jump | null,
    lastHitT: -99,
  };
  ring = { timer: CFG.ring.firstDelay, radius: CFG.ring.radius, cooldown: CFG.ring.cooldown, damage: CFG.ring.damage };
  level = 1;
  xp = 0;
  pendingLevelUps = 0;
  kills = 0;
  enemies: Enemy[] = [];
  gems: Gem[] = [];
  pulses: Pulse[] = [];
  fx: Fx[] = [];
  recordFx = true;
  log: RunLog;
  private nextId = 1;
  private spawnAcc = 0;
  private grid = new Map<number, Enemy[]>();

  constructor(public seed: number, public setting: Setting, policy = 'human') {
    this.rng = new Rng(seed);
    this.log = {
      format: 'hordeweave-run',
      version: 1,
      build: BUILD,
      policy,
      setting,
      seed,
      startedAt: new Date().toISOString(),
      duration: 0,
      result: null,
      level: 1,
      kills: 0,
      pulses: [],
      hits: [],
      moves: [],
      gems: [],
      levelups: [],
    };
  }

  get xpNeeded(): number {
    return Math.round(CFG.level.base * Math.pow(this.level, CFG.level.exponent));
  }

  get invulnerable(): boolean {
    const p = this.player;
    return p.iframe > 0 || (p.jump !== null && CFG.move.jump.invulnerable);
  }

  /** 0..1 while light gathers before the next ring, else 0 */
  get charge(): number {
    const c = CFG.ring.charge;
    return this.ring.timer < c ? 1 - this.ring.timer / c : 0;
  }

  private emit(f: Fx) {
    if (this.recordFx) this.fx.push(f);
  }

  step(dt: number, input: Input) {
    if (this.over || this.pendingLevelUps > 0) return;
    this.t += dt;
    this.updatePlayer(dt, input);
    this.updateRing(dt);
    this.spawn(dt);
    this.updateEnemies(dt);
    this.updateGems();
    if (this.player.hp <= 0) this.finish('dead');
    else if (this.t >= CFG.runSeconds) this.finish('clear');
  }

  choose(kind: UpgradeKind) {
    if (this.pendingLevelUps <= 0) return;
    const u = CFG.upgrades;
    if (kind === 'range') this.ring.radius *= u.range;
    else if (kind === 'speed') this.ring.cooldown *= u.speed;
    else this.ring.damage *= u.damage;
    const open = this.log.levelups.find((l) => l.choice === null);
    if (open) open.choice = kind;
    this.pendingLevelUps--;
  }

  quit() {
    if (!this.over) this.finish('quit');
  }

  nearestEnemyDist(x: number, y: number): number {
    let best = Infinity;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < best) best = d;
    }
    return best;
  }

  private finish(result: 'clear' | 'dead' | 'quit') {
    this.over = true;
    const L = this.log;
    L.result = result;
    L.duration = r3(this.t);
    L.level = this.level;
    L.kills = this.kills;
    for (const g of this.gems) L.gems.push({ dropT: r3(g.dropT), pickT: null });
    this.gems = [];
  }

  private updatePlayer(dt: number, input: Input) {
    const p = this.player;
    p.iframe = Math.max(0, p.iframe - dt);
    p.moveCd = Math.max(0, p.moveCd - dt);
    let ix = input.x;
    let iy = input.y;
    const len = Math.hypot(ix, iy);
    p.moving = len > 1e-6;
    if (p.moving) {
      ix /= len;
      iy /= len;
    }
    if (p.jump) {
      const j = p.jump;
      j.age += dt;
      const k = Math.min(1, j.age / j.dur);
      p.x = j.sx + (j.tx - j.sx) * k;
      p.y = j.sy + (j.ty - j.sy) * k;
      p.z = Math.sin(Math.PI * k) * CFG.move.jump.height;
      if (k >= 1) {
        p.jump = null;
        p.z = 0;
        this.emit({ kind: 'land', x: p.x, y: p.y });
      }
    } else if (p.moving) {
      p.x += ix * CFG.player.speed * dt;
      p.y += iy * CFG.player.speed * dt;
      p.fx = ix;
      p.fy = iy;
    }
    if (input.special && this.setting !== 'none' && p.moveCd <= 0 && !p.jump) {
      this.special(p.moving ? ix : p.fx, p.moving ? iy : p.fy);
    }
  }

  private special(dx: number, dy: number) {
    const p = this.player;
    const kind = this.setting as 'jump' | 'teleport';
    const dist = kind === 'jump' ? CFG.move.jump.distance : CFG.move.teleport.distance;
    const tx = p.x + dx * dist;
    const ty = p.y + dy * dist;
    this.log.moves.push({
      t: r3(this.t),
      kind,
      from: [r1(p.x), r1(p.y)],
      to: [r1(tx), r1(ty)],
      nearestEnemy: r1(Math.min(9999, this.nearestEnemyDist(p.x, p.y))),
      hitWithin: this.t - p.lastHitT <= CFG.analysis.escapeHitWindow,
    });
    if (kind === 'jump') {
      p.jump = { sx: p.x, sy: p.y, tx, ty, age: 0, dur: CFG.move.jump.duration };
      this.emit({ kind: 'jump', x: p.x, y: p.y, tx, ty });
    } else {
      this.emit({ kind: 'teleport', x: p.x, y: p.y, tx, ty });
      p.x = tx;
      p.y = ty;
      p.iframe = Math.max(p.iframe, CFG.move.teleport.invulnerable);
    }
    p.moveCd = CFG.move.cooldown;
  }

  private updateRing(dt: number) {
    const r = this.ring;
    const p = this.player;
    r.timer -= dt;
    if (r.timer <= 0) {
      r.timer += r.cooldown;
      this.pulses.push({
        id: this.nextId++,
        t: this.t,
        x: p.x,
        y: p.y,
        radius: r.radius,
        age: 0,
        hits: 0,
        kills: 0,
        hit: new Set(),
        logged: false,
      });
      this.emit({ kind: 'fire', x: p.x, y: p.y });
    }
    const R = CFG.ring;
    for (const pu of this.pulses) {
      pu.age += dt;
      const k = Math.min(1, pu.age / R.expand);
      if (pu.logged) continue;
      const cur = pu.radius * easeOutCubic(k);
      for (const e of this.enemies) {
        if (e.hp <= 0 || pu.hit.has(e.id)) continue;
        if (Math.hypot(e.x - pu.x, e.y - pu.y) <= cur + CFG.enemy.radius) {
          pu.hit.add(e.id);
          pu.hits++;
          this.damageEnemy(e, pu);
        }
      }
      if (k >= 1) {
        pu.logged = true;
        this.log.pulses.push({ t: r3(pu.t), x: r1(pu.x), y: r1(pu.y), radius: r1(pu.radius), hits: pu.hits, kills: pu.kills });
      }
    }
    this.pulses = this.pulses.filter((pu) => pu.age < R.expand + R.afterglow);
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private damageEnemy(e: Enemy, pu: Pulse) {
    e.hp -= this.ring.damage;
    e.flash = 0.1;
    const d = Math.hypot(e.x - pu.x, e.y - pu.y) || 1;
    e.kx += ((e.x - pu.x) / d) * CFG.ring.knockback;
    e.ky += ((e.y - pu.y) / d) * CFG.ring.knockback;
    this.emit({ kind: 'hit', x: e.x, y: e.y });
    if (e.hp <= 0) {
      this.kills++;
      pu.kills++;
      this.gems.push({ id: this.nextId++, x: e.x, y: e.y, dropT: this.t, value: CFG.enemy.xp, pulled: false });
      this.emit({ kind: 'kill', x: e.x, y: e.y });
    }
  }

  private perimeterPoint(): [number, number] {
    const p = this.player;
    const hw = CFG.view.w / 2 + CFG.spawn.margin;
    const hh = CFG.view.h / 2 + CFG.spawn.margin;
    let u = this.rng.next() * 2 * (hw + hh);
    if (u < 2 * hw) return [p.x - hw + u, this.rng.next() < 0.5 ? p.y - hh : p.y + hh];
    u -= 2 * hw;
    return [this.rng.next() < 0.5 ? p.x - hw : p.x + hw, p.y - hh + u];
  }

  private spawn(dt: number) {
    const S = CFG.spawn;
    if (this.t < S.startDelay) return;
    const rate = S.baseRate + S.growthRate * Math.pow(this.t / CFG.runSeconds, S.curve);
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) {
      const n = this.rng.int(S.groupMin, S.groupMax);
      const [px, py] = this.perimeterPoint();
      for (let i = 0; i < n && this.enemies.length < S.maxAlive; i++) {
        const hp = CFG.enemy.hp + (CFG.enemy.hpPerMinute * this.t) / 60;
        this.enemies.push({
          id: this.nextId++,
          x: px + this.rng.range(-12, 12),
          y: py + this.rng.range(-12, 12),
          kx: 0,
          ky: 0,
          hp,
          maxHp: hp,
          flash: 0,
          phase: this.rng.next() * 10,
        });
      }
      this.spawnAcc -= n;
    }
  }

  private cellKey(x: number, y: number): number {
    return (((Math.floor(x / 16) + 32768) & 0xffff) << 16) | ((Math.floor(y / 16) + 32768) & 0xffff);
  }

  private updateEnemies(dt: number) {
    const p = this.player;
    const E = CFG.enemy;
    const decay = Math.exp(-7 * dt);
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.phase += dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > E.leashDistance) {
        [e.x, e.y] = this.perimeterPoint();
        continue;
      }
      e.x += ((dx / d) * E.speed + e.kx) * dt;
      e.y += ((dy / d) * E.speed + e.ky) * dt;
      e.kx *= decay;
      e.ky *= decay;
    }
    // separation so the horde forms a crowd rather than a single point
    const g = this.grid;
    g.clear();
    for (const e of this.enemies) {
      const k = this.cellKey(e.x, e.y);
      const list = g.get(k);
      if (list) list.push(e);
      else g.set(k, [e]);
    }
    const minD = E.radius * 2;
    for (const e of this.enemies) {
      const cx = Math.floor(e.x / 16);
      const cy = Math.floor(e.y / 16);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const list = g.get((((cx + ox + 32768) & 0xffff) << 16) | ((cy + oy + 32768) & 0xffff));
          if (!list) continue;
          for (const o of list) {
            if (o.id <= e.id) continue;
            const sx = o.x - e.x;
            const sy = o.y - e.y;
            const dist = Math.hypot(sx, sy);
            if (dist >= minD || dist < 1e-6) continue;
            const push = ((minD - dist) / 2) * E.separation;
            e.x -= (sx / dist) * push;
            e.y -= (sy / dist) * push;
            o.x += (sx / dist) * push;
            o.y += (sy / dist) * push;
          }
        }
      }
    }
    if (this.invulnerable) return;
    for (const e of this.enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < CFG.player.radius + E.radius) {
        p.hp -= E.contactDamage;
        p.iframe = CFG.player.iframes;
        p.lastHitT = this.t;
        e.kx += (dx / d) * 60;
        e.ky += (dy / d) * 60;
        this.log.hits.push({ t: r3(this.t), dmg: E.contactDamage, enemy: e.id, hpAfter: Math.max(0, p.hp) });
        this.emit({ kind: 'hurt', x: p.x, y: p.y });
        break;
      }
    }
  }

  private updateGems() {
    const p = this.player;
    const G = CFG.gem;
    const step = G.magnetSpeed / 60;
    let picked = false;
    for (const g of this.gems) {
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < G.magnetRadius) g.pulled = true;
      if (g.pulled) {
        const s = Math.min(d, step);
        g.x += (dx / d) * s;
        g.y += (dy / d) * s;
      }
      if (Math.hypot(p.x - g.x, p.y - g.y) <= G.pickupRadius) {
        g.value = -g.value; // mark as collected
        picked = true;
      }
    }
    if (!picked) return;
    const keep: Gem[] = [];
    for (const g of this.gems) {
      if (g.value >= 0) {
        keep.push(g);
        continue;
      }
      this.xp += -g.value;
      this.log.gems.push({ dropT: r3(g.dropT), pickT: r3(this.t) });
      this.emit({ kind: 'pickup', x: g.x, y: g.y });
    }
    this.gems = keep;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level++;
      this.pendingLevelUps++;
      this.log.levelups.push({ t: r3(this.t), level: this.level, choice: null });
      this.emit({ kind: 'levelup', x: p.x, y: p.y });
    }
  }
}
