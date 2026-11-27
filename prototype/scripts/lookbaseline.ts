/**
 * proto-0.4 bot baseline for readable_burst (flat vs HD-2D look).
 * Bots do not see the screen, so a bot's run is the same in both looks (the look never enters the rules;
 * npm run botdump -- --compare shows the rules did not change). What the bots check is whether the two
 * metrics move when reading fails: each miss bot is compared with the bot it copies.
 *   (가) hits per minute:  latekite (sees enemies analysis.missLateSeconds late) / kite
 *   (나) hits per pulse:   misreadcircle (reads the ring radius x analysis.missRadiusScale) / circle
 * Class fixed to the warrior, as in the human test. Usage: npm run lookbaseline -- [runs=20]
 * Writes ../reports/look_baseline.json with the definitions and prints a table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MISS_PAIRS, PolicyName, runBot } from '../src/bots';
import { BUILD, CFG } from '../src/config';
import { analyzeLook, fmt, LOOK_DEFINITIONS, LookMetrics, median } from '../src/metrics';

const runs = Number(process.argv[2] ?? 20);
const here = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(here, '../../reports/look_baseline.json');
const nn = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
const cls = 'warrior' as const;

const per: Record<string, { summary: Record<string, number | null>; runs: LookMetrics[] }> = {};
console.log(`build ${BUILD}, class ${cls}, seeds 1..${runs}`);
console.log('policy          clear  dur(med)  window-runs  hits/min(med)  hits/pulse(med of med)');
for (const pair of MISS_PAIRS) {
  for (const policy of [pair.base, pair.miss] as PolicyName[]) {
    const ms: LookMetrics[] = [];
    for (let seed = 1; seed <= runs; seed++) ms.push(analyzeLook(runBot(seed, CFG.classes[cls].move, policy, 1 / 60, cls)));
    const summary = {
      runs: ms.length,
      cleared: ms.filter((m) => m.result === 'clear').length,
      median_duration: median(ms.map((m) => m.duration)),
      window_runs: ms.filter((m) => m.hitsPerMinute !== null).length,
      hits_per_minute: median(nn(ms.map((m) => m.hitsPerMinute))),
      hits_per_pulse: median(nn(ms.map((m) => m.hitsPerPulse))),
    };
    per[policy] = { summary, runs: ms };
    console.log(
      `${policy.padEnd(15)} ${String(summary.cleared).padStart(2)}/${runs}  ${fmt(summary.median_duration, 0).padStart(8)}  ${String(summary.window_runs).padStart(11)}  ${fmt(summary.hits_per_minute).padStart(13)}  ${fmt(summary.hits_per_pulse).padStart(22)}`,
    );
  }
}

const ratio = (a: number | null, b: number | null) => (a === null || b === null || b === 0 ? null : a / b);
const lateRatio = ratio(per.latekite.summary.hits_per_minute, per.kite.summary.hits_per_minute);
const misreadRatio = ratio(per.misreadcircle.summary.hits_per_pulse, per.circle.summary.hits_per_pulse);
console.log(`(가) latekite / kite hits per minute = ${fmt(lateRatio)}  (the brief's signal: HD-2D / flat >= its threshold)`);
console.log(`(나) misreadcircle / circle hits per pulse = ${fmt(misreadRatio)}  (the brief's signal: HD-2D / flat <= its threshold)`);

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(
  outPath,
  JSON.stringify(
    {
      build: BUILD,
      generated: new Date().toISOString(),
      class: cls,
      seeds: `1..${runs}`,
      definitions: LOOK_DEFINITIONS,
      window: [CFG.analysis.windowStart, CFG.analysis.windowEnd],
      miss: {
        late_seconds: CFG.analysis.missLateSeconds,
        radius_scale: CFG.analysis.missRadiusScale,
        note: 'latekite = kite가 적을 late_seconds초 늦게 본다(그 사이 나온 적은 안 보임). misreadcircle = circle이 고리 반경을 radius_scale배로 읽고 그 거리에서 돈다. 값의 출처는 design/concepts.json 브리프(readable_burst test)',
      },
      looks: '봇은 화면을 보지 않아 두 그림에서 같은 시드의 판이 같다(그림 설정은 규칙에 들어가지 않는다). 규칙이 바뀌지 않았는지는 npm run botdump -- --compare로 본다',
      ratios: { late_over_kite_hits_per_minute: lateRatio, misread_over_circle_hits_per_pulse: misreadRatio },
      result: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.summary])),
      runs: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, v.runs])),
    },
    null,
    1,
  ),
);
console.log(`wrote ${outPath}`);
