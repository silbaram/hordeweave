/**
 * Bot baseline for the brief's hypotheses: same seeds, policies that do not aim the ring.
 * Usage: npm run baseline -- [runsPerPolicy=20]
 * Writes ../reports/baseline.json (with metric definitions) and prints a table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { ALL_POLICIES, BASELINE_POLICIES, runBot } from '../src/bots';
import { BUILD, CFG } from '../src/config';
import { analyze, DEFINITIONS, fmt, median, RunMetrics } from '../src/metrics';

const runs = Number(process.argv[2] ?? 20);
const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, '../../reports/baseline.json');

const nn = (v: (number | null)[]) => v.filter((x): x is number => x !== null);

const perPolicy: Record<string, { runs: RunMetrics[]; summary: Record<string, number | null> }> = {};
for (const policy of ALL_POLICIES) {
  const rs: RunMetrics[] = [];
  for (let seed = 1; seed <= runs; seed++) rs.push(analyze(runBot(seed, 'none', policy)));
  perPolicy[policy] = {
    runs: rs,
    summary: {
      runs: rs.length,
      cleared: rs.filter((r) => r.result === 'clear').length,
      median_duration: median(rs.map((r) => r.duration)),
      median_level: median(rs.map((r) => r.level)),
      median_kills: median(rs.map((r) => r.kills)),
      runs_with_window: nn(rs.map((r) => r.hitsPerPulse)).length,
      hits_per_pulse: median(nn(rs.map((r) => r.hitsPerPulse))),
      glow_hit_ratio: median(nn(rs.map((r) => r.glowHitRatio))),
      gem_latency: median(nn(rs.map((r) => r.gemLatency))),
    },
  };
}

const baselineBest = Math.max(...BASELINE_POLICIES.map((p) => perPolicy[p].summary.hits_per_pulse ?? -Infinity));
const report = {
  build: BUILD,
  generated: new Date().toISOString(),
  setting: 'none',
  seeds: `1..${runs}`,
  definitions: DEFINITIONS,
  analysis: CFG.analysis,
  baseline_policies: BASELINE_POLICIES,
  herd_threshold_note: 'herd_and_burst: 사람 값이 기준선 봇 최고값보다 20% 이상 높아야 한다(값의 출처는 design/concepts.json 브리프)',
  baseline_best_hits_per_pulse: Number.isFinite(baselineBest) ? baselineBest : null,
  herd_target_hits_per_pulse: Number.isFinite(baselineBest) ? +(baselineBest * 1.2).toFixed(2) : null,
  policies: Object.fromEntries(Object.entries(perPolicy).map(([k, v]) => [k, v.summary])),
  runs: Object.fromEntries(Object.entries(perPolicy).map(([k, v]) => [k, v.runs])),
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(report, null, 1));

console.log(`build ${BUILD}, setting none, seeds 1..${runs}`);
console.log('policy   clear  dur(med)  lv  kills  hits/pulse(60-180s)  glow-ratio  gem-latency');
for (const [name, { summary: s }] of Object.entries(perPolicy)) {
  console.log(
    `${name.padEnd(8)} ${String(s.cleared).padStart(3)}/${s.runs}  ${fmt(s.median_duration, 1).padStart(7)}  ${fmt(s.median_level, 0).padStart(2)}  ${fmt(s.median_kills, 0).padStart(5)}  ${fmt(s.hits_per_pulse).padStart(8)} (n=${s.runs_with_window})      ${fmt(s.glow_hit_ratio).padStart(6)}  ${fmt(s.gem_latency).padStart(8)}`,
  );
}
console.log(`baseline best hits/pulse = ${fmt(baselineBest)}; herd target (+20%, brief) = ${fmt(baselineBest * 1.2)}`);
console.log(`wrote ${outPath}`);
