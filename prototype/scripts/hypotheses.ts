/**
 * Computes the brief's hypothesis metrics (design/concepts.json, concept hordeweave) from human run logs.
 * Runs are ordered by start time; the n-th run belongs to the brief's play order:
 *   herd_and_burst      = every no-move run (5)
 *   readable_burst      = the first 10 runs (all settings)
 *   move_reshapes_route = the first 12 runs (4 blocks x none/jump/teleport)
 * Usage: npm run hypotheses -- <run-log.json | folder> [...]
 * The bot baseline is recomputed with the same rules (seeds 1..20, setting none).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE_POLICIES, runBot } from '../src/bots';
import { BUILD, CFG } from '../src/config';
import { analyze, analyzeMoves, DEFINITIONS, fmt, median, MOVE_DEFINITIONS, RunMetrics } from '../src/metrics';
import type { RunLog } from '../src/sim';

const files: string[] = [];
for (const a of process.argv.slice(2)) {
  if (statSync(a).isDirectory()) for (const f of readdirSync(a)) f.endsWith('.json') && files.push(join(a, f));
  else files.push(a);
}
const seen = new Set<string>();
const logs: RunLog[] = [];
for (const f of files) {
  const data = JSON.parse(readFileSync(f, 'utf8'));
  for (const l of (Array.isArray(data) ? data : [data]) as RunLog[]) {
    const key = `${l.startedAt}|${l.seed}`;
    if (l.format !== 'hordeweave-run' || l.policy !== 'human' || seen.has(key)) continue;
    seen.add(key);
    logs.push(l);
  }
}
logs.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
const runs = logs.map((l, i) => ({ n: i + 1, log: l, m: analyze(l) }));
/** proto-0.1 runs: the first test (herd_and_burst, readable_burst, move_reshapes_route before the retest) */
const v1 = runs.filter((r) => r.log.build === "proto-0.1");
const nn = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
const pct = (a: number | null, b: number | null) => (a === null || b === null || b === 0 ? null : ((a - b) / b) * 100);
const count = (rs: typeof runs, q: string, a: string) => rs.filter((r) => r.log.answers?.[q] === a).length;

console.log(`# Hordeweave hypothesis metrics`);
console.log(`script build ${BUILD}; log builds ${[...new Set(logs.map((l) => l.build))].join(", ")}; human runs ${runs.length}; files ${files.length}`);
console.log(`window ${CFG.analysis.windowStart}-${CFG.analysis.windowEnd}s; glow window ${CFG.analysis.glowWindow}s; min hits for ratio ${CFG.analysis.minHitsForRatio}`);
console.log('\n## Definitions');
for (const [k, v] of Object.entries(DEFINITIONS)) console.log(`- ${k}: ${v}`);
console.log(`- 설정별 값: 그 설정 판들의 판별 값(위 정의)의 중앙값`);

console.log('\n## Runs (play order)');
console.log('n  setting   seed result dur  lv kills hits/pulse rangeUp glowRatio hits gemLat moves escape | answers');
for (const r of runs) {
  const m = r.m;
  const ans = r.log.answers ? `${r.log.answers.herd_moment}/${r.log.answers.range_readable}/${r.log.answers.saw_attacker}` : '-';
  console.log(
    `${String(r.n).padStart(2)} ${m.setting.padEnd(9)} ${String(m.seed).padStart(4)} ${String(m.result).padEnd(6)} ${fmt(m.duration, 0).padStart(4)} ${String(m.level).padStart(3)} ${String(m.kills).padStart(5)} ${fmt(m.hitsPerPulse).padStart(10)} ${String(m.rangeUpgrades).padStart(7)} ${fmt(m.glowHitRatio).padStart(9)} ${String(m.totalHits).padStart(4)} ${fmt(m.gemLatency).padStart(6)} ${String(m.moves).padStart(5)} ${fmt(m.escapeShare).padStart(6)} | ${ans}${r.log.deviation ? ' / ' + r.log.deviation : ''}`,
  );
}

// ---- bot baseline (same rules as npm run baseline)
const bots: Record<string, RunMetrics[]> = {};
for (const p of BASELINE_POLICIES) bots[p] = Array.from({ length: 20 }, (_, i) => analyze(runBot(i + 1, 'none', p)));
const botHits = Object.fromEntries(BASELINE_POLICIES.map((p) => [p, median(nn(bots[p].map((m) => m.hitsPerPulse)))]));
const botBest = Math.max(...Object.values(botHits).filter((v): v is number => v !== null));

// ---- herd_and_burst
const none = v1.filter((r) => r.m.setting === 'none');
const noneVals = nn(none.map((r) => r.m.hitsPerPulse));
const noneMed = median(noneVals);
console.log('\n## herd_and_burst (no-move runs)');
console.log(`runs: ${none.map((r) => r.n).join(', ')} (${none.length}); runs without window value: ${none.length - noneVals.length}`);
console.log(`per-run hits/pulse: ${none.map((r) => fmt(r.m.hitsPerPulse)).join(', ')}`);
console.log(`human median hits/pulse: ${fmt(noneMed)}`);
console.log(`bot median hits/pulse: ${BASELINE_POLICIES.map((p) => `${p}=${fmt(botHits[p])}`).join(', ')} -> best ${fmt(botBest)}`);
console.log(`human vs best bot: ${fmt(pct(noneMed, botBest), 1)}% (signal if < +20%)`);
console.log(`range upgrades per run, human: ${none.map((r) => r.m.rangeUpgrades).join(', ')}; kite bot median: ${fmt(median(bots.kite.map((m) => m.rangeUpgrades)), 0)}`);
const sameRange = none.filter((r) => r.m.rangeUpgrades === median(bots.kite.map((m) => m.rangeUpgrades)));
console.log(`human runs with the same range-upgrade count as kite median: ${sameRange.map((r) => `#${r.n}=${fmt(r.m.hitsPerPulse)}`).join(', ') || 'none'}`);
console.log(`question herd_moment: 있었다 ${count(none, 'herd_moment', '있었다')}, 없었다 ${count(none, 'herd_moment', '없었다')} of ${none.length}`);

// ---- readable_burst
const first10 = v1.slice(0, 10);
const kiteBySeed = new Map(bots.kite.map((m) => [m.seed, m.glowHitRatio]));
console.log('\n## readable_burst (first 10 runs; all runs shown for reference)');
for (const [label, rs] of [['first 10', first10], [`all ${v1.length}`, v1]] as const) {
  console.log(`${label}: range_readable 몰랐다 ${count(rs, 'range_readable', '몰랐다')}/${rs.length}; saw_attacker 못 봤다 ${count(rs, 'saw_attacker', '못 봤다')}/${rs.length} (안 맞았다 ${count(rs, 'saw_attacker', '안 맞았다')})`);
}
let ratioRuns = 0;
let flagged = 0;
for (const r of first10) {
  const kite = kiteBySeed.get(r.m.seed) ?? null;
  if (r.m.glowHitRatio === null) {
    console.log(`  #${r.n} seed ${r.m.seed}: hits ${r.m.totalHits} (< ${CFG.analysis.minHitsForRatio}, ratio excluded)`);
    continue;
  }
  ratioRuns++;
  const flag = r.m.glowHitRatio >= 1.5 && (kite === null || r.m.glowHitRatio > kite);
  if (flag) flagged++;
  console.log(`  #${r.n} seed ${r.m.seed}: glow ratio ${fmt(r.m.glowHitRatio)} vs same-seed kite ${fmt(kite)} -> ${flag ? 'SIGNAL (>=1.5 and above kite)' : 'no signal'}`);
}
console.log(`glow-ratio runs counted: ${ratioRuns}; runs meeting the ratio signal: ${flagged}`);
// pooled ratio over the first 10 runs
{
  let inHits = 0;
  let outHits = 0;
  let inTime = 0;
  let outTime = 0;
  for (const r of first10) {
    const L = r.log;
    const starts = L.pulses.map((p) => p.t);
    let g = 0;
    for (const s of starts) g += Math.min(CFG.analysis.glowWindow, Math.max(0, L.duration - s));
    const hin = L.hits.filter((h) => starts.some((s) => h.t >= s && h.t < s + CFG.analysis.glowWindow)).length;
    inHits += hin;
    outHits += L.hits.length - hin;
    inTime += g;
    outTime += L.duration - g;
  }
  const pooled = outHits ? inHits / inTime / (outHits / outTime) : null;
  console.log(`pooled glow ratio (first 10): ${fmt(pooled)} (hits in glow ${inHits} over ${fmt(inTime, 1)}s, outside ${outHits} over ${fmt(outTime, 1)}s); kite median ${fmt(median(nn(bots.kite.map((m) => m.glowHitRatio))))}`);
}

// ---- move_reshapes_route
const first12 = v1.slice(0, 12);
console.log('\n## move_reshapes_route (first 12 runs)');
const per: Record<string, { hits: number | null; gem: number | null; moves: number; esc: number; runs: number[] }> = {};
for (const s of ['none', 'jump', 'teleport']) {
  const rs = first12.filter((r) => r.m.setting === s);
  const moves = rs.reduce((a, r) => a + r.m.moves, 0);
  const esc = rs.reduce((a, r) => a + Math.round((r.m.escapeShare ?? 0) * r.m.moves), 0);
  per[s] = { hits: median(nn(rs.map((r) => r.m.hitsPerPulse))), gem: median(nn(rs.map((r) => r.m.gemLatency))), moves, esc, runs: rs.map((r) => r.n) };
  console.log(
    `${s.padEnd(9)} runs ${rs.map((r) => r.n).join(',')} | hits/pulse ${fmt(per[s].hits)} (runs: ${rs.map((r) => fmt(r.m.hitsPerPulse)).join(', ')}) | gem latency ${fmt(per[s].gem)} (runs: ${rs.map((r) => fmt(r.m.gemLatency)).join(', ')}) | moves ${moves}, escapes ${esc}${moves ? ` (${fmt((esc / moves) * 100, 1)}%)` : ''}`,
  );
}
for (const s of ['jump', 'teleport']) {
  const dh = pct(per[s].hits, per.none.hits);
  const dg = pct(per[s].gem, per.none.gem);
  const changed = (dh !== null && Math.abs(dh) > 10) || (dg !== null && Math.abs(dg) > 10);
  const escShare = per[s].moves ? per[s].esc / per[s].moves : null;
  console.log(`${s} vs none: hits/pulse ${fmt(dh, 1)}%, gem latency ${fmt(dg, 1)}% -> ${changed ? 'changed >10%' : 'not changed >10%'}; escape share ${escShare === null ? '-' : fmt(escShare * 100, 1) + '%'} (signal if >= 70%)`);
}
{
  const escDist = CFG.analysis.escapeDistanceTiles * CFG.tile;
  for (const s of ['jump', 'teleport']) {
    const ms = first12.filter((r) => r.m.setting === s).flatMap((r) => r.log.moves);
    const hit = ms.filter((m) => m.hitWithin).length;
    const distOnly = ms.filter((m) => !m.hitWithin && m.nearestEnemy <= escDist).length;
    const d = ms.map((m) => m.nearestEnemy);
    console.log(
      `${s} escape breakdown: hit within ${CFG.analysis.escapeHitWindow}s ${hit}, distance-only (<= ${escDist}px, no recent hit) ${distOnly}, not escape ${ms.length - hit - distOnly}; nearest-enemy distance at use: median ${fmt(median(d), 1)}px, <=24px ${d.filter((x) => x <= 24).length}, <=48px ${d.filter((x) => x <= 48).length}, <=64px ${d.filter((x) => x <= 64).length} of ${d.length}`,
    );
  }
}
const allMoves = per.jump.moves + per.teleport.moves;
const allEsc = per.jump.esc + per.teleport.esc;
console.log(`escape share, jump+teleport: ${allMoves ? fmt((allEsc / allMoves) * 100, 1) + '%' : '-'} (${allEsc}/${allMoves})`);

// ---- move_reshapes_route retest (proto-0.2: arrival shockwave)
const v2 = runs.filter((r) => r.log.build === 'proto-0.2' && r.log.result !== 'quit');
if (v2.length) {
  console.log('\n## move_reshapes_route retest (proto-0.2)');
  for (const [k, v] of Object.entries(MOVE_DEFINITIONS)) console.log(`- ${k}: ${v}`);
  console.log(`runs: ${v2.map((r) => `#${r.n} ${r.m.setting}`).join(', ')}`);
  for (const s of ['jump', 'teleport']) {
    const rs = v2.filter((r) => r.m.setting === s);
    const mm = rs.map((r) => analyzeMoves(r.log));
    const moves = mm.reduce((a, m) => a + m.moves, 0);
    const crowdN = mm.reduce((a, m) => a + m.crowdUses, 0);
    const toward = mm.reduce((a, m) => a + m.towardUses, 0);
    const attack = mm.reduce((a, m) => a + m.attackUses, 0);
    const escapeAns = rs.filter((r) => r.log.answers?.move_use === '피하거나 빠져나갈 때').length;
    const ans: Record<string, number> = {};
    for (const r of rs) if (r.log.answers?.move_use) ans[r.log.answers.move_use] = (ans[r.log.answers.move_use] ?? 0) + 1;
    console.log(
      `${s.padEnd(9)} runs ${rs.length} (${rs.map((r) => r.n).join(',')}) | moves ${moves}, with crowd ${crowdN}, toward ${toward} -> toward share ${crowdN ? fmt(toward / crowdN) : '-'} | per-run toward ${mm.map((m) => (m.crowdUses ? fmt(m.towardUses / m.crowdUses) : '-')).join(', ')} | attack share ${moves ? fmt(attack / moves) : '-'} | shock hits/use median ${fmt(median(nn(mm.map((m) => m.shockHitsMedian))))} | move_use ${JSON.stringify(ans)} ('피하거나 빠져나갈 때' ${escapeAns}/${rs.length})`,
    );
  }
}

// ---- class_roles (proto-0.3: warrior jump dive vs mage teleport escape)
const v3 = runs.filter((r) => r.log.build === 'proto-0.3' && r.log.result !== 'quit');
if (v3.length) {
  console.log('\n## class_roles (proto-0.3)');
  for (const [k, v] of Object.entries(MOVE_DEFINITIONS)) console.log(`- ${k}: ${v}`);
  console.log(`- hits_per_pulse: ${DEFINITIONS.hits_per_pulse}; 직업 값은 판별 값의 중앙값`);
  console.log(`runs: ${v3.map((r) => `#${r.n} ${r.log.cls ?? r.m.setting}`).join(', ')}`);
  const classBase = JSON.parse(readFileSync(fileURLToPath(new URL('../../reports/class_baseline.json', import.meta.url)), 'utf8'));
  console.log(`class herd baseline (${classBase.build}, reports/class_baseline.json herd): ${classBase.herd.note}`);
  for (const c of ['warrior', 'mage']) {
    const rs = v3.filter((r) => r.log.cls === c);
    const mm = rs.map((r) => analyzeMoves(r.log));
    const moves = mm.reduce((a, m) => a + m.moves, 0);
    const crowdN = mm.reduce((a, m) => a + m.crowdUses, 0);
    const toward = mm.reduce((a, m) => a + m.towardUses, 0);
    const danger = mm.reduce((a, m) => a + m.dangerUses, 0);
    const ans: Record<string, number> = {};
    for (const r of rs) if (r.log.answers?.move_use) ans[r.log.answers.move_use] = (ans[r.log.answers.move_use] ?? 0) + 1;
    const hp = rs.map((r) => r.m.hitsPerPulse);
    console.log(
      `${c.padEnd(8)} runs ${rs.length} (${rs.map((r) => r.n).join(',')}) results ${rs.map((r) => `${r.m.result}@${fmt(r.m.duration, 0)}`).join(', ')}` +
        ` | moves ${moves}` +
        ` | toward ${toward}/${crowdN} = ${crowdN ? fmt(toward / crowdN) : '-'} (per run ${mm.map((m) => (m.crowdUses ? fmt(m.towardUses / m.crowdUses) : '-')).join(', ')})` +
        ` | danger ${danger}/${moves} = ${moves ? fmt(danger / moves) : '-'} (per run ${mm.map((m) => (m.moves ? fmt(m.dangerUses / m.moves) : '-')).join(', ')})` +
        ` | escape gain median ${fmt(median(mm.flatMap((m) => m.gains)), 1)}px` +
        ` | hits/pulse per run ${hp.map((v) => fmt(v)).join(', ')} -> median ${fmt(median(nn(hp)))} (runs without window value ${hp.filter((v) => v === null).length})` +
        ` vs class baseline ${fmt(classBase.herd.baseline_best_hits_per_pulse[c])} target ${fmt(classBase.herd.target_hits_per_pulse[c])}` +
        ` | move_use ${JSON.stringify(ans)}`,
    );
  }
}
