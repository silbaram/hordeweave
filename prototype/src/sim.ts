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
export type AttackId = 'ring' | 'slash' | 'bolt';
/** proto-0.10: the mage weapons, fired as bolts */
export type BoltWeapon = 'frost' | 'fire' | 'lightning';
export type UpgradeKind = 'range' | 'speed' | 'damage';
export const UPGRADES: UpgradeKind[] = ['range', 'speed', 'damage'];
/** proto-0.7: a branch of the class's auto attack, picked at the first level-up of a class run */
export type BranchId = 'sword' | 'axe' | 'spear' | 'frost' | 'fire' | 'lightning';
/** proto-0.8: a level-up of a class run with a weapon spends its point on the next cell of tree branch 0, 1 or 2 */
export type TreePick = 'tree0' | 'tree1' | 'tree2';
export const TREE_PICKS: TreePick[] = ['tree0', 'tree1', 'tree2'];
/** proto-0.9: a level-up of a class run with a weapon can instead open key skill slot 0 (right mouse) or 1 (Q) */
export type KeyPick = 'key0' | 'key1';
export const KEY_PICKS: KeyPick[] = ['key0', 'key1'];
/** what a level-up card offers: an upgrade, (proto-0.7) a branch, (proto-0.8) a tree branch, or (proto-0.9) a key skill */
export type Pick = UpgradeKind | BranchId | TreePick | KeyPick;
export const isTree = (k: Pick): k is TreePick => (TREE_PICKS as string[]).includes(k);
export const isKey = (k: Pick): k is KeyPick => (KEY_PICKS as string[]).includes(k);
export const isBranch = (k: Pick): k is BranchId => !(UPGRADES as string[]).includes(k) && !isTree(k) && !isKey(k);
/** proto-0.9: one weapon's key skill as set in the config (CFG.keySkills); each skill uses some of the numbers */
export interface KeySkill {
  id: string;
  key: string;
  name: string;
  desc: string;
  cooldown: number;
  damageScale: number;
  radius?: number;
  arcDeg?: number;
  reach?: number;
  length?: number;
  width?: number;
  pullTo?: number;
  knockback?: number;
  spins?: number;
  stabs?: number;
  duration?: number;
  fly?: number;
  thrust?: number;
  windup?: number;
  delay?: number;
  stun?: number;
  downedScale?: number;
  push?: number;
  freeze?: number;
  frozenScale?: number;
  burn?: number;
  burningScale?: number;
  popRadius?: number;
  popScale?: number;
  popKnockback?: number;
  mark?: number;
  pull?: number;
  /** proto-0.10 support skills: bonus per counted enemy, its cap, and the share of it that speeds up the bolts */
  perEnemy?: number;
  maxBonus?: number;
  rateShare?: number;
}
/** proto-0.10: a support skill's effect while it is on (bonus: extra damage factor, rate: extra firing speed factor) */
export interface Boost { skill: string; until: number; bonus: number; rate: number; count: number }
/** proto-0.9: the area a key skill strikes (also drawn as its marker before it is used) */
export type KeyShape =
  | { kind: 'cone'; x: number; y: number; dx: number; dy: number; r: number; half: number }
  | { kind: 'line'; x: number; y: number; dx: number; dy: number; len: number; width: number }
  | { kind: 'circle'; x: number; y: number; r: number };
/** proto-0.9: one use of a key skill, alive while it plays out (drawn by the views) */
export interface KeyCast {
  skill: KeySkill;
  slot: 0 | 1;
  weapon: BranchId;
  shape: KeyShape;
  age: number;
  dur: number;
  /** enemies already hit (by the current spin or stab for the repeating ones) */
  hit: Set<number>;
  /** spins or stabs done, or 1 once a one-off effect has landed */
  n: number;
  log: KeyLog;
}
/** proto-0.9: a key skill use in the run log: how long after it was ready, and what it hit */
export interface KeyLog { t: number; slot: 0 | 1; skill: string; waited: number; x: number; y: number; hits: number; kills: number }
/** proto-0.8: cells in one tree branch: the stat cells, then the shape cell */
export const branchCells = () => CFG.tree.statCells + 1;

export interface Input {
  x: number;
  y: number;
  /** true only on the step the special-move key was pressed */
  special: boolean;
  /** proto-0.6: the mouse pointer in world coordinates (absent for bots and before the mouse moves) */
  aim?: { x: number; y: number };
  /** proto-0.9: key skill slots 0 (right mouse) and 1 (Q), true only on the step the key was pressed */
  keys?: [boolean, boolean];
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
  /** proto-0.7: seconds left standing still (frozen by frost, knocked down by the axe) */
  stun: number;
  /** proto-0.7: seconds left frozen (frost), for drawing */
  frozen: number;
  /** proto-0.7: seconds left burning (fire); dying while burning bursts */
  burn: number;
  /** proto-0.9: seconds left on the lightning mark (the next ring also strikes and pulls it) */
  mark: number;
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
  /** proto-0.7: the branch this attack belongs to (null: the base slash or ring) */
  branch: BranchId | null;
  /** proto-0.7: axe and spear: length and width of the struck line */
  len: number;
  width: number;
  /** proto-0.7: sword: enemies hit by the return pass (proto-0.8 lightning_chain: enemies hit by the chain) */
  hit2: Set<number>;
  /** proto-0.8: a sword attack with one pass only (proto-0.12: the base sword without sword_return, and sword_wave) */
  single: boolean;
  /** proto-0.8: sword_wave: hits only beyond this distance (a band outside the sword's reach) */
  inner: number;
  /** proto-0.8: axe_split: two more chop lines at plus and minus this angle (radians), 0 for none */
  spread: number;
  /** proto-0.8: damage factor of a follow-up attack (second chop, second thrust, second ring) */
  dmgScale: number;
}

/**
 * proto-0.10: one mage bolt (systems.json classes bolt_*). It flies from (x, y) along (dx, dy) at `speed` up to `reach`
 * and never turns toward an enemy. Ice arrow and fireball stop at the first enemy they touch (the fireball also at the
 * end of its reach) and splash or burst there; the lightning bolt pierces everything on its line.
 */
export interface Bolt {
  id: number;
  t: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  weapon: BoltWeapon;
  speed: number;
  reach: number;
  /** distance flown so far */
  dist: number;
  /** radius it touches enemies with (lightning: half the line's width) */
  size: number;
  /** splash (frost) or burst (fire) radius, 0 for lightning */
  burst: number;
  age: number;
  /** age when it hit or reached its end (-1 while flying) */
  doneAt: number;
  /** where it splashed or burst (the end of the line for lightning) */
  hx: number;
  hy: number;
  hits: number;
  kills: number;
  hit: Set<number>;
  /** lightning_chain: enemies hit through a neighbour */
  hit2: Set<number>;
  dmgScale: number;
  logged: boolean;
  /** lightning: sum of where the hit enemies were pulled to, for lightning_reburst */
  gx: number;
  gy: number;
}

/** proto-0.8: the unit directions an axe chop strikes along (the facing, and with axe_split two more) */
export function chopDirs(pu: Pulse): [number, number][] {
  if (!pu.spread) return [[pu.dx, pu.dy]];
  const out: [number, number][] = [[pu.dx, pu.dy]];
  for (const s of [pu.spread, -pu.spread]) {
    const c = Math.cos(s);
    const n = Math.sin(s);
    out.push([pu.dx * c - pu.dy * n, pu.dx * n + pu.dy * c]);
  }
  return out;
}

/**
 * proto-0.7: the blade's pass at the pulse's age. The base slash has one pass; a two-pass sword (proto-0.12: only
 * with sword_return) sweeps the arc and back (pass 1 runs the other way) with a short gap between. Null during the gap.
 */
export function sweepPass(pu: Pulse): { pass: 0 | 1; k: number } | null {
  if (pu.branch !== 'sword' || pu.single) return { pass: 0, k: Math.min(1, pu.age / pu.expand) };
  const gap = CFG.branches.sword.gap;
  const one = (pu.expand - gap) / 2;
  if (pu.age < one) return { pass: 0, k: pu.age / one };
  if (pu.age < one + gap) return null;
  return { pass: 1, k: Math.min(1, (pu.age - one - gap) / one) };
}

/** proto-0.7: where the blade points in a pass at progress k (canvas angles, y down) */
export function bladeAngle(pu: Pulse, pass: 0 | 1, k: number): number {
  const f = Math.atan2(pu.dy, pu.dx);
  const s = 2 * pu.half * easeOutCubic(Math.min(1, k));
  return pass === 0 ? f - pu.half + s : f + pu.half - s;
}

/**
 * proto-0.5: where the blade of a slash points at progress k (0..1), in canvas angles (y down).
 * The blade sweeps from one side of the arc to the other.
 */
export function slashAngle(pu: Pulse, k: number): number {
  return Math.atan2(pu.dy, pu.dx) - pu.half + 2 * pu.half * easeOutCubic(Math.min(1, k));
}

/** proto-0.8: colour of a small burst (fire burst, spear tip, frost shatter, lightning re-burst) */
export type BurstTone = 'fire' | 'warm' | 'ice' | 'zap';

export type Fx =
  | { kind: 'hit' | 'kill' | 'hurt' | 'pickup' | 'fire' | 'land' | 'levelup'; x: number; y: number }
  | { kind: 'shock' | 'burst'; x: number; y: number; r: number; tone?: BurstTone }
  | { kind: 'jump' | 'teleport' | 'zap'; x: number; y: number; tx: number; ty: number };

export interface PulseLog {
  t: number;
  x: number;
  y: number;
  radius: number;
  hits: number;
  kills: number;
  /** proto-0.5: present for the warrior's slash (absent for the ring). proto-0.10: 'bolt' for a mage bolt (x, y: where it hit) */
  kind?: 'slash' | 'bolt';
  dir?: [number, number];
  /** proto-0.7: present when the attack is a branch */
  branch?: BranchId;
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
export interface LevelLog { t: number; level: number; choice: Pick | null }
/** proto-0.7: a fire burst (an enemy that died burning) and what it hit */
export interface BurstLog { t: number; x: number; y: number; hits: number; kills: number }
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
  /** proto-0.7: the branch picked at the first level-up (absent before it, and in runs without a class) */
  branch?: BranchId;
  /** proto-0.7: fire bursts (fire branch only) */
  bursts?: BurstLog[];
  /** proto-0.8: cells taken in each tree branch, and the shape cells taken */
  tree?: number[];
  shapes?: string[];
  /** proto-0.9: key skill slots opened in the tree, and every key skill use */
  keyOpen?: boolean[];
  keys?: KeyLog[];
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
    /** proto-0.10: the moving direction this step (the teleport goes this way while moving) */
    mx: 0,
    my: 1,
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
  /** proto-0.7: the branch of the auto attack, picked at the first level-up of a class run */
  branch: BranchId | null = null;
  /** proto-0.7: where burning enemies died this step (fire bursts still to resolve) */
  private burstQueue: { x: number; y: number }[] = [];
  /** proto-0.8: cells taken in each branch of the weapon's tree, and the shape cells taken */
  tree = [0, 0, 0];
  shapes = new Set<string>();
  /** proto-0.8: actions due later in the run (second chops and thrusts, delayed bursts), in time order */
  private later: { t: number; fn: () => void }[] = [];
  /** proto-0.8: where frozen enemies shattered this step (frost_shatter) */
  private shatterQueue: { x: number; y: number }[] = [];
  private spreadAcc = 0;

  /** proto-0.9: key skill slots (0: right mouse, 1: Q): opened in the tree, seconds of cooldown left, time it became ready */
  keyOpen = [false, false];
  keyCd = [0, 0];
  private keyReadyAt = [0, 0];
  /** proto-0.9: key skills playing out now */
  casts: KeyCast[] = [];
  /** proto-0.9: the mouse pointer this step for any class (key skills aim with it), null without one */
  pointer: { x: number; y: number } | null = null;
  /** proto-0.10: mage bolts in flight or still glowing where they hit */
  bolts: Bolt[] = [];
  /** proto-0.10: the support skill's effect (off once `until` has passed) */
  boost: Boost = { skill: '', until: -1, bonus: 0, rate: 0, count: 0 };

  /** proto-0.8: the shape cell is taken */
  has(id: string): boolean {
    return this.shapes.has(id);
  }

  /**
   * proto-0.9: the two key skills of a class run with a weapon, else null.
   * proto-0.10: slot 0 (right mouse) is the weapon's attack skill, slot 1 (Q) the class's support skill.
   */
  get keySkills(): readonly [KeySkill, KeySkill] | null {
    if (!this.cls || !this.branch) return null;
    return [CFG.keySkills.weapon[this.branch] as KeySkill, CFG.keySkills.support[this.cls] as KeySkill];
  }

  /** proto-0.10: the support skill is on now */
  get boosted(): boolean {
    return this.t < this.boost.until;
  }

  /** proto-0.10: how far the next bolt flies, its splash or burst radius, and its touch size (null without bolts) */
  get boltGeom(): { weapon: BoltWeapon; reach: number; burst: number; size: number } | null {
    if (this.attack !== 'bolt' || !this.branch) return null;
    const w = this.branch as BoltWeapon;
    const B = CFG.branches;
    const r = this.ring.radius;
    return {
      weapon: w,
      reach: w === 'lightning' ? r * B.lightning.lengthScale : B[w].reach,
      burst: w === 'frost' ? r * B.frost.splashScale : w === 'fire' ? r * B.fire.burstScale : 0,
      size: w === 'lightning' ? B.lightning.width / 2 : B[w].size,
    };
  }

  /** proto-0.10: how many enemies the support skill would count if switched on now */
  get supportCount(): number {
    const s = this.keyShape(1);
    if (!s) return 0;
    let n = 0;
    for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, s)) n++;
    return n;
  }

  /** proto-0.9: points spent in the tree so far (stat and shape cells and opened key skills) */
  get treePoints(): number {
    return this.tree.reduce((a, b) => a + b, 0) + this.keyOpen.filter(Boolean).length;
  }

  /** proto-0.9: slot 1 (Q) opens only once enough points are in the tree */
  keyLocked(slot: number): boolean {
    return slot === 1 && !this.keyOpen[1] && this.treePoints < CFG.keySkills.unlockPoints;
  }

  /** proto-0.9: the slot is open, cooled down, and the caster is on the ground */
  keyReady(slot: number): boolean {
    return this.keyOpen[slot] && this.keyCd[slot] <= 0 && !this.player.jump;
  }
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

  /**
   * proto-0.8: `weapon` is the class's weapon picked at the start (one of the class's branches). A class
   * run without one keeps the base slash or ring and the three upgrades (as in proto-0.6), for bots.
   */
  constructor(public seed: number, public setting: Setting, policy = 'human', public cls: ClassId | null = null, weapon: BranchId | null = null) {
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
    if (cls && weapon && (CFG.classes[cls].branches as readonly BranchId[]).includes(weapon)) {
      this.branch = weapon;
      this.ring.cooldown *= CFG.branches[weapon].cooldownScale;
      // proto-0.12: the sword reaches a little less than the plain slash (사용자 2026-11-28 "범위를 약간 줄이면")
      if (weapon === 'sword') this.ring.radius *= CFG.branches.sword.radiusScale;
      // proto-0.10: a mage with a weapon fires bolts instead of the ring (a mage run without one keeps the ring)
      if (this.attack === 'ring') this.attack = 'bolt';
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
      ...(this.branch ? { branch: this.branch } : {}),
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
    const c = this.attack === 'slash' ? CFG.slash.charge : this.attack === 'bolt' ? CFG.bolt.charge : CFG.ring.charge;
    return this.ring.timer < c ? 1 - this.ring.timer / c : 0;
  }

  private emit(f: Fx) {
    if (this.recordFx) this.fx.push(f);
  }

  step(dt: number, input: Input) {
    if (this.over || this.pendingLevelUps > 0) return;
    this.t += dt;
    this.updatePlayer(dt, input);
    if (this.keySkills) this.updateKeys(dt, input);
    this.updateRing(dt);
    this.spawn(dt);
    this.updateEnemies(dt);
    if (this.branch === 'fire') this.updateBurning(dt);
    this.updateGems();
    if (this.player.hp <= 0) this.finish('dead');
    else if (this.t >= CFG.runSeconds) this.finish('clear');
  }

  /**
   * proto-0.8: the run spends level-ups on the weapon's tree (a class run with a weapon, while a cell is left).
   * proto-0.9: the two key skill cells count as cells of the tree.
   */
  get usesTree(): boolean {
    return this.cls !== null && this.branch !== null && (this.tree.some((n) => n < branchCells()) || this.keyOpen.some((o) => !o));
  }

  /** what the pending level-up offers, in card order: the three tree branches and (proto-0.9) the two key skills, or the three upgrades */
  offer(): readonly Pick[] {
    return this.usesTree ? [...TREE_PICKS, ...KEY_PICKS] : UPGRADES;
  }

  /** proto-0.9: opens a key skill slot, ready at once */
  private openKey(slot: number) {
    this.keyOpen[slot] = true;
    this.keyCd[slot] = 0;
    this.keyReadyAt[slot] = this.t;
    this.log.keyOpen = [...this.keyOpen];
  }

  /**
   * Takes the pending level-up. A tree pick takes the next cell of that branch (ignored if the branch is
   * full). An upgrade kind from a bot that only knows upgrades takes the branch in the same card position,
   * or the next one with room (proto-0.9: and once every branch is full, the next key skill it can open).
   * proto-0.9: a key pick opens that key skill (ignored if it is open or still locked).
   */
  choose(kind: Pick) {
    if (this.pendingLevelUps <= 0 || isBranch(kind)) return;
    let picked: Pick = kind;
    if (this.usesTree && isKey(kind)) {
      const s = KEY_PICKS.indexOf(kind);
      if (this.keyOpen[s] || this.keyLocked(s)) return;
      this.openKey(s);
    } else if (this.usesTree) {
      const cells = branchCells();
      let i = isTree(kind) ? TREE_PICKS.indexOf(kind) : Math.max(0, UPGRADES.indexOf(kind as UpgradeKind));
      if (isTree(kind) && this.tree[i] >= cells) return;
      for (let n = 0; n < 3 && this.tree[i] >= cells; n++) i = (i + 1) % 3;
      if (this.tree[i] >= cells) {
        const s = this.keyOpen.findIndex((o, j) => !o && !this.keyLocked(j));
        if (s < 0) return;
        this.openKey(s);
        picked = KEY_PICKS[s];
      } else {
        const br = CFG.trees[this.branch!][i];
        const cell = this.tree[i]++;
        if (cell < CFG.tree.statCells) this.upgrade(br.stat as UpgradeKind);
        else this.shapes.add(br.shape.id);
        this.log.tree = [...this.tree];
        if (this.shapes.size) this.log.shapes = [...this.shapes];
        picked = TREE_PICKS[i];
      }
    } else {
      if (isTree(kind) || isKey(kind)) return;
      this.upgrade(kind);
    }
    const open = this.log.levelups.find((l) => l.choice === null);
    if (open) open.choice = picked;
    this.pendingLevelUps--;
  }

  private upgrade(kind: UpgradeKind) {
    const u = CFG.upgrades;
    if (kind === 'range') this.ring.radius *= u.range;
    else if (kind === 'speed') this.ring.cooldown *= u.speed;
    else this.ring.damage *= u.damage;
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
      p.mx = ix;
      p.my = iy;
    }
    this.aim = this.aimByPointer && input.aim ? input.aim : null;
    this.pointer = input.aim ?? null;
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
   * proto-0.10: the mage now faces the pointer, so the teleport keeps its rule explicitly: the moving direction
   * while moving, the facing when standing still (systems.json special_move use).
   */
  landing(): { x: number; y: number; dx: number; dy: number } {
    const p = this.player;
    const jump = this.setting === 'jump';
    const reach = jump ? CFG.move.jump.distance : CFG.move.teleport.distance;
    let dist = reach;
    if (jump && this.aim) dist = Math.min(reach, Math.hypot(this.aim.x - p.x, this.aim.y - p.y));
    const [dx, dy] = !jump && p.moving ? [p.mx, p.my] : [p.fx, p.fy];
    return { x: p.x + dx * dist, y: p.y + dy * dist, dx, dy };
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
      // proto-0.10: the support skill does not strengthen the landing shockwave (systems.json key_skill sp_warrior)
      if (this.damageEnemy(e, x, y, this.ring.damage * S.damageScale, S.knockback, false, true)) kills++;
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
    // proto-0.10: the mage's support skill also fires the bolts faster while it is on
    r.timer -= this.boosted && this.attack === 'bolt' ? dt * (1 + this.boost.rate) : dt;
    // proto-0.8: follow-ups that are due (second chops and thrusts, the sword's third pass, delayed bursts)
    if (this.later.length > 0) {
      const due = this.later.filter((a) => a.t <= this.t);
      if (due.length > 0) {
        this.later = this.later.filter((a) => a.t > this.t);
        for (const a of due) a.fn();
      }
    }
    if (r.timer <= 0) {
      r.timer += r.cooldown;
      if (this.attack === 'bolt') {
        this.shootBolt();
        // proto-0.10 frost_double: a second, weaker arrow a moment later (from where the mage is then)
        if (this.branch === 'frost' && this.has('frost_double')) {
          const D = CFG.shapes.frost_double;
          this.later.push({ t: this.t + D.delay, fn: () => this.shootBolt(D.damageScale) });
        }
      } else {
        const slash = this.attack === 'slash';
        const pu = this.makePulse(p.x, p.y, p.fx, p.fy);
        this.pulses.push(pu);
        // the ring flashes at its centre; the slash's light is drawn at the blade instead
        if (!slash) this.emit({ kind: 'fire', x: p.x, y: p.y });
        if (this.shapes.size > 0) this.followUps(pu);
      }
    }
    if (this.bolts.length > 0) this.updateBolts(dt);
    const er = CFG.enemy.radius;
    for (const pu of this.pulses) {
      pu.age += dt;
      const k = Math.min(1, pu.age / pu.expand);
      if (pu.logged) continue;
      const slash = pu.kind === 'slash';
      const cur = pu.radius * easeOutCubic(k);
      const sw = slash && (pu.branch === null || pu.branch === 'sword') ? sweepPass(pu) : null;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x - pu.x;
        const ey = e.y - pu.y;
        const d = Math.hypot(ex, ey);
        // along / across the facing, for the line attacks
        const along = pu.dx * ex + pu.dy * ey;
        const across = Math.abs(pu.dx * ey - pu.dy * ex);
        let inside = false;
        let second = false;
        if (!slash) inside = !pu.hit.has(e.id) && d <= cur + er;
        else if (pu.branch === 'axe') {
          // the chop lands once, when the drop is over (proto-0.8 axe_split: along any of its lines)
          inside =
            k >= 1 &&
            !pu.hit.has(e.id) &&
            chopDirs(pu).some(([cx, cy]) => {
              const a = cx * ex + cy * ey;
              return a >= -er && a <= pu.len + er && Math.abs(cx * ey - cy * ex) <= pu.width / 2 + er;
            });
        } else if (pu.branch === 'spear') {
          inside = !pu.hit.has(e.id) && along >= -er && along <= pu.len * easeOutCubic(k) + er && across <= pu.width / 2 + er;
        } else if (sw) {
          // in reach, and inside the part of the arc the blade has passed in this pass (widened by the enemy's size)
          second = sw.pass === 1;
          if ((second ? pu.hit2 : pu.hit).has(e.id) || d > pu.radius + er || d < pu.inner - er) continue;
          const rel = Math.atan2(pu.dx * ey - pu.dy * ex, pu.dx * ex + pu.dy * ey);
          const margin = d > er ? Math.asin(er / d) : Math.PI / 2;
          const s = 2 * pu.half * easeOutCubic(sw.k);
          inside = second ? rel <= pu.half + margin && rel >= pu.half - s - margin : rel >= -pu.half - margin && rel <= -pu.half + s + margin;
        }
        if (!inside) continue;
        (second ? pu.hit2 : pu.hit).add(e.id);
        pu.hits++;
        if (this.strike(pu, e, d, along, second)) pu.kills++;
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
          ...(pu.branch ? { branch: pu.branch } : {}),
        });
      }
    }
    this.resolveBursts();
    this.pulses = this.pulses.filter((pu) => pu.age < pu.expand + pu.afterglow);
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /**
   * One hit of an auto attack on an enemy at distance d (along: distance ahead along the facing).
   * The base slash and ring push the enemy out; proto-0.7 branches change damage and what the hit does.
   * Returns true if it killed.
   */
  private strike(pu: Pulse, e: Enemy, d: number, along: number, second = false): boolean {
    const B = CFG.branches;
    const H = CFG.shapes;
    let dmg = this.ring.damage * pu.dmgScale;
    let knock = pu.kind === 'slash' ? CFG.slash.knockback : CFG.ring.knockback;
    let gather = false;
    switch (pu.branch) {
      case 'sword':
        dmg *= B.sword.damageScale * (pu.inner > 0 ? H.sword_wave.damageScale : 1) * (second ? H.sword_return.damageScale : 1);
        knock *= B.sword.knockbackScale;
        // proto-0.8 sword_launch: the last pass sends them flying (proto-0.12: the only pass, or the pass back with
        // sword_return; never sword_wave's band)
        if ((second || (pu.single && pu.inner === 0)) && this.has('sword_launch')) knock = H.sword_launch.knockback;
        break;
      case 'axe':
        dmg *= B.axe.damageScale;
        // proto-0.8 axe_crush: an enemy already knocked down takes more
        if (e.stun > 0 && this.has('axe_crush')) dmg *= H.axe_crush.damageScale;
        knock = B.axe.knockback;
        e.stun = Math.max(e.stun, B.axe.stun);
        break;
      case 'spear': {
        const near = 1 - Math.min(1, Math.max(0, along) / Math.max(1, pu.len));
        dmg *= B.spear.damageScale * (B.spear.farScale + (B.spear.nearScale - B.spear.farScale) * near);
        knock = B.spear.knockback;
        gather = this.has('spear_gather');
        break;
      }
      case 'frost':
        dmg *= B.frost.damageScale;
        // proto-0.8 frost_brittle: an enemy already frozen takes more
        if (e.frozen > 0 && this.has('frost_brittle')) dmg *= H.frost_brittle.damageScale;
        knock = 0;
        e.stun = Math.max(e.stun, B.frost.freeze);
        e.frozen = Math.max(e.frozen, B.frost.freeze);
        break;
      case 'fire':
        dmg *= B.fire.damageScale;
        e.burn = B.fire.burn;
        break;
      case 'lightning':
        dmg *= B.lightning.damageScale;
        // pulled toward the centre: a knockback toward it that travels about pull x distance (knockback decays at 7/s)
        knock = -7 * B.lightning.pull * d;
        if (this.has('lightning_stun')) e.stun = Math.max(e.stun, H.lightning_stun.stun);
        this.emit({ kind: 'zap', x: pu.x, y: pu.y, tx: e.x, ty: e.y });
        break;
    }
    const killed = this.damageEnemy(e, pu.x, pu.y, dmg, knock);
    // proto-0.8 spear_gather: pierced enemies are pulled toward the spear's line
    if (gather) {
      const side = pu.dx * (e.y - pu.y) - pu.dy * (e.x - pu.x);
      const k = 7 * H.spear_gather.pull * side;
      e.kx += pu.dy * k;
      e.ky -= pu.dx * k;
    }
    // proto-0.8 lightning_chain: neighbours inside the ring that touch this enemy are hit too, once per ring
    if (pu.branch === 'lightning' && this.has('lightning_chain')) {
      const C = H.lightning_chain;
      for (const n of this.enemies) {
        if (n === e || n.hp <= 0 || pu.hit2.has(n.id)) continue;
        if (Math.hypot(n.x - e.x, n.y - e.y) > C.link || Math.hypot(n.x - pu.x, n.y - pu.y) > pu.radius + CFG.enemy.radius) continue;
        pu.hit2.add(n.id);
        this.emit({ kind: 'zap', x: e.x, y: e.y, tx: n.x, ty: n.y });
        if (this.damageEnemy(n, e.x, e.y, this.ring.damage * pu.dmgScale * C.damageScale, 0)) pu.kills++;
      }
    }
    return killed;
  }

  /**
   * proto-0.8: a pulse of the current attack from (x, y) facing (dx, dy), with the current stats.
   * `o` overrides fields (follow-ups: a single pass, a band, a smaller ring, a weaker second chop).
   */
  private makePulse(x: number, y: number, dx: number, dy: number, o: Partial<Pulse> = {}): Pulse {
    const r = this.ring;
    const R = CFG.ring;
    const S = CFG.slash;
    const slash = this.attack === 'slash';
    const b = this.branch;
    const B = CFG.branches;
    // proto-0.7: how long the hit front takes, per branch (sword: one pass, proto-0.12 two passes and a gap with
    // sword_return; axe: the drop; spear: the thrust)
    const back = b === 'sword' && this.has('sword_return');
    const expand = !slash ? R.expand : back ? 2 * S.sweep + B.sword.gap : b === 'axe' ? B.axe.drop : b === 'spear' ? B.spear.thrust : S.sweep;
    const len = b === 'axe' ? r.radius * B.axe.lengthScale : b === 'spear' ? r.radius * B.spear.lengthScale : r.radius;
    return {
      id: this.nextId++,
      t: this.t,
      x,
      y,
      radius: r.radius,
      age: 0,
      hits: 0,
      kills: 0,
      hit: new Set(),
      logged: false,
      kind: this.attack,
      // the facing is the moving direction, or the last one while standing still
      dx,
      dy,
      half: slash ? (S.arcDeg * Math.PI) / 360 : Math.PI,
      expand,
      afterglow: slash ? S.afterglow : R.afterglow,
      branch: b,
      len,
      width: b === 'axe' ? B.axe.width : b === 'spear' ? B.spear.width : 0,
      hit2: new Set(),
      single: b === 'sword' && !back,
      inner: 0,
      spread: b === 'axe' && this.has('axe_split') ? (CFG.shapes.axe_split.angleDeg * Math.PI) / 180 : 0,
      dmgScale: 1,
      ...o,
    };
  }

  /** proto-0.8: schedules the follow-ups of an attack that the taken shape cells add */
  private followUps(pu: Pulse) {
    const H = CFG.shapes;
    const p = this.player;
    const at = (delay: number, fn: () => void) => this.later.push({ t: this.t + delay, fn });
    const again = (o: Partial<Pulse>) => () => this.pulses.push(this.makePulse(p.x, p.y, p.fx, p.fy, o));
    switch (pu.branch) {
      case 'sword':
        if (this.has('sword_wave')) {
          const r = pu.radius;
          at(pu.expand, again({ single: true, expand: H.sword_wave.sweep, inner: r, radius: r + H.sword_wave.reach }));
        }
        break;
      case 'axe':
        if (this.has('axe_double')) at(H.axe_double.delay, again({ dmgScale: H.axe_double.damageScale }));
        break;
      case 'spear': {
        if (this.has('spear_double')) at(H.spear_double.delay, again({ dmgScale: H.spear_double.damageScale }));
        if (this.has('spear_tip')) {
          const T = H.spear_tip;
          const tx = pu.x + pu.dx * pu.len;
          const ty = pu.y + pu.dy * pu.len;
          at(pu.expand, () => this.pop(tx, ty, T.radius, this.ring.damage * T.damageScale, T.knockback, 'warm'));
        }
        break;
      }
      // proto-0.10: the mage weapons are bolts; their follow-ups (frost_double, lightning_reburst) are in updateRing and updateBolts
    }
  }

  /** proto-0.8: a small burst that hits every enemy within r once (spear tip, lightning re-burst) */
  private pop(x: number, y: number, r: number, dmg: number, knock: number, tone: BurstTone) {
    const reach = r + CFG.enemy.radius;
    for (const e of this.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > reach) continue;
      this.damageEnemy(e, x, y, dmg, knock);
    }
    this.emit({ kind: 'burst', x, y, r, tone });
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  // ---------- proto-0.10: mage bolts (systems.json classes bolt_*)

  /** fires one bolt of the mage's weapon from the mage along its facing (the pointer), with the current stats */
  private shootBolt(dmgScale = 1) {
    const p = this.player;
    const w = this.branch as BoltWeapon;
    const g = this.boltGeom!;
    const b: Bolt = {
      id: this.nextId++,
      t: this.t,
      x: p.x,
      y: p.y,
      dx: p.fx,
      dy: p.fy,
      weapon: w,
      speed: CFG.branches[w].speed,
      reach: g.reach,
      dist: 0,
      size: g.size,
      burst: g.burst,
      age: 0,
      doneAt: -1,
      hx: p.x,
      hy: p.y,
      hits: 0,
      kills: 0,
      hit: new Set(),
      hit2: new Set(),
      dmgScale,
      logged: false,
      gx: 0,
      gy: 0,
    };
    this.bolts.push(b);
    // the lightning bolt shows its whole line at once (it flies too fast to follow)
    if (w === 'lightning') this.emit({ kind: 'zap', x: p.x, y: p.y, tx: p.x + b.dx * b.reach, ty: p.y + b.dy * b.reach });
  }

  /** moves the bolts on, hits what they pass, and logs each one once it is done */
  private updateBolts(dt: number) {
    const er = CFG.enemy.radius;
    for (const b of this.bolts) {
      b.age += dt;
      if (b.doneAt >= 0) continue;
      const from = b.dist;
      const to = Math.min(b.reach, b.dist + b.speed * dt);
      b.dist = to;
      let first: Enemy | null = null;
      let firstAlong = Infinity;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const ex = e.x - b.x;
        const ey = e.y - b.y;
        const along = b.dx * ex + b.dy * ey;
        if (along < from - er || along > to + er || Math.abs(b.dx * ey - b.dy * ex) > b.size + er) continue;
        if (b.weapon === 'lightning') {
          if (b.hit.has(e.id)) continue;
          b.hit.add(e.id);
          b.hits++;
          if (this.boltPierce(b, e)) b.kills++;
        } else if (along < firstAlong) {
          first = e;
          firstAlong = along;
        }
      }
      if (first) this.boltLand(b, first.x, first.y);
      else if (to >= b.reach) {
        const ex = b.x + b.dx * b.reach;
        const ey = b.y + b.dy * b.reach;
        // the fireball bursts at the end of its reach; the ice arrow just fades; the lightning line is over
        if (b.weapon === 'fire') this.boltLand(b, ex, ey);
        else {
          b.doneAt = b.age;
          b.hx = ex;
          b.hy = ey;
        }
        if (b.weapon === 'lightning' && b.hits > 0 && this.has('lightning_reburst')) {
          const L = CFG.shapes.lightning_reburst;
          const [cx, cy] = [b.gx / b.hits, b.gy / b.hits];
          this.later.push({ t: this.t + L.delay, fn: () => this.pop(cx, cy, this.ring.radius * L.radiusScale, this.ring.damage * L.damageScale, L.knockback, 'zap') });
        }
      }
    }
    for (const b of this.bolts) {
      if (b.doneAt < 0 || b.logged) continue;
      b.logged = true;
      this.log.pulses.push({
        t: r3(b.t),
        x: r1(b.hx),
        y: r1(b.hy),
        radius: r1(b.weapon === 'lightning' ? b.reach : b.burst),
        hits: b.hits,
        kills: b.kills,
        kind: 'bolt',
        dir: [r3(b.dx), r3(b.dy)],
        branch: b.weapon,
      });
    }
    this.resolveBursts();
    this.bolts = this.bolts.filter((b) => b.doneAt < 0 || b.age - b.doneAt < CFG.bolt.afterglow);
  }

  /** the ice arrow's splash or the fireball's burst at (x, y) */
  private boltLand(b: Bolt, x: number, y: number) {
    const B = CFG.branches;
    const H = CFG.shapes;
    b.doneAt = b.age;
    b.hx = x;
    b.hy = y;
    const reach = b.burst + CFG.enemy.radius;
    for (const e of this.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > reach) continue;
      b.hits++;
      let killed: boolean;
      if (b.weapon === 'frost') {
        // frost_brittle (금 간 얼음): an enemy already frozen takes more
        const brittle = e.frozen > 0 && this.has('frost_brittle') ? H.frost_brittle.damageScale : 1;
        // frozen before the hit, as the frost ring did, so one that dies of it shatters (frost_shatter)
        e.stun = Math.max(e.stun, B.frost.freeze);
        e.frozen = Math.max(e.frozen, B.frost.freeze);
        killed = this.damageEnemy(e, x, y, this.ring.damage * b.dmgScale * B.frost.damageScale * brittle, 0);
      } else {
        // set alight before the hit, so one that dies of it bursts too
        e.burn = B.fire.burn;
        killed = this.damageEnemy(e, x, y, this.ring.damage * b.dmgScale * B.fire.damageScale, B.fire.knockback);
      }
      if (killed) b.kills++;
    }
    this.emit({ kind: 'burst', x, y, r: b.burst, tone: b.weapon === 'frost' ? 'ice' : 'fire' });
  }

  /** the lightning bolt passing through an enemy: a hit, a pull toward the bolt's line, and (lightning_chain) its neighbours */
  private boltPierce(b: Bolt, e: Enemy): boolean {
    const B = CFG.branches.lightning;
    const H = CFG.shapes;
    const along = b.dx * (e.x - b.x) + b.dy * (e.y - b.y);
    b.gx += b.x + b.dx * along;
    b.gy += b.y + b.dy * along;
    const killed = this.damageEnemy(e, e.x, e.y, this.ring.damage * b.dmgScale * B.damageScale, 0);
    if (!killed) {
      // pulled toward the line: a knockback across it that travels about pull x the distance (knockback decays at 7/s)
      const side = b.dx * (e.y - b.y) - b.dy * (e.x - b.x);
      const k = 7 * B.pull * side;
      e.kx += b.dy * k;
      e.ky -= b.dx * k;
      if (this.has('lightning_stun')) e.stun = Math.max(e.stun, H.lightning_stun.stun);
    }
    if (this.has('lightning_chain')) {
      const C = H.lightning_chain;
      for (const n of this.enemies) {
        if (n === e || n.hp <= 0 || b.hit.has(n.id) || b.hit2.has(n.id)) continue;
        if (Math.hypot(n.x - e.x, n.y - e.y) > C.link) continue;
        b.hit2.add(n.id);
        this.emit({ kind: 'zap', x: e.x, y: e.y, tx: n.x, ty: n.y });
        if (this.damageEnemy(n, e.x, e.y, this.ring.damage * b.dmgScale * C.damageScale, 0)) b.kills++;
      }
    }
    return killed;
  }

  // ---------- proto-0.9: key skills (systems.json key_skill)

  /** unit direction from the caster toward the pointer (the facing without a pointer) */
  private keyDir(): [number, number] {
    const p = this.player;
    if (this.pointer) {
      const vx = this.pointer.x - p.x;
      const vy = this.pointer.y - p.y;
      const l = Math.hypot(vx, vy);
      if (l > 1) return [vx / l, vy / l];
    }
    return [p.fx, p.fy];
  }

  /** the pointer, pulled in to `reach` from the caster (without a pointer: defaultReach along the facing) */
  private keyPoint(reach: number): [number, number] {
    const p = this.player;
    if (this.pointer) {
      const vx = this.pointer.x - p.x;
      const vy = this.pointer.y - p.y;
      const l = Math.hypot(vx, vy);
      const k = l > reach ? reach / l : 1;
      return [p.x + vx * k, p.y + vy * k];
    }
    const d = Math.min(reach, CFG.keySkills.defaultReach);
    return [p.x + p.fx * d, p.y + p.fy * d];
  }

  /** where the key skill in this slot would strike if used now (its marker shows the same area) */
  keyShape(slot: number): KeyShape | null {
    const ks = this.keySkills?.[slot];
    if (!ks) return null;
    const p = this.player;
    const [dx, dy] = this.keyDir();
    switch (ks.id) {
      case 'spear_barrage':
        return { kind: 'cone', x: p.x, y: p.y, dx, dy, r: ks.radius!, half: (ks.arcDeg! * Math.PI) / 360 };
      case 'frost_break':
      case 'fire_blast':
      case 'lightning_bolt': {
        // proto-0.10: frost_break moved from around the mage to the pointer (the arrows freeze enemies far away)
        const [x, y] = this.keyPoint(ks.reach!);
        return { kind: 'circle', x, y, r: ks.radius! };
      }
      default:
        // sword_spin, axe_quake, and (proto-0.10) the support skills' counting circle: around the caster
        return { kind: 'circle', x: p.x, y: p.y, r: ks.radius! };
    }
  }

  /** an enemy is inside the shape (a line only up to `upto` of its length), widened by the enemy's size */
  private inShape(e: Enemy, s: KeyShape, upto = 1): boolean {
    const er = CFG.enemy.radius;
    const ex = e.x - s.x;
    const ey = e.y - s.y;
    if (s.kind === 'circle') return Math.hypot(ex, ey) <= s.r + er;
    if (s.kind === 'line') {
      const a = s.dx * ex + s.dy * ey;
      return a >= -er && a <= s.len * upto + er && Math.abs(s.dx * ey - s.dy * ex) <= s.width / 2 + er;
    }
    const d = Math.hypot(ex, ey);
    if (d > s.r + er) return false;
    if (d < er) return true;
    const rel = Math.atan2(s.dx * ey - s.dy * ex, s.dx * ex + s.dy * ey);
    return Math.abs(rel) <= s.half + Math.asin(Math.min(1, er / d));
  }

  /** cooldowns, presses, and the casts playing out */
  private updateKeys(dt: number, input: Input) {
    for (let s = 0; s < 2; s++) {
      if (!this.keyOpen[s] || this.keyCd[s] <= 0) continue;
      this.keyCd[s] -= dt;
      if (this.keyCd[s] <= 0) {
        this.keyCd[s] = 0;
        this.keyReadyAt[s] = this.t;
      }
    }
    if (input.keys) for (let s = 0; s < 2; s++) if (input.keys[s] && this.keyReady(s)) this.cast(s as 0 | 1);
    if (this.casts.length === 0) return;
    for (const c of this.casts) {
      c.age += dt;
      this.playCast(c);
    }
    this.casts = this.casts.filter((c) => c.age < c.dur);
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private cast(slot: 0 | 1) {
    const ks = this.keySkills![slot];
    const shape = this.keyShape(slot)!;
    this.keyCd[slot] = ks.cooldown;
    const log: KeyLog = { t: r3(this.t), slot, skill: ks.id, waited: r3(this.t - this.keyReadyAt[slot]), x: r1(shape.x), y: r1(shape.y), hits: 0, kills: 0 };
    (this.log.keys ??= []).push(log);
    const dur =
      ks.id === 'sword_spin' || ks.id === 'spear_barrage'
        ? ks.duration!
        : ks.id === 'axe_quake'
          ? ks.windup! + 0.35
          : ks.id === 'lightning_bolt'
            ? ks.delay! + 0.35
            : ks.id === 'shout' || ks.id === 'drain'
              ? 0.45
              : 0.35;
    const c: KeyCast = { skill: ks, slot, weapon: this.branch!, shape, age: 0, dur, hit: new Set(), n: 0, log };
    this.casts.push(c);
    this.playCast(c);
  }

  /** one hit of a key skill; counts it in the cast's log */
  private keyHit(c: KeyCast, e: Enemy, dmgScale: number, knock: number, from = c.shape): boolean {
    c.log.hits++;
    const killed = this.damageEnemy(e, from.x, from.y, this.ring.damage * dmgScale, knock);
    if (killed) c.log.kills++;
    return killed;
  }

  /** what a cast does at its current age */
  private playCast(c: KeyCast) {
    const ks = c.skill;
    const s = c.shape;
    const p = this.player;
    const once = () => (c.n === 0 ? ((c.n = 1), true) : false);
    switch (ks.id) {
      case 'shout':
      case 'drain': {
        // proto-0.10 support skills: count the enemies in the circle now; stronger the more there are, for a while
        if (!once()) return;
        let n = 0;
        for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, s)) n++;
        const bonus = Math.min(ks.maxBonus!, ks.perEnemy! * n);
        this.boost = { skill: ks.id, until: this.t + ks.duration!, bonus, rate: bonus * (ks.rateShare ?? 0), count: n };
        c.log.hits = n;
        return;
      }
      case 'sword_spin':
      case 'spear_barrage': {
        // the spin follows the warrior; the stabs stay where they were aimed
        if (ks.id === 'sword_spin') {
          s.x = p.x;
          s.y = p.y;
        }
        const times = ks.id === 'sword_spin' ? ks.spins! : ks.stabs!;
        const due = Math.min(times, Math.floor((c.age / c.dur) * times) + 1);
        while (c.n < due) {
          c.n++;
          for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, s)) this.keyHit(c, e, ks.damageScale, ks.knockback!);
        }
        return;
      }
      case 'axe_quake': {
        if (c.age < ks.windup! || !once()) return;
        for (const e of this.enemies) {
          if (e.hp <= 0 || !this.inShape(e, s)) continue;
          this.keyHit(c, e, ks.damageScale * (e.stun > 0 ? ks.downedScale! : 1), 0);
        }
        return;
      }
      case 'frost_break': {
        if (!once()) return;
        for (const e of this.enemies) {
          if (e.hp <= 0 || !this.inShape(e, s)) continue;
          const frozen = e.frozen > 0;
          if (frozen) this.emit({ kind: 'burst', x: e.x, y: e.y, r: 14, tone: 'ice' });
          if (!this.keyHit(c, e, frozen ? ks.frozenScale! : ks.damageScale, 0) && frozen) {
            e.frozen = 0;
            e.stun = 0;
          }
        }
        return;
      }
      case 'fire_blast': {
        if (!once()) return;
        const pops: [number, number][] = [];
        for (const e of this.enemies) {
          if (e.hp <= 0 || !this.inShape(e, s)) continue;
          const burning = e.burn > 0;
          if (burning) {
            // its own pop replaces the burning-death burst
            e.burn = 0;
            pops.push([e.x, e.y]);
          }
          this.keyHit(c, e, burning ? ks.burningScale! : ks.damageScale, 0);
        }
        for (const [x, y] of pops) {
          const reach = ks.popRadius! + CFG.enemy.radius;
          for (const e of this.enemies) {
            if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > reach) continue;
            this.keyHit(c, e, ks.popScale!, ks.popKnockback!, { kind: 'circle', x, y, r: ks.popRadius! });
          }
          this.emit({ kind: 'burst', x, y, r: ks.popRadius!, tone: 'fire' });
        }
        return;
      }
      case 'lightning_bolt': {
        if (c.age < ks.delay! || !once()) return;
        for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, s)) this.keyHit(c, e, ks.damageScale, ks.knockback!);
        if (s.kind === 'circle') this.emit({ kind: 'shock', x: s.x, y: s.y, r: s.r });
        return;
      }
    }
  }

  /** proto-0.8: burning enemies take damage over time (fire_dot) and set touching enemies alight (fire_spread) */
  private updateBurning(dt: number) {
    const H = CFG.shapes;
    const dot = this.has('fire_dot');
    const spread = this.has('fire_spread');
    if (!dot && !spread) return;
    if (dot) {
      const per = this.ring.damage * H.fire_dot.perSecond * dt;
      for (const e of this.enemies) if (e.burn > 0 && e.hp > 0) this.damageEnemy(e, e.x, e.y, per, 0, true);
    }
    if (spread) {
      this.spreadAcc += dt;
      if (this.spreadAcc >= H.fire_spread.interval) {
        this.spreadAcc -= H.fire_spread.interval;
        const reach = 2 * CFG.enemy.radius + H.fire_spread.reach;
        const burning = this.enemies.filter((e) => e.burn > 0 && e.hp > 0);
        for (const b of burning) {
          for (const e of this.enemies) {
            if (e.burn > 0 || e.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > reach) continue;
            e.burn = CFG.branches.fire.burn;
          }
        }
      }
    }
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /**
   * proto-0.7: enemies that died burning burst where they fell, hitting and pushing those around them (may chain).
   * proto-0.8: fire_big widens the burst; frost_shatter: frozen enemies that died freeze those around them.
   */
  private resolveBursts() {
    if (this.shatterQueue.length > 0) {
      const Z = CFG.shapes.frost_shatter;
      const reach = Z.radius + CFG.enemy.radius;
      for (const s of this.shatterQueue) {
        for (const e of this.enemies) {
          if (e.hp <= 0 || Math.hypot(e.x - s.x, e.y - s.y) > reach) continue;
          e.stun = Math.max(e.stun, Z.freeze);
          e.frozen = Math.max(e.frozen, Z.freeze);
        }
        this.emit({ kind: 'burst', x: s.x, y: s.y, r: Z.radius, tone: 'ice' });
      }
      this.shatterQueue = [];
    }
    if (this.burstQueue.length === 0) return;
    const F = CFG.branches.fire;
    const radius = F.burstRadius * (this.has('fire_big') ? CFG.shapes.fire_big.radiusScale : 1);
    const reach = radius + CFG.enemy.radius;
    let guard = 0;
    while (this.burstQueue.length > 0 && guard++ < 400) {
      const b = this.burstQueue.shift()!;
      let hits = 0;
      let kills = 0;
      for (const e of this.enemies) {
        if (e.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > reach) continue;
        hits++;
        if (this.damageEnemy(e, b.x, b.y, this.ring.damage * F.burstDamageScale, F.burstKnockback)) kills++;
      }
      this.emit({ kind: 'burst', x: b.x, y: b.y, r: radius, tone: 'fire' });
      (this.log.bursts ??= []).push({ t: r3(this.t), x: r1(b.x), y: r1(b.y), hits, kills });
    }
    this.burstQueue = [];
  }

  /**
   * Damages and knocks back an enemy from (cx, cy). Returns true if this hit killed it.
   * proto-0.8: `quiet` (damage over time) leaves out the hit flash and spark.
   * proto-0.10: while the support skill is on, the damage is multiplied by its bonus (not for `unboosted` hits).
   */
  private damageEnemy(e: Enemy, cx: number, cy: number, dmg: number, knock: number, quiet = false, unboosted = false): boolean {
    e.hp -= !unboosted && this.boosted ? dmg * (1 + this.boost.bonus) : dmg;
    if (!quiet) e.flash = 0.1;
    const d = Math.hypot(e.x - cx, e.y - cy) || 1;
    e.kx += ((e.x - cx) / d) * knock;
    e.ky += ((e.y - cy) / d) * knock;
    if (!quiet) this.emit({ kind: 'hit', x: e.x, y: e.y });
    if (e.hp > 0) return false;
    this.kills++;
    // proto-0.7: dying while burning bursts where it fell (resolved after the attack's hits)
    if (e.burn > 0) {
      e.burn = 0;
      this.burstQueue.push({ x: e.x, y: e.y });
    }
    // proto-0.8 frost_shatter: dying while frozen freezes those around
    if (e.frozen > 0 && this.has('frost_shatter')) this.shatterQueue.push({ x: e.x, y: e.y });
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
          stun: 0,
          frozen: 0,
          burn: 0,
          mark: 0,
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
      // proto-0.7: a frozen or knocked-down enemy does not chase (knockback still moves it)
      const chase = e.stun > 0 ? 0 : E.speed;
      e.stun = Math.max(0, e.stun - dt);
      e.frozen = Math.max(0, e.frozen - dt);
      e.burn = Math.max(0, e.burn - dt);
      // proto-0.9 lightning mark (its key skill left the slots in proto-0.10; marks stay at 0)
      if (e.mark > 0) e.mark = Math.max(0, e.mark - dt);
      e.x += ((dx / d) * chase + e.kx) * dt;
      e.y += ((dy / d) * chase + e.ky) * dt;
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
