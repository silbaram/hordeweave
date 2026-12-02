import { BUILD, CFG, KeyCellDef, RuneDef, RuneRarity } from './config';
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
/**
 * proto-0.13: a key pick takes the next cell of that key skill's line (open, then the change cell); an end pick
 * takes one of the two end cells of slot 0 or 1 (a: 퍼뜨리기, b: 모으기), which closes the other
 */
export type EndPick = 'end0a' | 'end0b' | 'end1a' | 'end1b';
export const END_PICKS: EndPick[] = ['end0a', 'end0b', 'end1a', 'end1b'];
/** proto-0.19: in a warrior run with a weapon, the new fork of slot 0 or 1 after its change cell (a: 잇기, b: 몰아치기) */
export type ForkPick = 'fork0a' | 'fork0b' | 'fork1a' | 'fork1b';
export const FORK_PICKS: ForkPick[] = ['fork0a', 'fork0b', 'fork1a', 'fork1b'];
/** what a level-up card offers: an upgrade, (proto-0.7) a branch, (proto-0.8) a tree branch, (proto-0.9) a key skill, or (proto-0.13) a key skill's end cell */
export type Pick = UpgradeKind | BranchId | TreePick | KeyPick | EndPick | ForkPick;
export const isTree = (k: Pick): k is TreePick => (TREE_PICKS as string[]).includes(k);
export const isKey = (k: Pick): k is KeyPick => (KEY_PICKS as string[]).includes(k);
export const isEnd = (k: Pick): k is EndPick => (END_PICKS as string[]).includes(k);
export const isFork = (k: Pick): k is ForkPick => (FORK_PICKS as string[]).includes(k);
export const isBranch = (k: Pick): k is BranchId => !(UPGRADES as string[]).includes(k) && !isTree(k) && !isKey(k) && !isEnd(k) && !isFork(k);
/** proto-0.13: the change cell and the two end cells of a key skill (CFG.keySkills.cells) */
export interface KeyCells { change: KeyCellDef; ends: [KeyCellDef, KeyCellDef] }
/** proto-0.13: the next cell a key pick would take in a slot's line: open it, its change cell, an end cell, or none left */
export type KeyNext = 'open' | 'change' | 'fork' | 'end' | null;
/** proto-0.13: a try-out switch (T) of a key skill line; proto-0.19: f0 and f1 are the new fork's two cells */
export type TryCell = 'open' | 'change' | 'f0' | 'f1' | 0 | 1;
/** proto-0.19: a technique rune lying where an elite fell (picked up like a gem) */
export interface GroundRune { id: number; x: number; y: number; dropT: number; rarity: RuneRarity; pulled: boolean }
/** proto-0.19: a rune held in one of the basic attack's slots, and its level (taking it again raises it) */
export interface RuneSlot { id: string; level: number }
/** proto-0.19: the rune draw waiting for the player: the two runes the reels stop on, then (slots full) which to drop */
export interface RuneDraw { rarity: RuneRarity; offer: [string, string]; stage: 'pick' | 'replace'; pick?: string; t: number }
/** proto-0.19: one rune draw in the run log: what the reels showed, what was taken, and what was dropped (slots full) */
export interface RuneLog { t: number; rarity: RuneRarity; offer: [string, string]; pick: string; level?: number; dropped?: string }
/** proto-0.19: one elite in the run log: when it came, when it was killed and the rarity of the rune it dropped */
export interface EliteLog { t: number; id: number; killT: number | null; rarity?: RuneRarity }
/** proto-0.19: a technique rune by id */
export const runeDef = (id: string): RuneDef | undefined => Object.values(CFG.runes.pool).flat().find((d) => d.id === id);
const RANK: Record<RuneRarity, number> = { common: 0, rare: 1, legend: 2 };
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
  /** proto-0.25 lightning_bolt: 대전(charged) combo bonus and chain lightning */
  chargedScale?: number;
  chainRadius?: number;
  chainMax?: number;
  chainScale?: number;
  /** proto-0.25 iron_counter: guard damage taken scale, gauge gain per hit, cap, max burst bonus */
  damageTakenScale?: number;
  perHit?: number;
  maxCharge?: number;
  maxBonusScale?: number;
  /** proto-0.25 arcane_surge: flat damage and fire-rate bonuses (no enemy counting) */
  damageBonus?: number;
  rateBonus?: number;
}
/** proto-0.10 / proto-0.25: a Q skill's active state while it is on */
export interface Boost {
  skill: string;
  start: number;
  until: number;
  bonus: number;
  rate: number;
  count: number;
  /** proto-0.25 iron_counter: guarding until `until`, charging 0..maxCharge, then bursts once */
  guard?: boolean;
  charge?: number;
  burstDone?: boolean;
  /** proto-0.25 arcane_surge: surge_store big bolt, and per-cast caps for surge_resonance / surge_extend */
  store?: boolean;
  fired?: boolean;
  cut?: number;
  extra?: number;
}
/** proto-0.9: the area a key skill strikes (also drawn as its marker before it is used) */
export type KeyShape =
  | { kind: 'cone'; x: number; y: number; dx: number; dy: number; r: number; half: number }
  | { kind: 'line'; x: number; y: number; dx: number; dy: number; len: number; width: number }
  | { kind: 'circle'; x: number; y: number; r: number }
  /** proto-0.13 blast_ring: a ring between `inner` and `r` (the middle is not struck) */
  | { kind: 'ring'; x: number; y: number; r: number; inner: number }
  /** proto-0.13 barrage_point: a thin line from (x, y) to (tx, ty) and a small circle of radius r at its end */
  | { kind: 'pin'; x: number; y: number; tx: number; ty: number; width: number; r: number };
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
  /** spins or stabs done, or 1 once a one-off effect has landed (proto-0.13: 2 once its second strike has) */
  n: number;
  log: KeyLog;
  /** proto-0.13: where and toward where it was cast, and the struck shape's radius then */
  ox: number;
  oy: number;
  dx: number;
  dy: number;
  r0: number;
  /** proto-0.13: where the pointer aimed when it was cast (within its reach) */
  tx: number;
  ty: number;
  /** proto-0.13: fire pops it set off (blast_pillar), and whether the lightning pull was done (bolt_pull) */
  pops: number;
  pulled: boolean;
  /** proto-0.13: the change and end cells of this key skill taken when it was cast (for drawing) */
  cells: string[];
  /** proto-0.13: the outlines its cells add, as when it was cast (keyExtras), for drawing */
  extras: KeyShape[];
  /** proto-0.13: spins or stabs it makes in all, and the age of its second strike (0 without one) */
  times: number;
  t2: number;
  /** proto-0.15 blast_rain: where and when each small fireball falls */
  drops?: { x: number; y: number; t: number; r: number; done: boolean }[];
  /** proto-0.19 *_rush: seconds of cooldown this cast has given back so far */
  cut?: number;
  /** proto-0.25 iron_counter: true on the ending counter burst cast (vs the opening guard flash), and the charge 0..1 */
  burst?: boolean;
  charge?: number;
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
  /** proto-0.13 drain_slow: seconds left walking slower (absent on enemies made before proto-0.13) */
  slow?: number;
  /** proto-0.14 break_band: seconds left of the band's frost; the next ice arrow to hit it shatters it */
  rime?: number;
  /** proto-0.19: an elite (big, slow, drops a technique rune) and its body radius */
  elite?: boolean;
  r?: number;
  /** proto-0.19 to 0.23 rune slows (sword_nick, spear_nick): the walking speed factor while `slow` lasts (drain_slow's without it) */
  slowScale?: number;
  /** seconds left: bleeding (proto-0.19 to 0.23), cracked (proto-0.24 axe_shatter), spin_mark marked, barrage_pin pinned */
  bleed?: number;
  armor?: number;
  nick?: number;
  pin?: number;
  /** proto-0.24 sword_wound: seconds left wounded (dying, or the spin's hit, bursts it) */
  wound?: number;
  /** proto-0.24 sword_bat: seconds since it was flung by the last pass (-1 / absent: not flying) */
  bat?: number;
  /** proto-0.28 sword_bat: how many more enemies down the line the one it hits passes the flight on to */
  batLinks?: number;
  /** proto-0.25 quake_brand: seconds left branded by axe_quake (next basic hit deals extra damage and knocks down) */
  quakeBrand?: number;
  /** proto-0.25 lightning bolt: seconds left charged (대전 — lightning_bolt deals extra damage and chains) */
  charged?: number;
  /** proto-0.26 frost_push: seconds since the ice arrow sent it sliding (-1 / absent: not sliding) */
  slide?: number;
  /** proto-0.26 lightning_stun: seconds left shocked (낙뢰 and 모아 터뜨리기 hit it harder) */
  shock?: number;
  /** proto-0.26 bolt_overload: seconds left marked by 낙뢰 (the next electric bolt through it hits harder and stuns) */
  overload?: number;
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
  /** proto-0.22 axe_split at its last level: lines per side (1, or 2 for five lines) */
  spreads?: number;
  /** proto-0.8: damage factor of a follow-up attack (second chop, second thrust, second ring) */
  dmgScale: number;
  /** proto-0.24: the attack's own front pulse (sword_haste and spear_haste count its hits) */
  main?: boolean;
  /** proto-0.24: sword_return's third pass (sword_bat flings on it instead of the pass back) */
  extra?: boolean;
  /** proto-0.24 sword_ghost's phantom pass, axe_after's eruption (drawn paler / earthier) */
  look?: 'ghost' | 'after';
  /** proto-0.24 axe_bump: enemies this chop knocked down (or killed), bumping their neighbours once the chop has landed */
  bumps?: Enemy[];
}

/**
 * proto-0.24: something a rune sends along the floor from (x, y) along (dx, dy): sword_crescent's arc, axe_spray's
 * stones, axe_rift's crack. It travels `reach` px at `speed`, hitting each enemy once within `half` px of its path
 */
export interface RuneShot {
  kind: 'crescent' | 'stone' | 'rift' | 'spike' | 'spark';
  x: number;
  y: number;
  dx: number;
  dy: number;
  reach: number;
  speed: number;
  half: number;
  dist: number;
  dmg: number;
  knock: number;
  stun: number;
  hit: Set<number>;
  age: number;
  /** age when it reached its end (-1 while travelling); kept a moment for its afterglow */
  doneAt: number;
  /** enemies the attack it came from hit; it leaves them out (review: an enemy at the line's end took the chop and every stone) */
  skip: Set<number>[];
  /** axe_rift at its last level: bursts at its end */
  endBurst: boolean;
}

/** proto-0.24 spear_swing: the shaft's sweep at one side (drawn only), centre angle `a`, half opening `half` */
export interface RuneSwing {
  x: number;
  y: number;
  a: number;
  half: number;
  r: number;
  age: number;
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
  /** proto-0.14 drain_store: how much bigger than a normal bolt it is (drawn that much bigger too) */
  scale?: number;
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
  /** proto-0.13 drain_split: a side bolt split off another (it does not split again) */
  child?: boolean;
  /** proto-0.26 runes: enemies the ice arrow still pierces (frost_pierce, break_load), and splashes made so far */
  pierce?: number;
  splashes?: number;
  /** proto-0.26 frost_lance: the arrow is a lance that pierces everything on its line */
  lance?: boolean;
  /** proto-0.26 fire_sun: the fireball is a slow sun that sets alight what it touches; `midNext`: distance of its next mid burst */
  sun?: boolean;
  midNext?: number;
  /** proto-0.26 fire_bounce: bounces left after its burst */
  bounce?: number;
  /** proto-0.26 blast_ember: its burst lets burning deaths burst deeper */
  ember?: boolean;
  /** proto-0.26 lightning_twin: the volley's middle line (where the lines pull toward), when it is one of parallel lines */
  axis?: { x: number; y: number };
  /** proto-0.25 surge_split: it already split */
  didSplit?: boolean;
}
/** proto-0.13: a bolt from somewhere else than the mage (drain_split) or bigger (drain_store); proto-0.26: and rune parts */
interface BoltOpts { x?: number; y?: number; dx?: number; dy?: number; reach?: number; sizeScale?: number; burstScale?: number; child?: boolean; skip?: Iterable<number>; part?: boolean; axis?: { x: number; y: number }; bounce?: number }

/** proto-0.20 axe_throw: a thrown axe going out along (dx, dy) from (x, y), then back to the warrior */
export interface ThrownAxe {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  reach: number;
  /** distance flown out so far */
  dist: number;
  /** false going out, true coming back */
  back: boolean;
  age: number;
  /** enemies hit on the way out and on the way back (each once per way) */
  hitOut: Set<number>;
  hitBack: Set<number>;
  done: boolean;
}

/** proto-0.8: the unit directions an axe chop strikes along (the facing, and with axe_split two more) */
export function chopDirs(pu: Pulse): [number, number][] {
  if (!pu.spread) return [[pu.dx, pu.dy]];
  const out: [number, number][] = [[pu.dx, pu.dy]];
  const steps = pu.spread ? [pu.spread, -pu.spread, ...(pu.spreads === 2 ? [2 * pu.spread, -2 * pu.spread] : [])] : [];
  for (const s of steps) {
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
  | { kind: 'hit' | 'kill' | 'hurt' | 'pickup' | 'fire' | 'land' | 'levelup' | 'elite'; x: number; y: number }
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
/** proto-0.17: the class stats points go into: main (전사 힘, 마법사 지능), vit (체력), agi (민첩) */
export type StatKey = 'main' | 'vit' | 'agi';
export const STAT_KEYS: readonly StatKey[] = ['main', 'vit', 'agi'];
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
  /** proto-0.24: sword_wound bursts and axe_shatter shockwaves */
  runeBursts?: { wound: number; crack: number };
  /** proto-0.8: cells taken in each tree branch, and the shape cells taken */
  tree?: number[];
  shapes?: string[];
  /** proto-0.9: key skill slots opened in the tree, and every key skill use */
  keyOpen?: boolean[];
  keys?: KeyLog[];
  /** proto-0.13: key skill change and end cells taken, in the order taken */
  keyCells?: string[];
  /** proto-0.13: try-out tools used in this run (invincible G, skill switches T); such a run is not a playtest run */
  tryout?: string[];
  /** proto-0.17: stat points put in, and every point spent (stat or skill cell) with when */
  stats?: Record<StatKey, number>;
  spends?: { t: number; what: string }[];
  /** proto-0.19: every rune draw, every elite, and the runes held at the end */
  runes?: RuneLog[];
  elites?: EliteLog[];
  runeSlots?: RuneSlot[];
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
  // proto-0.26 blast_ember: a burst's layer (0: from a death outside bursts) and how many layers its chain may go
  private burstQueue: { x: number; y: number; layer: number; max: number }[] = [];
  private curBurst = { layer: 0, max: 1 };
  /** proto-0.26 blast_ember: fireballs left that let burning deaths burst deeper, and whether one is bursting now */
  private emberShots = 0;
  private emberLanding = false;
  /** proto-0.26 break_load: ice arrows left that pierce one enemy */
  private pierceLoad = 0;
  /** proto-0.26 lightning_stun at its last level: time since shocked enemies last discharged into each other */
  private zapAcc = 0;
  /** proto-0.26 lightning_haste: the volley (its time) that last brought the next bolt forward */
  private lastHasteT = -1;
  /** proto-0.8: cells taken in each branch of the weapon's tree, and the shape cells taken */
  tree = [0, 0, 0];
  shapes = new Set<string>();
  /** proto-0.8: actions due later in the run (second chops and thrusts, delayed bursts), in time order */
  private later: { t: number; fn: () => void }[] = [];
  /** proto-0.8: where frozen enemies shattered this step (frost_shatter) */
  private shatterQueue: { x: number; y: number; big?: boolean }[] = [];
  private spreadAcc = 0;

  /** proto-0.9: key skill slots (0: right mouse, 1: Q): opened in the tree, seconds of cooldown left, time it became ready */
  keyOpen = [false, false];
  /** proto-0.13: each slot's change cell is taken; the end cell taken (-1 none, 0 퍼뜨리기, 1 모으기) */
  keyChange = [false, false];
  keyEnd = [-1, -1];
  /** proto-0.13: ids of the key skill change and end cells taken */
  keyCells = new Set<string>();
  /** proto-0.17: points banked by level-ups in a class run with a weapon (spent in the growth window, Tab) */
  skillPoints = 0;
  statPoints = 0;
  stats: Record<StatKey, number> = { main: 0, vit: 0, agi: 0 };
  /** proto-0.15: true while burning-death bursts are landing */
  private inBurst = false;
  /** proto-0.13: invincibility for trying things out (G); the run log says so. Bots never turn it on */
  god = false;
  keyCd = [0, 0];
  private keyReadyAt = [0, 0];
  /** proto-0.9: key skills playing out now */
  casts: KeyCast[] = [];
  /** proto-0.9: the mouse pointer this step for any class (key skills aim with it), null without one */
  pointer: { x: number; y: number } | null = null;
  /** proto-0.10: mage bolts in flight or still glowing where they hit */
  bolts: Bolt[] = [];
  /** proto-0.10 / proto-0.25: the Q skill's active state (off once `until` has passed) */
  boost: Boost = { skill: '', start: -1, until: -1, bonus: 0, rate: 0, count: 0 };
  /** proto-0.25 counter_surge: post-burst damage boost for the warrior's basic attack and right-click */
  counterSurgeUntil = -1;
  counterSurgeBonus = 0;
  /** proto-0.19: rune and elite rolls have their own random stream, so they do not move the horde's */
  private runeRng: Rng;
  /** proto-0.19: the runes in the basic attack's slots, runes lying on the ground, and the draw waiting for the player */
  runeSlots: RuneSlot[] = [];
  groundRunes: GroundRune[] = [];
  /** proto-0.20 axe_throw: axes in flight, and chops counted toward the next throw */
  thrown: ThrownAxe[] = [];
  private chopCount = 0;
  private thrownId = 0;
  /** proto-0.24: what runes send along the floor (crescents, stones, cracks) and the spear shaft's sweeps (drawn only) */
  shots: RuneShot[] = [];
  swings: RuneSwing[] = [];
  /** proto-0.24 sword_haste / spear_haste at their last level: walking faster until this time */
  private hasteUntil = 0;
  private hasteScale = 1;
  /** proto-0.24 sword_wound bursts and axe_shatter shockwaves waiting to land, and whether one is landing (one layer) */
  private woundQueue: { x: number; y: number; src?: number }[] = [];
  private crackQueue: { x: number; y: number }[] = [];
  private inRuneBurst = false;
  runeDraw: RuneDraw | null = null;
  /** proto-0.19: each slot's new fork taken (-1 none, 0 잇기, 1 몰아치기) */
  keyFork = [-1, -1];
  private eliteNext = 0;

  /**
   * proto-0.19: a warrior run with a weapon grows its basic attack by technique runes, meets elites, and its key skill
   * lines have the new fork (design/content/skills.md 정할 것 '기술 룬 다듬기', '룬 다듬기'). proto-0.26: the mage too
   * (docs/plans/마법사_스킬_고도화.md): its three old shape cells per element are rare runes now
   */
  get runesOn(): boolean {
    return (this.cls === 'warrior' || this.cls === 'mage') && this.branch !== null;
  }

  /** proto-0.22: this rune is held at its last level (its max reward is on) */
  maxed(id: string): boolean {
    return this.runesOn && this.runeSlots.some((r) => r.id === id && r.level >= CFG.runes.maxLevel);
  }

  /** proto-0.24: how much slower the basic attack comes for the held legend runes with a cost (axe_rift, spear_skewer) */
  get runeCooldown(): number {
    if (!this.runesOn) return 1;
    const V = CFG.runes.values;
    // proto-0.26: and the mage's legends (frost_lance, fire_sun, lightning_twin)
    return ['axe_rift', 'spear_skewer', 'frost_lance', 'fire_sun', 'lightning_twin'].reduce((a, id) => a * (this.has(id) ? V[id].cooldownScale : 1), 1);
  }

  /** proto-0.19: how much harder the basic attack hits for the rune levels past the first */
  get runeScale(): number {
    return 1 + CFG.runes.levelDamage * this.runeSlots.reduce((a, r) => a + r.level - 1, 0);
  }

  /** proto-0.19 / proto-0.25: the two middle fork cells of the key skill in this slot (any skill that defines forks), else null */
  keyForksOf(slot: number): [KeyCellDef, KeyCellDef] | null {
    const ks = this.keySkills?.[slot];
    return ks ? (CFG.keySkills.forks[ks.id] ?? null) : null;
  }

  /** proto-0.18 / proto-0.25: levels from which a slot's cells can be taken: 4 gates with a fork, else 3 */
  keyGates(slot: number): readonly number[] {
    return this.keyForksOf(slot) ? CFG.growGates.keyRune[slot] : CFG.growGates.key[slot];
  }

  /** proto-0.8: the shape cell is taken */
  has(id: string): boolean {
    return this.shapes.has(id);
  }

  /** proto-0.13: the key skill change or end cell is taken */
  hasCell(id: string): boolean {
    return this.keyCells.has(id);
  }

  /** proto-0.13: the numbers of a key skill cell by its id */
  cell(id: string): Record<string, number> {
    for (const k of Object.values(CFG.keySkills.cells)) for (const d of [k.change, ...k.ends]) if (d.id === id) return d as unknown as Record<string, number>;
    for (const f of Object.values(CFG.keySkills.forks)) for (const d of f) if (d.id === id) return d as unknown as Record<string, number>;
    throw new Error(`no key cell ${id}`);
  }

  /** proto-0.13: the change and end cells of the key skill in this slot */
  keyCellsOf(slot: number): KeyCells | null {
    const ks = this.keySkills?.[slot];
    return ks ? (CFG.keySkills.cells[ks.id] ?? null) : null;
  }

  /** proto-0.13: what the next point in this slot's line would take */
  keyNext(slot: number): KeyNext {
    if (!this.keyOpen[slot]) return 'open';
    if (!this.keyCellsOf(slot)) return null;
    if (!this.keyChange[slot]) return 'change';
    if (this.keyForksOf(slot) && this.keyFork[slot] < 0) return 'fork';
    return this.keyEnd[slot] < 0 ? 'end' : null;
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

  /** proto-0.25 iron_counter: currently guarding and charging the counter burst */
  get guarding(): boolean {
    return this.boosted && !!this.boost.guard && !this.boost.burstDone;
  }

  /** proto-0.25: active damage multiplier bonus from the Q skill (arcane_surge) on every boosted hit */
  get damageBoost(): number {
    return this.boosted ? this.boost.bonus : 0;
  }

  /**
   * proto-0.25 counter_surge (반격의 기세): after the burst, basic attacks (including warrior technique rune
   * follow-ups/bursts) and right-click hits take this, while Q (iron_counter / counter_wave) and Space do not
   */
  get counterSurgeScale(): number {
    return this.t < this.counterSurgeUntil ? 1 + this.counterSurgeBonus : 1;
  }

  /** proto-0.25 surge_store: Q can be pressed again right now to fire the stored big bolt early */
  get canReleaseStore(): boolean {
    const B = this.boost;
    if (!B.store || B.fired || this.t >= B.until) return false;
    return this.t - B.start >= this.cell('surge_store').minCharge;
  }

  /** proto-0.10 / proto-0.25: how far the next bolt flies, its splash or burst radius, and its touch size (enlarged by surge_overcharge) */
  get boltGeom(): { weapon: BoltWeapon; reach: number; burst: number; size: number } | null {
    if (this.attack !== 'bolt' || !this.branch) return null;
    const w = this.branch as BoltWeapon;
    const B = CFG.branches;
    const r = this.ring.radius;
    const over = this.boosted && this.boost.skill === 'arcane_surge' && this.hasCell('surge_overcharge') ? this.cell('surge_overcharge') : null;
    const sizeScale = over ? over.sizeScale : 1;
    const burstScale = over ? over.burstScale : 1;
    return {
      weapon: w,
      reach: w === 'lightning' ? r * B.lightning.lengthScale : B[w].reach,
      // proto-0.26 fire_big (rune): the fireball's own burst is wider too
      burst: (w === 'frost' ? r * B.frost.splashScale : w === 'fire' ? r * B.fire.burstScale * (this.runesOn && this.has('fire_big') ? CFG.shapes.fire_big.boltScale : 1) : 0) * burstScale,
      size: (w === 'lightning' ? B.lightning.width / 2 : B[w].size) * sizeScale,
    };
  }

  /** proto-0.9: points spent in the tree so far (stat and shape cells and opened key skills) */
  get treePoints(): number {
    // proto-0.13: and the key skills' change and end cells
    const key = [0, 1].reduce((a, s) => a + (this.keyOpen[s] ? 1 : 0) + (this.keyChange[s] ? 1 : 0) + (this.keyFork[s] >= 0 ? 1 : 0) + (this.keyEnd[s] >= 0 ? 1 : 0), 0);
    return this.tree.reduce((a, b) => a + b, 0) + key;
  }

  /** proto-0.9: slot 1 (Q) opens only once enough points are in the tree. proto-0.18: in a run with a weapon, a slot opens from its level */
  keyLocked(slot: number): boolean {
    if (this.grows) return !this.keyOpen[slot] && this.level < this.keyGates(slot)[0];
    return slot === 1 && !this.keyOpen[1] && this.treePoints < CFG.keySkills.unlockPoints;
  }

  /** proto-0.18: the level from which this growth cell can be taken (the next cell of a key skill line for a key pick); 0 if none */
  levelGate(kind: Pick): number {
    if (!this.grows) return 0;
    if (isTree(kind)) return CFG.growGates.basic;
    // proto-0.19: a warrior line has four gates (open, change, fork, end), the mage's three (open, change, end)
    const at = (s: number, stage: KeyNext) => {
      const g = this.keyGates(s);
      return stage === 'open' ? g[0] : stage === 'change' ? g[1] : stage === 'fork' ? g[2] : g[g.length - 1];
    };
    if (isKey(kind)) {
      const s = KEY_PICKS.indexOf(kind);
      return at(s, this.keyNext(s) ?? 'end');
    }
    if (isFork(kind)) return at(FORK_PICKS.indexOf(kind) >> 1, 'fork');
    if (isEnd(kind)) return at(END_PICKS.indexOf(kind) >> 1, 'end');
    return 0;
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
    this.runeRng = new Rng(seed * 7919 + 101);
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
    // proto-0.19: the run also waits while a rune draw is open
    if (this.over || this.pendingLevelUps > 0 || this.runeDraw) return;
    this.t += dt;
    this.updatePlayer(dt, input);
    if (this.keySkills) this.updateKeys(dt, input);
    this.updateRing(dt);
    this.spawn(dt);
    this.updateEnemies(dt);
    if (this.branch === 'fire') this.updateBurning(dt);
    this.updateGems();
    if (this.runesOn) this.updateRunes(dt);
    if (this.player.hp <= 0) this.finish('dead');
    else if (this.t >= CFG.runSeconds) this.finish('clear');
  }

  /**
   * proto-0.8: the run spends level-ups on the weapon's tree (a class run with a weapon, while a cell is left).
   * proto-0.9: the two key skill cells count as cells of the tree. proto-0.13: so do their change and end cells.
   */
  get usesTree(): boolean {
    return this.cls !== null && this.branch !== null && (this.tree.some((n) => n < branchCells()) || [0, 1].some((s) => this.keyNext(s) !== null));
  }

  /**
   * what the pending level-up offers, in card order (keys 1 to 9): the three tree branches, (proto-0.9) the two key
   * skills, and (proto-0.13) their four end cells; or the three upgrades
   */
  offer(): readonly Pick[] {
    return this.usesTree ? [...TREE_PICKS, ...KEY_PICKS, ...END_PICKS] : UPGRADES;
  }

  /** proto-0.13: takes a change or end cell of a key skill */
  private takeKeyCell(slot: number, id: string) {
    this.keyCells.add(id);
    this.log.keyCells = [...this.keyCells];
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
   * proto-0.13: on an open key skill it takes the change cell; an end pick takes that end cell once the change cell
   * is taken (ignored otherwise or if an end is already taken). A bot that only knows upgrades never takes these
   * cells: once the branches are full and both key skills open, its pick is an upgrade as before.
   */
  choose(kind: Pick) {
    if (this.pendingLevelUps <= 0 || isBranch(kind)) return;
    let picked: Pick = kind;
    if (this.usesTree && isKey(kind)) {
      const s = KEY_PICKS.indexOf(kind);
      const next = this.keyNext(s);
      if (next === 'open') {
        if (this.keyLocked(s)) return;
        this.openKey(s);
      } else if (next === 'change') {
        this.keyChange[s] = true;
        this.takeKeyCell(s, this.keyCellsOf(s)!.change.id);
      } else return;
    } else if (this.usesTree && isEnd(kind)) {
      const i = END_PICKS.indexOf(kind);
      const s = i >> 1;
      if (this.keyNext(s) !== 'end') return;
      this.keyEnd[s] = i & 1;
      this.takeKeyCell(s, this.keyCellsOf(s)!.ends[i & 1].id);
    } else if (this.usesTree) {
      const cells = branchCells();
      let i = isTree(kind) ? TREE_PICKS.indexOf(kind) : Math.max(0, UPGRADES.indexOf(kind as UpgradeKind));
      if (isTree(kind) && this.tree[i] >= cells) return;
      for (let n = 0; n < 3 && this.tree[i] >= cells; n++) i = (i + 1) % 3;
      if (this.tree[i] >= cells) {
        const s = this.keyOpen.findIndex((o, j) => !o && !this.keyLocked(j));
        if (s >= 0) {
          this.openKey(s);
          picked = KEY_PICKS[s];
        } else if (isTree(kind) || this.keyOpen.some((o) => !o)) return;
        else this.upgrade(kind as UpgradeKind);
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
      if (isTree(kind) || isKey(kind) || isEnd(kind) || isFork(kind)) return;
      this.upgrade(kind);
    }
    const open = this.log.levelups.find((l) => l.choice === null);
    if (open) open.choice = picked;
    this.pendingLevelUps--;
  }

  /** proto-0.17: a class run with a weapon grows by banked points and stats (사용자 결정 2026-11-29 '성장 다듬기') */
  get grows(): boolean {
    return this.cls !== null && this.branch !== null;
  }

  /** proto-0.17: how much harder every attack of the class hits (main stat) */
  get attackScale(): number {
    return this.grows ? 1 + this.stats.main * CFG.stats.mainPerPoint : 1;
  }

  /** proto-0.17: how much faster the character walks (민첩) */
  get moveScale(): number {
    // proto-0.24 sword_haste / spear_haste at their last level: a short walk boost
    return (this.grows ? 1 + this.stats.agi * CFG.stats.agiPerPoint : 1) * (this.t < this.hasteUntil ? this.hasteScale : 1);
  }

  /** proto-0.17: the basic attack fork's pick (which of the weapon's three shape cells), or -1 */
  get basicPick(): number {
    return this.grows ? this.tree.findIndex((n) => n > 0) : -1;
  }

  /** proto-0.17: puts one stat point into a stat (체력 also heals as much as it adds) */
  spendStat(k: StatKey): boolean {
    if (!this.grows || this.statPoints <= 0) return false;
    this.statPoints--;
    this.stats[k]++;
    if (k === 'vit') {
      this.player.maxHp += CFG.stats.vitHp;
      this.player.hp += CFG.stats.vitHp;
    }
    this.log.stats = { ...this.stats };
    (this.log.spends ??= []).push({ t: r3(this.t), what: k });
    return true;
  }

  /**
   * proto-0.17: puts one skill point into the growth lines: the basic attack fork (one of three shape cells; the others
   * close), or the next cell of a key skill line (open, change, one of two ends). False if it cannot be taken.
   */
  spendSkill(kind: Pick): boolean {
    if (!this.grows || this.skillPoints <= 0) return false;
    // proto-0.18: not before its level
    if (this.level < this.levelGate(kind)) return false;
    let ok = false;
    if (isKey(kind)) {
      const s = KEY_PICKS.indexOf(kind);
      const next = this.keyNext(s);
      if (next === 'open' && !this.keyLocked(s)) {
        this.openKey(s);
        ok = true;
      } else if (next === 'change') {
        this.keyChange[s] = true;
        this.takeKeyCell(s, this.keyCellsOf(s)!.change.id);
        ok = true;
      }
    } else if (isEnd(kind)) {
      const i = END_PICKS.indexOf(kind);
      const s = i >> 1;
      if (this.keyNext(s) === 'end') {
        this.keyEnd[s] = i & 1;
        this.takeKeyCell(s, this.keyCellsOf(s)!.ends[i & 1].id);
        ok = true;
      }
    } else if (isFork(kind)) {
      // proto-0.19: one of the new fork's two cells (the other closes)
      const i = FORK_PICKS.indexOf(kind);
      const s = i >> 1;
      if (this.keyNext(s) === 'fork') {
        this.keyFork[s] = i & 1;
        this.takeKeyCell(s, this.keyForksOf(s)![i & 1].id);
        ok = true;
      }
    } else if (isTree(kind) && this.basicPick < 0 && !this.runesOn) {
      const i = TREE_PICKS.indexOf(kind);
      this.tree[i] = 1;
      this.shapes.add(CFG.trees[this.branch!][i].shape.id);
      this.log.tree = [...this.tree];
      this.log.shapes = [...this.shapes];
      ok = true;
    }
    if (!ok) return false;
    this.skillPoints--;
    (this.log.spends ??= []).push({ t: r3(this.t), what: kind });
    return true;
  }

  /**
   * proto-0.17: bots spend points as soon as they get them: stats in turn (main, vit, agi), then the basic attack fork
   * (the branch after the seed), then the key skills they can open. Like before, they never take change or end cells.
   */
  private botSpend() {
    while (this.statPoints > 0) this.spendStat(STAT_KEYS[(this.stats.main + this.stats.vit + this.stats.agi) % 3]);
    while (this.skillPoints > 0) {
      const can = (k: Pick) => this.level >= this.levelGate(k) && (isTree(k) ? this.basicPick < 0 && !this.runesOn : this.keyNext(KEY_PICKS.indexOf(k as KeyPick)) === 'open' && !this.keyLocked(KEY_PICKS.indexOf(k as KeyPick)));
      const k = [TREE_PICKS[(this.seed - 1) % 3], KEY_PICKS[0], KEY_PICKS[1]].find(can);
      if (!k || !this.spendSkill(k)) break;
    }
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

  /** proto-0.13: notes a try-out tool in the run log (once per tool), so the run is told apart from playtest runs */
  private markTryout(what: string) {
    const used = this.log.tryout ?? [];
    if (used.includes(what)) return;
    this.log.tryout = [...used, what];
    this.log.deviation = [this.log.deviation, `try-out: ${what}`].filter(Boolean).join('; ');
  }

  /** proto-0.13: turn invincibility on or off (G) */
  setGod(on: boolean) {
    this.god = on;
    if (on) this.markTryout('invincible (G)');
  }

  /**
   * proto-0.13: try-out switch (T): turns one cell of a key skill's line on or off outside the tree, at no point cost.
   * On also turns on the cells before it in the line (open, change) and turns the other end off; off also turns off
   * the cells after it. A cell turned on is ready at once.
   */
  tryToggle(slot: number, cell: TryCell) {
    if (!this.keySkills) return;
    const cells = this.keyCellsOf(slot);
    const forks = this.keyForksOf(slot);
    if (cell !== 'open' && !cells) return;
    const fi = cell === 'f0' ? 0 : cell === 'f1' ? 1 : -1;
    if (fi >= 0 && !forks) return;
    const on = cell === 'open' ? this.keyOpen[slot] : cell === 'change' ? this.keyChange[slot] : fi >= 0 ? this.keyFork[slot] === fi : this.keyEnd[slot] === cell;
    const clearEnd = () => {
      if (this.keyEnd[slot] >= 0) this.keyCells.delete(cells!.ends[this.keyEnd[slot]].id);
      this.keyEnd[slot] = -1;
    };
    const clearFork = () => {
      if (this.keyFork[slot] >= 0) this.keyCells.delete(forks![this.keyFork[slot]].id);
      this.keyFork[slot] = -1;
    };
    if (on) {
      if (cell === 'open') this.keyOpen[slot] = false;
      if (cell === 'open' || cell === 'change') {
        this.keyChange[slot] = false;
        if (cells) this.keyCells.delete(cells.change.id);
        if (forks) clearFork();
        clearEnd();
      } else if (fi >= 0) {
        clearFork();
        clearEnd();
      } else clearEnd();
    } else {
      if (!this.keyOpen[slot]) this.openKey(slot);
      if (cell !== 'open' && !this.keyChange[slot]) {
        this.keyChange[slot] = true;
        this.keyCells.add(cells!.change.id);
      }
      if (fi >= 0) {
        clearFork();
        this.keyFork[slot] = fi;
        this.keyCells.add(forks![fi as 0 | 1].id);
      }
      if (cell === 0 || cell === 1) {
        // proto-0.19: an end needs the fork before it; turn on its first cell if none is on
        if (forks && this.keyFork[slot] < 0) {
          this.keyFork[slot] = 0;
          this.keyCells.add(forks[0].id);
        }
        clearEnd();
        this.keyEnd[slot] = cell;
        this.keyCells.add(cells!.ends[cell].id);
      }
      this.keyCd[slot] = 0;
      this.keyReadyAt[slot] = this.t;
    }
    this.log.keyOpen = [...this.keyOpen];
    this.log.keyCells = [...this.keyCells];
    this.markTryout('skill switches (T)');
  }

  // ---------- proto-0.19: technique runes (design/content/skills.md 정할 것 '룬 다듬기', systems.json growth tech_rune_*)

  /** proto-0.19 try-out (T): a rune draw of this rarity at once, as if a rune of it was picked up */
  tryRune(rarity: RuneRarity) {
    if (!this.runesOn || this.runeDraw) return;
    this.markTryout('rune draw (T)');
    this.startDraw(rarity);
  }

  /**
   * proto-0.25 try-out rune picker (T then R): puts a rune of this weapon at `level` at once, without a draw (0 takes it
   * off). A new rune needs an empty slot. Returns false when nothing changed (not this weapon's rune, or slots full).
   */
  trySetRune(id: string, level: number): boolean {
    if (!this.runesOn || this.runeDraw) return false;
    if (!CFG.runes.pool[this.branch!].some((d) => d.id === id)) return false;
    const L = Math.max(0, Math.min(CFG.runes.maxLevel, Math.round(level)));
    const held = this.runeSlots.find((r) => r.id === id);
    if (L === 0) {
      if (!held) return false;
      this.runeSlots = this.runeSlots.filter((r) => r !== held);
    } else if (held) held.level = L;
    else if (this.runeSlots.length < CFG.runes.slots) this.runeSlots.push({ id, level: L });
    else return false;
    this.markTryout('rune picker (T)');
    this.refreshRunes();
    return true;
  }

  /** a rarity rolled by CFG.runes.odds (no pity, law 18) */
  private rollRarity(): RuneRarity {
    const u = this.runeRng.next();
    const O = CFG.runes.odds;
    return u < O.legend ? 'legend' : u < O.legend + O.rare ? 'rare' : 'common';
  }

  /** an elite died: its rune falls where it stood */
  private spillRune(e: Enemy) {
    const rarity = this.rollRarity();
    this.groundRunes.push({ id: this.nextId++, x: e.x, y: e.y, dropT: this.t, rarity, pulled: false });
    const L = this.log.elites?.find((l) => l.id === e.id);
    if (L) {
      L.killT = r3(this.t);
      L.rarity = rarity;
    }
  }

  /** runes on the ground come to the warrior like gems; picking one up opens its draw (one at a time) */
  private updateRunes(dt: number) {
    if (this.groundRunes.length === 0) return;
    const p = this.player;
    const R = CFG.runes;
    for (const g of this.groundRunes) {
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < R.magnetRadius) g.pulled = true;
      if (g.pulled) {
        const k = Math.min(d, R.magnetSpeed * dt);
        g.x += (dx / d) * k;
        g.y += (dy / d) * k;
      }
    }
    const got = this.groundRunes.find((g) => Math.hypot(p.x - g.x, p.y - g.y) <= R.pickupRadius);
    if (!got) return;
    this.groundRunes = this.groundRunes.filter((g) => g !== got);
    this.emit({ kind: 'pickup', x: got.x, y: got.y });
    this.startDraw(got.rarity);
  }

  /** the reels' two runes are decided now (the spin only shows them); a legend draw is one legend and one rare */
  private startDraw(rarity: RuneRarity) {
    // proto-0.22: a rune held at its last level no longer comes up; if a rarity has none left, the draw takes any other
    const full = new Set(this.runeSlots.filter((r) => r.level >= CFG.runes.maxLevel).map((r) => r.id));
    const pool = CFG.runes.pool[this.branch!].filter((d) => !full.has(d.id));
    const from = (r: RuneRarity, not = ''): string | null => {
      let list = pool.filter((d) => d.rarity === r && d.id !== not);
      if (list.length === 0) list = pool.filter((d) => d.id !== not);
      return list.length ? list[Math.floor(this.runeRng.next() * list.length)].id : null;
    };
    const a = from(rarity);
    if (!a) return;
    const b = (rarity === 'legend' ? from('rare', a) : from(rarity, a)) ?? a;
    const offer: [string, string] = rarity === 'legend' && this.runeRng.next() < 0.5 ? [b, a] : [a, b];
    this.runeDraw = { rarity, offer, stage: 'pick', t: r3(this.t) };
    // bots take the first and, with the slots full, drop the lowest-rarity rune held
    if (this.log.policy !== 'human') {
      this.pickRune(0);
      if (this.runeDraw) {
        let low = 0;
        this.runeSlots.forEach((r, i) => {
          if (RANK[runeDef(r.id)!.rarity] < RANK[runeDef(this.runeSlots[low].id)!.rarity]) low = i;
        });
        this.discardRune(low);
      }
    }
  }

  /** takes rune 0 or 1 of the draw: into an empty slot, or a level up if held; with the slots full, asks what to drop */
  pickRune(i: number): boolean {
    const D = this.runeDraw;
    if (!D || D.stage !== 'pick' || (i !== 0 && i !== 1)) return false;
    const id = D.offer[i];
    const log: RuneLog = { t: D.t, rarity: D.rarity, offer: [D.offer[0], D.offer[1]], pick: id };
    (this.log.runes ??= []).push(log);
    const held = this.runeSlots.find((r) => r.id === id);
    if (held) {
      held.level++;
      log.level = held.level;
      this.endDraw();
    } else if (this.runeSlots.length < CFG.runes.slots) {
      this.runeSlots.push({ id, level: 1 });
      this.endDraw();
    } else {
      D.stage = 'replace';
      D.pick = id;
    }
    return true;
  }

  /** slots full: drops the held rune in `slot` for the new one, or (-1) drops the new one */
  discardRune(slot: number): boolean {
    const D = this.runeDraw;
    if (!D || D.stage !== 'replace' || !D.pick) return false;
    const log = this.log.runes![this.log.runes!.length - 1];
    if (slot >= 0 && slot < this.runeSlots.length) {
      log.dropped = this.runeSlots[slot].id;
      this.runeSlots[slot] = { id: D.pick, level: 1 };
    } else log.dropped = D.pick;
    this.endDraw();
    return true;
  }

  private endDraw() {
    this.runeDraw = null;
    this.refreshRunes();
  }

  /** after the held runes change: what has() reads, and the log */
  private refreshRunes() {
    // the rare runes are the old shape cells: `shapes` holds the ids of the runes held, so has() reads them
    this.shapes = new Set(this.runeSlots.map((r) => r.id));
    this.log.shapes = [...this.shapes];
    this.log.runeSlots = this.runeSlots.map((r) => ({ ...r }));
  }

  /** elites come at their times from the screen edge (warrior runs with a weapon) */
  private spawnElites() {
    const E = CFG.elite;
    while (this.eliteNext < E.times.length && this.t >= E.times[this.eliteNext]) {
      this.eliteNext++;
      const [x, y] = this.perimeterPoint(this.runeRng);
      const hp = E.hp + (E.hpPerMinute * this.t) / 60;
      const e: Enemy = { id: this.nextId++, x, y, kx: 0, ky: 0, hp, maxHp: hp, flash: 0, phase: this.runeRng.next() * 10, stun: 0, frozen: 0, burn: 0, mark: 0, elite: true, r: E.radius };
      this.enemies.push(e);
      (this.log.elites ??= []).push({ t: r3(this.t), id: e.id, killT: null });
      this.emit({ kind: 'elite', x, y });
    }
  }

  /** the rune marks wear off; proto-0.24 sword_bat: a flung enemy that touches another hurts and stops both */
  private runeTick(dt: number) {
    for (const e of this.enemies) {
      if (e.armor) e.armor = Math.max(0, e.armor - dt);
      if (e.nick) e.nick = Math.max(0, e.nick - dt);
      if (e.pin) e.pin = Math.max(0, e.pin - dt);
      if (e.wound) e.wound = Math.max(0, e.wound - dt);
      if (e.shock) e.shock = Math.max(0, e.shock - dt);
      if (e.overload) e.overload = Math.max(0, e.overload - dt);
    }
    if (this.has('sword_bat')) this.batTick(dt);
    if (this.has('frost_push')) this.slideTick(dt);
    if (this.maxed('lightning_stun')) this.zapTick(dt);
    if (this.shots.length > 0) this.updateShots(dt);
    if (this.swings.length > 0) {
      for (const w of this.swings) w.age += dt;
      this.swings = this.swings.filter((w) => w.age < 0.18);
    }
  }

  /** proto-0.26 frost_push: an enemy sliding in its ice hits the first one ahead: both hurt, that one freezes */
  private slideTick(dt: number) {
    const P = CFG.runes.values.frost_push;
    let hurt = false;
    for (const e of this.enemies) {
      if (e.slide === undefined || e.slide < 0 || e.hp <= 0) continue;
      e.slide += dt;
      if (e.slide > P.fly) {
        e.slide = -1;
        continue;
      }
      if (e.slide < P.arm) continue;
      const sp = Math.hypot(e.kx, e.ky);
      if (sp < P.minSpeed) {
        e.slide = -1;
        continue;
      }
      const vx = e.kx / sp;
      const vy = e.ky / sp;
      const er = e.r ?? CFG.enemy.radius;
      for (const n of this.enemies) {
        if (n === e || n.hp <= 0 || (n.slide !== undefined && n.slide >= 0)) continue;
        const d = Math.hypot(n.x - e.x, n.y - e.y);
        if (d > er + (n.r ?? CFG.enemy.radius) + P.reach) continue;
        if ((n.x - e.x) * vx + (n.y - e.y) * vy < P.ahead * d) continue;
        const dmg = this.boltBase * CFG.branches.frost.damageScale * P.damageScale;
        // frozen first, so one the knock kills shatters
        n.stun = Math.max(n.stun, P.freeze);
        n.frozen = Math.max(n.frozen, P.freeze);
        this.damageEnemy(n, e.x, e.y, dmg, 0);
        this.damageEnemy(e, n.x, n.y, dmg, 0);
        e.kx *= P.keep;
        e.ky *= P.keep;
        e.slide = -1;
        // at its last level the one it hit slides on too
        if (this.maxed('frost_push')) {
          n.kx += vx * P.again;
          n.ky += vy * P.again;
        }
        this.emit({ kind: 'burst', x: (e.x + n.x) / 2, y: (e.y + n.y) / 2, r: 8, tone: 'ice' });
        hurt = true;
        break;
      }
    }
    if (hurt) {
      this.resolveBursts();
      if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
    }
  }

  /** proto-0.26 lightning_stun at its last level: shocked enemies that touch discharge into each other every zapEvery s */
  private zapTick(dt: number) {
    const S = CFG.shapes.lightning_stun;
    this.zapAcc += dt;
    if (this.zapAcc < S.zapEvery) return;
    this.zapAcc -= S.zapEvery;
    const er = CFG.enemy.radius;
    const shocked = this.enemies.filter((e) => e.hp > 0 && (e.shock ?? 0) > 0);
    const dmg = this.boltBase * CFG.branches.lightning.damageScale * S.zapScale;
    let any = false;
    for (let i = 0; i < shocked.length; i++) {
      for (let j = i + 1; j < shocked.length; j++) {
        const a = shocked[i];
        const z = shocked[j];
        if (a.hp <= 0 || z.hp <= 0 || Math.hypot(a.x - z.x, a.y - z.y) > (a.r ?? er) + (z.r ?? er) + 2) continue;
        this.damageEnemy(a, z.x, z.y, dmg, 0, true);
        this.damageEnemy(z, a.x, a.y, dmg, 0, true);
        this.emit({ kind: 'zap', x: a.x, y: a.y, tx: z.x, ty: z.y });
        any = true;
      }
    }
    if (any) {
      this.resolveBursts();
      if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
    }
  }

  private batTick(dt: number) {
    const T = CFG.runes.values.sword_bat;
    let hurt = false;
    for (const e of this.enemies) {
      if (e.bat === undefined || e.bat < 0 || e.hp <= 0) continue;
      e.bat += dt;
      if (e.bat > T.fly) {
        e.bat = -1;
        continue;
      }
      if (e.bat < T.arm) continue;
      // proto-0.24 (review): it counts as flying while it still moves fast; it hits only what lies ahead of its flight
      // and is not flying itself (before: any touching neighbour, so in a crowd every flier stopped at once)
      const sp = Math.hypot(e.kx, e.ky);
      if (sp < T.minSpeed) {
        e.bat = -1;
        continue;
      }
      const vx = e.kx / sp;
      const vy = e.ky / sp;
      const er = e.r ?? CFG.enemy.radius;
      for (const n of this.enemies) {
        if (n === e || n.hp <= 0 || (n.bat !== undefined && n.bat >= 0)) continue;
        const d = Math.hypot(n.x - e.x, n.y - e.y);
        if (d > er + (n.r ?? CFG.enemy.radius) + T.reach) continue;
        if ((n.x - e.x) * vx + (n.y - e.y) * vy < T.ahead * d) continue;
        const dmg = this.ring.damage * this.runeScale * CFG.branches.sword.damageScale * T.damageScale * this.counterSurgeScale;
        this.damageEnemy(n, e.x, e.y, dmg, 0);
        this.damageEnemy(e, n.x, n.y, dmg, 0);
        n.stun = Math.max(n.stun, T.stun);
        e.stun = Math.max(e.stun, T.stun);
        // the flung one loses some of its speed where it hit (one hit per flight)
        e.kx *= T.keep;
        e.ky *= T.keep;
        e.bat = -1;
        // proto-0.28 (사용자 2026-12-02 "이어 부딪치기", skills.md 정할 것 '검 룬 등급 밸런스'): like bowling, the one it hit
        // flies on along the flight with part of its speed and can hit the next (one more; two more down the line at its
        // last level). Before: only at its last level it was pushed on, and that push hit nothing
        const links = e.batLinks ?? 0;
        if (links > 0) {
          n.kx += vx * sp * T.pass;
          n.ky += vy * sp * T.pass;
          n.bat = 0;
          n.batLinks = links - 1;
        }
        this.emit({ kind: 'burst', x: (e.x + n.x) / 2, y: (e.y + n.y) / 2, r: 8, tone: 'warm' });
        hurt = true;
        break;
      }
    }
    if (hurt) {
      this.resolveBursts();
      if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
    }
  }

  /**
   * proto-0.23 (사용자 2026-12-01 "응 모든 갈래와 반복에도 붙게 고쳐줘", skills.md 정할 것 '룬 조합'): what follows a basic
   * attack. `repeats` come from the attack's front pulse: the second and third chop or thrust, the sword's third pass,
   * proto-0.24 sword_ghost's phantom passes and axe_after's eruptions. `addOns` come from every pulse of the attack (front
   * and repeats) and along every line of a split chop: the crescent, the wind band, stones, the crack, the throw, the
   * shaft's swing, the skewer and the spear tip. A wind band adds nothing more. Before proto-0.23 the add-ons came from
   * the front pulse's middle line only.
   */
  private attackFollowUps(pu: Pulse, sign: 1 | -1) {
    this.repeats(pu, sign);
    this.addOns(pu);
  }

  /**
   * proto-0.24 sword_haste / spear_haste: once the attack's front pulse is done, the next attack comes sooner for the
   * enemies it hit (sword: each one, up to a cap; spear: `need` or more). At the last level, reaching the cap (sword) or
   * the need (spear) also makes the warrior walk faster for a moment
   */
  private haste(pu: Pulse) {
    const V = CFG.runes.values;
    let cut = 0;
    let full = false;
    if (pu.branch === 'sword' && this.has('sword_haste')) {
      const H = V.sword_haste;
      const cap = this.maxed('sword_haste') ? H.capMax : H.cap;
      // each enemy counts once though sword_return's pass back hits it again (review)
      cut = Math.min(cap, H.perHit * new Set([...pu.hit, ...pu.hit2]).size);
      full = this.maxed('sword_haste') && cut >= cap;
      if (full) this.hasteScale = H.moveScale;
      if (full) this.hasteUntil = this.t + H.moveTime;
    } else if (pu.branch === 'spear' && this.has('spear_haste')) {
      const H = V.spear_haste;
      if (pu.hit.size >= H.need) {
        cut = this.maxed('spear_haste') ? H.cutMax : H.cut;
        full = this.maxed('spear_haste');
        if (full) this.hasteScale = H.moveScale;
        if (full) this.hasteUntil = this.t + H.moveTime;
      }
    }
    if (cut > 0) this.ring.timer -= this.ring.cooldown * cut;
  }

  private repeats(pu: Pulse, sign: 1 | -1) {
    const H = CFG.shapes;
    const V = CFG.runes.values;
    const p = this.player;
    const at = (delay: number, fn: () => void) => this.later.push({ t: this.t + delay, fn });
    const k = pu.dmgScale;
    // along the facing at that moment (times sign)
    const again = (o: Partial<Pulse>) => () => {
      const q = this.makePulse(p.x, p.y, sign * p.fx, sign * p.fy, o);
      this.pulses.push(q);
      this.addOns(q);
    };
    switch (pu.branch) {
      case 'sword':
        // proto-0.22 sword_return at its last level: a third pass once the two are done
        if (this.maxed('sword_return')) at(pu.expand, again({ single: true, expand: CFG.slash.sweep, dmgScale: H.sword_return.damageScale * k, extra: true }));
        // proto-0.24 sword_ghost: a bigger phantom pass where the sweep was (two at its last level)
        if (this.has('sword_ghost')) {
          const G = V.sword_ghost;
          const ghost = () => {
            const q = this.makePulse(pu.x, pu.y, pu.dx, pu.dy, { single: true, expand: CFG.slash.sweep, radius: pu.radius * G.radiusScale, dmgScale: G.damageScale, look: 'ghost' });
            this.pulses.push(q);
            this.addOns(q);
          };
          at(G.delay, ghost);
          if (this.maxed('sword_ghost')) at(G.delay + G.again, ghost);
        }
        break;
      case 'axe':
        // proto-0.24 axe_after: the chop's lines erupt again where they were (twice, wider, at its last level)
        if (this.has('axe_after')) {
          const A = V.axe_after;
          const width = pu.width * (this.maxed('axe_after') ? A.widthMax : 1);
          const erupt = () => {
            const q = this.makePulse(pu.x, pu.y, pu.dx, pu.dy, { expand: A.drop, dmgScale: A.damageScale, width, look: 'after' });
            this.pulses.push(q);
            this.addOns(q);
          };
          at(A.delay, erupt);
          if (this.maxed('axe_after')) at(A.delay + A.again, erupt);
        }
        if (this.has('axe_double')) at(H.axe_double.delay, again({ dmgScale: H.axe_double.damageScale * k }));
        // proto-0.22 axe_double at its last level: a third chop
        if (this.maxed('axe_double')) at(2 * H.axe_double.delay, again({ dmgScale: H.axe_double.damageScale * k }));
        break;
      case 'spear':
        if (this.has('spear_double')) at(H.spear_double.delay, again({ dmgScale: H.spear_double.damageScale * k }));
        // proto-0.22 spear_double at its last level: a third thrust
        if (this.maxed('spear_double')) at(2 * H.spear_double.delay, again({ dmgScale: H.spear_double.damageScale * k }));
        break;
    }
  }

  private addOns(pu: Pulse) {
    if (pu.inner > 0) return;
    const H = CFG.shapes;
    const V = CFG.runes.values;
    const B = CFG.branches;
    const M = CFG.runes.maxValues;
    const p = this.player;
    const at = (delay: number, fn: () => void) => this.later.push({ t: this.t + delay, fn });
    const dmg = () => this.ring.damage * this.runeScale;
    const turn = (x: number, y: number, deg: number): [number, number] => {
      const a = (deg * Math.PI) / 180;
      return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    };
    const fx = pu.dx;
    const fy = pu.dy;
    switch (pu.branch) {
      case 'sword': {
        // a phantom pass stays where it was swept; the others follow the warrior
        const o = pu.look === 'ghost' ? pu : p;
        if (this.has('sword_wave')) {
          const r = pu.radius;
          const W = H.sword_wave;
          const band = (inner: number) => () => this.pulses.push(this.makePulse(o.x, o.y, fx, fy, { single: true, expand: W.sweep, inner, radius: inner + W.reach }));
          at(pu.expand, band(r));
          // proto-0.22 sword_wave at its last level: a second band just outside the first
          if (this.maxed('sword_wave')) at(pu.expand + W.sweep, band(r + W.reach));
        }
        // proto-0.24 sword_crescent: a narrow arc flies on from the sweep's edge (twice at its last level)
        if (this.has('sword_crescent')) {
          const C = V.sword_crescent;
          const fly = () => this.shoot('crescent', o.x + fx * pu.radius * C.startScale, o.y + fy * pu.radius * C.startScale, fx, fy, C.reach, C.speed, C.half, dmg() * B.sword.damageScale * C.damageScale, C.knockback, 0, [pu.hit, pu.hit2]);
          at(pu.expand, fly);
          if (this.maxed('sword_crescent')) at(pu.expand + C.again, fly);
        }
        break;
      }
      case 'axe': {
        const lines = chopDirs(pu);
        // proto-0.24 axe_spray: stones fly on in a fan from each line's end
        if (this.has('axe_spray')) {
          const S = V.axe_spray;
          const n = this.maxed('axe_spray') ? S.countMax : S.count;
          at(pu.expand, () => {
            for (const [cx, cy] of lines) {
              for (let i = 0; i < n; i++) {
                const [tx, ty] = turn(cx, cy, -S.fanDeg / 2 + (S.fanDeg * i) / (n - 1));
                this.shoot('stone', pu.x + cx * pu.len, pu.y + cy * pu.len, tx, ty, S.reach, S.speed, S.half, dmg() * B.axe.damageScale * S.damageScale, S.knockback, 0, [pu.hit]);
              }
            }
          });
        }
        // proto-0.24 axe_rift: a crack runs on from each line's end
        if (this.has('axe_rift')) {
          const R = V.axe_rift;
          at(pu.expand, () => {
            for (const [cx, cy] of lines) this.shoot('rift', pu.x + cx * pu.len, pu.y + cy * pu.len, cx, cy, R.reach, R.speed, R.half, dmg() * B.axe.damageScale * R.damageScale, R.knockback, R.stun, [pu.hit], this.maxed('axe_rift'));
          });
        }
        // proto-0.20 axe_throw: every few chops (repeats count) an axe flies along each line too. proto-0.24: axe_after's
        // eruptions come from the ground, not the hand: they neither count nor throw
        if (this.has('axe_throw') && pu.look !== 'after' && ++this.chopCount % V.axe_throw.every === 0) {
          // proto-0.22 at its last level: two axes fanned apart on each line
          const fan = this.maxed('axe_throw') ? [M.throwFanDeg / 2, -M.throwFanDeg / 2] : [0];
          for (const [cx, cy] of lines) {
            for (const deg of fan) {
              const [tx, ty] = turn(cx, cy, deg);
              this.thrown.push({ id: ++this.thrownId, x: p.x, y: p.y, dx: tx, dy: ty, reach: pu.len * V.axe_throw.reachScale, dist: 0, back: false, age: 0, hitOut: new Set(), hitBack: new Set(), done: false });
            }
          }
        }
        break;
      }
      case 'spear':
        if (this.has('spear_tip')) {
          const T = H.spear_tip;
          const tx = pu.x + fx * pu.len;
          const ty = pu.y + fy * pu.len;
          // proto-0.23: the rune levels count here too (before: this.ring.damage only)
          at(pu.expand, () => this.pop(tx, ty, T.radius, dmg() * T.damageScale, T.knockback, 'warm'));
          // proto-0.24 at its last level: a ring bursts just outside it a moment later
          if (this.maxed('spear_tip')) {
            const X = V.spear_tipMax;
            at(pu.expand + X.delay, () => this.pop(tx, ty, T.radius * X.outerScale, dmg() * X.damageScale, X.knockback, 'warm', T.radius));
          }
        }
        // proto-0.24 spear_swing: the shaft sweeps both sides near the warrior (twice at its last level)
        if (this.has('spear_swing')) {
          at(pu.expand, () => this.swing(fx, fy));
          if (this.maxed('spear_swing')) at(pu.expand + V.spear_swing.again, () => this.swing(fx, fy));
        }
        if (this.has('spear_skewer')) at(pu.expand + 0.02, () => this.skewer(pu));
        break;
    }
  }

  /** proto-0.24: sends a crescent, a stone or a crack along the floor */
  private shoot(kind: RuneShot['kind'], x: number, y: number, dx: number, dy: number, reach: number, speed: number, half: number, dmg: number, knock: number, stun: number, skip: Set<number>[], endBurst = false) {
    this.shots.push({ kind, x, y, dx, dy, reach, speed, half, dist: 0, dmg, knock, stun, hit: new Set(), age: 0, doneAt: -1, endBurst, skip });
  }

  /** proto-0.24: moves the rune shots on; each enemy within `half` of the stretch it crossed this step is hit once */
  private updateShots(dt: number) {
    for (const sh of this.shots) {
      sh.age += dt;
      if (sh.doneAt >= 0) continue;
      const from = sh.dist;
      sh.dist = Math.min(sh.reach, sh.dist + sh.speed * dt);
      for (const e of this.enemies) {
        if (e.hp <= 0 || sh.hit.has(e.id) || sh.skip.some((k) => k.has(e.id))) continue;
        const er = e.r ?? CFG.enemy.radius;
        const a = sh.dx * (e.x - sh.x) + sh.dy * (e.y - sh.y);
        if (a < from - er || a > sh.dist + er || Math.abs(sh.dx * (e.y - sh.y) - sh.dy * (e.x - sh.x)) > sh.half + er) continue;
        sh.hit.add(e.id);
        // proto-0.26: an ice spike freezes (so one it kills shatters), a spark sets alight (so one it kills bursts)
        if (sh.kind === 'spike') {
          e.stun = Math.max(e.stun, sh.stun);
          e.frozen = Math.max(e.frozen, sh.stun);
        } else if (sh.kind === 'spark') e.burn = CFG.branches.fire.burn;
        const mage = sh.kind === 'spike' || sh.kind === 'spark';
        const brandDmg = sh.kind === 'stone' || sh.kind === 'rift' ? this.popQuakeBrand(e, sh.dmg) : sh.dmg;
        if (!mage && this.guarding && this.hasCell('counter_attack')) this.chargeCounter(this.cell('counter_attack').perStrike);
        const killed = this.damageEnemy(e, sh.x + sh.dx * a - sh.dx * 4, sh.y + sh.dy * a - sh.dy * 4, brandDmg * (mage ? 1 : this.counterSurgeScale), sh.knock);
        if (!killed && !mage) {
          if (sh.stun > 0) e.stun = Math.max(e.stun, sh.stun);
          // the axe's stones and crack carry the axe's hit runes, the crescent the sword's; only the crack knocks down
          this.runeMarks(e, sh.kind === 'crescent' ? 'sword' : 'axe', sh.hit, sh.kind === 'rift');
        }
      }
      if (sh.dist >= sh.reach) {
        sh.doneAt = sh.age;
        // proto-0.26 fire_sparks at its last level: each spark bursts small where it ends
        if (sh.endBurst && sh.kind === 'spark') {
          const S = CFG.runes.values.fire_sparks;
          this.fireBurst(sh.x + sh.dx * sh.reach, sh.y + sh.dy * sh.reach, S.popRadius, this.boltBase * CFG.branches.fire.damageScale * S.popScale, 40);
        } else if (sh.endBurst) {
        // proto-0.24 axe_rift at its last level: a big burst at the crack's end
          const R = CFG.runes.values.axe_rift;
          this.pop(sh.x + sh.dx * sh.reach, sh.y + sh.dy * sh.reach, R.endRadius, this.ring.damage * this.runeScale * CFG.branches.axe.damageScale * R.endScale, 120, 'warm');
        }
      }
    }
    this.shots = this.shots.filter((sh) => sh.doneAt < 0 || sh.age - sh.doneAt < 0.25);
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /**
   * proto-0.24: what a rune adds to a hit that did not kill: sword_wound wounds (sword), axe_shatter cracks and axe_bump
   * knocks into neighbours (axe). Chops, thrown axes, stones and cracks carry the axe's; sweeps and crescents the sword's
   */
  private runeMarks(e: Enemy, weapon: 'sword' | 'axe' | 'spear', skip: Set<number>, knocks = true) {
    const V = CFG.runes.values;
    if (weapon === 'sword' && this.has('sword_wound')) e.wound = V.sword_wound.time;
    if (weapon === 'axe') {
      if (this.has('axe_shatter')) e.armor = V.axe_shatter.time;
      // only a hit that knocks down bumps (thrown axe, crack); the neighbours it bumps join `skip` so it does not hit them
      // again (review: stones on a downed enemy bumped its neighbours once per stone)
      if (knocks && this.has('axe_bump') && e.stun > 0) this.bump(e, skip, 0, skip);
    }
  }

  /** proto-0.24 spear_swing: the shaft sweeps both sides of the warrior, pushing those it hits outward */
  private swing(fx: number, fy: number) {
    const S = CFG.runes.values.spear_swing;
    const p = this.player;
    const lo = (S.fromDeg * Math.PI) / 180;
    const hi = (S.toDeg * Math.PI) / 180;
    const dmg = this.ring.damage * this.runeScale * CFG.branches.spear.damageScale * S.damageScale * this.counterSurgeScale;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const er = e.r ?? CFG.enemy.radius;
      const ex = e.x - p.x;
      const ey = e.y - p.y;
      const d = Math.hypot(ex, ey);
      if (d > S.radius + er) continue;
      const ang = Math.abs(Math.atan2(fx * ey - fy * ex, fx * ex + fy * ey));
      const margin = d > er ? Math.asin(Math.min(1, er / d)) : Math.PI;
      if (ang < lo - margin || ang > hi + margin) continue;
      if (this.guarding && this.hasCell('counter_attack')) this.chargeCounter(this.cell('counter_attack').perStrike);
      this.damageEnemy(e, p.x, p.y, dmg, S.knockback);
    }
    const f = Math.atan2(fy, fx);
    const mid = (lo + hi) / 2;
    const half = (hi - lo) / 2;
    for (const side of [1, -1]) this.swings.push({ x: p.x, y: p.y, a: f + side * mid, half, r: S.radius, age: 0 });
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** proto-0.24 spear_skewer: pierced enemies are flung toward the line's end, and one burst there grows with how many it pierced */
  private skewer(pu: Pulse) {
    const F = CFG.runes.values.spear_skewer;
    const ex = pu.x + pu.dx * pu.len;
    const ey = pu.y + pu.dy * pu.len;
    const flung = this.enemies.filter((e) => e.hp > 0 && pu.hit.has(e.id)).slice(0, F.maxCount);
    // the burst counts every enemy the thrust pierced, those it killed too (most die to the thrust itself)
    const n = Math.min(F.maxCount, pu.hits);
    if (n === 0) return;
    for (const e of flung) this.pullToward(e, ex, ey, F.fling);
    const burst = () => this.pop(ex, ey, F.baseRadius + F.perEnemy * n, this.ring.damage * this.runeScale * CFG.branches.spear.damageScale * (F.baseScale + F.perEnemyScale * n), F.knockback, 'warm');
    this.later.push({ t: this.t + F.delay, fn: burst });
    // at its last level: it bursts a second time
    if (this.maxed('spear_skewer')) this.later.push({ t: this.t + F.delay + F.again, fn: burst });
  }

  /** axe_throw: moves the thrown axes out and back, knocking down what they pass (each enemy once per way) */
  private updateThrown(dt: number) {
    const T = CFG.runes.values.axe_throw;
    const p = this.player;
    const step = T.speed * dt;
    let killed = false;
    for (const a of this.thrown) {
      a.age += dt;
      let px: number;
      let py: number;
      let hit: Set<number>;
      if (!a.back) {
        a.dist = Math.min(a.reach, a.dist + step);
        px = a.x + a.dx * a.dist;
        py = a.y + a.dy * a.dist;
        hit = a.hitOut;
        if (a.dist >= a.reach) {
          a.back = true;
          a.x = px;
          a.y = py;
        }
      } else {
        // coming back: from where it is toward the warrior's hand, wherever the warrior went
        const vx = p.x - a.x;
        const vy = p.y - a.y;
        const d = Math.hypot(vx, vy);
        if (d <= step + 4) {
          a.done = true;
          continue;
        }
        a.x += (vx / d) * step;
        a.y += (vy / d) * step;
        px = a.x;
        py = a.y;
        hit = a.hitBack;
      }
      for (const e of this.enemies) {
        if (e.hp <= 0 || hit.has(e.id)) continue;
        const er = e.r ?? CFG.enemy.radius;
        if (Math.hypot(e.x - px, e.y - py) > T.size + er + step / 2) continue;
        hit.add(e.id);
        const baseDmg = this.ring.damage * this.runeScale * CFG.branches.axe.damageScale * T.damageScale;
        const dmg = this.popQuakeBrand(e, baseDmg);
        if (this.guarding && this.hasCell('counter_attack')) this.chargeCounter(this.cell('counter_attack').perStrike);
        const dead = this.damageEnemy(e, px, py, dmg * this.counterSurgeScale, T.knockback);
        if (dead) killed = true;
        else {
          e.stun = Math.max(e.stun, T.stun);
          // proto-0.23: the thrown axe's hits carry the hit runes as a chop's do
          this.runeMarks(e, 'axe', hit);
        }
      }
    }
    this.thrown = this.thrown.filter((a) => !a.done);
    this.resolveBursts();
    if (killed || this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /**
   * axe_bump: an enemy the chop knocked down knocks down those it bumps into. proto-0.24: they also take a little damage and
   * a small ring shows where; at its last level each of them knocks down its own neighbours once more (`depth` 1)
   */
  private bump(e: Enemy, skip: Set<number>, depth = 0, done: Set<number> = new Set([e.id])) {
    const U = CFG.runes.values.axe_bump;
    const hitNow: Enemy[] = [];
    let found = 0;
    for (const n of this.enemies) {
      if (n === e || n.hp <= 0 || skip.has(n.id) || done.has(n.id)) continue;
      const d = Math.hypot(n.x - e.x, n.y - e.y);
      if (d > (e.r ?? CFG.enemy.radius) + (n.r ?? CFG.enemy.radius) + U.reach) continue;
      done.add(n.id);
      found++;
      n.stun = Math.max(n.stun, CFG.branches.axe.stun * U.stunScale);
      const k = d || 1;
      n.kx += ((n.x - e.x) / k) * U.push;
      n.ky += ((n.y - e.y) / k) * U.push;
      if (!this.damageEnemy(n, e.x, e.y, this.ring.damage * this.runeScale * CFG.branches.axe.damageScale * U.damageScale * this.counterSurgeScale, 0)) hitNow.push(n);
    }
    if (found === 0) return;
    this.emit({ kind: 'burst', x: e.x, y: e.y, r: 12, tone: 'warm' });
    if (depth === 0 && this.maxed('axe_bump')) for (const n of hitNow) this.bump(n, skip, 1, done);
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
      // proto-0.17: 민첩 makes the walk faster
      p.x += ix * CFG.player.speed * this.moveScale * dt;
      p.y += iy * CFG.player.speed * this.moveScale * dt;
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
    if (this.runesOn) this.runeTick(dt);
    // proto-0.8: follow-ups that are due (second chops and thrusts, the sword's third pass, delayed bursts)
    if (this.later.length > 0) {
      const due = this.later.filter((a) => a.t <= this.t);
      if (due.length > 0) {
        this.later = this.later.filter((a) => a.t > this.t);
        for (const a of due) a.fn();
      }
    }
    if (r.timer <= 0) {
      // proto-0.24 axe_rift, spear_skewer: the attack comes a little slower
      r.timer += r.cooldown * this.runeCooldown;
      if (this.attack === 'bolt') {
        this.shootBolt();
        // proto-0.10 frost_double: a second, weaker arrow a moment later (from where the mage is then)
        if (this.branch === 'frost' && this.has('frost_double')) {
          const D = CFG.shapes.frost_double;
          this.later.push({ t: this.t + D.delay, fn: () => this.shootBolt(D.damageScale) });
          // proto-0.26 at its last level: a third
          if (this.maxed('frost_double')) this.later.push({ t: this.t + 2 * D.delay, fn: () => this.shootBolt(D.damageScale) });
        }
        // proto-0.26 lightning_static: a ring at the mage's feet as the bolt goes
        if (this.branch === 'lightning' && this.runesOn && this.has('lightning_static')) this.staticRing();
      } else {
        const slash = this.attack === 'slash';
        // proto-0.24 sword_ghost: the sweep itself is a little weaker (proto-0.19 to 0.23 sword_both swept behind too)
        const ghost = this.runesOn && this.branch === 'sword' && this.has('sword_ghost');
        const pu = this.makePulse(p.x, p.y, p.fx, p.fy, { main: true, ...(ghost ? { dmgScale: CFG.runes.values.sword_ghost.bodyScale } : {}) });
        this.pulses.push(pu);
        // the ring flashes at its centre; the slash's light is drawn at the blade instead
        if (!slash) this.emit({ kind: 'fire', x: p.x, y: p.y });
        if (this.shapes.size > 0) this.attackFollowUps(pu, 1);
      }
    }
    if (this.bolts.length > 0) this.updateBolts(dt);
    if (this.thrown.length > 0) this.updateThrown(dt);
    const er0 = CFG.enemy.radius;
    for (const pu of this.pulses) {
      pu.age += dt;
      const k = Math.min(1, pu.age / pu.expand);
      if (pu.logged) continue;
      const slash = pu.kind === 'slash';
      const cur = pu.radius * easeOutCubic(k);
      const sw = slash && (pu.branch === null || pu.branch === 'sword') ? sweepPass(pu) : null;
      // proto-0.24 spear_chain: the stacks grow toward the far end, so the thrust meets its enemies nearest first (review:
      // in list order a farther enemy could come first). Only with the rune, so other runs keep their order
      const ahead = (e: Enemy) => pu.dx * (e.x - pu.x) + pu.dy * (e.y - pu.y);
      const list = pu.branch === 'spear' && this.runesOn && this.has('spear_chain') ? [...this.enemies].sort((a, b) => ahead(a) - ahead(b)) : this.enemies;
      for (const e of list) {
        if (e.hp <= 0) continue;
        // proto-0.19: an elite is bigger
        const er = e.r ?? er0;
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
      // proto-0.24 axe_bump: each neighbour is bumped once per chop, however many fallen enemies touch it
      if (pu.bumps) {
        const done = new Set(pu.hit);
        for (const b of pu.bumps) this.bump(b, pu.hit, 0, done);
        pu.bumps = undefined;
      }
      if (k >= 1) {
        pu.logged = true;
        if (pu.main && this.runesOn) this.haste(pu);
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
        // sword_return; never sword_wave's band). proto-0.24 sword_bat: the same, and only on the very last pass (the
        // third with sword_return at its last level, never a phantom pass) so the passes after it do not swing at air
        if (this.has('sword_launch') || this.has('sword_bat')) {
          const last = this.maxed('sword_return') ? pu.extra === true : (second || (pu.single && pu.inner === 0 && !pu.extra)) && pu.look !== 'ghost';
          if (last) {
            knock = this.has('sword_bat') ? CFG.runes.values.sword_bat.knockback : H.sword_launch.knockback;
            if (this.has('sword_bat')) {
              e.bat = 0;
              e.batLinks = this.maxed('sword_bat') ? CFG.runes.values.sword_bat.chainMax : CFG.runes.values.sword_bat.chain;
            }
          }
        }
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
        // proto-0.24 spear_chain: each enemy this thrust already pierced makes this one take more
        if (this.has('spear_chain')) {
          const C = CFG.runes.values.spear_chain;
          dmg *= 1 + C.perStack * Math.min(this.maxed('spear_chain') ? C.capMax : C.cap, pu.hits - 1);
        }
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
    // proto-0.19 / proto-0.25: rune levels, the key skills' 잇기 marks (spin_mark, quake_brand, barrage_pin)
    if (this.runesOn) {
      dmg *= this.runeScale;
      if (pu.branch === 'sword' && e.nick && e.nick > 0 && this.hasCell('spin_mark')) {
        dmg *= 1 + this.cell('spin_mark').popScale;
        e.nick = 0;
        this.emit({ kind: 'burst', x: e.x, y: e.y, r: 10, tone: 'warm' });
      }
      if (pu.branch === 'axe') dmg = this.popQuakeBrand(e, dmg);
      if (pu.branch === 'spear' && e.pin && e.pin > 0 && this.hasCell('barrage_pin')) {
        dmg *= this.cell('barrage_pin').pinScale;
        e.pin = 0;
        this.emit({ kind: 'burst', x: e.x, y: e.y, r: 10, tone: 'warm' });
      }
      // proto-0.25 counter_attack: basic attack hits while guarding also charge iron_counter
      if (this.guarding && this.hasCell('counter_attack')) this.chargeCounter(this.cell('counter_attack').perStrike);
    }
    // proto-0.24 axe_shatter: the chop cracks as it knocks down, before its damage, so a chop that kills breaks it at once
    // (the axe kills most enemies in one chop: a crack only on those that live would almost never break)
    if (this.runesOn && pu.branch === 'axe' && this.has('axe_shatter')) e.armor = CFG.runes.values.axe_shatter.time;
    const killed = this.damageEnemy(e, pu.x, pu.y, dmg * this.counterSurgeScale, knock);
    if (this.runesOn) {
      if (!killed && (pu.branch === 'sword' || pu.branch === 'axe')) this.runeMarks(e, pu.branch, pu.hit, false);
      // proto-0.24 axe_bump: an enemy the chop knocks down, or kills, falls into its neighbours once the chop has found
      // everything on its lines (review: bumping at once hurt enemies further along the line before the chop reached them)
      if (pu.branch === 'axe' && this.has('axe_bump')) (pu.bumps ??= []).push(e);
    }
    // proto-0.8 spear_gather: pierced enemies are pulled toward the spear's line
    if (gather) {
      const side = pu.dx * (e.y - pu.y) - pu.dy * (e.x - pu.x);
      const k = 7 * H.spear_gather.pull * side;
      e.kx += pu.dy * k;
      e.ky -= pu.dx * k;
      // proto-0.24 at its last level: they cannot walk for a moment
      if (this.maxed('spear_gather')) e.stun = Math.max(e.stun, CFG.runes.values.spear_gatherMax.root);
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
    // proto-0.24: no rune shortens the line any more (proto-0.19 to 0.23 spear_fling did)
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
      spreads: this.maxed('axe_split') ? 2 : 1,
      dmgScale: 1,
      ...o,
    };
  }

  /** proto-0.8: a small burst that hits every enemy within r once (spear tip, lightning re-burst) */
  private pop(x: number, y: number, r: number, dmg: number, knock: number, tone: BurstTone, inner = 0) {
    const reach = r + CFG.enemy.radius;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      // proto-0.24: a ring (spear_tip at its last level) leaves out those well inside `inner`
      if (d > reach || (inner > 0 && d < inner - CFG.enemy.radius)) continue;
      this.damageEnemy(e, x, y, dmg * this.counterSurgeScale, knock);
    }
    this.emit({ kind: 'burst', x, y, r, tone });
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  // ---------- proto-0.10: mage bolts (systems.json classes bolt_*)

  /** proto-0.26: what a mage bolt's hit starts from: the ring's damage and the rune levels (1 without runes) */
  private get boltBase(): number {
    return this.ring.damage * this.runeScale;
  }

  /**
   * fires one bolt of the mage's weapon from the mage along its facing (the pointer), with the current stats.
   * proto-0.26: a main bolt (not a split or bounced one) takes the runes that change the bolt itself: frost_lance,
   * frost_pierce and break_load (ice arrow), fire_sun, fire_bounce and blast_ember (fireball), lightning_twin (lines)
   */
  private shootBolt(dmgScale = 1, o: BoltOpts = {}) {
    const p = this.player;
    const w = this.branch as BoltWeapon;
    const V = CFG.runes.values;
    const main = this.runesOn && !o.child;
    if (w === 'lightning' && main && !o.part && this.has('lightning_twin')) {
      this.shootTwin(dmgScale, o);
      return;
    }
    const g = this.boltGeom!;
    const x = o.x ?? p.x;
    const y = o.y ?? p.y;
    let sizeScale = o.sizeScale ?? 1;
    let burstScale = o.burstScale ?? 1;
    let speed = CFG.branches[w].speed;
    const extra: Partial<Bolt> = {};
    if (main && w === 'frost') {
      if (this.has('frost_lance')) {
        const L = V.frost_lance;
        sizeScale *= L.sizeScale;
        dmgScale *= L.damageScale;
        extra.lance = true;
      } else {
        const P = V.frost_pierce;
        const n = (this.has('frost_pierce') ? (this.maxed('frost_pierce') ? P.pierceMax : P.pierce) : 0) + (this.pierceLoad > 0 ? 1 : 0);
        if (this.pierceLoad > 0) this.pierceLoad--;
        if (n > 0) extra.pierce = n;
      }
    }
    if (w === 'fire') {
      if (main && this.has('fire_sun')) {
        const S = V.fire_sun;
        speed *= S.speedScale;
        sizeScale *= S.sizeScale;
        burstScale *= S.burstScale;
        dmgScale *= S.damageScale;
        extra.sun = true;
        extra.midNext = S.midGap;
      } else {
        const R = V.fire_bounce;
        const n = o.bounce ?? (main && this.has('fire_bounce') ? (this.maxed('fire_bounce') ? R.bouncesMax : R.bounces) : 0);
        if (n > 0) extra.bounce = n;
      }
      if (main && this.emberShots > 0) {
        this.emberShots--;
        extra.ember = true;
      }
    }
    if (o.axis) extra.axis = o.axis;
    const b: Bolt = {
      id: this.nextId++,
      t: this.t,
      x,
      y,
      dx: o.dx ?? p.fx,
      dy: o.dy ?? p.fy,
      weapon: w,
      speed,
      reach: o.reach ?? g.reach,
      dist: 0,
      size: g.size * sizeScale,
      burst: g.burst * burstScale,
      age: 0,
      doneAt: -1,
      hx: x,
      hy: y,
      hits: 0,
      kills: 0,
      hit: new Set(o.skip ?? []),
      hit2: new Set(),
      dmgScale,
      logged: false,
      gx: 0,
      gy: 0,
      ...(o.child ? { child: true } : {}),
      ...(sizeScale !== 1 ? { scale: sizeScale } : {}),
      ...extra,
    };
    this.bolts.push(b);
    // the lightning bolt shows its whole line at once (it flies too fast to follow)
    if (w === 'lightning') this.emit({ kind: 'zap', x, y, tx: x + b.dx * b.reach, ty: y + b.dy * b.reach });
  }

  /** proto-0.26 lightning_twin: parallel lines (three at its last level, with a small strike at the end) squeezing toward the middle */
  private shootTwin(dmgScale: number, o: BoltOpts) {
    const p = this.player;
    const T = CFG.runes.values.lightning_twin;
    const dx = o.dx ?? p.fx;
    const dy = o.dy ?? p.fy;
    const x0 = o.x ?? p.x;
    const y0 = o.y ?? p.y;
    const top = this.maxed('lightning_twin');
    for (const k of top ? [-2 * T.offset, 0, 2 * T.offset] : [-T.offset, T.offset]) {
      this.shootBolt(dmgScale, { ...o, x: x0 - dy * k, y: y0 + dx * k, dx, dy, part: true, axis: { x: x0, y: y0 } });
    }
    if (!top) return;
    const reach = o.reach ?? this.boltGeom!.reach;
    const ex = x0 + dx * reach;
    const ey = y0 + dy * reach;
    this.later.push({
      t: this.t + reach / CFG.branches.lightning.speed,
      fn: () => {
        this.emit({ kind: 'shock', x: ex, y: ey, r: T.strikeRadius });
        this.zapPop(ex, ey, T.strikeRadius, this.boltBase * CFG.branches.lightning.damageScale * T.strikeScale, 40);
      },
    });
  }

  /** proto-0.26 lightning_static: as a bolt goes, a ring at the mage's feet pushes those close outward and charges them */
  private staticRing() {
    const S = CFG.runes.values.lightning_static;
    const p = this.player;
    const top = this.maxed('lightning_static');
    const r = top ? S.radiusMax : S.radius;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > r + (e.r ?? CFG.enemy.radius)) continue;
      const k = S.knockback * (e.elite ? CFG.elite.knockScale : 1);
      e.kx += (dx / d) * k;
      e.ky += (dy / d) * k;
      e.charged = Math.max(e.charged ?? 0, CFG.branches.lightning.charge);
      if (top) e.stun = Math.max(e.stun, S.stunMax);
    }
    this.emit({ kind: 'burst', x: p.x, y: p.y, r, tone: 'zap' });
  }

  /** proto-0.26: a lightning burst (모아 터뜨리기, 과전압, 쌍줄기 끝 낙뢰); a shocked enemy (lightning_stun) takes more */
  private zapPop(x: number, y: number, r: number, dmg: number, knock: number) {
    const reach = r + CFG.enemy.radius;
    const S = this.runesOn && this.has('lightning_stun') ? CFG.shapes.lightning_stun : null;
    for (const e of this.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > reach) continue;
      this.damageEnemy(e, x, y, dmg * (S && (e.shock ?? 0) > 0 ? S.shockScale : 1), knock);
    }
    this.emit({ kind: 'burst', x, y, r, tone: 'zap' });
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** proto-0.26: a freezing burst (frost_lance's end wave and pillars): freezes, then hurts, so one it kills shatters */
  private frostWave(x: number, y: number, r: number, dmg: number, freeze: number) {
    const reach = r + CFG.enemy.radius;
    for (const e of this.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > reach) continue;
      e.stun = Math.max(e.stun, freeze);
      e.frozen = Math.max(e.frozen, freeze);
      this.damageEnemy(e, x, y, dmg, 0);
    }
    this.emit({ kind: 'burst', x, y, r, tone: 'ice' });
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** proto-0.26: a small fire burst that sets alight what it hits (fire runes); `inner` leaves out those well inside (a ring) */
  private fireBurst(x: number, y: number, r: number, dmg: number, knock: number, inner = 0) {
    const er = CFG.enemy.radius;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > r + er || (inner > 0 && d < inner - er)) continue;
      e.burn = CFG.branches.fire.burn;
      this.damageEnemy(e, x, y, dmg, knock);
    }
    this.emit({ kind: 'burst', x, y, r, tone: 'fire' });
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** proto-0.25 surge_split: while arcane_surge is on, a bolt's first hit splits off two side bolts there (they do not split again) */
  private splitBolt(b: Bolt, x: number, y: number, skip: Iterable<number>) {
    if (b.child || b.didSplit || !this.boosted || !this.hasCell('surge_split')) return;
    // proto-0.26: once per bolt (a pierced ice arrow splashes more than once)
    b.didSplit = true;
    const S = this.cell('surge_split');
    const a0 = Math.atan2(b.dy, b.dx);
    const da = (S.angleDeg * Math.PI) / 180;
    const ids = [...skip];
    for (const o of [-da, da]) this.shootBolt(b.dmgScale * S.damageScale, { x, y, dx: Math.cos(a0 + o), dy: Math.sin(a0 + o), reach: b.reach * S.reachScale, child: true, skip: ids });
  }

  /** proto-0.25 arcane_surge middle forks: surge_resonance (cut right-click cd) / surge_extend (extend surge) */
  private onSurgeKill() {
    if (!this.boosted || this.boost.skill !== 'arcane_surge') return;
    if (this.hasCell('surge_resonance')) {
      const R = this.cell('surge_resonance');
      const cut = Math.min(R.perKill, R.maxCut - (this.boost.cut ?? 0));
      if (cut > 0) {
        this.boost.cut = (this.boost.cut ?? 0) + cut;
        this.keyCd[0] = Math.max(0, this.keyCd[0] - cut);
        if (this.keyCd[0] <= 0) this.keyReadyAt[0] = this.t;
      }
    }
    if (this.hasCell('surge_extend')) {
      const E = this.cell('surge_extend');
      const add = Math.min(E.perKill, E.maxExtra - (this.boost.extra ?? 0));
      if (add > 0) {
        this.boost.extra = (this.boost.extra ?? 0) + add;
        this.boost.until += add;
      }
    }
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
      // proto-0.26 fire_wind: the fireball sets alight those it passes beside
      if (b.weapon === 'fire' && !b.sun && this.runesOn && this.has('fire_wind')) this.heatWind(b, from, to);
      let first: Enemy | null = null;
      let firstAlong = Infinity;
      // proto-0.26 fire_sun: the sun bursts on the first elite it touches
      let landOn: Enemy | null = null;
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
          // proto-0.13 drain_split: the first enemy the line passes through
          if (b.hits === 1) this.splitBolt(b, e.x, e.y, b.hit);
        } else if (b.lance || b.sun) {
          // proto-0.26 frost_lance, fire_sun: they pass through what they touch
          if (b.hit.has(e.id)) continue;
          if (b.sun && e.elite) {
            landOn = e;
            break;
          }
          b.hit.add(e.id);
          b.hits++;
          if (b.lance ? this.lanceHit(b, e) : this.sunTouch(e)) {
            b.kills++;
            this.onSurgeKill();
          }
        } else if (b.hit.has(e.id)) {
          // proto-0.13: a side bolt passes the enemies its parent already hit
          continue;
        } else if (along < firstAlong) {
          first = e;
          firstAlong = along;
        }
      }
      // proto-0.26 fire_sun at its last level: bursts on its way, every midGap px
      if (b.sun && !landOn && this.maxed('fire_sun')) {
        const S = CFG.runes.values.fire_sun;
        while (b.midNext !== undefined && b.midNext <= b.dist && b.midNext < b.reach) {
          this.fireBurst(b.x + b.dx * b.midNext, b.y + b.dy * b.midNext, S.midRadius, this.boltBase * CFG.branches.fire.damageScale * S.midScale, 60);
          b.midNext += S.midGap;
        }
      }
      if (landOn) this.boltLand(b, landOn.x, landOn.y, landOn);
      else if (first) {
        // proto-0.26 frost_pierce, break_load: a splash on the way, and the arrow flies on
        if ((b.pierce ?? 0) > 0) {
          b.pierce!--;
          this.boltLand(b, first.x, first.y, first, false);
        } else this.boltLand(b, first.x, first.y, first);
      } else if (to >= b.reach) {
        const ex = b.x + b.dx * b.reach;
        const ey = b.y + b.dy * b.reach;
        // the fireball bursts at the end of its reach; the ice arrow just fades; the lightning line is over
        if (b.weapon === 'fire') this.boltLand(b, ex, ey);
        else {
          b.doneAt = b.age;
          b.hx = ex;
          b.hy = ey;
          if (b.lance) this.lanceEnd(b, ex, ey);
        }
        if (b.weapon === 'lightning' && b.hits > 0 && this.has('lightning_reburst')) {
          const L = CFG.shapes.lightning_reburst;
          const [cx, cy] = [b.gx / b.hits, b.gy / b.hits];
          this.later.push({ t: this.t + L.delay, fn: () => this.reburst(cx, cy) });
        }
        // proto-0.26 lightning_over: a discharge at the line's end, bigger for each enemy it passed through
        if (b.weapon === 'lightning' && b.hits > 0 && this.runesOn && this.has('lightning_over')) this.overDischarge(b, ex, ey);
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

  /**
   * the ice arrow's splash or the fireball's burst at (x, y), on `target` (null at the end of its reach).
   * proto-0.26: `final` false is a pierced ice arrow's splash on its way (it flies on); then the runes of a landing
   */
  private boltLand(b: Bolt, x: number, y: number, target: Enemy | null = null, final = true) {
    const B = CFG.branches;
    const H = CFG.shapes;
    if (final) {
      b.doneAt = b.age;
      b.hx = x;
      b.hy = y;
    }
    const wasFrozen = !!target && target.frozen > 0;
    const wasBurning = !!target && target.burn > 0;
    const base = this.boltBase;
    const reach = b.burst + CFG.enemy.radius;
    const again = (b.splashes ?? 0) > 0;
    // proto-0.26 blast_ember: burning deaths from this burst may burst deeper
    const ember = this.emberLanding;
    if (b.ember) this.emberLanding = true;
    for (const e of this.enemies) {
      if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > reach) continue;
      // proto-0.26: a pierced arrow's later splash leaves out those an earlier one hit
      if (again && b.hit.has(e.id)) continue;
      b.hits++;
      let killed: boolean;
      if (b.weapon === 'frost') {
        // frost_brittle (금 간 얼음): an enemy already frozen takes more
        const brittle = e.frozen > 0 && this.has('frost_brittle') ? H.frost_brittle.damageScale : 1;
        // proto-0.14 break_band: an enemy frosted by the band shatters at the next ice arrow (a bigger hit, once)
        const rime = (e.rime ?? 0) > 0 && this.hasCell('break_band') ? this.cell('break_band').arrowScale : 1;
        if (rime > 1) {
          e.rime = 0;
          this.emit({ kind: 'burst', x: e.x, y: e.y, r: 11, tone: 'ice' });
        }
        // frozen before the hit, as the frost ring did, so one that dies of it shatters (frost_shatter)
        e.stun = Math.max(e.stun, B.frost.freeze);
        e.frozen = Math.max(e.frozen, B.frost.freeze);
        killed = this.damageEnemy(e, x, y, base * b.dmgScale * B.frost.damageScale * brittle * rime, 0);
      } else {
        // set alight before the hit, so one that dies of it bursts too
        e.burn = B.fire.burn;
        killed = this.damageEnemy(e, x, y, base * b.dmgScale * B.fire.damageScale, B.fire.knockback);
      }
      if (killed) {
        b.kills++;
        this.onSurgeKill();
      }
      b.hit.add(e.id);
    }
    this.emberLanding = ember;
    b.splashes = (b.splashes ?? 0) + 1;
    this.emit({ kind: 'burst', x, y, r: b.burst, tone: b.weapon === 'frost' ? 'ice' : 'fire' });
    // proto-0.13 drain_split: where it splashed or burst on an enemy (not at the end of its reach)
    if (b.hits > 0) this.splitBolt(b, x, y, b.hit);
    if (!this.runesOn) return;
    if (b.weapon === 'frost') this.frostLand(b, target, wasFrozen, final);
    else this.fireLand(b, x, y, target, wasBurning);
  }

  /** proto-0.26: the frost runes of an ice arrow's splash */
  private frostLand(b: Bolt, target: Enemy | null, wasFrozen: boolean, final: boolean) {
    const V = CFG.runes.values;
    const er = CFG.enemy.radius;
    // a pierced arrow is weaker past each enemy it went through
    if (!final) b.dmgScale *= this.has('frost_pierce') ? V.frost_pierce.laterScale : this.cell('break_load').laterScale;
    if (!target) return;
    if (b.splashes === 1 && this.has('frost_spikes')) this.iceSpikes(b, target);
    // frost_pull: an arrow on a frozen enemy draws the unfrozen ones around toward it (at its last level they freeze)
    if (wasFrozen && this.has('frost_pull')) {
      const P = V.frost_pull;
      const top = this.maxed('frost_pull');
      for (const n of this.enemies) {
        if (n === target || n.hp <= 0 || n.frozen > 0 || Math.hypot(n.x - target.x, n.y - target.y) > P.radius + er) continue;
        this.pullToward(n, target.x, target.y, P.pull);
        if (top) {
          n.stun = Math.max(n.stun, P.freezeMax);
          n.frozen = Math.max(n.frozen, P.freezeMax);
        }
      }
    }
    // frost_push: an arrow on a frozen enemy sends it sliding along the arrow (slideTick finds what it hits)
    if (wasFrozen && this.has('frost_push') && target.hp > 0) {
      const k = V.frost_push.knockback * (target.elite ? CFG.elite.knockScale : 1);
      target.kx += b.dx * k;
      target.ky += b.dy * k;
      target.slide = 0;
    }
  }

  /** proto-0.26 frost_spikes: short spikes fly on from the first enemy the arrow hit, in a cone along the arrow */
  private iceSpikes(b: Bolt, t: Enemy) {
    const S = CFG.runes.values.frost_spikes;
    const top = this.maxed('frost_spikes');
    const n = top ? S.countMax : S.count;
    const spread = ((top ? S.spreadDegMax : S.spreadDeg) * Math.PI) / 180;
    const a0 = Math.atan2(b.dy, b.dx);
    const dmg = this.boltBase * CFG.branches.frost.damageScale * S.damageScale;
    for (let i = 0; i < n; i++) {
      const a = a0 + (n === 1 ? 0 : -spread + (2 * spread * i) / (n - 1));
      this.shoot('spike', t.x, t.y, Math.cos(a), Math.sin(a), top ? S.reachMax : S.reach, S.speed, S.half, dmg, 0, S.freeze, [b.hit]);
    }
  }

  /** proto-0.26 frost_lance: the lance freezes, then hurts, each enemy on its line */
  private lanceHit(b: Bolt, e: Enemy): boolean {
    const L = CFG.runes.values.frost_lance;
    e.stun = Math.max(e.stun, L.freeze);
    e.frozen = Math.max(e.frozen, L.freeze);
    return this.damageEnemy(e, e.x, e.y, this.boltBase * b.dmgScale * CFG.branches.frost.damageScale, 0);
  }

  /** proto-0.26 frost_lance: a freezing wave at the lance's end; at its last level ice pillars rise along its line one by one */
  private lanceEnd(b: Bolt, x: number, y: number) {
    const L = CFG.runes.values.frost_lance;
    const base = this.boltBase * CFG.branches.frost.damageScale;
    this.frostWave(x, y, L.waveRadius, base * L.waveScale, L.freeze);
    if (!this.maxed('frost_lance')) return;
    const n = Math.floor(b.reach / L.pillarGap);
    for (let i = 1; i <= n; i++) {
      const px = b.x + b.dx * i * L.pillarGap;
      const py = b.y + b.dy * i * L.pillarGap;
      this.later.push({ t: this.t + i * L.pillarStep, fn: () => this.frostWave(px, py, L.pillarRadius, base * L.pillarScale, L.freeze) });
    }
  }

  /** proto-0.26: the fire runes of a fireball's burst */
  private fireLand(b: Bolt, x: number, y: number, target: Enemy | null, wasBurning: boolean) {
    const V = CFG.runes.values;
    const base = this.boltBase * CFG.branches.fire.damageScale;
    if (this.has('fire_sparks')) this.fireSparks(b, x, y);
    // fire_press: a fireball right on a burning enemy sets off a small heat burst there
    if (wasBurning && target && this.has('fire_press')) {
      const P = V.fire_press;
      this.fireBurst(x, y, P.radius, base * P.damageScale, this.maxed('fire_press') ? P.knockMax : P.knockback);
    }
    // fire_big at its last level: a moment later the ring just outside the burst bursts too
    if (!b.sun && this.maxed('fire_big')) {
      const G = CFG.shapes.fire_big;
      const r = b.burst;
      this.later.push({ t: this.t + G.ringDelay, fn: () => this.fireBurst(x, y, r * G.ringScale, base * G.ringDamage, 60, r) });
    }
    // fire_bounce: the fireball bounces on the same way and bursts again
    if ((b.bounce ?? 0) > 0) {
      const R = V.fire_bounce;
      this.shootBolt(b.dmgScale * R.damageScale, { x, y, dx: b.dx, dy: b.dy, reach: R.reach, child: true, bounce: b.bounce! - 1, skip: b.hit });
    }
  }

  /** proto-0.26 fire_sparks: sparks fly out all around the burst and set alight what they touch (at its last level they burst) */
  private fireSparks(b: Bolt, x: number, y: number) {
    const S = CFG.runes.values.fire_sparks;
    const top = this.maxed('fire_sparks');
    const n = top ? S.countMax : S.count;
    const a0 = Math.atan2(b.dy, b.dx) + Math.PI / n;
    const dmg = this.boltBase * CFG.branches.fire.damageScale * S.damageScale;
    for (let i = 0; i < n; i++) {
      const a = a0 + (2 * Math.PI * i) / n;
      this.shoot('spark', x, y, Math.cos(a), Math.sin(a), b.burst + S.reach, S.speed, S.half, dmg, 0, 0, [b.hit], top);
    }
  }

  /** proto-0.26 fire_wind: those the fireball passes beside catch fire (at its last level they are pushed on its way) */
  private heatWind(b: Bolt, from: number, to: number) {
    const W = CFG.runes.values.fire_wind;
    const er = CFG.enemy.radius;
    const top = this.maxed('fire_wind');
    for (const e of this.enemies) {
      if (e.hp <= 0 || b.hit2.has(e.id)) continue;
      const ex = e.x - b.x;
      const ey = e.y - b.y;
      const along = b.dx * ex + b.dy * ey;
      if (along < from - er || along > to + er || Math.abs(b.dx * ey - b.dy * ex) > W.band + er) continue;
      b.hit2.add(e.id);
      e.burn = Math.max(e.burn, CFG.branches.fire.burn);
      if (top) {
        const k = W.push * (e.elite ? CFG.elite.knockScale : 1);
        e.kx += b.dx * k;
        e.ky += b.dy * k;
      }
    }
  }

  /** proto-0.26 fire_sun: what the sun touches catches fire and is hurt a little; true if that killed it */
  private sunTouch(e: Enemy): boolean {
    e.burn = CFG.branches.fire.burn;
    return this.damageEnemy(e, e.x, e.y, this.boltBase * CFG.branches.fire.damageScale * CFG.runes.values.fire_sun.touchScale, 0);
  }

  /** lightning_reburst: the burst where the bolt pulled enemies together; proto-0.26 at its last level it pulls in again and bursts a second time */
  private reburst(x: number, y: number, second = false) {
    const L = CFG.shapes.lightning_reburst;
    const r = this.ring.radius * L.radiusScale;
    this.zapPop(x, y, r, this.ring.damage * this.runeScale * L.damageScale, L.knockback);
    if (second || !this.maxed('lightning_reburst')) return;
    for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= r * 2.2) this.pullToward(e, x, y, L.pull);
    this.later.push({ t: this.t + L.again, fn: () => this.reburst(x, y, true) });
  }

  /** proto-0.26 lightning_over: a discharge at the line's end, bigger and harder for each enemy the bolt went through */
  private overDischarge(b: Bolt, x: number, y: number) {
    const O = CFG.runes.values.lightning_over;
    const r = Math.min(O.radiusCap, O.baseRadius + O.perHit * b.hits);
    const k = Math.min(O.scaleCap, O.baseScale + O.perHitScale * b.hits);
    this.zapPop(x, y, r, this.boltBase * CFG.branches.lightning.damageScale * k, 30);
    if (!this.maxed('lightning_over')) return;
    for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= r + CFG.enemy.radius) e.charged = Math.max(e.charged ?? 0, CFG.branches.lightning.charge);
  }

  /** the lightning bolt passing through an enemy: a hit, a pull toward the bolt's line, and (lightning_chain) its neighbours */
  private boltPierce(b: Bolt, e: Enemy): boolean {
    const B = CFG.branches.lightning;
    const H = CFG.shapes;
    const V = CFG.runes.values;
    const along = b.dx * (e.x - b.x) + b.dy * (e.y - b.y);
    b.gx += b.x + b.dx * along;
    b.gy += b.y + b.dy * along;
    const wasCharged = (e.charged ?? 0) > 0;
    // proto-0.26 bolt_overload: a mark left by 낙뢰 makes this bolt hit much harder and stun
    let scale = 1;
    if ((e.overload ?? 0) > 0 && this.hasCell('bolt_overload')) {
      const O = this.cell('bolt_overload');
      scale = O.damageScale;
      e.overload = 0;
      e.stun = Math.max(e.stun, O.stun);
      this.emit({ kind: 'burst', x: e.x, y: e.y, r: 12, tone: 'zap' });
    }
    const killed = this.damageEnemy(e, e.x, e.y, this.boltBase * b.dmgScale * B.damageScale * scale, 0);
    if (killed) this.onSurgeKill();
    else {
      // pulled toward the line: a knockback across it that travels about pull x the distance (knockback decays at 7/s)
      // proto-0.26 lightning_twin: toward the volley's middle line instead, harder, and a short stun
      const twin = b.axis && this.runesOn && this.has('lightning_twin') ? V.lightning_twin : null;
      const ox = twin ? b.axis!.x : b.x;
      const oy = twin ? b.axis!.y : b.y;
      const side = b.dx * (e.y - oy) - b.dy * (e.x - ox);
      const k = 7 * (twin ? Math.min(1, B.pull * twin.pullScale) : B.pull) * side;
      e.kx += b.dy * k;
      e.ky -= b.dx * k;
      if (twin) e.stun = Math.max(e.stun, twin.stun);
      // proto-0.25: lightning bolt charges (대전) hit enemies for lightning_bolt combo
      e.charged = Math.max(e.charged ?? 0, B.charge);
      if (this.has('lightning_stun')) {
        // proto-0.26: and shocks it (낙뢰 and 모아 터뜨리기 hit it harder), longer at its last level
        const S = H.lightning_stun;
        const s = this.maxed('lightning_stun') ? S.stunMax : S.stun;
        e.stun = Math.max(e.stun, s);
        if (this.runesOn) e.shock = Math.max(e.shock ?? 0, s);
      }
    }
    // proto-0.26 lightning_haste: through a charged enemy the next bolt comes sooner (once a volley)
    if (wasCharged && this.lastHasteT !== b.t && this.runesOn && this.has('lightning_haste')) {
      this.lastHasteT = b.t;
      const L = V.lightning_haste;
      const top = this.maxed('lightning_haste');
      this.ring.timer -= this.ring.cooldown * (top ? L.cutMax : L.cut);
      if (top) {
        this.hasteScale = L.moveScale;
        this.hasteUntil = this.t + L.moveTime;
      }
    }
    if (this.has('lightning_chain')) {
      const C = H.lightning_chain;
      // proto-0.26 at its last level: from each one it jumps to, once more to that one's neighbours
      const hop = (src: Enemy, deeper: boolean) => {
        for (const n of this.enemies) {
          if (n === src || n.hp <= 0 || b.hit.has(n.id) || b.hit2.has(n.id)) continue;
          if (Math.hypot(n.x - src.x, n.y - src.y) > C.link) continue;
          b.hit2.add(n.id);
          this.emit({ kind: 'zap', x: src.x, y: src.y, tx: n.x, ty: n.y });
          const nk = this.damageEnemy(n, src.x, src.y, this.boltBase * b.dmgScale * C.damageScale, 0);
          if (nk) {
            b.kills++;
            this.onSurgeKill();
          } else n.charged = Math.max(n.charged ?? 0, B.charge);
          if (deeper) hop(n, false);
        }
      };
      hop(e, this.maxed('lightning_chain'));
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
      case 'spear_barrage': {
        // proto-0.13 barrage_point: a line to a point within the barrage's reach and a small circle there
        if (this.hasCell('barrage_point')) {
          const P = this.cell('barrage_point');
          const [tx, ty] = this.keyPoint(ks.radius! - P.radius);
          return { kind: 'pin', x: p.x, y: p.y, tx, ty, width: P.width, r: P.radius };
        }
        return { kind: 'cone', x: p.x, y: p.y, dx, dy, r: ks.radius!, half: (ks.arcDeg! * Math.PI) / 360 };
      }
      case 'frost_break':
      case 'fire_blast':
      case 'lightning_bolt': {
        // proto-0.10: frost_break moved from around the mage to the pointer (the arrows freeze enemies far away)
        const [x, y] = this.keyPoint(ks.reach!);
        // proto-0.13 break_path: a path from near the mage to past the end of its reach, about as wide as the circle
        if (ks.id === 'frost_break' && this.hasCell('break_path')) {
          const B = this.cell('break_path');
          const sx = p.x + dx * B.start;
          const sy = p.y + dy * B.start;
          // the pointer gives only the direction: the path runs to the end of the reach
          const len = ks.reach! - B.start + ks.radius! * B.tail;
          return { kind: 'line', x: sx, y: sy, dx, dy, len, width: ks.radius! * B.widthScale };
        }
        // proto-0.13 blast_ring: a wider ring with an empty middle
        if (ks.id === 'fire_blast' && this.hasCell('blast_ring')) {
          const R = this.cell('blast_ring');
          return { kind: 'ring', x, y, r: ks.radius! * R.outerScale, inner: ks.radius! * R.innerScale };
        }
        return { kind: 'circle', x, y, r: ks.radius! };
      }
      case 'iron_counter': {
        if (this.hasCell('counter_beam')) {
          const B = this.cell('counter_beam');
          return { kind: 'line', x: p.x, y: p.y, dx, dy, len: B.length, width: B.width };
        }
        return { kind: 'circle', x: p.x, y: p.y, r: ks.radius! };
      }
      case 'arcane_surge':
        return null;
      default: {
        // sword_spin, axe_quake: around the caster
        // proto-0.13 spin_double: the outer of the two rounds
        const r = ks.radius! * (ks.id === 'sword_spin' && this.hasCell('spin_double') ? this.cell('spin_double').outerScale : 1);
        return { kind: 'circle', x: p.x, y: p.y, r };
      }
    }
  }

  /**
   * proto-0.13: more outlines the ready key skill shows faintly with its marker, for what its cells add (the inner
   * round, where the spin drifts to, the cracks, the back cone, the spike, the pillar, the pull reach, the forks)
   */
  keyExtras(slot: number): KeyShape[] {
    const ks = this.keySkills?.[slot];
    const s = this.keyShape(slot);
    if (!ks || !s || !this.keyChange[slot]) return [];
    const p = this.player;
    const [dx, dy] = this.keyDir();
    const out: KeyShape[] = [];
    const end = this.keyEndId(slot);
    switch (ks.id) {
      case 'sword_spin':
        if (s.kind !== 'circle') break;
        out.push({ kind: 'circle', x: s.x, y: s.y, r: ks.radius! });
        if (end === 'spin_drift') {
          const D = this.cell('spin_drift');
          out.push({ kind: 'circle', x: s.x + dx * D.travel, y: s.y + dy * D.travel, r: s.r });
        }
        if (end === 'spin_tighten') out.push({ kind: 'circle', x: s.x, y: s.y, r: s.r * (1 - this.cell('spin_tighten').shrink) });
        break;
      case 'axe_quake':
        if (s.kind !== 'circle') break;
        if (end === 'quake_crack') for (const [cx, cy] of this.crackDirs(dx, dy)) out.push(this.crackLine(s, cx, cy));
        if (end === 'quake_sink') out.push({ kind: 'circle', x: s.x, y: s.y, r: s.r * this.cell('quake_sink').innerScale });
        break;
      case 'spear_barrage':
        if (end === 'barrage_frontback' && s.kind === 'cone') out.push({ ...s, dx: -s.dx, dy: -s.dy });
        break;
      case 'frost_break':
        if (s.kind !== 'line') break;
        // proto-0.14 break_band: the wide band either side of the path that freezes
        if (end === 'break_band') out.push({ ...s, width: s.width * this.cell('break_band').bandScale });
        // proto-0.14 break_block: the block at the pointer the path's enemies are pulled into
        if (end === 'break_block') {
          const [x, y] = this.keyPoint(ks.reach!);
          out.push({ kind: 'circle', x, y, r: this.cell('break_block').radius });
        }
        break;
      case 'fire_blast':
        // proto-0.15 blast_rain: the wide circle the small fireballs fall in; (proto-0.16) blast_pillar: where the pillar rises
        if (end === 'blast_rain' && s.kind === 'ring') out.push({ kind: 'circle', x: s.x, y: s.y, r: s.r * this.cell('blast_rain').wideScale });
        if (end === 'blast_pillar' && s.kind === 'ring') out.push({ kind: 'circle', x: s.x, y: s.y, r: s.inner * this.cell('blast_pillar').radiusScale });
        break;
      case 'lightning_bolt':
        if (s.kind !== 'circle') break;
        out.push({ kind: 'circle', x: s.x, y: s.y, r: s.r * this.cell('bolt_pull').range });
        if (end === 'bolt_fork') for (const l of this.forkLines(s, dx, dy)) out.push(l);
        break;
      case 'iron_counter':
        if (end === 'counter_wave' && s.kind === 'circle') out.push({ kind: 'circle', x: p.x, y: p.y, r: s.r * this.cell('counter_wave').outerScale });
        break;
    }
    return out;
  }

  /** proto-0.13: the id of the end cell taken in this slot ('' if none) */
  keyEndId(slot: number): string {
    const k = this.keyCellsOf(slot);
    return k && this.keyEnd[slot] >= 0 ? k.ends[this.keyEnd[slot]].id : '';
  }

  /** proto-0.13 quake_crack: the four directions the ground cracks along (the facing first) */
  private crackDirs(dx: number, dy: number): [number, number][] {
    return [[dx, dy], [-dy, dx], [-dx, -dy], [dy, -dx]];
  }

  /** proto-0.13 quake_crack: one crack, from the quake's centre to past its edge */
  crackLine(s: { x: number; y: number; r: number }, dx: number, dy: number): KeyShape {
    const C = this.cell('quake_crack');
    return { kind: 'line', x: s.x, y: s.y, dx, dy, len: s.r + C.length, width: C.width };
  }

  /** proto-0.13 bolt_fork: three short lines from the strike, the middle one toward where it was aimed */
  forkLines(s: { x: number; y: number; r: number }, dx: number, dy: number): KeyShape[] {
    const F = this.cell('bolt_fork');
    const a0 = Math.atan2(dy, dx);
    const da = (F.angleDeg * Math.PI) / 180;
    return [-da, 0, da].map((o) => ({ kind: 'line' as const, x: s.x, y: s.y, dx: Math.cos(a0 + o), dy: Math.sin(a0 + o), len: s.r + F.length, width: F.width }));
  }

  /** an enemy is inside the shape (a line only up to `upto` of its length), widened by the enemy's size */
  private inShape(e: Enemy, s: KeyShape, upto = 1): boolean {
    const er = e.r ?? CFG.enemy.radius;
    const ex = e.x - s.x;
    const ey = e.y - s.y;
    if (s.kind === 'circle') return Math.hypot(ex, ey) <= s.r + er;
    // proto-0.13 blast_ring and barrage_point
    if (s.kind === 'ring') {
      const d = Math.hypot(ex, ey);
      return d <= s.r + er && d >= s.inner - er;
    }
    if (s.kind === 'pin') {
      const vx = s.tx - s.x;
      const vy = s.ty - s.y;
      const l = Math.hypot(vx, vy) || 1;
      const a = (vx * ex + vy * ey) / l;
      if (a >= -er && a <= l + er && Math.abs(vx * ey - vy * ex) / l <= s.width / 2 + er) return true;
      return Math.hypot(e.x - s.tx, e.y - s.ty) <= s.r + er;
    }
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
    if (input.keys) {
      if (input.keys[0] && this.keyReady(0)) this.cast(0);
      if (input.keys[1]) {
        // proto-0.25 surge_store: pressing Q again while storing fires the big bolt at once
        if (this.canReleaseStore) this.releaseStoreBolt();
        else if (this.keyReady(1)) this.cast(1);
      }
    }
    // proto-0.25 iron_counter: when the guard ends, burst around the warrior (or along a beam)
    const B = this.boost;
    if (B.guard && !B.burstDone && this.t >= B.until && this.keySkills) this.releaseCounterBurst();
    // proto-0.25 surge_store: when arcane_surge ends, fire the big bolt if not already released early
    if (B.store && !B.fired && this.t >= B.until && this.attack === 'bolt') this.releaseStoreBolt();
    if (this.casts.length === 0) return;
    for (const c of this.casts) {
      c.age += dt;
      this.playCast(c);
    }
    this.casts = this.casts.filter((c) => c.age < c.dur);
    this.resolveBursts();
    if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  /** proto-0.25 iron_counter: adds `amount` to the counter gauge while guarding */
  private chargeCounter(amount: number) {
    if (!this.guarding || !this.keySkills) return;
    const cap = this.keySkills[1].maxCharge ?? 1;
    this.boost.charge = Math.min(cap, (this.boost.charge ?? 0) + amount);
  }

  /** proto-0.25 quake_brand: consumes the axe_quake brand on a basic attack hit for extra damage + knockdown */
  private popQuakeBrand(e: Enemy, dmg: number): number {
    if (!e.quakeBrand || e.quakeBrand <= 0 || !this.hasCell('quake_brand')) return dmg;
    const B = this.cell('quake_brand');
    e.quakeBrand = 0;
    e.stun = Math.max(e.stun, B.stun);
    this.emit({ kind: 'burst', x: e.x, y: e.y, r: 12, tone: 'warm' });
    return dmg * B.damageScale;
  }

  /** proto-0.25 surge_store: fires the charged big bolt (either on Q re-press or when arcane_surge ends) */
  private releaseStoreBolt() {
    const B = this.boost;
    if (!B.store || B.fired || this.attack !== 'bolt') return;
    B.fired = true;
    const dur = this.keySkills?.[1].duration ?? 4;
    const frac = Math.min(1, Math.max(0, (this.t - B.start) / dur));
    B.until = Math.min(B.until, this.t);
    const S = this.cell('surge_store');
    const dmgScale = S.minDamageScale + (S.maxDamageScale - S.minDamageScale) * frac;
    const sizeScale = S.minSizeScale + (S.maxSizeScale - S.minSizeScale) * frac;
    const burstScale = S.minBurstScale + (S.maxBurstScale - S.minBurstScale) * frac;
    this.shootBolt(dmgScale * (1 + B.bonus), { sizeScale, burstScale });
    const w = this.branch as BoltWeapon;
    this.emit({ kind: 'burst', x: this.player.x, y: this.player.y, r: 18 + 8 * frac, tone: w === 'frost' ? 'ice' : w === 'fire' ? 'fire' : 'zap' });
  }

  /** proto-0.25 iron_counter: releases the ending counter burst (circle, double wave, or focused beam) */
  private releaseCounterBurst() {
    const B = this.boost;
    B.burstDone = true;
    const ks = this.keySkills![1];
    const p = this.player;
    const [dx, dy] = this.keyDir();
    const charge = B.charge ?? 0;
    const beam = this.hasCell('counter_beam') ? this.cell('counter_beam') : null;
    const wave = this.hasCell('counter_wave') ? this.cell('counter_wave') : null;
    const shape: KeyShape = beam ? { kind: 'line', x: p.x, y: p.y, dx, dy, len: beam.length, width: beam.width } : { kind: 'circle', x: p.x, y: p.y, r: ks.radius! };
    const extras: KeyShape[] = wave && shape.kind === 'circle' ? [{ kind: 'circle', x: p.x, y: p.y, r: shape.r * wave.outerScale }] : [];
    const k = this.keyCellsOf(1);
    const cells = k ? [k.change, ...k.ends].map((d) => d.id).filter((id) => this.hasCell(id)) : [];
    const lastLog = [...(this.log.keys ?? [])].reverse().find((l) => l.slot === 1 && l.skill === ks.id);
    const log: KeyLog = lastLog ?? { t: r3(this.t), slot: 1, skill: ks.id, waited: 0, x: r1(shape.x), y: r1(shape.y), hits: 0, kills: 0 };
    const t2 = wave && !beam ? wave.delay : 0;
    const dur = t2 + 0.4;
    const c: KeyCast = { skill: ks, slot: 1, weapon: this.branch!, shape, age: 0, dur, hit: new Set(), n: 0, log, ox: p.x, oy: p.y, dx, dy, r0: shape.kind === 'circle' ? shape.r : 0, tx: p.x, ty: p.y, pops: 0, pulled: false, cells, extras, times: 1, t2, burst: true, charge };
    this.casts.push(c);
    this.playCast(c);
    // counter_surge (잇기): post-burst damage boost for basic + right-click attacks
    if (this.hasCell('counter_surge')) {
      const S = this.cell('counter_surge');
      this.counterSurgeUntil = this.t + S.duration;
      this.counterSurgeBonus = S.bonus;
    }
  }

  private cast(slot: 0 | 1) {
    const ks = this.keySkills![slot];
    const p = this.player;
    const shape: KeyShape = this.keyShape(slot) ?? { kind: 'circle', x: p.x, y: p.y, r: 28 };
    this.keyCd[slot] = ks.cooldown;
    const log: KeyLog = { t: r3(this.t), slot, skill: ks.id, waited: r3(this.t - this.keyReadyAt[slot]), x: r1(shape.x), y: r1(shape.y), hits: 0, kills: 0 };
    (this.log.keys ??= []).push(log);
    // proto-0.13: a second quake, a pillar or a second bolt make some casts last longer
    const twice = ks.id === 'axe_quake' && this.hasCell('quake_twice') ? this.cell('quake_twice').gap : 0;
    const dur =
      ks.id === 'sword_spin' || ks.id === 'spear_barrage'
        ? ks.duration!
        : ks.id === 'axe_quake'
          ? ks.windup! + twice + 0.35
          : ks.id === 'lightning_bolt'
            ? ks.delay! + (this.hasCell('bolt_twice') ? this.cell('bolt_twice').gap : 0) + 0.35
            : ks.id === 'iron_counter' || ks.id === 'arcane_surge'
              ? 0.35
              : ks.id === 'fire_blast' && this.hasCell('blast_pillar')
                ? this.cell('blast_pillar').delay + 0.35
              : ks.id === 'fire_blast' && this.hasCell('blast_rain')
                ? this.cell('blast_rain').delay + this.cell('blast_rain').gap * this.cell('blast_rain').maxDrops + 0.3
                : ks.id === 'frost_break' && this.hasCell('break_block')
                  ? this.cell('break_block').delay + 0.35
                  : 0.35;
    const [dx, dy] = this.keyDir();
    const [tx, ty] = this.keyPoint(ks.reach ?? 0);
    const k = this.keyCellsOf(slot);
    const cells = k ? [k.change, ...k.ends].map((d) => d.id).filter((id) => this.hasCell(id)) : [];
    const r0 = shape.kind === 'circle' || shape.kind === 'ring' || shape.kind === 'cone' ? shape.r : 0;
    const times =
      ks.id === 'sword_spin'
        ? ks.spins! * (this.hasCell('spin_double') ? 2 : 1)
        : ks.id === 'spear_barrage'
          ? this.hasCell('barrage_frontback')
            ? this.cell('barrage_frontback').stabs
            : ks.stabs!
          : 1;
    const t2 =
      ks.id === 'axe_quake' && twice > 0
        ? ks.windup! + twice
        : ks.id === 'lightning_bolt' && this.hasCell('bolt_twice')
          ? ks.delay! + this.cell('bolt_twice').gap
          : ks.id === 'fire_blast' && this.hasCell('blast_pillar')
            ? this.cell('blast_pillar').delay
            : ks.id === 'frost_break' && this.hasCell('break_block')
              ? this.cell('break_block').delay
              : 0;
    const extras = this.keyExtras(slot);
    const c: KeyCast = { skill: ks, slot, weapon: this.branch!, shape, age: 0, dur, hit: new Set(), n: 0, log, ox: p.x, oy: p.y, dx, dy, r0, tx, ty, pops: 0, pulled: false, cells, extras, times, t2 };
    this.casts.push(c);
    this.playCast(c);
  }

  /** one hit of a key skill; counts it in the cast's log */
  private keyHit(c: KeyCast, e: Enemy, dmgScale: number, knock: number, from = c.shape): boolean {
    c.log.hits++;
    // proto-0.24 sword_wound: the spin bursts a wound (law 13: the spin aims at what the sweeps marked)
    if (c.skill.id === 'sword_spin' && e.wound && e.wound > 0 && this.runesOn && this.has('sword_wound')) {
      e.wound = 0;
      this.woundQueue.push({ x: e.x, y: e.y, src: e.id });
    }
    // proto-0.25 counter_surge: the right-click skill (slot 0) hits harder for a while after the counter burst
    const surge = c.slot === 0 ? this.counterSurgeScale : 1;
    // proto-0.26 break_load: shattering a frozen enemy loads the next ice arrows (blast_ember is set in the fire_blast cast)
    if (c.skill.id === 'frost_break' && e.frozen > 0 && this.hasCell('break_load')) this.pierceLoad = this.cell('break_load').shots;
    const killed = this.damageEnemy(e, from.x, from.y, this.ring.damage * dmgScale * surge, knock);
    if (killed) c.log.kills++;
    // proto-0.26 bolt_overload: what 낙뢰 hits and does not kill keeps a mark for the next electric bolt
    else if (c.skill.id === 'lightning_bolt' && this.hasCell('bolt_overload')) e.overload = this.cell('bolt_overload').mark;
    if (this.runesOn) {
      // proto-0.19 / proto-0.25 *_rush & counter_reset (몰아치기): each kill by the cast gives back some cooldown, up to a cap per cast
      // proto-0.26: and the mage's (break_rush, blast_rush, bolt_rush)
      const rush = ({ sword_spin: 'spin_rush', axe_quake: 'quake_rush', spear_barrage: 'barrage_rush', iron_counter: 'counter_reset', frost_break: 'break_rush', fire_blast: 'blast_rush', lightning_bolt: 'bolt_rush' } as Record<string, string>)[c.skill.id];
      if (killed && rush && this.hasCell(rush)) {
        const R = this.cell(rush);
        const cut = Math.min(R.perKill, R.maxCut - (c.cut ?? 0));
        if (cut > 0) {
          c.cut = (c.cut ?? 0) + cut;
          this.keyCd[c.slot] = Math.max(0, this.keyCd[c.slot] - cut);
          if (this.keyCd[c.slot] <= 0) this.keyReadyAt[c.slot] = this.t;
        }
      }
      // proto-0.19 / proto-0.25 잇기: the spin marks, the quake brands, the barrage pins
      if (!killed && c.skill.id === 'sword_spin' && this.hasCell('spin_mark')) e.nick = this.cell('spin_mark').mark;
      if (!killed && c.skill.id === 'axe_quake' && this.hasCell('quake_brand')) e.quakeBrand = this.cell('quake_brand').duration;
      if (!killed && c.skill.id === 'spear_barrage' && this.hasCell('barrage_pin')) {
        const P = this.cell('barrage_pin');
        e.pin = P.pin;
        e.stun = Math.max(e.stun, P.pin);
      }
    }
    return killed;
  }

  /**
   * proto-0.25 lightning_bolt: hits an enemy, and if charged (대전) deals extra damage and chains lightning to neighbours.
   * The chain jumps only to enemies outside the strike circle, each once per strike (`hit`: those this strike already
   * hit or chained to). Review: it jumped to the nearest, so in a crowd it hit those inside the circle again, up to 6 times
   * each, and never reached outside.
   */
  private lightningStrike(c: KeyCast, e: Enemy, baseScale: number, hit: Set<number>) {
    const ks = c.skill;
    const charged = (e.charged ?? 0) > 0;
    if (charged) {
      e.charged = 0;
      this.emit({ kind: 'burst', x: e.x, y: e.y, r: 14, tone: 'zap' });
    }
    // proto-0.26 lightning_stun: a shocked enemy takes more
    const shocked = this.runesOn && this.has('lightning_stun') && (e.shock ?? 0) > 0 ? CFG.shapes.lightning_stun.shockScale : 1;
    this.keyHit(c, e, baseScale * (charged ? (ks.chargedScale ?? 1.5) : 1) * shocked, ks.knockback!);
    if (!charged) return;
    const rad = ks.chainRadius ?? 56;
    const max = ks.chainMax ?? 3;
    const cScale = ks.chainScale ?? 0.45;
    const near = this.enemies
      .filter((n) => n !== e && n.hp > 0 && !hit.has(n.id) && !this.inShape(n, c.shape) && Math.hypot(n.x - e.x, n.y - e.y) <= rad + (n.r ?? CFG.enemy.radius))
      .sort((a, b) => ((b.charged ?? 0) > 0 ? 1 : 0) - ((a.charged ?? 0) > 0 ? 1 : 0) || Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
      .slice(0, max);
    for (const n of near) {
      hit.add(n.id);
      this.emit({ kind: 'zap', x: e.x, y: e.y, tx: n.x, ty: n.y });
      this.keyHit(c, n, baseScale * cScale, 0);
    }
  }

  /** proto-0.13: pulls an enemy toward (x, y) by about `frac` of its distance (knockback decays at 7/s) */
  private pullToward(e: Enemy, x: number, y: number, frac: number) {
    e.kx += (x - e.x) * 7 * frac;
    e.ky += (y - e.y) * 7 * frac;
  }

  /** what a cast does at its current age */
  private playCast(c: KeyCast) {
    const ks = c.skill;
    const s = c.shape;
    const er = CFG.enemy.radius;
    const once = () => (c.n === 0 ? ((c.n = 1), true) : false);
    switch (ks.id) {
      case 'iron_counter': {
        // Opening cast: enter guard stance and begin charging; burst cast (`c.burst`) resolves wave 1 / beam and wave 2
        if (!c.burst) {
          if (!once()) return;
          this.boost = { skill: ks.id, start: this.t, until: this.t + ks.duration!, bonus: 0, rate: 0, count: 0, guard: true, charge: 0, burstDone: false };
          return;
        }
        const charge = c.charge ?? 0;
        const baseScale = ks.damageScale + charge * (ks.maxBonusScale ?? 2.6);
        const beam = this.hasCell('counter_beam') ? this.cell('counter_beam') : null;
        const wave = this.hasCell('counter_wave') ? this.cell('counter_wave') : null;
        if (c.n === 0) {
          c.n = 1;
          const scale = beam ? baseScale * beam.damageScale : baseScale;
          const knock = beam ? beam.knockback : ks.knockback!;
          for (const e of this.enemies) {
            if (e.hp <= 0 || !this.inShape(e, s)) continue;
            this.keyHit(c, e, scale, knock);
          }
          if (s.kind === 'circle') this.emit({ kind: 'shock', x: s.x, y: s.y, r: s.r });
          return;
        }
        if (wave && !beam && c.n === 1 && c.t2 > 0 && c.age >= c.t2 && s.kind === 'circle') {
          c.n = 2;
          const outer: KeyShape = { kind: 'circle', x: s.x, y: s.y, r: s.r * wave.outerScale };
          for (const e of this.enemies) {
            if (e.hp <= 0 || !this.inShape(e, outer)) continue;
            this.keyHit(c, e, baseScale * wave.secondScale, wave.knockback, outer);
          }
          this.emit({ kind: 'shock', x: outer.x, y: outer.y, r: outer.r });
        }
        return;
      }
      case 'arcane_surge': {
        if (!once()) return;
        const store = this.hasCell('surge_store');
        this.boost = {
          skill: ks.id,
          start: this.t,
          until: this.t + ks.duration!,
          bonus: ks.damageBonus ?? 0.45,
          rate: store ? 0 : (ks.rateBonus ?? 0.6),
          count: 0,
          cut: 0,
          extra: 0,
          ...(store ? { store: true, fired: false } : {}),
        };
        return;
      }
      case 'sword_spin':
        return this.playSpin(c);
      case 'spear_barrage':
        return this.playBarrage(c);
      case 'axe_quake': {
        if (c.age < ks.windup! || s.kind !== 'circle') return;
        const twice = this.hasCell('quake_twice') ? this.cell('quake_twice') : null;
        const sink = this.hasCell('quake_sink') ? this.cell('quake_sink') : null;
        const crack = this.hasCell('quake_crack') ? this.cell('quake_crack') : null;
        if (c.n === 0) {
          c.n = 1;
          for (const e of this.enemies) {
            if (e.hp <= 0 || !this.inShape(e, s)) continue;
            // proto-0.13 quake_twice: the first quake is weaker and knocks down; quake_sink: it pulls them to the middle
            const killed = this.keyHit(c, e, ks.damageScale * (twice ? twice.firstScale : 1) * (e.stun > 0 ? ks.downedScale! : 1), 0);
            if (twice && !killed) e.stun = Math.max(e.stun, twice.down);
            if (sink && !killed) this.pullToward(e, s.x, s.y, sink.pull);
          }
          return;
        }
        if (!twice || c.n !== 1 || c.age < ks.windup! + twice.gap) return;
        c.n = 2;
        // the second quake: the whole circle, or (quake_sink) only its middle and harder; (quake_crack) and four cracks
        const area: KeyShape = sink ? { kind: 'circle', x: s.x, y: s.y, r: s.r * sink.innerScale } : s;
        const struck = new Set<number>();
        for (const e of this.enemies) {
          if (e.hp <= 0 || !this.inShape(e, area)) continue;
          struck.add(e.id);
          this.keyHit(c, e, ks.damageScale * twice.secondScale * (sink ? sink.damageScale : 1) * (e.stun > 0 ? ks.downedScale! : 1), 0);
        }
        if (crack) {
          for (const [cx, cy] of this.crackDirs(c.dx, c.dy)) {
            const line = this.crackLine(s, cx, cy);
            for (const e of this.enemies) {
              if (e.hp <= 0 || struck.has(e.id) || !this.inShape(e, line)) continue;
              struck.add(e.id);
              if (!this.keyHit(c, e, ks.damageScale * crack.damageScale * (e.stun > 0 ? ks.downedScale! : 1), 0)) e.stun = Math.max(e.stun, twice.down);
            }
          }
        }
        return;
      }
      case 'frost_break': {
        const block = this.hasCell('break_block') ? this.cell('break_block') : null;
        if (block) {
          // proto-0.14 break_block: a moment later the block breaks and hits everyone in it, harder the more it holds
          if (c.n === 1 && c.age >= block.delay) {
            c.n = 2;
            const area: KeyShape = { kind: 'circle', x: c.tx, y: c.ty, r: block.radius };
            const inside = this.enemies.filter((e) => e.hp > 0 && this.inShape(e, area));
            const scale = ks.frozenScale! * block.damageScale * Math.min(block.maxScale, 1 + block.perEnemy * inside.length);
            for (const e of inside) {
              if (!this.keyHit(c, e, scale, 0, area)) {
                e.frozen = 0;
                e.stun = 0;
              }
            }
            this.emit({ kind: 'burst', x: c.tx, y: c.ty, r: block.radius, tone: 'ice' });
            return;
          }
          if (!once()) return;
          // the enemies on the path are pulled to the point and held frozen there until the block breaks
          const hold = block.delay + 0.15;
          for (const e of this.enemies) {
            if (e.hp <= 0 || !this.inShape(e, s)) continue;
            this.pullToward(e, c.tx, c.ty, block.pull);
            e.frozen = Math.max(e.frozen, hold);
            e.stun = Math.max(e.stun, hold);
          }
          return;
        }
        if (!once()) return;
        const broke = new Set<number>();
        const struck = new Set<number>();
        for (const e of this.enemies) {
          if (e.hp <= 0 || !this.inShape(e, s)) continue;
          struck.add(e.id);
          const frozen = e.frozen > 0;
          if (frozen) {
            broke.add(e.id);
            this.emit({ kind: 'burst', x: e.x, y: e.y, r: 14, tone: 'ice' });
          }
          if (!this.keyHit(c, e, frozen ? ks.frozenScale! : ks.damageScale, 0) && frozen) {
            e.frozen = 0;
            e.stun = 0;
          }
        }
        // proto-0.14 break_band: everyone else in the wide band freezes and is barely hurt; what broke on the path stays broken
        const band = this.hasCell('break_band') ? this.cell('break_band') : null;
        if (band && s.kind === 'line') {
          const wide: KeyShape = { ...s, width: s.width * band.bandScale };
          for (const e of this.enemies) {
            if (e.hp <= 0 || broke.has(e.id) || !this.inShape(e, wide)) continue;
            if (!struck.has(e.id) && this.keyHit(c, e, band.damageScale, 0)) continue;
            e.frozen = Math.max(e.frozen, band.freeze);
            e.stun = Math.max(e.stun, band.freeze);
            e.rime = band.freeze;
          }
        }
        return;
      }
      case 'fire_blast': {
        const pillar = this.hasCell('blast_pillar') ? this.cell('blast_pillar') : null;
        const rain = this.hasCell('blast_rain') ? this.cell('blast_rain') : null;
        // proto-0.13 blast_pillar (back in proto-0.16): a moment later the fire that popped gathers into one pillar in the middle
        if (pillar && c.n === 1 && c.age >= pillar.delay) {
          c.n = 2;
          const inner = (s.kind === 'ring' ? s.inner : ks.radius! * 0.5) * pillar.radiusScale;
          const area: KeyShape = { kind: 'circle', x: s.x, y: s.y, r: inner };
          const scale = pillar.damageScale * Math.min(pillar.maxScale, 1 + pillar.perPop * c.pops);
          for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, area)) this.keyHit(c, e, scale, pillar.knockback, area);
          this.emit({ kind: 'burst', x: s.x, y: s.y, r: inner, tone: 'fire' });
          return;
        }
        // proto-0.15 blast_rain: the small fireballs fall one after another where their burning enemies stood
        if (rain && c.drops) {
          for (const d of c.drops) {
            if (d.done || c.age < d.t) continue;
            d.done = true;
            const area: KeyShape = { kind: 'circle', x: d.x, y: d.y, r: d.r };
            for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, area)) this.keyHit(c, e, rain.damageScale, ks.popKnockback! * 0.5, area);
            this.emit({ kind: 'burst', x: d.x, y: d.y, r: d.r, tone: 'fire' });
          }
        }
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
        c.pops = pops.length;
        // proto-0.26 blast_ember: bursting a burning enemy loads the next fireballs (its burn is cleared above, so here)
        if (pops.length > 0 && this.hasCell('blast_ember')) this.emberShots = this.cell('blast_ember').shots;
        for (const [x, y] of pops) {
          const r = ks.popRadius!;
          const reach = r + er;
          const from: KeyShape = { kind: 'circle', x, y, r };
          for (const e of this.enemies) if (e.hp > 0 && Math.hypot(e.x - x, e.y - y) <= reach) this.keyHit(c, e, ks.popScale!, ks.popKnockback!, from);
          this.emit({ kind: 'burst', x, y, r, tone: 'fire' });
        }
        if (rain && s.kind === 'ring') {
          // the enemies still standing in the wide circle after the pops: the burning ones first, then nearest the middle
          const wide = s.r * rain.wideScale;
          const key = (e: Enemy) => (e.burn > 0 ? 0 : 1e6) + Math.hypot(e.x - s.x, e.y - s.y);
          const targets = this.enemies
            .filter((e) => e.hp > 0 && Math.hypot(e.x - s.x, e.y - s.y) <= wide + er)
            .sort((p1, p2) => key(p1) - key(p2))
            .slice(0, rain.maxDrops);
          c.drops = targets.map((e, i) => ({ x: e.x, y: e.y, t: rain.delay + i * rain.gap, r: rain.radius, done: false }));
        }
        return;
      }
      case 'lightning_bolt': {
        if (s.kind !== 'circle') return;
        // proto-0.13 bolt_pull: as it is cast, enemies just outside the circle are pulled in to about half its radius
        if (!c.pulled) {
          c.pulled = true;
          if (this.hasCell('bolt_pull')) {
            const P = this.cell('bolt_pull');
            for (const e of this.enemies) {
              if (e.hp <= 0) continue;
              const d = Math.hypot(e.x - s.x, e.y - s.y);
              if (d > s.r && d <= s.r * P.range + er) this.pullToward(e, s.x, s.y, P.pull * (1 - (s.r * 0.5) / d));
            }
          }
        }
        const twice = this.hasCell('bolt_twice') ? this.cell('bolt_twice') : null;
        // proto-0.13 bolt_twice: a second bolt on the same spot
        if (twice && c.n === 1 && c.age >= ks.delay! + twice.gap) {
          c.n = 2;
          const hit2 = new Set<number>();
          for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, s)) this.lightningStrike(c, e, ks.damageScale * twice.damageScale, hit2);
          this.emit({ kind: 'shock', x: s.x, y: s.y, r: s.r });
          return;
        }
        if (c.age < ks.delay! || !once()) return;
        const struck = new Set<number>();
        for (const e of this.enemies) {
          if (e.hp <= 0 || !this.inShape(e, s)) continue;
          struck.add(e.id);
          this.lightningStrike(c, e, ks.damageScale, struck);
        }
        this.emit({ kind: 'shock', x: s.x, y: s.y, r: s.r });
        // proto-0.13 bolt_twice: before the second bolt, enemies around are pulled in again (bolt_pull's reach)
        if (twice && this.hasCell('bolt_pull')) {
          const P = this.cell('bolt_pull');
          for (const e of this.enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - s.x, e.y - s.y);
            if (d > s.r * 0.5 && d <= s.r * P.range + er) this.pullToward(e, s.x, s.y, P.pull * (1 - (s.r * 0.5) / d));
          }
        }
        // proto-0.13 bolt_fork: three short lines run along the ground from the strike
        if (this.hasCell('bolt_fork')) {
          const F = this.cell('bolt_fork');
          for (const line of this.forkLines(s, c.dx, c.dy)) {
            if (line.kind !== 'line') continue;
            this.emit({ kind: 'zap', x: line.x + line.dx * s.r * 0.5, y: line.y + line.dy * s.r * 0.5, tx: line.x + line.dx * line.len, ty: line.y + line.dy * line.len });
            for (const e of this.enemies) {
              if (e.hp <= 0 || struck.has(e.id) || !this.inShape(e, line)) continue;
              struck.add(e.id);
              this.lightningStrike(c, e, ks.damageScale * F.damageScale, struck);
            }
          }
        }
        return;
      }
    }
  }

  /**
   * proto-0.9 sword_spin: rounds of cuts around the warrior. proto-0.13: spin_double alternates the inner round
   * and an outer band; spin_drift moves the spin from where it was cast toward the aim (it no longer follows the
   * warrior) and each cut is weaker; spin_tighten shrinks it as it turns, pulls the cut enemies in, and the last
   * round is strong.
   */
  private playSpin(c: KeyCast) {
    const ks = c.skill;
    const s = c.shape;
    const p = this.player;
    if (s.kind !== 'circle') return;
    const k = Math.min(1, c.age / c.dur);
    const dbl = this.hasCell('spin_double') ? this.cell('spin_double') : null;
    const drift = this.hasCell('spin_drift') ? this.cell('spin_drift') : null;
    const tight = this.hasCell('spin_tighten') ? this.cell('spin_tighten') : null;
    if (drift) {
      s.x = c.ox + c.dx * drift.travel * k;
      s.y = c.oy + c.dy * drift.travel * k;
    } else {
      // the spin follows the warrior
      s.x = p.x;
      s.y = p.y;
    }
    if (tight) s.r = c.r0 * (1 - tight.shrink * k);
    const passes = ks.spins! * (dbl ? 2 : 1);
    const due = Math.min(passes, Math.floor(k * passes) + 1);
    const er = CFG.enemy.radius;
    while (c.n < due) {
      c.n++;
      const inner = dbl ? s.r / dbl.outerScale : 0;
      const outer = dbl !== null && c.n % 2 === 0;
      const last = c.n === passes;
      const dmg = ks.damageScale * (drift ? drift.damageScale : 1) * (tight && last ? tight.lastScale : 1);
      for (const e of this.enemies) {
        if (e.hp <= 0 || !this.inShape(e, s)) continue;
        if (dbl) {
          const d = Math.hypot(e.x - s.x, e.y - s.y);
          if (outer ? d < inner - er : d > inner + er) continue;
        }
        if (tight) {
          if (!this.keyHit(c, e, dmg, 0)) this.pullToward(e, s.x, s.y, tight.pull);
        } else this.keyHit(c, e, dmg, ks.knockback!);
      }
    }
  }

  /**
   * proto-0.9 spear_barrage: stabs over the cone. proto-0.13: barrage_aim turns each stab toward the pointer as it is
   * then; barrage_frontback stabs front and back in turn (more, weaker stabs); barrage_point sends every stab along
   * a line into one point within reach, harder.
   */
  private playBarrage(c: KeyCast) {
    const ks = c.skill;
    const fb = this.hasCell('barrage_frontback') ? this.cell('barrage_frontback') : null;
    const pt = this.hasCell('barrage_point') ? this.cell('barrage_point') : null;
    const times = fb ? fb.stabs : ks.stabs!;
    const due = Math.min(times, Math.floor((c.age / c.dur) * times) + 1);
    while (c.n < due) {
      c.n++;
      if (this.hasCell('barrage_aim')) c.shape = this.keyShape(0)!;
      let s = c.shape;
      if (fb && c.n % 2 === 0 && s.kind === 'cone') s = { ...s, dx: -s.dx, dy: -s.dy };
      const dmg = ks.damageScale * (fb ? fb.damageScale : 1) * (pt ? pt.damageScale : 1);
      for (const e of this.enemies) if (e.hp > 0 && this.inShape(e, s)) this.keyHit(c, e, dmg, ks.knockback!, s);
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
        // proto-0.26 at its last level: it reaches further and a spark hurts the one it catches
        const top = this.maxed('fire_spread');
        const reach = 2 * CFG.enemy.radius + (top ? H.fire_spread.reachMax : H.fire_spread.reach);
        const burning = this.enemies.filter((e) => e.burn > 0 && e.hp > 0);
        for (const b of burning) {
          for (const e of this.enemies) {
            if (e.burn > 0 || e.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > reach) continue;
            e.burn = CFG.branches.fire.burn;
            if (top) {
              this.damageEnemy(e, b.x, b.y, this.boltBase * CFG.branches.fire.damageScale * H.fire_spread.sparkScale, 0);
              this.emit({ kind: 'burst', x: e.x, y: e.y, r: 6, tone: 'fire' });
            }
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
    if (this.woundQueue.length > 0 || this.crackQueue.length > 0) this.runeBursts();
    if (this.shatterQueue.length > 0) {
      const Z = CFG.shapes.frost_shatter;
      // proto-0.26 (rune run): the shards also hurt a little; a frozen enemy they kill shatters in turn through the queue
      const dmg = this.ring.damage * this.runeScale * CFG.branches.frost.damageScale * Z.damageScale;
      let guard = 0;
      while (this.shatterQueue.length > 0 && guard++ < 200) {
        const s = this.shatterQueue.shift()!;
        const r = Z.radius * (s.big ? Z.radiusScale : 1);
        const reach = r + CFG.enemy.radius;
        for (const e of this.enemies) {
          if (e.hp <= 0 || Math.hypot(e.x - s.x, e.y - s.y) > reach) continue;
          e.stun = Math.max(e.stun, Z.freeze);
          e.frozen = Math.max(e.frozen, Z.freeze);
          if (this.runesOn) this.damageEnemy(e, s.x, s.y, dmg, 0);
        }
        this.emit({ kind: 'burst', x: s.x, y: s.y, r, tone: 'ice' });
        // proto-0.26 at its last level: the shards burst a second time, wider
        if (!s.big && this.maxed('frost_shatter')) {
          this.later.push({
            t: this.t + Z.again,
            fn: () => {
              this.shatterQueue.push({ x: s.x, y: s.y, big: true });
              this.resolveBursts();
              if (this.enemies.some((e) => e.hp <= 0)) this.enemies = this.enemies.filter((e) => e.hp > 0);
            },
          });
        }
      }
      this.shatterQueue = [];
    }
    if (this.burstQueue.length === 0) return;
    const F = CFG.branches.fire;
    const radius = F.burstRadius * (this.has('fire_big') ? CFG.shapes.fire_big.radiusScale : 1);
    const reach = radius + CFG.enemy.radius;
    let guard = 0;
    // proto-0.15: while the bursts land, an enemy they kill does not burst again (unless chainBursts)
    this.inBurst = true;
    while (this.burstQueue.length > 0 && guard++ < 400) {
      const b = this.burstQueue.shift()!;
      this.curBurst = { layer: b.layer, max: b.max };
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
    this.inBurst = false;
    this.burstQueue = [];
  }

  /**
   * proto-0.24: sword_wound bursts (at its last level they wound those that live through them) and axe_shatter shockwaves
   * (at its last level they crack those around). What they kill does not burst again
   */
  private runeBursts() {
    const V = CFG.runes.values;
    this.inRuneBurst = true;
    const W = V.sword_wound;
    for (const b of this.woundQueue) {
      const reach = W.radius + CFG.enemy.radius;
      for (const e of this.enemies) {
        if (e.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > reach) continue;
        const dead = this.damageEnemy(e, b.x, b.y, this.ring.damage * this.runeScale * CFG.branches.sword.damageScale * W.damageScale * this.counterSurgeScale, W.knockback);
        // at its last level those it does not kill are wounded, but not the one that burst (review: else every spin pass burst it again)
        if (!dead && this.maxed('sword_wound') && e.id !== b.src) e.wound = W.time;
      }
      this.emit({ kind: 'burst', x: b.x, y: b.y, r: W.radius, tone: 'warm' });
    }
    const S = V.axe_shatter;
    for (const b of this.crackQueue) {
      const reach = S.radius + CFG.enemy.radius;
      for (const e of this.enemies) {
        if (e.hp <= 0 || Math.hypot(e.x - b.x, e.y - b.y) > reach) continue;
        const dead = this.damageEnemy(e, b.x, b.y, this.ring.damage * this.runeScale * CFG.branches.axe.damageScale * S.damageScale * this.counterSurgeScale, S.knockback);
        // at its last level those it does not kill are cracked and knocked down (사용자 결정 2026-12-01 "1 깨고 쓰러뜨리기"):
        // before, it only cracked them, which did nothing since every chop cracks before it hits
        if (!dead && this.maxed('axe_shatter')) {
          e.armor = S.time;
          e.stun = Math.max(e.stun, S.maxStun);
        }
      }
      this.emit({ kind: 'shock', x: b.x, y: b.y, r: S.radius });
    }
    (this.log.runeBursts ??= { wound: 0, crack: 0 }).wound += this.woundQueue.length;
    this.log.runeBursts.crack += this.crackQueue.length;
    this.woundQueue = [];
    this.crackQueue = [];
    this.inRuneBurst = false;
  }

  /**
   * Damages and knocks back an enemy from (cx, cy). Returns true if this hit killed it.
   * proto-0.8: `quiet` (damage over time) leaves out the hit flash and spark.
   * proto-0.10: while the support skill is on, the damage is multiplied by its bonus (not for `unboosted` hits).
   */
  private damageEnemy(e: Enemy, cx: number, cy: number, dmg: number, knock: number, quiet = false, unboosted = false): boolean {
    // proto-0.17: the class's main stat (전사 힘, 마법사 지능) makes every attack of the class hit harder
    dmg *= this.attackScale;
    // an elite is hard to push (proto-0.19 to 0.23 axe_armor: a cracked enemy took more)
    if (e.elite) knock *= CFG.elite.knockScale;
    const b = this.damageBoost;
    e.hp -= !unboosted && b > 0 ? dmg * (1 + b) : dmg;
    if (!quiet) e.flash = 0.1;
    const d = Math.hypot(e.x - cx, e.y - cy) || 1;
    e.kx += ((e.x - cx) / d) * knock;
    e.ky += ((e.y - cy) / d) * knock;
    if (!quiet) this.emit({ kind: 'hit', x: e.x, y: e.y });
    if (e.hp > 0) return false;
    this.kills++;
    // proto-0.7: dying while burning bursts where it fell (resolved after the attack's hits)
    // proto-0.15: not when a burning-death burst killed it (one layer), unless chainBursts
    if (e.burn > 0) {
      e.burn = 0;
      // proto-0.26 blast_ember: a burst may set off deeper ones up to its chain's `max` layers (else one layer, as before)
      if (!this.inBurst) this.burstQueue.push({ x: e.x, y: e.y, layer: 0, max: this.emberLanding ? this.cell('blast_ember').layers : 1 });
      else if (CFG.branches.fire.chainBursts || this.curBurst.layer + 1 < this.curBurst.max) this.burstQueue.push({ x: e.x, y: e.y, layer: this.curBurst.layer + 1, max: this.curBurst.max });
    }
    // proto-0.8 frost_shatter: dying while frozen freezes those around
    if (e.frozen > 0 && this.has('frost_shatter')) this.shatterQueue.push({ x: e.x, y: e.y });
    // proto-0.24 sword_wound: a wounded enemy bursts as it dies; axe_shatter: a cracked one dying knocked down sends a
    // shockwave. Not when such a burst killed it (one layer, as the fire's chainBursts false)
    if (this.runesOn && !this.inRuneBurst) {
      if (e.wound && e.wound > 0 && this.has('sword_wound')) this.woundQueue.push({ x: e.x, y: e.y });
      if (e.armor && e.armor > 0 && e.stun > 0 && this.has('axe_shatter')) this.crackQueue.push({ x: e.x, y: e.y });
    }
    e.wound = 0;
    this.gems.push({ id: this.nextId++, x: e.x, y: e.y, dropT: this.t, value: e.elite ? CFG.elite.xp : CFG.enemy.xp, pulled: false });
    // proto-0.19: an elite drops a technique rune
    if (e.elite) this.spillRune(e);
    this.emit({ kind: 'kill', x: e.x, y: e.y });
    return true;
  }

  private perimeterPoint(rng = this.rng): [number, number] {
    const p = this.player;
    const hw = CFG.view.w / 2 + CFG.spawn.margin;
    const hh = CFG.view.h / 2 + CFG.spawn.margin;
    let u = rng.next() * 2 * (hw + hh);
    if (u < 2 * hw) return [p.x - hw + u, rng.next() < 0.5 ? p.y - hh : p.y + hh];
    u -= 2 * hw;
    return [rng.next() < 0.5 ? p.x - hw : p.x + hw, p.y - hh + u];
  }

  private spawn(dt: number) {
    const S = CFG.spawn;
    if (this.runesOn) this.spawnElites();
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
        [e.x, e.y] = this.perimeterPoint(e.elite ? this.runeRng : this.rng);
        continue;
      }
      // proto-0.7: a frozen or knocked-down enemy does not chase (knockback still moves it)
      // proto-0.13 drain_slow: a slowed enemy walks slower (enemies without the field are not slowed)
      // proto-0.19: an elite walks slower; a rune slow has its own factor
      const speed = e.elite ? CFG.elite.speed : E.speed;
      const chase = e.stun > 0 ? 0 : e.slow && e.slow > 0 ? speed * (e.slowScale ?? 0.5) : speed;
      if (e.slow && e.slow > 0) e.slow = Math.max(0, e.slow - dt);
      if (e.rime && e.rime > 0) e.rime = Math.max(0, e.rime - dt);
      if (e.quakeBrand && e.quakeBrand > 0) e.quakeBrand = Math.max(0, e.quakeBrand - dt);
      if (e.charged && e.charged > 0) e.charged = Math.max(0, e.charged - dt);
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
    // proto-0.19: an elite is bigger, so it keeps others farther off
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
            const minD = (e.r ?? E.radius) + (o.r ?? E.radius);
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
    if (this.invulnerable || (this.god && !this.guarding)) return;
    for (const e of this.enemies) {
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < CFG.player.radius + (e.r ?? E.radius)) {
        // proto-0.19: an elite hits harder; proto-0.25 iron_counter: greatly cuts damage taken and charges counter gauge
        const raw = e.elite ? CFG.elite.contactDamage : E.contactDamage;
        const guard = this.guarding;
        const ks = guard ? this.keySkills![1] : null;
        const dmg = this.god ? 0 : guard ? Math.max(1, Math.round(raw * (ks!.damageTakenScale ?? 0.3))) : raw;
        if (guard) {
          this.chargeCounter(ks!.perHit ?? 0.25);
          this.emit({ kind: 'burst', x: p.x, y: p.y, r: 12, tone: 'ice' });
        }
        p.hp -= dmg;
        p.iframe = CFG.player.iframes;
        p.lastHitT = this.t;
        const push = guard ? 110 : 60;
        e.kx += (dx / d) * push;
        e.ky += (dy / d) * push;
        if (dmg > 0) {
          this.log.hits.push({ t: r3(this.t), dmg, enemy: e.id, hpAfter: Math.max(0, p.hp) });
          this.emit({ kind: 'hurt', x: p.x, y: p.y });
        }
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
      this.log.levelups.push({ t: r3(this.t), level: this.level, choice: null });
      this.emit({ kind: 'levelup', x: p.x, y: p.y });
      // proto-0.17: a class run with a weapon banks points and does not stop; bots spend them at once
      if (this.grows) {
        this.skillPoints++;
        this.statPoints += CFG.stats.pointsPerLevel;
        if (this.log.policy !== 'human') this.botSpend();
      } else this.pendingLevelUps++;
    }
  }
}
