import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild } from '../js/data/components.js';
import { analyze } from '../js/physics/analysis.js';
import { FlightSim } from '../js/sim/flight.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
function run(key, fn) {
  const a = analyze(defaultBuild(key), { dischargeCurve: false });
  const s = new FlightSim(a); return fn(s, a);
}
const st = (s) => { const e = s.euler(); return `pos ${s.pos.map(x=>x.toFixed(2)).join(',')} vel ${s.vel.map(x=>x.toFixed(2)).join(',')} r/p/y ${[e.roll,e.pitch,e.yaw].map(x=>(x*57.3).toFixed(1)).join('/')} V ${s.V.toFixed(1)} I ${s.I.toFixed(0)}`; };
for (const key of ['quad', 'small', 'octo', 'heavy', 'hex']) run(key, (s, a) => {
  console.log(`\n== ${key} tauM ${s.tauM.toFixed(3)} gains rate ${s.K.rate.toFixed(1)}`);
  s.arm(true);
  const inp = { thr: 1.0, roll: 0, pitch: 0, yaw: 0, mode: 'althold' };
  s.advance(3, inp);                      // climb 3 s
  inp.thr = 0.5; s.advance(5, inp);       // hold
  const alt = s.pos[1]; console.log('  after climb+hold', st(s));
  ok(!s.crashed && alt > 3 && Math.abs(s.vel[1]) < 0.3, `${key} althold climb & hold (alt ${alt.toFixed(2)})`);
  s.advance(5, inp); ok(Math.abs(s.pos[1] - alt) < 0.5, `${key} altitude stable over 5 s (drift ${(s.pos[1]-alt).toFixed(2)})`);
  inp.mode = 'loiter'; inp.pitch = 1; s.advance(4, inp); const vF = -s.vel[2];
  console.log('  fwd flight', st(s)); ok(vF > 4, `${key} loiter forward speed ${vF.toFixed(1)} m/s`);
  inp.pitch = 0; s.advance(10, inp); console.log('  braked', st(s)); ok(Math.hypot(s.vel[0], s.vel[2]) < 0.6, `${key} loiter brakes to stop`);
  inp.yaw = 1; s.advance(1, inp); inp.yaw = 0; s.advance(3, inp); const e = s.euler();
  ok(e.yaw < -0.4 && e.yaw > -2.5 && Math.abs(s.w[1]) < 0.3, `${key} yaw right turned ${(e.yaw*57.3).toFixed(0)}° and holds`);
  inp.mode = 'loiter'; s.failMotor(0); s.advance(6, inp); const e2 = s.euler();
  console.log('  after motor 1 fail', st(s), 'crashed', s.crashed, 'yawrate', s.w[1].toFixed(2));
  if (key === 'octo' || key === 'heavy') ok(!s.crashed && Math.abs(e2.roll) < 0.35 && Math.abs(e2.pitch) < 0.35, `${key} X8 survives motor 1 failure`);
  if (key === 'hex') ok(!s.crashed && s.pos[1] > 3, `hex PNPNPN survives motor loss by sacrificing yaw (yaw rate ${s.w[1].toFixed(1)} rad/s)`);
  if (key === 'quad' || key === 'small') ok(s.crashed || s.pos[1] < 1, `${key} quad cannot survive motor loss (expected)`);
  inp.thr = 0.0; s.failed.fill(false); s.advance(20, inp); console.log('  descended', st(s), 'landed', s.landed, 'crashed', s.crashed);
});
run('quad', (s) => {
  const hold = { thr: 0.5, roll: 0, pitch: 0, yaw: 0, mode: 'althold' };
  s._step(hold, { wind_ms: 5, windDir: 270 }); ok(s.wind[0] > 4, 'wind from 270 degrees (west) blows towards the east');
  s._step(hold, { wind_ms: 5, windDir: 0 }); ok(s.wind[2] > 4, 'wind from 0 degrees (north) blows towards the south');
  const low = () => { s.arm(true); s.advance(0.1, hold); return s.events.filter((e) => e.e === 'BATTERY LOW').length; };
  Object.defineProperty(s.pack, 'vCut', { value: 1e3 }); // any voltage counts as low
  const first = low(); s.reset(); const second = low();
  ok(first === 1 && second === 1, 'the low battery warning works again after a reset');
});
process.exit(fails ? 1 : 0);
