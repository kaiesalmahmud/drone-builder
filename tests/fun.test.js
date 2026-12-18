// Missions and lesson puzzles stay solvable when parts or physics change.
// Run: node tests/fun.test.js  (re-run tools/mission_refs.mjs if a mission check fails after a data change)
import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild } from '../js/data/components.js';
import { fullAnalysis, metricsOf } from '../js/pipeline.js';
import { MISSIONS, CHALLENGES, AXES, missionStatus, beats, refBuild, registerChallenges, cleanChallenge, currentChallenge } from '../js/data/missions.js';
import { PUZZLES } from '../js/learn/puzzles.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));
const refs = JSON.parse(fs.readFileSync(new URL('../js/data/mission_refs.json', import.meta.url)));
registerChallenges(JSON.parse(fs.readFileSync(new URL('../community/challenges.json', import.meta.url))).challenges);

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ctxOf = (b) => { const r = fullAnalysis(b); return { state: { build: b }, analysis: r.a, checks: r.checks, metrics: metricsOf(r) }; };

// missions and monthly challenges: every brief has reference designs, and each stored "best" design still meets it
ok(CHALLENGES.length >= 3, `${CHALLENGES.length} monthly challenges load`);
for (const m of [...MISSIONS, ...CHALLENGES]) {
  const R = refs.missions[m.id];
  ok(R && R.n >= 1, `${m.id}: ${R?.n ?? 0} reference designs`);
  for (const ax of AXES) {
    const r = R?.best?.[ax.k]; if (!r) continue;
    const b = refBuild(m, r, defaultBuild('quad'));
    const c = ctxOf(b), st = missionStatus(m, c.metrics, c.analysis);
    ok(st.done, `${m.id}: best-${ax.k} reference still meets the brief${st.done ? '' : ` (fails: ${st.req.filter((q) => !q.ok).map((q) => q.label).join(', ')})`}`);
  }
}
ok(beats(AXES[0], 1, [2, 3]) === 1 && beats(AXES[2], 1, [2, 3]) === 0, 'beats() respects lower-is-better and higher-is-better axes');
// challenge file validation: bad entries are dropped, values clamped
ok(cleanChallenge({ month: '2027-03', id: 'x', req: [['endurance', '>=', 10, 'ok'], ['evil', '>=', 1], ['tw', 'eval', 2]], env: { alt_m: 99999 }, payload_g: -5 })?.req.length === 1, 'challenge: unknown metrics and operators are dropped');
ok(cleanChallenge({ month: '2027-03', id: 'x', req: [['endurance', '>=', 10]], env: { alt_m: 99999 } }).env.alt_m === 4500, 'challenge: altitude clamped to the slider range');
ok(cleanChallenge({ month: 'March', id: 'x', req: [['endurance', '>=', 10]] }) === null && cleanChallenge({ month: '2027-03', id: '<b>', req: [['tw', '>=', 1]] }) === null, 'challenge: bad month or id is rejected');
ok(currentChallenge(new Date('2027-01-20'))?.id === 'c2027-01' && currentChallenge(new Date('2027-01-20')).isCurrent, 'challenge: picks this month');
ok(currentChallenge(new Date('2027-06-01'))?.isCurrent === false, 'challenge: falls back to the latest past one');
ok(currentChallenge(new Date('2020-01-01')) === null, 'challenge: none before the first');
{ const m = CHALLENGES.find((c) => c.env?.alt_m), base = defaultBuild('quad'), hi = ctxOf(refBuild(m, refs.missions[m.id].best.endurance, base));
  ok(hi.analysis.rho < 1.0, `challenge env reaches the physics (ρ = ${hi.analysis.rho.toFixed(3)} at ${m.env.alt_m} m)`); }

// puzzles: each starts unsolved, and its intended one-control solution solves it
const SOLVE = { props: (B) => { B.propId = 'KDE-CF155-DP'; B.adapterId = 'KDE-DPA-ML-M4'; }, motors: (B) => { B.motorId = 'KDE4215XF-465'; }, battery: (B) => { B.battery.capacity = 22000; },
  power: (B) => { B.escId = 'KDE-UAS95HVC'; }, balance: (B) => { B.payload.offset[0] = 0; }, redundancy: (B) => { B.hexPattern = 'PPNNPN'; } };
for (const [id, P] of Object.entries(PUZZLES)) {
  const b = P.start();
  ok(!P.test(ctxOf(b)), `puzzle ${id} starts unsolved`);
  if(id==='power') ok(!P.test(ctxOf({...b,escId:'KDE-UAS75HVC'})), 'ESC warning still needs more margin');
  SOLVE[id]?.(b);
  ok(SOLVE[id] && P.test(ctxOf(b)), `puzzle ${id} is solved by changing its one control`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
