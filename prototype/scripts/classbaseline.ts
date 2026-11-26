/**
 * proto-0.3 bot baseline for class_roles: warrior (jump + landing shockwave) and mage (teleport escape),
 * each played by bots that use the special move to flee (escape), at random (randuse) or into the crowd (dive).
 * Usage: npm run classbaseline -- [runsPerPolicy=20]
 * Writes ../reports/class_baseline.json with the metric definitions and prints a table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOVE_POLICIES, runBot } from '../src/bots';
import { BUILD, CFG } from '../src/config';
import { analyzeMoves, fmt, median, MOVE_DEFINITIONS, MoveMetrics } from '../src/metrics';
import { CLASSES } from '../src/sim';

const runs = Number(process.argv[2] ?? 20);
const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, '../../reports/class_baseline.json');
const nn = (v: (number | null)[]) => v.filter((x): x is number => x !== null);

const result: Record<string, Record<string, { summary: Record<string, number | null>; runs: MoveMetrics[] }>> = {};
console.log(`build ${BUILD}, seeds 1..${runs}`);
console.log('class    policy   clear dur  moves toward  danger  gain(med)  hits/pulse');
for (const cls of CLASSES) {
  result[cls] = {};
  for (const policy of MOVE_POLICIES) {
    const ms: MoveMetrics[] = [];
    for (let seed = 1; seed <= runs; seed++) ms.push(analyzeMoves(runBot(seed, CFG.classes[cls].move, policy, 1 / 60, cls)));
    const moves = ms.reduce((a, m) => a + m.moves, 0);
    const crowdN = ms.reduce((a, m) => a + m.crowdUses, 0);
    const toward = ms.reduce((a, m) => a + m.towardUses, 0);
    const danger = ms.reduce((a, m) => a + m.dangerUses, 0);
    const summary = {
      runs: ms.length,
      cleared: ms.filter((m) => m.result === 'clear').length,
      median_duration: median(ms.map((m) => m.duration)),
      moves,
      toward_share: crowdN ? toward / crowdN : null,
      danger_share: moves ? danger / moves : null,
      escape_gain: median(ms.flatMap((m) => m.gains)),
      hits_per_pulse: median(nn(ms.map((m) => m.hitsPerPulse))),
    };
    result[cls][policy] = { summary, runs: ms };
    console.log(
      `${cls.padEnd(8)} ${policy.padEnd(8)} ${String(summary.cleared).padStart(2)}/${runs} ${fmt(summary.median_duration, 0).padStart(4)} ${String(moves).padStart(5)}  ${fmt(summary.toward_share).padStart(5)}  ${fmt(summary.danger_share).padStart(6)}  ${fmt(summary.escape_gain, 1).padStart(9)}  ${fmt(summary.hits_per_pulse).padStart(10)}`,
    );
  }
}

// class_roles (다): per-class herd baseline = best hits/pulse among the bots that do not herd (escape, randuse),
// target = +20% like herd_and_burst (the margin's source is the brief, design/concepts.json)
const HERD_OFF_POLICIES = ['escape', 'randuse'] as const;
const HERD_MARGIN = 1.2;
const herdBest: Record<string, number | null> = {};
const herdTarget: Record<string, number | null> = {};
for (const cls of CLASSES) {
  const vals = nn(HERD_OFF_POLICIES.map((p) => result[cls][p].summary.hits_per_pulse));
  herdBest[cls] = vals.length ? Math.max(...vals) : null;
  herdTarget[cls] = vals.length ? +(Math.max(...vals) * HERD_MARGIN).toFixed(2) : null;
  console.log(`${cls}: herd baseline (best of ${HERD_OFF_POLICIES.join(', ')}) = ${fmt(herdBest[cls])}; target (+20%, brief) = ${fmt(herdTarget[cls])}`);
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(
  outPath,
  JSON.stringify(
    {
      build: BUILD,
      generated: new Date().toISOString(),
      seeds: `1..${runs}`,
      definitions: MOVE_DEFINITIONS,
      classes: CFG.classes,
      move: CFG.move,
      danger: { hitWindow: CFG.analysis.dangerHitWindow, radius: CFG.analysis.dangerRadius, count: CFG.analysis.dangerCount },
      policies: 'escape = kite + special away when an enemy is within 20px or just hit; randuse = kite + special as soon as ready in a random direction; dive = circle + special into the crowd centre when 5+ enemies are within the crowd radius',
      herd: {
        note: 'class_roles (다): 직업마다 몰아 잡지 않는 봇(escape, randuse) 가운데 고리 한 번당 맞힌 적 수가 가장 높은 값이 기준선이고, 사람 값이 그보다 20% 이상 높아야 한다(값의 출처는 design/concepts.json 브리프)',
        off_policies: HERD_OFF_POLICIES,
        baseline_best_hits_per_pulse: herdBest,
        target_hits_per_pulse: herdTarget,
      },
      result: Object.fromEntries(Object.entries(result).map(([c, ps]) => [c, Object.fromEntries(Object.entries(ps).map(([p, v]) => [p, v.summary]))])),
      runs: Object.fromEntries(Object.entries(result).map(([c, ps]) => [c, Object.fromEntries(Object.entries(ps).map(([p, v]) => [p, v.runs.map(({ gains, ...rest }) => ({ ...rest, gainMedian: median(gains) }))]))])),
    },
    null,
    1,
  ),
);
console.log(`wrote ${outPath}`);
