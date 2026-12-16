// Drill rules: driven with synthetic flights (a fake sim state moved along a path), plus one real
// FlightSim hover in Loiter to check the hover box is achievable with the autopilot.
// Run: node tests/drills.test.js
import fs from 'node:fs';
import { DrillRun, DRILLS, drillLayout, HOLD_S } from '../js/sim/drills.js';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild } from '../js/data/components.js';
import { fullAnalysis } from '../js/pipeline.js';
import { FlightSim } from '../js/sim/flight.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const fake = (start) => ({ pos: [start[0], 0, start[1]], vel: [0, 0, 0], t: 0, footY: 0, landed: true, crashed: false, mAh: 0, Wh: 0 });
// move the fake drone in a straight line to (x, alt, z) at ~4 m/s, landing if alt is 0
function fly(run, f, to, { v = 4, dt = 0.02, descend = 0.6 } = {}) {
  let r = null;
  for (let k = 0; k < 20000 && !r; k++) {
    const d = [to[0] - f.pos[0], to[1] - f.pos[1], to[2] - f.pos[2]], L = Math.hypot(...d);
    if (L < 0.004) break;
    const step = Math.min(L, v * dt), vy = to[1] < f.pos[1] ? -descend : d[1] / L * v;
    f.vel = [d[0] / L * v, vy, d[2] / L * v];
    f.pos = f.pos.map((p, i) => p + (i === 1 ? Math.max(-descend * dt, d[1] / L * step) : d[i] / L * step));
    f.landed = f.pos[1] < 0.02; f.t += dt; f.mAh += 0.5; r = run.update(f, dt);
  }
  return r;
}
const hold = (run, f, s, dt = 0.02) => { let r = null; for (let t = 0; t < s && !r; t += dt) { f.t += dt; f.vel = [0, 0, 0]; r = run.update(f, dt); } return r; };

ok(DRILLS.length === 4 && DRILLS.every((d) => drillLayout(d.id, 1)), 'four drills, each with a layout');
ok(drillLayout('circuit', 3).points[0].r > drillLayout('circuit', 0.8).points[0].r, 'gates grow for bigger drones');

{ // hover: must hold continuously; leaving resets the clock
  const run = new DrillRun('hover', 1), f = fake(run.L.start);
  fly(run, f, [0, 3, 0]); ok(run.t0 !== null, 'hover: timer starts at take-off');
  hold(run, f, 4); f.pos[1] = 5; run.update(f, 0.02); ok(run.hold === 0 && /Left the box/.test(run.note), 'hover: leaving the box resets the hold');
  f.pos[1] = 3; ok(hold(run, f, HOLD_S + 0.5) === 'done' && run.done, 'hover: 8 s inside completes');
  ok(run.result.mAh > 0 && run.result.time > HOLD_S, 'hover: result has time and battery used');
}
{ // circuit: gates in order, then a landing on the pad
  const run = new DrillRun('circuit', 1), f = fake(run.L.start);
  fly(run, f, [0, 3, 0]);
  fly(run, f, [18, 3, 0]); ok(run.i === 0, 'circuit: gate 2 first does not count');
  for (const P of run.L.points) fly(run, f, P.p);
  ok(run.i === 4 && !run.done, 'circuit: all gates, not done until landed');
  fly(run, f, [0, 3, 6]); fly(run, f, [0, 0, 6]); ok(!run.done && /Touched down/.test(run.note), 'circuit: landing off the pad does not finish');
  fly(run, f, [0, 3, 6]); fly(run, f, [0, 3, 0]); ok(fly(run, f, [0, 0, 0]) === 'done', 'circuit: landing on the pad finishes');
}
{ // figure eight: nine markers in order
  const run = new DrillRun('eight', 1), f = fake(run.L.start); let r = null;
  fly(run, f, [0, 3, -2]); for (const P of run.L.points) r = fly(run, f, P.p) || r;
  ok(r === 'done' && run.i === 9, 'eight: all markers in order completes');
}
{ // precision landing: too hard does not count, gentle on the ring does
  const run = new DrillRun('land', 1), f = fake(run.L.start);
  ok(run.startPos[2] === 22, 'land: starts 22 m out');
  fly(run, f, [0, 3, 22]); fly(run, f, [0, 3, 0]); fly(run, f, [0, 0, 0], { descend: 2.0 });
  ok(!run.done && /too hard/.test(run.note), 'land: a 2 m/s touchdown is too hard');
  fly(run, f, [0, 3, 0]); ok(fly(run, f, [0.2, 0, 0.1], { descend: 0.6 }) === 'done' && run.result.vTouch <= 1, 'land: gentle touchdown on the ring finishes');
}
{ // crash ends the attempt; restart clears it
  const run = new DrillRun('circuit', 1), f = fake(run.L.start); fly(run, f, [0, 3, -5]); f.crashed = true; run.update(f, 0.02);
  ok(run.failed === 'crash', 'crash fails the run'); run.restart(); ok(!run.failed && run.i === 0 && run.t0 === null, 'restart clears the run');
}
{ // real sim: Loiter climb to 3 m and hold completes the hover box with the small quad
  const { a } = fullAnalysis(defaultBuild('small'), { discharge: false });
  const f = new FlightSim(a); f.gains(1); const run = new DrillRun('hover', 1.2); f.reset(run.startPos); f.arm(true);
  let r = null; const dt = 0.02;
  for (let t = 0; t < 30 && !r; t += dt) { const alt = f.pos[1] + f.footY; f.step(dt, { thr: alt < 3 ? 0.85 : 0.5, roll: 0, pitch: 0, yaw: 0, mode: 'loiter' }, {}); r = run.update(f, dt); }
  ok(r === 'done', `real sim: hover box done in ${run.time.toFixed(1)} s using ${run.result?.mAh.toFixed(0)} mAh`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
