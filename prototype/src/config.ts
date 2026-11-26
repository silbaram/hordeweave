/**
 * Every tunable number of the prototype. All values are assumptions to be tuned by play
 * (the brief in design/concepts.json is the source of the test criteria, not this file).
 * Distances are world pixels; the view is 640x360 world pixels.
 */
export const BUILD = 'proto-0.3';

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
    jump: { distance: 104, duration: 0.36, height: 22, invulnerable: true, cooldown: 2.4, shockwave: true },
    /**
     * proto-0.3: teleport is the mage's emergency escape — no shockwave, a little longer
     * invulnerability on arrival, a longer cooldown. (proto-0.2: shockwave, 0.12s, 2.4s)
     */
    teleport: { distance: 112, invulnerable: 0.4, cooldown: 4.0, shockwave: false },
    /** proto-0.2: a shockwave bursts where the jump lands (and, in proto-0.2, where the teleport arrived) */
    shockwave: { radius: 48, damageScale: 1, knockback: 200 },
  },
  /** proto-0.3: two classes that differ only in body (hp) and special move; both use the magic ring */
  classes: {
    warrior: { name: '전사', hp: 130, move: 'jump' as const },
    mage: { name: '마법사', hp: 80, move: 'teleport' as const },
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
  },
};

export type Cfg = typeof CFG;
