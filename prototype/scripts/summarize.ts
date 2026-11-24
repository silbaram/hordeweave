/**
 * Summarise downloaded play logs (one run or the full array from the title screen's L key).
 * Usage: npm run summarize -- path/to/hordeweave-runs-*.json [more.json ...]
 * Prints per-run metrics, per-setting medians and answer counts, and compares with reports/baseline.json.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, DEFINITIONS, fmt, median, RunMetrics } from '../src/metrics';
import type { RunLog } from '../src/sim';

const files = process.argv.slice(2);
if (!files.length) {
  console.error('usage: npm run summarize -- <run-log.json> [...]');
  process.exit(1);
}
const logs: RunLog[] = [];
const seen = new Set<string>();
for (const f of files) {
  const data = JSON.parse(readFileSync(f, 'utf8'));
  const list: RunLog[] = Array.isArray(data) ? data : [data];
  for (const l of list) {
    const key = `${l.startedAt}|${l.seed}|${l.setting}`;
    if (l.format !== 'hordeweave-run' || seen.has(key)) continue;
    seen.add(key);
    logs.push(l);
  }
}
const human = logs.filter((l) => l.policy === 'human').sort((a, b) => a.startedAt.localeCompare(b.startedAt));
const ms = human.map(analyze);

console.log('정의:');
for (const [k, v] of Object.entries(DEFINITIONS)) console.log(`  ${k}: ${v}`);
console.log('\n#  setting   seed result dur    lv kills hits/pulse glow-ratio gem-lat moves escape answers / deviation');
ms.forEach((m, i) => {
  const ans = m.answers ? Object.values(m.answers).join(',') : '-';
  console.log(
    `${String(i + 1).padStart(2)} ${m.setting.padEnd(9)} ${String(m.seed).padStart(4)} ${String(m.result).padEnd(6)} ${fmt(m.duration, 0).padStart(4)} ${String(m.level).padStart(3)} ${String(m.kills).padStart(5)} ${fmt(m.hitsPerPulse).padStart(10)} ${fmt(m.glowHitRatio).padStart(10)} ${fmt(m.gemLatency).padStart(7)} ${String(m.moves).padStart(5)} ${fmt(m.escapeShare).padStart(6)} ${ans}${m.deviation ? ' / ' + m.deviation : ''}`,
  );
});

const nn = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
const bySetting: Record<string, RunMetrics[]> = {};
for (const m of ms) (bySetting[m.setting] ??= []).push(m);
console.log('\nsetting   runs hits/pulse gem-lat escape-share(all moves)');
for (const [s, rs] of Object.entries(bySetting)) {
  const counted = rs.filter((r) => r.result !== 'quit');
  const totalMoves = counted.reduce((a, r) => a + r.moves, 0);
  const totalEsc = counted.reduce((a, r) => a + (r.escapeShare ?? 0) * r.moves, 0);
  console.log(
    `${s.padEnd(9)} ${String(counted.length).padStart(4)} ${fmt(median(nn(counted.map((r) => r.hitsPerPulse)))).padStart(10)} ${fmt(median(nn(counted.map((r) => r.gemLatency)))).padStart(7)} ${totalMoves ? fmt(totalEsc / totalMoves) : '-'}`,
  );
}

const counts: Record<string, Record<string, number>> = {};
for (const m of ms) for (const [q, a] of Object.entries(m.answers ?? {})) ((counts[q] ??= {})[a] = (counts[q][a] ?? 0) + 1);
console.log('\nanswers:', JSON.stringify(counts));

const here = dirname(fileURLToPath(import.meta.url));
const basePath = resolve(here, '../../reports/baseline.json');
if (existsSync(basePath)) {
  const base = JSON.parse(readFileSync(basePath, 'utf8'));
  console.log(`\nbaseline (${base.build}): best bot hits/pulse = ${fmt(base.baseline_best_hits_per_pulse)}, herd target = ${fmt(base.herd_target_hits_per_pulse)}; kite glow-ratio = ${fmt(base.policies?.kite?.glow_hit_ratio)}`);
}
