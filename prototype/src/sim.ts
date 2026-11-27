import { BUILD, CFG } from './config';
import { Rng } from './rng';

export type Setting = 'none' | 'jump' | 'teleport';
/** proto-0.4: how the battlefield is drawn. Drawing only: the rules never read it. */
export type Look = 'flat' | 'hd2d';
export const LOOKS: Look[] = ['flat', 'hd2d'];
/** proto-0.3: the class decides body (hp) and special move */
export type ClassId = 'warrior' | 'mage';
export const CLASSES: ClassId[] = ['warrior', 'mage'];
/** proto-0.5: the class's auto attack. The ring bursts all around; the slash sweeps an arc in front */
export type AttackId = 'ring' | 'slash';
export type UpgradeKind = 'range' | 'speed' | 'damage';
export const UPGRADES: UpgradeKind[] = ['range', 'speed', 'damage'];

export interface Input {
  x: number;
  y: number;
  /** true only on the step the special-move key was pressed */
  special: boolean;
  /** proto-0.6: the mouse pointer in world coordinates (absent for bots and before the mouse moves) */
  aim?: { x: number; y: number };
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
/** One firing of the auto attack: a ring pulse, or (proto-0.5) a warrior's front slash. */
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
  kind: AttackId;
  /** facing at the moment of firing (unit vector); the slash's arc is centred on it */
  dx: number;
  dy: number;
  /** half the opening of the arc, radians (PI for the ring) */
  half: number;
  /** seconds until the hit front has passed (ring growth or blade sweep) */
  expand: number;
  /** seconds the floor light takes to clear afterwards */
  afterglow: number;
}

/**
 * proto-0.5: where the blade of a slash points at progress k (0..1), in canvas angles (y down).
 * The blade sweeps from one side of the arc to the other.
 */
export function slashAngle(pu: Pulse, k: number): number {
  return Math.atan2(pu.dy, pu.dx) - pu.half + 2 * pu.half * easeOutCubic(Math.min(1, k));
}

export type Fx =
  | { kind: 'hit' | 'kill' | 'hurt' | 'pickup' | 'fire' | 'land' | 'levelup'; x: number; y: number }
  | { kind: 'shock'; x: number; y: number; r: number }
  | { kind: 'jump' | 'teleport'; x: number; y: number; tx: number; ty: number };

export interface PulseLog {
  t: number;
  x: number;
  y: number;
  radius: number;
  hits: number;
  kills: number;
  /** proto-0.5: present for the warrior's slash (absent for the ring) */
  kind?: 'slash';
  dir?: [number, number];
}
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
  /** proto-0.2: enemies within analysis.crowdRadius of the start point */
  crowdCount?: number;
  /** proto-0.2: cosine between the move direction and the direction to that crowd's centre (null if no crowd) */
  crowdDot?: number | null;
  /** proto-0.2: enemies the arrival shockwave hit / killed (null until it bursts) */
  shockHits?: number | null;
  shockKills?: number | null;
  /** proto-0.3: enemies within analysis.dangerRadius of the start point */
  nearStart?: number;
  /** proto-0.3: player was hit within analysis.dangerHitWindow seconds before use */
  hitRecent?: boolean;
  /** proto-0.3: player hp / max hp at use */
  hpFrac?: number;
  /** proto-0.3: distance to the nearest enemy right after arriving (null until arrival) */
  destNearest?: number | null;
}
export interface GemLog { dropT: number; pickT: number | null }
export interface LevelLog { t: number; level: number; choice: UpgradeKind | null }
export interface RunLog {
  format: 'hordeweave-run';
  version: 1;
  build: string;
  policy: string;
  setting: Setting;
  /** proto-0.3: chosen class (absent in earlier builds) */
  cls?: ClassId;
  /** proto-0.4: how the battlefield was drawn (absent in earlier builds and in headless bot runs) */
  look?: Look;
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

interface Jump { sx: number; sy: number; tx: number; ty: number; age: number; dur: number; move: number }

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
  /** the auto attack's current stats (kept under the old name; for the warrior they are the slash's) */
  ring = { timer: CFG.ring.firstDelay, radius: CFG.ring.radius, cooldown: CFG.ring.cooldown, damage: CFG.ring.damage };
  attack: AttackId = 'ring';
  /** proto-0.6: the class faces the mouse pointer (warrior) instead of its moving direction */
  aimByPointer = false;
  /** proto-0.6: the pointer this step, if the class aims by pointer and a pointer was given */
  aim: { x: number; y: number } | null = null;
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

  constructor(public seed: number, public setting: Setting, policy = 'human', public cls: ClassId | null = null) {
    this.rng = new Rng(seed);
    if (cls) {
      const c = CFG.classes[cls];
      this.setting = c.move;
      this.player.hp = this.player.maxHp = c.hp;
      this.attack = c.attack;
      this.aimByPointer = c.aim === 'pointer';
    }
    if (this.attack === 'slash') {
      const S = CFG.slash;
      this.ring = { timer: S.firstDelay, radius: S.radius, cooldown: S.cooldown, damage: S.damage };
    }
    this.log = {
      format: 'hordeweave-run',
      version: 1,
      build: BUILD,
      policy,
      setting: this.setting,
      ...(cls ? { cls } : {}),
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

  /** 0..1 while light gathers before the next ring (or the slash marker brightens), else 0 */
  get charge(): number {
    const c = this.attack === 'slash' ? CFG.slash.charge : CFG.ring.charge;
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
    this.aim = this.aimByPointer && input.aim ? input.aim : null;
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
        this.arrive(p.x, p.y, j.move, CFG.move.jump.shockwave);
      }
    } else if (p.moving) {
      p.x += ix * CFG.player.speed * dt;
      p.y += iy * CFG.player.speed * dt;
      if (!this.aim) {
        p.fx = ix;
        p.fy = iy;
      }
    }
    // proto-0.6: a pointer-aiming class faces the pointer whatever it does (kept while the pointer is on it)
    if (this.aim) {
      const vx = this.aim.x - p.x;
      const vy = this.aim.y - p.y;
      const l = Math.hypot(vx, vy);
      if (l > 1) {
        p.fx = vx / l;
        p.fy = vy / l;
      }
    }
    if (input.special && this.setting !== 'none' && p.moveCd <= 0 && !p.jump) this.special();
  }

  /**
   * Where the special move would arrive if used now, and its direction (unit vector).
   * Teleport, and a jump with no pointer: the facing (the moving direction while moving) at full distance.
   * proto-0.6 jump with a pointer: the pointer, or the longest reach toward it when it is farther.
   */
  landing(): { x: number; y: number; dx: number; dy: number } {
    const p = this.player;
    const jump = this.setting === 'jump';
    const reach = jump ? CFG.move.jump.distance : CFG.move.teleport.distance;
    let dist = reach;
    if (jump && this.aim) dist = Math.min(reach, Math.hypot(this.aim.x - p.x, this.aim.y - p.y));
    return { x: p.x + p.fx * dist, y: p.y + p.fy * dist, dx: p.fx, dy: p.fy };
  }

  private special() {
    const p = this.player;
    const kind = this.setting as 'jump' | 'teleport';
    const { x: tx, y: ty, dx, dy } = this.landing();
    // crowd around the start point, to tell "toward the horde" from "away from it"
    let cx = 0;
    let cy = 0;
    let n = 0;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) > CFG.analysis.crowdRadius) continue;
      cx += e.x;
      cy += e.y;
      n++;
    }
    let crowdDot: number | null = null;
    if (n > 0) {
      const vx = cx / n - p.x;
      const vy = cy / n - p.y;
      const l = Math.hypot(vx, vy);
      crowdDot = l > 1e-6 ? Math.round(((vx * dx + vy * dy) / l) * 1000) / 1000 : 0;
    }
    const move = this.log.moves.length;
    this.log.moves.push({
      t: r3(this.t),
      kind,
      from: [r1(p.x), r1(p.y)],
      to: [r1(tx), r1(ty)],
      nearestEnemy: r1(Math.min(9999, this.nearestEnemyDist(p.x, p.y))),
      hitWithin: this.t - p.lastHitT <= CFG.analysis.escapeHitWindow,
      crowdCount: n,
      crowdDot,
      shockHits: null,
      shockKills: null,
      nearStart: this.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) <= CFG.analysis.dangerRadius).length,
      hitRecent: this.t - p.lastHitT <= CFG.analysis.dangerHitWindow,
      hpFrac: Math.round((Math.max(0, p.hp) / p.maxHp) * 1000) / 1000,
      destNearest: null,
    });
    if (kind === 'jump') {
      p.jump = { sx: p.x, sy: p.y, tx, ty, age: 0, dur: CFG.move.jump.duration, move };
      this.emit({ kind: 'jump', x: p.x, y: p.y, tx, ty });
      p.moveCd = CFG.move.jump.cooldown;
    } else {
      this.emit({ kind: 'teleport', x: p.x, y: p.y, tx, ty });
      p.x = tx;
      p.y = ty;
      p.iframe = Math.max(p.iframe, CFG.move.teleport.invulnerable);
      p.moveCd = CFG.move.teleport.cooldown;
      this.arrive(tx, ty, move, CFG.move.teleport.shockwave);
    }
  }

  /** Arrival: record how far the nearest enemy is, then burst the shockwave if this move has one. */
  private arrive(x: number, y: number, move: number, shock: boolean) {
    const m = this.log.moves[move];
    if (m) m.destNearest = r1(Math.min(9999, this.nearestEnemyDist(x, y)));
    if (shock) this.shockwave(x, y, move);
  }

  /** seconds the current class's special move takes to recharge */
  get moveCooldown(): number {
    return this.setting === 'teleport' ? CFG.move.teleport.cooldown : CFG.move.jump.cooldown;
  }

  /** Arrival shockwave: hits every enemy within its radius once, with the ring's current damage. */
  private shockwave(x: number, y: number, move: number) {
    const S = CFG.move.shockwave;
    let hits = 0;
    let kills = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - x, e.y - y) > S.radius + CFG.enemy.radius) continue;
      hits++;
      if (this.damageEnemy(e, x, y, this.ring.damage * S.damageScale, S.knockback)) kills++;
    }
    this.emit({ kind: 'shock', x, y, r: S.radius });
    const m = this.log.moves[move];
    if (m) {
      m.shockHits = hits;
      m.shockKills = kills;
    }
    if (kills > 0) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private updateRing(dt: number) {
    const r = this.ring;
    const p = this.player;
    r.timer -= dt;
    const R = CFG.ring;
    const S = CFG.slash;
    if (r.timer <= 0) {
      r.timer += r.cooldown;
      const slash = this.attack === 'slash';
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
        kind: this.attack,
        // the facing is the moving direction, or the last one while standing still
        dx: p.fx,
        dy: p.fy,
        half: slash ? (S.arcDeg * Math.PI) / 360 : Math.PI,
        expand: slash ? S.sweep : R.expand,
        afterglow: slash ? S.afterglow : R.afterglow,
      });
      // the ring flashes at its centre; the slash's light is drawn at the blade instead
      if (!slash) this.emit({ kind: 'fire', x: p.x, y: p.y });
    }
    for (const pu of this.pulses) {
      pu.age += dt;
      const k = Math.min(1, pu.age / pu.expand);
      if (pu.logged) continue;
      const slash = pu.kind === 'slash';
      const cur = pu.radius * easeOutCubic(k);
      // slash: the blade has swept from -half up to `upTo` (relative to the facing)
      const upTo = -pu.half + 2 * pu.half * easeOutCubic(k);
      for (const e of this.enemies) {
        if (e.hp <= 0 || pu.hit.has(e.id)) continue;
        const ex = e.x - pu.x;
        const ey = e.y - pu.y;
        const d = Math.hypot(ex, ey);
        let inside: boolean;
        if (!slash) inside = d <= cur + CFG.enemy.radius;
        else {
          // in reach, and inside the part of the arc the blade has passed (widened by the enemy's size)
          const rel = Math.atan2(pu.dx * ey - pu.dy * ex, pu.dx * ex + pu.dy * ey);
          const margin = d > CFG.enemy.radius ? Math.asin(CFG.enemy.radius / d) : Math.PI / 2;
          inside = d <= pu.radius + CFG.enemy.radius && rel >= -pu.half - margin && rel <= upTo + margin;
        }
        if (inside) {
          pu.hit.add(e.id);
          pu.hits++;
          if (this.damageEnemy(e, pu.x, pu.y, this.ring.damage, slash ? S.knockback : R.knockback)) pu.kills++;
        }
      }
      if (k >= 1) {
        pu.logged = true;
        this.log.pulses.push({
          t: r3(pu.t),
          x: r1(pu.x),
          y: r1(pu.y),
          radius: r1(pu.radius),
          hits: pu.hits,
          kills: pu.kills,
          ...(slash ? { kind: 'slash' as const, dir: [r3(pu.dx), r3(pu.dy)] as [number, number] } : {}),
        });
      }
    }
    this.pulses = this.pulses.filter((pu) => pu.age < pu.expand + pu.afterglow);
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** Damages and knocks back an enemy from (cx, cy). Returns true if this hit killed it. */
  private damageEnemy(e: Enemy, cx: number, cy: number, dmg: number, knock: number): boolean {
    e.hp -= dmg;
    e.flash = 0.1;
    const d = Math.hypot(e.x - cx, e.y - cy) || 1;
    e.kx += ((e.x - cx) / d) * knock;
    e.ky += ((e.y - cy) / d) * knock;
    this.emit({ kind: 'hit', x: e.x, y: e.y });
    if (e.hp > 0) return false;
    this.kills++;
    this.gems.push({ id: this.nextId++, x: e.x, y: e.y, dropT: this.t, value: CFG.enemy.xp, pulled: false });
    this.emit({ kind: 'kill', x: e.x, y: e.y });
    return true;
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
