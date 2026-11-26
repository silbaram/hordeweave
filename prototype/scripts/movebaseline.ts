/**
 * proto-0.2 bot baseline for move_reshapes_route: policies that use the special move
 * to flee (escape), at random (randuse) or into the crowd (dive), for jump and teleport.
 * Usage: npm run movebaseline -- [runsPerPolicy=20]
 * Writes ../reports/move_baseline.json with the metric definitions and prints a table.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOVE_POLICIES, runBot } from '../src/bots';
import { BUILD, CFG } from '../src/config';
import { analyzeMoves, MOVE_DEFINITIONS, MoveMetrics } from '../src/metrics';
import { fmt, median } from '../src/metrics';

const runs = Number(process.argv[2] ?? 20);
const here = dirname(fileURLToPath(import.meta.url));
// proto-0.2's file is the evidence of a confirmed verdict; other builds write their own file
const outPath = resolve(here, (BUILD as string) === 'proto-0.2' ? '../../reports/move_baseline.json' : `../../reports/move_baseline_${BUILD}.json`);
const nn = (v: (number | null)[]) => v.filter((x): x is number => x !== null);

const result: Record<string, Record<string, { summary: Record<string, number | null>; runs: MoveMetrics[] }>> = {};
console.log(`build ${BUILD}, seeds 1..${runs}`);
console.log('setting   policy   clear moves  attack-share shock-hits/use(med) toward-share  hits/pulse');
for (const setting of ['jump', 'teleport'] as const) {
  result[setting] = {};
  for (const policy of MOVE_POLICIES) {
    const ms: MoveMetrics[] = [];
    for (let seed = 1; seed <= runs; seed++) ms.push(analyzeMoves(runBot(seed, setting, policy)));
    const moves = ms.reduce((a, m) => a + m.moves, 0);
    const attack = ms.reduce((a, m) => a + m.attackUses, 0);
    const towardN = ms.reduce((a, m) => a + m.crowdUses, 0);
    const toward = ms.reduce((a, m) => a + m.towardUses, 0);
    const summary = {
      runs: ms.length,
      cleared: ms.filter((m) => m.result === 'clear').length,
      moves,
      attack_share: moves ? attack / moves : null,
      shock_hits_per_use: median(nn(ms.map((m) => m.shockHitsMedian))),
      toward_share: towardN ? toward / towardN : null,
      hits_per_pulse: median(nn(ms.map((m) => m.hitsPerPulse))),
    };
    result[setting][policy] = { summary, runs: ms };
    console.log(
      `${setting.padEnd(9)} ${policy.padEnd(8)} ${String(summary.cleared).padStart(2)}/${runs} ${String(moves).padStart(5)}  ${fmt(summary.attack_share).padStart(12)} ${fmt(summary.shock_hits_per_use).padStart(19)} ${fmt(summary.toward_share).padStart(12)} ${fmt(summary.hits_per_pulse).padStart(11)}`,
    );
  }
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
      shockwave: CFG.move.shockwave,
      policies: 'escape = kite + special away when an enemy is within 20px or just hit; randuse = kite + special as soon as ready in a random direction; dive = circle + special into the crowd centre when 5+ enemies are within the crowd radius',
      result: Object.fromEntries(Object.entries(result).map(([s, ps]) => [s, Object.fromEntries(Object.entries(ps).map(([p, v]) => [p, v.summary]))])),
      runs: result,
    },
    null,
    1,
  ),
);
console.log(`wrote ${outPath}`);
