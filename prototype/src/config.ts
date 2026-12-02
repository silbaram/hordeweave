/**
 * Every tunable number of the prototype. All values are assumptions to be tuned by play
 * (the brief in design/concepts.json is the source of the test criteria, not this file).
 * Distances are world pixels; the view is 640x360 world pixels.
 */
import runeData from '../../data/runes.json';

// proto-0.27: five sword runes' values in data/runes.json retuned to fit their rarity (사용자 2026-12-02 "좋아 수치 조정해서 다시 테스트 돌려보자")
// proto-0.28: sword_bat chains its collisions like bowling (사용자 2026-12-02 "이어 부딪치기")
// proto-0.29: sword_bat goes down from rare to common in data/runes.json (사용자 2026-12-02 "흔함으로 내리기")
export const BUILD = 'proto-0.29';

/** proto-0.13: one change or end cell of a key skill (CFG.keySkills.cells); each cell uses some of the numbers */
export interface KeyCellDef {
  id: string;
  name: string;
  desc: string;
  [value: string]: number | string;
}

/** proto-0.19: the three rune rarities (design/content/skills.md 정할 것 '룬 다듬기') */
export type RuneRarity = 'common' | 'rare' | 'legend';
export const RARITIES: readonly RuneRarity[] = ['common', 'rare', 'legend'];
/** proto-0.19: one technique rune of a warrior weapon: its id (a shape cell id for the rare ones), name, what it does, rarity */
export interface RuneDef { id: string; name: string; desc: string; rarity: RuneRarity }
/** proto-0.22: what a rune gains at its last level: one more of what it does, or a longer basic attack */
export interface RuneMax { kind: 'action' | 'range'; desc: string }

/**
 * proto-0.24 (사용자 2026-12-01 "지금 확정하고 있는 룬 부터 진행해보자"): the rune numbers live in data/runes.json, the single
 * source the design tools also check (status, provenance, drop odds). The prototype reads it as it is; change the numbers
 * there, not here. One rune's entry:
 */
interface RuneItem {
  id: string;
  name: string;
  slot: string;
  rarity: RuneRarity;
  effect: string;
  max_effect: string;
  values: Record<string, number>;
  max_values?: Record<string, number>;
}
const RUNE_ITEMS = runeData.items as unknown as RuneItem[];
const RUNE_SYS = runeData.rune_system;
function runeItem(id: string): RuneItem {
  const r = RUNE_ITEMS.find((x) => x.id === id);
  if (!r) throw new Error(`data/runes.json: no rune ${id}`);
  return r;
}
/** the rare runes that were the old shape cells keep their values in CFG.shapes (sim.ts reads them there) */
const RUNE_SHAPES = ['sword_return', 'sword_wave', 'axe_split', 'spear_tip', 'spear_double', 'spear_gather',
  // proto-0.26: the mage's old shape cells kept as rare runes
  'frost_double', 'frost_shatter', 'fire_big', 'fire_spread', 'lightning_reburst', 'lightning_chain', 'lightning_stun'];

export const CFG = {
  runSeconds: 180,
  tile: 32,
  view: { w: 640, h: 360 },
  player: { speed: 92, hp: 100, radius: 6, iframes: 0.6 },
  ring: {
    firstDelay: 1.5,
    cooldown: 2.2,
    /** seconds before firing during which light gathers */
    charge: 0.45,
    /** seconds for the ring to grow from 0 to its radius (hits land as the edge passes) */
    expand: 0.3,
    /** seconds the floor afterglow takes to clear after the ring is fully grown */
    afterglow: 0.55,
    radius: 64,
    damage: 10,
    knockback: 140,
  },
  /**
   * proto-0.5: the warrior's auto attack, a front slash (design/content/classes.md, systems.json classes
   * slash_*). Every value is an assumption to be tuned by play. The reach stays below the ring's radius
   * (law 4 in the content record: the warrior must get close).
   */
  slash: {
    firstDelay: 1.2,
    cooldown: 1.6,
    /** seconds before the slash during which the marker brightens (no gathering light: law 5) */
    charge: 0.3,
    /** seconds the blade takes to sweep across the arc (hits land as the blade passes) */
    sweep: 0.14,
    /** seconds the swept area takes to clear */
    afterglow: 0.3,
    radius: 60,
    /** full opening of the arc in front of the warrior, degrees */
    arcDeg: 150,
    damage: 10,
    knockback: 160,
  },
  /**
   * proto-0.7: branches of the auto attack (design/content/skills.md, systems.json branch_*). In a class
   * run the first level-up picks one of the class's three instead of an upgrade; it lasts the whole run.
   * Scales multiply the attack's current stats, so later upgrades still apply. Every value is an assumption.
   */
  branches: {
    /**
     * warrior: the blade sweeps the arc once. proto-0.12 (사용자 2026-11-28 "검 일반공격이 2번인데 이걸 한번으로 바꾸고
     * 범위를 약간 줄이면"): one pass instead of the arc and back, reach x radiusScale (was two passes, full reach,
     * damageScale 0.7 a pass). The pass back is now the 넓게 cell (sword_return, `gap` before it); enemies are still
     * barely pushed so that pass hits them too. One pass does a little less than the old two together (0.7 + 0.7): with
     * the full 1.4 an aiming bot ended with more HP than with the old sword (16 seeds: 61 against 52; axe 43, spear 45),
     * with 1.35 it ends a little below the axe and spear (30, 2 of 16 died; kills 681 against 691 and 685). Scratchpad
     * swordcmp.mts.
     */
    sword: { name: '검', desc: '베기: 앞쪽 부채꼴을 한 번 쓴다', gap: 0.08, radiusScale: 0.9, damageScale: 1.35, knockbackScale: 0.2, cooldownScale: 1 },
    /**
     * warrior: a short, thick line right in front is chopped once; hit enemies are knocked down (stand still).
     * proto-0.11 (사용자 2026-11-28 "도끼는 너무 범위가 작아서 힘들고"): longer and wider line, a little stronger and
     * quicker (was lengthScale 0.8, width 22, damageScale 2.2, cooldownScale 1.4). Picked with an aiming bot so axe and
     * spear kill as many as the sword but keep a little less HP at the end (scratchpad warriorcmp.mts, variant D).
     */
    axe: { name: '도끼', desc: '내려찍기: 바로 앞 한 줄을 크게, 잠깐 쓰러뜨림', drop: 0.16, lengthScale: 1.05, width: 38, damageScale: 2.3, stun: 0.9, knockback: 60, cooldownScale: 1.35 },
    /**
     * warrior: a narrow line is thrust forward, piercing; damage falls from nearScale (at the warrior) to farScale (at the tip).
     * proto-0.11 (사용자 2026-11-28 "창도 그래"): longer and wider, a little stronger, pushes less so the line keeps its
     * enemies (was lengthScale 1.05, width 12, knockback 120, damageScale 1). Same check as the axe.
     */
    spear: { name: '창', desc: '찌르기: 앞으로 한 줄을 꿰뚫음, 가까울수록 셈', thrust: 0.1, lengthScale: 1.6, width: 20, nearScale: 1.6, farScale: 0.7, knockback: 80, damageScale: 1.3, cooldownScale: 1 },
    /**
     * proto-0.10: the mage weapons are bolts fired toward the pointer (design/content/skills.md 벌 하, systems.json
     * classes bolt_*), no longer rings. `speed` px/s, `reach` how far a bolt flies, `size` its radius when it looks
     * for the first enemy. The range upgrade (the attack's `radius`) sizes the frost splash (radius x splashScale),
     * the fireball burst (radius x burstScale) and the lightning line (radius x lengthScale).
     */
    /** mage: an ice arrow; where it hits the first enemy it splashes a little and freezes those in the splash (no push) */
    frost: { name: '냉기', desc: '얼음 화살: 마우스 쪽으로 날아가 맞은 자리에서 작게 퍼지며 얼림', speed: 300, reach: 210, size: 4, splashScale: 0.42, freeze: 1.3, damageScale: 0.8, cooldownScale: 0.45 },
    /** mage: a fireball; bursts at the first enemy (or the end of its reach), setting those in the burst alight; one that dies burning bursts again */
    // proto-0.15 (정할 것 '불 다시 잡기', 공통 1): chainBursts false = an enemy killed by a burning-death burst does not
    // burst again (one layer). true is how it was up to proto-0.14 (a burst could set off the next, through a whole crowd)
    fire: { name: '불', desc: '파이어볼: 마우스 쪽으로 날아가 터지며 불붙임. 불붙은 적이 죽으면 또 터짐', chainBursts: false, speed: 240, reach: 200, size: 5, burstScale: 0.55, knockback: 60, burn: 1.6, burstRadius: 28, burstDamageScale: 0.6, burstKnockback: 150, damageScale: 1, cooldownScale: 0.55 },
    /** mage: a lightning bolt; flies fast along a line, piercing every enemy on it, pulling them toward the line and charging them (proto-0.25: 대전 → 낙뢰 연계) */
    lightning: { name: '전기', desc: '전기 볼트: 마우스 쪽 한 줄을 꿰뚫어 줄 쪽으로 끌어모으고 대전시킨다', speed: 700, lengthScale: 3.3, width: 14, pull: 0.65, charge: 2.5, damageScale: 0.85, cooldownScale: 0.5 },
  },
  /** proto-0.10: shared by the three mage bolts: seconds before a shot during which the marker brightens, and how long a hit's light stays */
  bolt: { charge: 0.25, afterglow: 0.25 },
  /**
   * proto-0.8: each weapon's skill tree (design/content/skills.md 고른 것, systems.json growth skill_tree).
   * A class run picks its weapon at the start; every level-up gives one point, spent on the next cell of
   * one of three branches. A branch is `statCells` cells that raise its stat (by the `upgrades` factors)
   * and then one shape cell that changes the attack. Cells outnumber the points of a run (law 8) — with
   * these values a branch has 4 cells, a weapon 12. All values are assumptions.
   */
  /**
   * proto-0.17 (사용자 결정 2026-11-29 '성장 다듬기'): a class run with a weapon banks points on level-ups (one skill
   * point and `pointsPerLevel` stat points) and the player spends them in the growth window (Tab; the run waits only
   * while it is open). Stats per class: main (전사 힘, 마법사 지능) makes every attack of the class hit `mainPerPoint`
   * harder, vit (체력) adds `vitHp` to max health (and heals as much), agi (민첩) makes the walk `agiPerPoint` faster.
   * The basic attack line is one fork: one of the weapon's three shape cells (the stat cells are gone). All assumptions.
   */
  // proto-0.18 (사용자 2026-11-29 "1렙에 능력치 포인트 1개랑 힘, 지력 퍼센트가 너무 높아 작게하자"): before pointsPerLevel 3, mainPerPoint 0.1
  // with one point a level each point counts more for 체력 and 민첩 (before vitHp 5, agiPerPoint 0.01)
  stats: { pointsPerLevel: 1, mainPerPoint: 0.07, vitHp: 12, agiPerPoint: 0.02 },
  /**
   * proto-0.18 (사용자 2026-11-29 "기본 공격 갈림이 1렙 부터가 이나리 레벨제한을 두는게 좋겠어 마우스우클릭, q 스킬도"): the level
   * from which each growth cell can be taken in a run with a weapon. basic: the basic attack fork. key[slot] = [open,
   * change, end] for 우클릭 (0) and Q (1). In these runs the Q lock by points in the tree (keySkills.unlockPoints) gives
   * way to its level. All assumptions
   */
  growGates: {
    basic: 5,
    key: [[2, 4, 6], [3, 5, 7]] as [number, number, number][],
    /**
     * proto-0.19 (사용자 결정 2026-11-29 "가1 단계 더하기", "이대로", 정할 것 '기술 룬 다듬기'): in a warrior run with a weapon
     * each key skill line has a fork between the change cell and the end cells: [open, change, fork, end]. A line
     * without a fork keeps `key` (proto-0.25: the mage Q got a fork; proto-0.26: the mage right-click too). All assumptions
     */
    keyRune: [[2, 3, 5, 7], [3, 4, 6, 8]] as [number, number, number, number][],
  },
  /**
   * proto-0.19 (정할 것 '기술 룬 다듬기'·'룬 다듬기', 사용자 결정 2026-11-29 "가 보스와 정예", "이대로"): elites in a warrior run with a
   * weapon. Big, slow, hard to kill, they hit hard on touch and have no attack pattern (MVP "보스 하나" keeps the
   * warned attacks). One comes at each of `times` (seconds) from the screen edge; killing one drops a technique rune
   * and an `xp` gem. Knockback on them is `knockScale` of normal. `scale` is how much bigger they are drawn. All
   * assumptions (the MVP has two or three per normal stage; this prototype is one 3-minute stage)
   */
  // proto-0.21 (사용자 2026-11-29 "정예는 좀 더 세도 될 것 같아"): back to the first values of proto-0.19 (was hp 110, contactDamage 14)
  elite: { times: [25, 55, 85, 115, 150], hp: 160, hpPerMinute: 40, radius: 10, speed: 36, contactDamage: 16, knockScale: 0.3, xp: 8, scale: 1.7 },
  /**
   * proto-0.19 technique runes (벌 다 룬 칸 셋, 사용자 결정 2026-11-29 "다로 진행 해보자 룬이 떨어지면 빛나게해", "이대로"). An elite drops one
   * where it falls; its rarity is rolled then by `odds` (no pity: law 18 "무조건 랜덤"). It glows in its rarity colour
   * until picked up like a gem (`magnetRadius`, `pickupRadius`, `magnetSpeed` px/s); when it drops a light pillar of
   * `pillar[rarity]` (height px, seconds) stands. Picking it up stops the run: two reels spin and stop on two different
   * runes of that rarity (a legend rune: one legend and one rare), `spin[rarity]` seconds until the second stops (a
   * click stops them at once), and the player takes one. The basic attack holds `slots` runes; taking a rune already
   * held raises its level up to `maxLevel` (each level past the first: basic attack hits `levelDamage` harder); at
   * maxLevel it gains its `max` reward and no longer comes up in draws. With the slots full, the player drops one held
   * rune or the new one. proto-0.24: every number, name and text here comes from data/runes.json (drop odds from its
   * drop table elite_rune, weights out of 100; what each value means is in each rune's values_note there)
   */
  runes: {
    odds: Object.fromEntries(runeData.drop_tables.elite_rune.entries.map((e) => [e.rarity, e.weight / 100])) as Record<RuneRarity, number>,
    slots: RUNE_SYS.slots,
    levelDamage: RUNE_SYS.levelDamage,
    maxLevel: RUNE_SYS.maxLevel,
    max: Object.fromEntries(RUNE_ITEMS.map((r) => [r.id, { kind: 'action', desc: r.max_effect }])) as Record<string, RuneMax>,
    maxValues: { throwFanDeg: runeItem('axe_throw').max_values!.fanDeg },
    spin: RUNE_SYS.spin as Record<RuneRarity, number>,
    pillar: RUNE_SYS.pillar as Record<RuneRarity, { height: number; time: number }>,
    color: { common: '#eef3ff', rare: '#6fb6ff', legend: '#ffcf4a' } as Record<RuneRarity, string>,
    name: runeData.rarity_labels as Record<RuneRarity, string>,
    magnetRadius: RUNE_SYS.magnetRadius,
    pickupRadius: RUNE_SYS.pickupRadius,
    magnetSpeed: RUNE_SYS.magnetSpeed,
    /** each weapon's seven runes in the file's order (the draw's reels go through them in this order) */
    pool: Object.fromEntries(
      ['sword', 'axe', 'spear', 'frost', 'fire', 'lightning'].map((w) => [w, RUNE_ITEMS.filter((r) => r.slot === w).map((r) => ({ id: r.id, name: r.name, desc: r.effect, rarity: r.rarity }))]),
    ) as Record<string, RuneDef[]>,
    /** what each rune does (the old shape-cell runes are in `shapes`); `*Max` are the last-level values of those */
    values: {
      ...Object.fromEntries(RUNE_ITEMS.filter((r) => !RUNE_SHAPES.includes(r.id)).map((r) => [r.id, r.values])),
      spear_tipMax: runeItem('spear_tip').max_values!,
      spear_gatherMax: runeItem('spear_gather').max_values!,
    } as Record<string, Record<string, number>>,
  },
  /** proto-0.8 to 0.16: stat cells per branch before its shape cell (kept for runs that still use the old tree) */
  tree: { statCells: 3 },
  trees: {
    sword: [
      { name: '넓게', stat: 'range', shape: { id: 'sword_return', name: '되돌아 쓸기', desc: '쓸고 나서 되돌아 한 번 더 쓴다' } },
      { name: '빠르게', stat: 'speed', shape: { id: 'sword_wave', name: '칼바람', desc: '쓸고 난 바깥으로 짧은 칼바람이 닿는다' } },
      { name: '세게', stat: 'damage', shape: { id: 'sword_launch', name: '날려 보내기', desc: '마지막으로 쓸 때 맞은 적을 크게 날려 보낸다' } },
    ],
    axe: [
      { name: '넓게', stat: 'range', shape: { id: 'axe_split', name: '갈라 찍기', desc: '찍은 줄이 양옆으로 갈라진다' } },
      { name: '무겁게', stat: 'damage', shape: { id: 'axe_crush', name: '내리찍어 부수기', desc: '쓰러진 적을 찍으면 크게 다친다' } },
      { name: '빠르게', stat: 'speed', shape: { id: 'axe_double', name: '두 번 찍기', desc: '짧게 한 번 더 찍는다' } },
    ],
    spear: [
      { name: '길게', stat: 'range', shape: { id: 'spear_tip', name: '창끝 터짐', desc: '찌른 끝에서 짧게 퍼진다' } },
      { name: '빠르게', stat: 'speed', shape: { id: 'spear_double', name: '두 번 찌르기', desc: '짧게 한 번 더 찌른다' } },
      { name: '세게', stat: 'damage', shape: { id: 'spear_gather', name: '꿰어 모으기', desc: '꿰뚫은 적이 창 줄로 모인다' } },
    ],
    frost: [
      { name: '넓게', stat: 'range', shape: { id: 'frost_double', name: '두 발', desc: '조금 뒤 화살을 한 발 더 쏜다' } },
      { name: '오래', stat: 'speed', shape: { id: 'frost_brittle', name: '금 간 얼음', desc: '얼어 있는 적을 맞히면 더 다친다' } },
      { name: '세게', stat: 'damage', shape: { id: 'frost_shatter', name: '얼음 파편', desc: '얼린 적이 깨질 때 둘레를 얼린다' } },
    ],
    fire: [
      { name: '넓게', stat: 'range', shape: { id: 'fire_big', name: '큰 터짐', desc: '불붙은 적의 터짐이 커진다' } },
      { name: '빠르게', stat: 'speed', shape: { id: 'fire_spread', name: '번지는 불', desc: '불붙은 적이 닿은 적에게 옮겨붙는다' } },
      { name: '세게', stat: 'damage', shape: { id: 'fire_dot', name: '타오름', desc: '불붙은 동안 조금씩 다친다' } },
    ],
    lightning: [
      { name: '넓게', stat: 'range', shape: { id: 'lightning_reburst', name: '모아 터뜨리기', desc: '끌어모은 자리에서 한 번 더 터진다' } },
      { name: '빠르게', stat: 'speed', shape: { id: 'lightning_chain', name: '번개 사슬', desc: '볼트에 맞은 적과 붙어 있는 적이 함께 맞는다' } },
      { name: '세게', stat: 'damage', shape: { id: 'lightning_stun', name: '감전', desc: '끌려온 적이 잠깐 멈춘다' } },
    ],
  },
  /** proto-0.8: what each shape cell does (names in `trees`). Every value is an assumption */
  shapes: {
    /**
     * proto-0.12: the sword sweeps back once more after its pass (timing is branches.sword.gap). The pass back does half,
     * so the cell adds about what the old third pass did (0.7 of the slash damage).
     */
    sword_return: runeItem('sword_return').values,
    /**
     * a band just outside the sword's reach, hit once as the passes end. proto-0.12: damageScale 0.5 -> 0.26 so the band
     * still does what it did (0.35 of the slash damage) now that one sword pass is stronger.
     */
    sword_wave: runeItem('sword_wave').values,
    /** the return pass knocks enemies this hard instead of barely */
    sword_launch: { knockback: 320 },
    /** two more chop lines at plus and minus this angle */
    axe_split: runeItem('axe_split').values,
    /** damage against a knocked-down enemy */
    axe_crush: { damageScale: 2 },
    /** a second chop after this delay, weaker */
    axe_double: { delay: 0.25, damageScale: 0.6 },
    /** a small burst where the thrust ends */
    spear_tip: runeItem('spear_tip').values,
    /** a second thrust after this delay */
    spear_double: runeItem('spear_double').values,
    /** pierced enemies are pulled toward the spear's line by this fraction of their distance from it */
    spear_gather: runeItem('spear_gather').values,
    /** proto-0.10: a second ice arrow after this delay, weaker */
    frost_double: runeItem('frost_double').values,
    /** damage against a frozen enemy */
    frost_brittle: { damageScale: 1.6 },
    /** a frozen enemy that dies freezes those within this radius */
    frost_shatter: runeItem('frost_shatter').values,
    /** the fire burst grows by this factor */
    fire_big: runeItem('fire_big').values,
    /** burning enemies ignite those within `reach` of their edge, checked every `interval` seconds */
    fire_spread: runeItem('fire_spread').values,
    /** burning enemies lose this fraction of the ring's damage per second */
    fire_dot: { perSecond: 0.35 },
    /** after this delay a burst where the bolt gathered the enemies it hit (radius = attack radius x radiusScale) */
    lightning_reburst: runeItem('lightning_reburst').values,
    /** each enemy the bolt hits also hits neighbours within `link` of it, once per bolt */
    lightning_chain: runeItem('lightning_chain').values,
    /** pulled enemies stand still for this long */
    lightning_stun: runeItem('lightning_stun').values,
  },
  /**
   * proto-0.9: key skills (systems.json key_skill). proto-0.10 (design/content/skills.md 고른 것 '키 스킬 역할',
   * '보조 스킬', '키 스킬 역할 다듬기'): slot 0 on the right mouse button is the weapon's attack skill (the old Q
   * skills moved here), slot 1 on Q is the class's support skill. A class run with a weapon opens them in the tree:
   * slot 0 from the first point, slot 1 once `unlockPoints` points are in the tree. Damage scales multiply the auto
   * attack's current damage. `reach` caps how far from the caster a point-aimed circle lands. Distances are world
   * px, times are seconds. Every value is an assumption to be tuned by play.
   */
  keySkills: {
    unlockPoints: 3,
    /** where a skill lands for a caster without a pointer (bots): this far along the facing */
    defaultReach: 90,
    weapon: {
      sword: { id: 'sword_spin', key: '우클릭', name: '회오리', desc: '제자리에서 돌며 둘레를 여러 번 벤다', cooldown: 10, radius: 58, spins: 3, duration: 0.9, damageScale: 1, knockback: 20 },
      axe: { id: 'axe_quake', key: '우클릭', name: '땅 쪼개기', desc: '둘레 땅을 쪼갠다. 쓰러진 적은 훨씬 크게 다친다', cooldown: 10, radius: 72, windup: 0.15, damageScale: 1.4, downedScale: 3 },
      spear: { id: 'spear_barrage', key: '우클릭', name: '창 소나기', desc: '앞 부채꼴을 여러 번 빠르게 찌른다', cooldown: 10, radius: 84, arcDeg: 100, stabs: 6, duration: 0.6, damageScale: 0.6, knockback: 30 },
      frost: { id: 'frost_break', key: '우클릭', name: '얼음 깨기', desc: '마우스 자리 원 안의 얼어 있는 적을 한꺼번에 깨뜨린다', cooldown: 10, radius: 80, reach: 170, damageScale: 0.4, frozenScale: 3.2 },
      fire: { id: 'fire_blast', key: '우클릭', name: '불꽃 터뜨리기', desc: '마우스 자리 원 안의 불붙은 적을 한꺼번에 터뜨린다', cooldown: 10, radius: 62, reach: 150, damageScale: 0.4, burningScale: 3, popRadius: 24, popScale: 0.6, popKnockback: 110 },
      lightning: { id: 'lightning_bolt', key: '우클릭', name: '낙뢰', desc: '마우스 자리에 잠깐 뒤 큰 번개가 떨어진다. 대전된 적은 더 크게 다치고 주변으로 번개가 튄다', cooldown: 10, radius: 46, reach: 160, delay: 0.5, damageScale: 3, chargedScale: 1.5, chainRadius: 56, chainMax: 3, chainScale: 0.45, knockback: 40 },
    },
    /**
     * proto-0.25 (docs/plans/검토_기록/Q스킬_검토_및_리뉴얼안.md 확정): class-distinct Q skills.
     * warrior `iron_counter` (철벽 반격): reduces damage taken & resists push while charging a counter gauge from
     * hits taken (and basic hits with `counter_attack`), then bursts around the warrior when it ends.
     * mage `arcane_surge` (마력 폭주): boosts bolt fire rate & damage without proximity counting, with bolt-shaping cells.
     */
    support: {
      warrior: { id: 'iron_counter', key: 'Q', name: '철벽 반격', desc: '잠깐 단단해져 피해를 크게 줄이고, 버틴 만큼 끝날 때 둘레로 크게 터진다', cooldown: 14, radius: 78, duration: 3, damageTakenScale: 0.3, perHit: 0.25, maxCharge: 1, damageScale: 1.4, maxBonusScale: 2.6, knockback: 180 },
      mage: { id: 'arcane_surge', key: 'Q', name: '마력 폭주', desc: '잠깐 마법 탄이 훨씬 자주 나가고 세진다', cooldown: 14, duration: 4, damageBonus: 0.45, rateBonus: 0.6, damageScale: 0 },
    },
    /**
     * proto-0.13: the change cells of each key skill (design/content/skills.md 고른 것 '바꾸는 칸', 정할 것 '바꾸는 칸
     * 다듬기', systems.json growth key_skill_cells). After a key skill is opened in the tree: one change cell that
     * changes its shape, then two end cells side by side, 퍼뜨리기 (wider, each hit weaker) and 모으기 (toward the
     * middle, bigger on a well-herded crowd). Taking one end closes the other for the run. An end needs the change
     * cell, which it builds on. Names are working names. Distances are world px, times seconds, damage scales
     * multiply the key skill's own. `pull` is the fraction of its distance an enemy is pulled (knockback decays at
     * 7/s, so a pull of k travels about k/7). Every value is an assumption to be tuned by play.
     */
    /**
     * proto-0.19 (사용자 결정 2026-11-29 "가1 단계 더하기", "가 전사부터", "이대로", 정할 것 '기술 룬 다듬기'): the new fork of each warrior
     * key skill, taken after its change cell and before its end cells; one of two, the other closes. 잇기 (index 0) ties
     * it to the basic attack (law 13), 몰아치기 (index 1) gives back cooldown when it hits a big crowd (law 10).
     * spin_mark: cut enemies keep a mark `mark` s; a basic sword hit on a marked enemy pops it for popScale more.
     * *_rush: each kill by that cast cuts the cooldown by perKill s, at most maxCut s a cast. quake_brand (proto-0.25,
     * replaced quake_long): an enemy the quake hits and does not kill keeps a brand `duration` s; the next axe chop,
     * thrown axe or rune stone or rift on it hits damageScale harder and knocks it down at least `stun` s. barrage_pin:
     * stabbed enemies are held `pin` s and the next basic thrust through one hits pinScale harder. proto-0.25: the Q
     * skills' forks (iron_counter, arcane_surge) replaced the old support forks (shout_momentum, shout_again).
     * counter_surge: for `duration` s after the burst, basic attack and right-click hits take `bonus` more.
     * counter_reset: each kill by the burst cuts the cooldown by perKill s, at most maxCut s. surge_resonance: each bolt
     * kill during the surge cuts the right-click cooldown by perKill s, at most maxCut s. surge_extend: each bolt kill
     * during the surge adds perKill s, at most maxExtra s. Every value is an assumption
     */
    forks: {
      sword_spin: [
        { id: 'spin_mark', name: '칼집', desc: '회오리에 베인 적에 칼집이 잠깐 남고, 기본 공격 쓸기에 맞으면 칼집이 터지며 크게 다친다', mark: 2.5, popScale: 1.6 },
        { id: 'spin_rush', name: '끊이지 않는 회오리', desc: '회오리로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.4, maxCut: 5 },
      ],
      axe_quake: [
        // proto-0.25 (docs/plans/검토_기록/스킬_구조_및_우클릭_검토안.md 확정): replaces quake_long (whose old rune axe_crush was gone)
        { id: 'quake_brand', name: '분쇄의 흔적', desc: '쪼개기에 맞은 적에 균열이 남고, 다음 기본 공격에 맞으면 크게 다치며 다시 쓰러진다', duration: 3, damageScale: 1.8, stun: 1.1 },
        { id: 'quake_rush', name: '거듭 쪼개기', desc: '쪼개기로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.4, maxCut: 5 },
      ],
      spear_barrage: [
        { id: 'barrage_pin', name: '박아 두기', desc: '소나기에 맞은 적이 잠깐 그 자리에 묶이고, 묶인 적을 기본 공격 찌르기가 꿰뚫으면 크게 다친다', pin: 1.5, pinScale: 1.8 },
        { id: 'barrage_rush', name: '쉼 없는 소나기', desc: '소나기로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.3, maxCut: 5 },
      ],
      // proto-0.26 (docs/plans/마법사_스킬_고도화.md, 검토_기록/마법사_룬_및_우클릭_설계안.md 확정): the mage right-click forks.
      // break_load: after the break shatters a frozen enemy, the next `shots` ice arrows pierce one enemy (laterScale past it);
      // blast_ember: after the blast bursts a burning enemy, the next `shots` fireballs let burning deaths burst `layers` deep;
      // bolt_overload: survivors of the strike keep a mark `mark` s, the next electric bolt through one hits damageScale
      // harder and stuns `stun` s; *_rush: as the warrior's. Every value is an assumption
      frost_break: [
        { id: 'break_load', name: '서리 장전', desc: '얼음 깨기로 언 적을 깨뜨리면 다음 얼음 화살 세 발이 적을 하나 꿰뚫으며 나간다', shots: 3, laterScale: 0.7 },
        { id: 'break_rush', name: '쇄빙 연쇄', desc: '얼음 깨기로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.4, maxCut: 5 },
      ],
      fire_blast: [
        { id: 'blast_ember', name: '잔불 점화', desc: '불꽃 터뜨리기로 적을 터뜨리면 다음 파이어볼 두 발 동안 불붙은 적이 죽을 때의 터짐이 두 겹까지 이어진다', shots: 2, layers: 2 },
        { id: 'blast_rush', name: '꺼지지 않는 불꽃', desc: '불꽃 터뜨리기로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.4, maxCut: 5 },
      ],
      lightning_bolt: [
        { id: 'bolt_overload', name: '과전류', desc: '낙뢰에 맞고 산 적에 표식이 남고, 다음 전기 볼트가 꿰뚫으면 크게 다치고 잠깐 감전된다', mark: 3, damageScale: 2, stun: 0.6 },
        { id: 'bolt_rush', name: '뇌운', desc: '낙뢰로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.4, maxCut: 5 },
      ],
      // proto-0.25 (docs/plans/검토_기록/Q스킬_검토_및_리뉴얼안.md 확정): iron_counter & arcane_surge 4-step forks
      iron_counter: [
        { id: 'counter_surge', name: '반격의 기세', desc: '끝 폭발이 터진 뒤 잠깐 기본 공격과 우클릭 공격 피해가 크게 세진다', duration: 4, bonus: 0.45 },
        { id: 'counter_reset', name: '굴하지 않음', desc: '끝 폭발로 적을 쓰러뜨릴 때마다 대기 시간이 조금 준다', perKill: 0.45, maxCut: 6 },
      ],
      arcane_surge: [
        { id: 'surge_resonance', name: '마력 공명', desc: '폭주 중 마법 탄으로 적을 쓰러뜨릴 때마다 우클릭 대기 시간이 조금 준다', perKill: 0.35, maxCut: 5 },
        { id: 'surge_extend', name: '연쇄 폭주', desc: '폭주 중 적을 쓰러뜨릴 때마다 폭주 시간이 조금 는다', perKill: 0.2, maxExtra: 3 },
      ],
    } as Record<string, [KeyCellDef, KeyCellDef]>,
    cells: {
      sword_spin: {
        change: { id: 'spin_double', name: '두 겹 회오리', desc: '안쪽과 바깥쪽 두 둘레를 번갈아 벤다', outerScale: 1.45 },
        ends: [
          { id: 'spin_drift', name: '떠도는 회오리', desc: '마우스 쪽으로 천천히 나아가며 지나는 적을 벤다. 전사 곁에서 끝난다', travel: 70, damageScale: 0.8 },
          { id: 'spin_tighten', name: '조이는 회오리', desc: '돌수록 둘레가 좁아지며 적을 한가운데로 모으고 마지막 바퀴가 세다', shrink: 0.4, pull: 0.45, lastScale: 2.2 },
        ],
      },
      axe_quake: {
        change: { id: 'quake_twice', name: '두 번 울림', desc: '쪼갠 뒤 한 번 더 울린다. 첫 울림에 쓰러진 적이 크게 다친다', gap: 0.4, down: 0.7, firstScale: 0.8, secondScale: 0.4 },
        ends: [
          { id: 'quake_crack', name: '뻗는 금', desc: '둘째 울림 때 땅이 네 쪽으로 갈라져 원 밖까지 뻗는다', length: 70, width: 16, damageScale: 0.7 },
          { id: 'quake_sink', name: '꺼지는 땅', desc: '첫 울림이 적을 한가운데로 끌어 넘어뜨리고 둘째 울림이 한가운데만 세게 친다', pull: 0.55, innerScale: 0.6, damageScale: 2.4 },
        ],
      },
      spear_barrage: {
        change: { id: 'barrage_aim', name: '겨누며 찌르기', desc: '찌르는 동안 마우스를 따라 찌르는 쪽이 바뀐다' },
        ends: [
          { id: 'barrage_frontback', name: '앞뒤 소나기', desc: '앞과 뒤를 번갈아 찌른다. 한 번 찌르기는 약하다', stabs: 10, damageScale: 0.9 },
          { id: 'barrage_point', name: '한 점 소나기', desc: '찌르기가 창이 닿는 거리 안의 마우스 자리 한 점으로 모여 그 둘레를 거듭 꿰뚫는다', radius: 24, width: 12, damageScale: 1.8 },
        ],
      },
      frost_break: {
        change: { id: 'break_path', name: '얼음 길', desc: '원이 마우스 쪽으로 닿는 거리 끝까지 긴 길이 되어 화살이 지나간 줄에 언 적을 한 번에 깬다', start: 16, widthScale: 1.1, tail: 0.4 },
        ends: [
          // proto-0.14 (사용자 결정 2026-11-29 "이대로", 정할 것 '끝 칸 다시 잡기'): replaces break_spread and break_spike.
          // bandScale: the band's width over the path's; freeze: seconds the band's enemies stay frozen; arrowScale: the
          // next ice arrow to hit one of them hits this much harder, once (it shatters).
          // break_block: pull toward the point; radius of the block; delay before it breaks; its damage multiplies the
          // frozen break (frozenScale) by damageScale * min(maxScale, 1 + perEnemy * enemies in the block)
          { id: 'break_band', name: '서리 번짐', desc: '길 양옆 넓은 띠 안의 적이 한꺼번에 얼고 조금 다친다. 띠에서 언 적은 다음 얼음 화살에 깨진다', bandScale: 2.6, freeze: 2.2, damageScale: 0.7, arrowScale: 3 },
          { id: 'break_block', name: '얼음 덩이', desc: '길 위의 적이 마우스 자리로 끌려와 한 덩이로 얼고, 잠깐 뒤 덩이가 깨지며 크게 친다. 덩이에 든 적이 많을수록 세다', pull: 0.55, radius: 30, delay: 0.45, damageScale: 0.35, perEnemy: 0.12, maxScale: 2.5 },
        ],
      },
      fire_blast: {
        // proto-0.25 (docs/plans/검토_기록/스킬_구조_및_우클릭_검토안.md 확정): narrower inner hole (0.5 -> 0.35), pillar radiusScale kept similar (1.6 -> 2.2)
        change: { id: 'blast_ring', name: '불 테', desc: '맞는 곳이 가운데가 빈 넓은 테로 바뀐다', outerScale: 1.4, innerScale: 0.35 },
        ends: [
          // proto-0.15 (사용자 결정 2026-11-29 "러 불비와 메테오 이걸로 가자", 벌 러): blast_rain replaces blast_chain. blast_rain:
          // after the ring pops, a small fireball falls where each enemy within wideScale x the ring's outer radius stood
          // (burning ones first, then nearest the middle; at most maxDrops), the first `delay` after the pops and one every
          // `gap`; each hits within `radius`. proto-0.16 (사용자 2026-11-29 "불비에 갯수를 좀더 늘리고"): more drops, faster
          // and each a little weaker (before: maxDrops 8, gap 0.05, damageScale 0.5)
          { id: 'blast_rain', name: '불비', desc: '테에서 터진 뒤 넓은 둘레 안의 적에게(불붙은 적 먼저) 작은 불덩이가 하나씩 떨어진다', wideScale: 1.7, delay: 0.15, gap: 0.035, maxDrops: 14, radius: 18, damageScale: 0.35 },
          // proto-0.16 (사용자 2026-11-29 "메테오는 뺴고 불기둥이 좋겠어"): blast_pillar is back as in proto-0.14 (blast_meteor of
          // proto-0.15 is gone, its values are in git history). A moment (`delay`) after the pops the fire gathers into one
          // pillar in the middle: radius = the hole's x radiusScale, damage = damageScale x min(maxScale, 1 + perPop * pops).
          // Retuned with the one-layer fireball bursts (proto-0.14: damageScale 1.1, perPop 0.45, radiusScale 1.45)
          { id: 'blast_pillar', name: '불기둥', desc: '테에서 터진 불이 한가운데로 모여 불기둥으로 크게 터진다', delay: 0.25, damageScale: 1.8, perPop: 0.5, maxScale: 4, knockback: 90, radiusScale: 2.2 },
        ],
      },
      lightning_bolt: {
        change: { id: 'bolt_pull', name: '끌어당기는 낙뢰', desc: '떨어지기 전에 원 바로 바깥 적을 원 안으로 끌어온다', range: 1.9, pull: 1 },
        ends: [
          { id: 'bolt_fork', name: '갈라지는 번개', desc: '떨어진 자리에서 번개가 세 갈래로 땅을 따라 짧게 뻗는다', length: 80, width: 14, angleDeg: 45, damageScale: 0.5 },
          { id: 'bolt_twice', name: '거듭 낙뢰', desc: '같은 자리에 잠깐 뒤 한 번 더 떨어지고, 그 사이 둘레 적을 다시 끌어온다', gap: 0.4, damageScale: 0.8 },
        ],
      },
      // proto-0.25 (docs/plans/검토_기록/Q스킬_검토_및_리뉴얼안.md 확정): iron_counter & arcane_surge cells
      iron_counter: {
        change: { id: 'counter_attack', name: '전투 충전', desc: '버티는 동안 기본 공격으로 적을 쳐도 반격 게이지가 함께 쌓인다', perStrike: 0.04 },
        ends: [
          { id: 'counter_wave', name: '충격 파동', desc: '끝 폭발이 넓은 이중 충격파로 퍼져 사방의 적을 크게 밀쳐낸다', delay: 0.18, outerScale: 1.55, secondScale: 0.75, knockback: 240 },
          { id: 'counter_beam', name: '집중 방출', desc: '사방 대신 마우스 방향 앞쪽 긴 줄로 쌓인 힘을 한꺼번에 집중 발사한다', length: 170, width: 44, damageScale: 1.45, knockback: 140 },
        ],
      },
      arcane_surge: {
        change: { id: 'surge_overcharge', name: '과충전 탄', desc: '폭주 중 마법 탄 크기와 속성 범위가 커진다', sizeScale: 1.45, burstScale: 1.35 },
        ends: [
          { id: 'surge_split', name: '갈라지는 탄', desc: '폭주 중 마법 탄이 처음 맞은 적에서 양옆 두 갈래로 한 번 갈라진다', angleDeg: 35, reachScale: 0.55, damageScale: 0.5 },
          { id: 'surge_store', name: '모아 쏘기', desc: '폭주 중 탄이 빨라지지 않고 구슬에 모인다. Q를 다시 누르거나 끝날 때 마우스 쪽으로 큰 탄을 쏜다', minCharge: 0.35, minDamageScale: 1.8, maxDamageScale: 4.2, minSizeScale: 1.3, maxSizeScale: 2.2, minBurstScale: 1.2, maxBurstScale: 2 },
        ],
      },
    } as Record<string, { change: KeyCellDef; ends: [KeyCellDef, KeyCellDef] }>,
  },
  enemy: {
    speed: 50,
    hp: 10,
    hpPerMinute: 6,
    radius: 6,
    contactDamage: 7,
    xp: 1,
    separation: 0.9,
    leashDistance: 520,
  },
  spawn: {
    startDelay: 1.0,
    /** enemies per second at t=0 */
    baseRate: 1.4,
    /** extra enemies per second at the end of the run */
    growthRate: 6.5,
    curve: 1.3,
    groupMin: 1,
    groupMax: 3,
    margin: 30,
    maxAlive: 350,
  },
  gem: { pickupRadius: 10, magnetRadius: 36, magnetSpeed: 240 },
  level: { base: 5, exponent: 1.35 },
  upgrades: { range: 1.15, speed: 0.88, damage: 1.25 },
  move: {
    /** proto-0.6: the warrior's jump lands on the mouse pointer; `distance` is then its longest reach
     * (a pointer farther away gives a jump of this length toward it). Without a pointer (bots) it is the
     * fixed distance as before. The airtime stays `duration` however short the jump. */
    jump: { distance: 104, duration: 0.36, height: 22, invulnerable: true, cooldown: 2.4, shockwave: true },
    /**
     * proto-0.3: teleport is the mage's emergency escape — no shockwave, a little longer
     * invulnerability on arrival, a longer cooldown. (proto-0.2: shockwave, 0.12s, 2.4s)
     */
    teleport: { distance: 112, invulnerable: 0.4, cooldown: 4.0, shockwave: false },
    /** proto-0.2: a shockwave bursts where the jump lands (and, in proto-0.2, where the teleport arrived) */
    shockwave: { radius: 48, damageScale: 1, knockback: 200 },
  },
  /**
   * proto-0.3: classes differ in body (hp) and special move. proto-0.5: and in auto attack.
   * proto-0.6: `aim` is what the class faces: 'pointer' faces the mouse pointer whatever the movement
   * (the slash and the jump go that way), 'move' faces the moving direction as before.
   * proto-0.10: the mage faces the pointer too (its bolts go that way); a mage run without a weapon keeps the ring.
   */
  classes: {
    warrior: { name: '전사', hp: 130, move: 'jump' as const, attack: 'slash' as const, aim: 'pointer' as const, branches: ['sword', 'axe', 'spear'] as const },
    mage: { name: '마법사', hp: 80, move: 'teleport' as const, attack: 'ring' as const, aim: 'pointer' as const, branches: ['frost', 'fire', 'lightning'] as const },
  },
  /** Metric definitions shared by the game log summary and the bot baseline (see brief). */
  analysis: {
    windowStart: 60,
    windowEnd: 180,
    glowWindow: 0.6,
    minHitsForRatio: 5,
    escapeHitWindow: 0.5,
    escapeDistanceTiles: 1.5,
    /** proto-0.2: a special move counts as an attack use when its shockwave hits at least this many enemies */
    attackUseHits: 3,
    /** proto-0.2: enemies within this distance of the start point form the crowd whose centre gives the "toward" direction */
    crowdRadius: 160,
    /** proto-0.3: a special move is an emergency use if the player was hit within dangerHitWindow
     * seconds before it, or at least dangerCount enemies stood within dangerRadius of the start point */
    dangerHitWindow: 1.0,
    dangerRadius: 40,
    dangerCount: 3,
    /** proto-0.4 (readable_burst): the miss-simulating bots of the brief's test. Values are the brief's
     * assumptions (design/concepts.json): a kite bot that notices enemies this many seconds late, and a
     * circle bot that reads the ring radius as this multiple of the real one */
    missLateSeconds: 0.3,
    missRadiusScale: 1.3,
  },
  /**
   * proto-0.4: the HD-2D look (drawing only; the rules above do not read it). The camera distance is not
   * set here: it is computed so the whole flat view (view.w x view.h world px around the player) fits on
   * screen at this pitch and field of view, and anything outside that rectangle is hidden as in the flat look.
   */
  hd2d: {
    /** camera pitch below the horizon, degrees (90 = straight down) */
    pitchDeg: 55,
    /** vertical field of view, degrees */
    fovDeg: 25,
    /** largest render size in pixels (the image is scaled to the window) */
    maxRenderW: 1920,
    fog: { color: 0x1a2246, near: 1.04, far: 1.2 },
    /** dusk light on ground and sprites; ring lights add to it */
    ambient: { sky: 0x8ea4d8, ground: 0x2a2440, intensity: 2.2 },
    moon: { color: 0xb8c8ff, intensity: 0.6 },
    ringLight: { color: 0x7fc4ff, intensity: 9, height: 22, reach: 1.7 },
    /** proto-0.5: the same light while the warrior's slash sweeps, in a warmer colour */
    slashLight: { color: 0xffd9a0, scale: 0.5 },
    chargeLight: { color: 0x9fd8ff, intensity: 6, height: 16, reach: 46 },
    shockLight: { color: 0xd8f0ff, intensity: 8, height: 16, reach: 80 },
    bloom: { strength: 0.85, radius: 0.55, threshold: 0.62 },
    /** depth blur: pixels of blur at the top and bottom edge of the screen */
    tiltBlur: 3.2,
  },
};

export type Cfg = typeof CFG;
