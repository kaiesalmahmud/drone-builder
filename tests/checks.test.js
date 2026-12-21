// Design-check regression tests. Run: node tests/checks.test.js  (prints PASS/FAIL lines, exit code 1 on failure)
// Expected failures on the example drones are the real-world mistakes they carry (see docs/research/custom-drone-builder-simulator.md):
// legacy M3 prop adapters with current M4 blades, the unsupported 7215 + CF215-DP pairing, and high
// full-throttle currents through the Kore carrier.
import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { avionicsFor, PRESETS, defaultBuild, PROPS, MOTORS } from '../js/data/components.js';
import { fullAnalysis } from '../js/pipeline.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const run = (b) => fullAnalysis(b);
const ids = (r, lvl) => r.checks.filter((c) => c.level === lvl).map((c) => c.id).sort();
const lvl = (r, id) => r.checks.find((c) => c.id === id)?.level;
const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// 1. every check is well formed on every preset (no NaN/undefined leaking into the UI)
for (const k of Object.keys(PRESETS)) {
  const r = run(defaultBuild(k));
  const bad = r.checks.filter((c) => !c.id || !c.cat || !['pass', 'warn', 'fail', 'info'].includes(c.level) || typeof c.title !== 'string' || /NaN|undefined|Infinity/.test(`${c.title} ${c.value} ${c.detail}`));
  ok(bad.length === 0, `${k}: ${r.checks.length} checks well formed${bad.length ? ` (bad: ${bad.map((c) => c.id).join(', ')})` : ''}`);
  const dup = r.checks.map((c) => c.id).filter((id, i, a) => a.indexOf(id) !== i);
  ok(dup.length === 0, `${k}: check ids unique${dup.length ? ` (dupes: ${dup.join(', ')})` : ''}`);
}

// 2. preset verdicts (regression snapshot of the research findings)
const EXPECT_FAIL = { octo: ['adapter', 'pdb'], hex: ['adapter', 'motorI', 'escI', 'pdb'], quad: ['adapter', 'motorI', 'escI'], small: [], heavy: ['pdb'], heavyBad: ['pair', 'adapter', 'pdb'] };
for (const [k, exp] of Object.entries(EXPECT_FAIL)) { const got = ids(run(defaultBuild(k)), 'fail'); ok(sameSet(got, exp), `${k} fails exactly [${exp}] (got [${got}])`); }

// 3. controllability (Du et al.; ArduPilot motor-loss behaviour)
ok(run(defaultBuild('octo')).a.ctrl.survivable === 8, 'coaxial X8 survives any single motor failure (8/8)');
ok(run(defaultBuild('quad')).a.ctrl.survivable === 0, 'quad survives no motor failure');
const hexStd = defaultBuild('hex'), hexFT = defaultBuild('hex'); hexFT.hexPattern = 'PPNNPN';
ok(run(hexStd).a.ctrl.survivable === 0 && run(hexFT).a.ctrl.survivable === 4, 'hexa PNPNPN 0/6 vs PPNNPN 4/6 (Du et al.)');
ok(lvl(run(hexFT), 'w-spin') === 'warn', 'PPNNPN warns that stock ArduPilot needs a custom motor matrix');

// 4. purpose grading moves the targets, not the physics
const small = (purpose) => { const b = defaultBuild('small'); b.mission.purpose = purpose; return run(b); };
const hov = small('general').a.hover.throttleMax;
ok(hov > 0.55 && hov <= 0.65, `small quad hovers at ${(hov * 100).toFixed(0)}% (between sport and general targets)`);
ok(lvl(small('general'), 'hover') === 'pass' && lvl(small('agile'), 'hover') !== 'pass', 'same hover throttle passes for general, not for sport');
ok(lvl(small('mapping'), 'hover') === 'pass', 'mapping accepts a higher hover throttle');
ok(Math.abs(small('agile').a.hover.throttleMax - hov) < 1e-9, 'purpose does not change the physics');

// 5. each failure mode is caught by the check meant to catch it
const quad = () => defaultBuild('quad');
{ const b = quad(); b.payload.mass_g = 20000; const r = run(b); ok(r.a.hover.saturated && lvl(r, 'hover') === 'fail', 'a 20 kg payload saturates hover and fails'); }
{ const b = quad(); b.battery.cells = 12; ok(lvl(run(b), 'volt') === 'fail', '12S on 6S-rated motor/ESC fails the voltage check'); }
{ const b = quad(); const big = Object.values(PROPS).find((p) => p.d > MOTORS[b.motorId].maxPropIn); b.propId = big.id; ok(lvl(run(b), 'propsize') === 'fail', `${big.id} on ${b.motorId} fails the prop-size check`); }
{ const b = quad(); b.adapterId = 'KDE-DPA-ML-M4'; ok(lvl(run(b), 'adapter') === 'pass', 'swapping to the M4 adapter fixes the quad adapter failure'); }
{ const b = quad(); b.usableFrac = 0.95; ok(lvl(run(b), 'dod') === 'fail', '95% depth of discharge fails'); }
{ const b = defaultBuild('small'); b.payload.offset = [200, -120, 0]; const r = run(b); ok(['warn', 'fail'].includes(lvl(r, 'cg')), `a 200 mm payload offset flags the CG (${lvl(r, 'cg')})`); }

// 6. monotonic physics: more payload → heavier, less flight time, higher hover throttle
{ const a0 = run(quad()).a, b = quad(); b.payload.mass_g = 1500; const a1 = run(b).a;
  ok(a1.mp.mass > a0.mp.mass && a1.endurance.time_s < a0.endurance.time_s && a1.hover.throttleMax > a0.hover.throttleMax, 'adding payload raises weight and hover throttle, lowers flight time'); }

{
  const b=defaultBuild('small');
  b.payload.mass_g=300;
  const fit=()=>run(b).checks.find(c=>c.id==='payloadfit');
  ok(!fit() && b.payload.offset[1]===-130,'new payload leaves 10 mm below mount');
  b.payload.offset[1]=-115;
  ok(fit()?.detail.includes('Lower the payload by 5 mm'),'mount interference correction');
  b.payload.offset[1]=-210;
  ok(fit()?.detail.includes('Raise the payload by 5 mm'),'ground contact correction');
  const board=run(b).a.r.pdb;
  ok(board.mass_g===79 && board.size.join()==='88,12,100','Kore mechanical model');
  const module=avionicsFor(b,'cube');
  b.pdb='pm07';
  ok(module.mass_g===33 && module.price===277.83 && avionicsFor(b,'cube').price===400,'module and bundle priced separately');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
