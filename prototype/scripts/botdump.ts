/**
 * Same-seed check: dumps every bot policy x class x seed run log without the fields that are
 * expected to differ between builds (build, startedAt), so two builds can be compared.
 * Usage: npm run botdump -- <out.json> [seeds=5]         (write)
 *        npm run botdump -- --compare <a.json> <b.json>  (print differences, exit 1 if any)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ALL_POLICIES, MOVE_POLICIES, PolicyName, runBot } from '../src/bots';
import { BUILD, CFG } from '../src/config';
import { CLASSES, RunLog } from '../src/sim';

type Dump = { build: string; seeds: number; runs: Record<string, Omit<RunLog, 'build' | 'startedAt'>> };

if (process.argv[2] === '--compare') {
  const a = JSON.parse(readFileSync(process.argv[3], 'utf8')) as Dump;
  const b = JSON.parse(readFileSync(process.argv[4], 'utf8')) as Dump;
  const keys = [...new Set([...Object.keys(a.runs), ...Object.keys(b.runs)])].sort();
  let diff = 0;
  for (const k of keys) {
    const x = JSON.stringify(a.runs[k] ?? null);
    const y = JSON.stringify(b.runs[k] ?? null);
    if (x !== y) {
      diff++;
      console.log(`differs: ${k}`);
    }
  }
  console.log(`${a.build} vs ${b.build}: ${keys.length} runs compared, ${diff} differ`);
  process.exit(diff ? 1 : 0);
}

const out = process.argv[2];
const seeds = Number(process.argv[3] ?? 5);
if (!out) throw new Error('usage: npm run botdump -- <out.json> [seeds]');
const policies: PolicyName[] = [...ALL_POLICIES, ...MOVE_POLICIES];
const runs: Dump['runs'] = {};
for (const cls of [null, ...CLASSES]) {
  for (const policy of policies) {
    for (let seed = 1; seed <= seeds; seed++) {
      const setting = cls ? CFG.classes[cls].move : 'none';
      const { build: _b, startedAt: _s, ...rest } = runBot(seed, setting, policy, 1 / 60, cls);
      runs[`${cls ?? 'noclass'}/${policy}/s${seed}`] = rest;
    }
  }
}
writeFileSync(out, JSON.stringify({ build: BUILD, seeds, runs } satisfies Dump));
console.log(`build ${BUILD}: wrote ${Object.keys(runs).length} bot runs to ${out}`);
