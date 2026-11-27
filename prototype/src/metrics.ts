import { CFG } from './config';
import type { RunLog } from './sim';

/** Metric definitions; printed into every report so the numbers can be traced to their rule. */
export const DEFINITIONS = {
  hits_per_pulse: `고리 한 번이 맞힌 적 수. 판 경과 ${CFG.analysis.windowStart}~${CFG.analysis.windowEnd}초 구간에 발동한 고리의 중앙값(판 하나의 값)`,
  glow_hit_ratio: `고리 발동 뒤 ${CFG.analysis.glowWindow}초(잔광 구간) 안의 초당 피격 수 ÷ 나머지 시간의 초당 피격 수. 판 전체 피격이 ${CFG.analysis.minHitsForRatio}회 미만이면 값 없음`,
  gem_latency: `보석이 떨어진 뒤 주울 때까지 걸린 초. ${CFG.analysis.windowStart}~${CFG.analysis.windowEnd}초 구간에 떨어진 보석 중 주운 것의 중앙값`,
  escape_share: `특수 이동 중 탈출로 센 비율: 사용 직전 ${CFG.analysis.escapeHitWindow}초 안에 피격했거나 가장 가까운 적이 ${CFG.analysis.escapeDistanceTiles}칸(${CFG.analysis.escapeDistanceTiles * CFG.tile}px) 이내`,
};

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const a = [...values].sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export interface RunMetrics {
  policy: string;
  setting: string;
  seed: number;
  result: string | null;
  duration: number;
  level: number;
  kills: number;
  hitsPerPulse: number | null;
  pulsesInWindow: number;
  glowHitRatio: number | null;
  totalHits: number;
  gemLatency: number | null;
  moves: number;
  escapeShare: number | null;
  rangeUpgrades: number;
  answers?: Record<string, string>;
  deviation?: string;
}

export function analyze(log: RunLog): RunMetrics {
  const A = CFG.analysis;
  const inWin = (t: number) => t >= A.windowStart && t < A.windowEnd;

  const winPulses = log.pulses.filter((p) => inWin(p.t));
  const hitsPerPulse = log.duration >= A.windowStart ? median(winPulses.map((p) => p.hits)) : null;

  let glowRatio: number | null = null;
  if (log.hits.length >= A.minHitsForRatio && log.duration > 0) {
    const glowStarts = log.pulses.map((p) => p.t);
    const inGlow = (t: number) => glowStarts.some((s) => t >= s && t < s + A.glowWindow);
    let glowTime = 0;
    for (const s of glowStarts) glowTime += Math.min(A.glowWindow, Math.max(0, log.duration - s));
    const outTime = log.duration - glowTime;
    const hin = log.hits.filter((h) => inGlow(h.t)).length;
    const hout = log.hits.length - hin;
    if (glowTime > 0 && outTime > 0 && hout > 0) glowRatio = hin / glowTime / (hout / outTime);
  }

  const lat = log.gems.filter((g) => inWin(g.dropT) && g.pickT !== null).map((g) => (g.pickT as number) - g.dropT);
  const escapeDist = A.escapeDistanceTiles * CFG.tile;
  const escapes = log.moves.filter((m) => m.hitWithin || m.nearestEnemy <= escapeDist).length;

  return {
    policy: log.policy,
    setting: log.setting,
    seed: log.seed,
    result: log.result,
    duration: log.duration,
    level: log.level,
    kills: log.kills,
    hitsPerPulse,
    pulsesInWindow: winPulses.length,
    glowHitRatio: glowRatio,
    totalHits: log.hits.length,
    gemLatency: median(lat),
    moves: log.moves.length,
    escapeShare: log.moves.length ? escapes / log.moves.length : null,
    rangeUpgrades: log.levelups.filter((l) => l.choice === 'range').length,
    answers: log.answers,
    deviation: log.deviation,
  };
}

export const fmt = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? '-' : v.toFixed(d));

/** proto-0.2 special-move metrics (move_reshapes_route retest). */
export const MOVE_DEFINITIONS = {
  attack_share: `공격 사용 비율: 특수 이동 중 도착 충격파가 적을 ${CFG.analysis.attackUseHits}마리 이상 맞힌 사용의 비율(설정의 모든 사용을 합쳐 셈)`,
  shock_hits_per_use: '충격파 한 번당 맞힌 적 수: 판마다 사용별 맞힌 수의 중앙값, 설정 값은 판별 값의 중앙값',
  toward_share: `무리 쪽 사용 비율: 출발점에서 ${CFG.analysis.crowdRadius}px 안의 적이 1마리 이상일 때 쓴 사용 중, 이동 방향과 그 적들의 중심 방향의 코사인이 0보다 큰 사용의 비율`,
  danger_share: `위급 사용 비율(proto-0.3): 사용 직전 ${CFG.analysis.dangerHitWindow}초 안에 맞았거나 출발점 ${CFG.analysis.dangerRadius}px 안에 적이 ${CFG.analysis.dangerCount}마리 이상이었던 사용의 비율(설정의 모든 사용을 합쳐 셈)`,
  escape_gain: '빠져나온 거리(proto-0.3): 사용마다 (도착 직후 가장 가까운 적까지 거리 − 출발 때 가장 가까운 적까지 거리), 설정의 모든 사용의 중앙값',
};

export interface MoveMetrics {
  policy: string;
  setting: string;
  seed: number;
  result: string | null;
  duration: number;
  moves: number;
  attackUses: number;
  shockHitsMedian: number | null;
  crowdUses: number;
  towardUses: number;
  hitsPerPulse: number | null;
  /** proto-0.3 */
  cls: string | null;
  dangerUses: number;
  /** per-use (destNearest - nearestEnemy), for pooling across runs */
  gains: number[];
}

export function analyzeMoves(log: RunLog): MoveMetrics {
  const shock = log.moves.map((m) => m.shockHits).filter((v): v is number => typeof v === 'number');
  const crowdMoves = log.moves.filter((m) => (m.crowdCount ?? 0) > 0 && typeof m.crowdDot === 'number');
  return {
    policy: log.policy,
    setting: log.setting,
    seed: log.seed,
    result: log.result,
    duration: log.duration,
    moves: log.moves.length,
    attackUses: shock.filter((h) => h >= CFG.analysis.attackUseHits).length,
    shockHitsMedian: median(shock),
    crowdUses: crowdMoves.length,
    towardUses: crowdMoves.filter((m) => (m.crowdDot as number) > 0).length,
    hitsPerPulse: analyze(log).hitsPerPulse,
    cls: log.cls ?? null,
    dangerUses: log.moves.filter((m) => m.hitRecent || (m.nearStart ?? 0) >= CFG.analysis.dangerCount).length,
    gains: log.moves
      .filter((m) => typeof m.destNearest === 'number' && m.destNearest < 9999 && m.nearestEnemy < 9999)
      .map((m) => (m.destNearest as number) - m.nearestEnemy),
  };
}

/** proto-0.4 readable_burst metrics (flat vs HD-2D look). Both are per-run values; a look's value is the median of its runs. */
export const LOOK_DEFINITIONS = {
  hits_per_minute: `분당 받은 피격 수: 판 경과 ${CFG.analysis.windowStart}~${CFG.analysis.windowEnd}초 구간에서 받은 피격 수 ÷ 그 구간에서 버틴 시간(분). ${CFG.analysis.windowStart}초 전에 끝난 판은 값 없음. 그림의 값은 판별 값의 중앙값`,
  hits_per_pulse: `고리 한 번당 맞힌 적 수: 같은 구간에 발동한 고리가 맞힌 적 수의 판별 중앙값. 그림의 값은 판별 중앙값의 중앙값`,
};

export interface LookMetrics {
  policy: string;
  look: string | null;
  seed: number;
  result: string | null;
  duration: number;
  hitsPerMinute: number | null;
  hitsInWindow: number;
  hitsPerPulse: number | null;
  answers?: Record<string, string>;
  deviation?: string;
}

export function analyzeLook(log: RunLog): LookMetrics {
  const A = CFG.analysis;
  const end = Math.min(log.duration, A.windowEnd);
  const span = end - A.windowStart;
  const hitsInWindow = log.hits.filter((h) => h.t >= A.windowStart && h.t < A.windowEnd).length;
  return {
    policy: log.policy,
    look: log.look ?? null,
    seed: log.seed,
    result: log.result,
    duration: log.duration,
    hitsPerMinute: span > 0 ? hitsInWindow / (span / 60) : null,
    hitsInWindow,
    hitsPerPulse: analyze(log).hitsPerPulse,
    answers: log.answers,
    deviation: log.deviation,
  };
}
