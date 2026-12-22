// The step-by-step build guide (Build tab): safe order, every check accounted for, ArduPilot motor
// layouts, a complete kit, escaped text from untrusted designs.  Run: node tests/assemble.test.js
import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild, PRESETS } from '../js/data/components.js';
import { fullAnalysis } from '../js/pipeline.js';
import { buildGuide, motorRows, placeOf, SRC, BUILD_ACTION, stepForCheck } from '../js/assemble.js';
import { arduParams } from '../js/export.js';
import { wiringPlan } from '../js/wiring.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const known = new Set(Object.values(SRC).map(([, u]) => u));
const allIds = new Set();

const builds = Object.fromEntries(Object.keys(PRESETS).map(k => [k, defaultBuild(k)]));
builds.smallPM07 = {...defaultBuild('small'), pdb:'pm07'};
for (const [k, build] of Object.entries(builds)) {
  const res = fullAnalysis(build);
  const g = buildGuide(res.a, res.checks, res.printed);
  const ids = g.steps.map((s) => s.id);
  ids.forEach((i) => allIds.add(i));
  const at = (id) => ids.indexOf(id);
  ok(new Set(ids).size === ids.length && g.steps.every((s) => s.title && s.do.length), `${k}: ${ids.length} steps, unique ids, each with instructions`);
  ok(at('prep-safety') === 0 && at('sw-firmware') < at('sw-params') && at('sw-params') < at('bench-smoke') && at('bench-smoke') < at('bench-motors')
    && at('bench-motors') < at('flight-props') && at('flight-props') < at('flight-first'), `${k}: safe order (safety → firmware → settings → first power-up → motor test → props → first flight)`);
  const flagged = res.checks.filter((c) => c.level === 'warn' || c.level === 'fail');
  const placed = g.steps.flatMap((s) => s.checks.map((c) => c.id + c.title));
  ok(flagged.every((c) => placed.filter((x) => x === c.id + c.title).length === 1), `${k}: each of ${flagged.length} warnings/failures appears on exactly one step`);
  ok(g.blocked.length === res.checks.filter((c) => c.level === 'fail').length, `${k}: ${g.blocked.length} blocking problems listed before building`);
  ok(g.steps.every((s) => s.src.every(([, u]) => known.has(u))), `${k}: every "based on" link is one of the checked sources`);
  ok(['transmitter', 'charger', 'smoke stopper', 'multimeter'].every((w) => g.kit.some((i) => i.name.toLowerCase().includes(w))), `${k}: the kit lists a transmitter, charger, smoke stopper and multimeter`);
  const p = arduParams(res.a);
  ok(/^BATT_AMP_PERVLT\s/m.test(p) && !/BATT_AMP_PERVOLT/.test(p), `${k}: the current sensor setting has the name ArduPilot uses`);
  ok(/^BATT_FS_LOW_ACT\s+[12]\b/m.test(p) && /^BATT_FS_CRT_ACT\s+1\b/m.test(p) && /^FS_THR_ENABLE\s+[13]\b/m.test(p), `${k}: the settings file sets the battery and radio failsafe actions`);
  const steps = wiringPlan(res.a).steps, smoke = steps.findIndex((s) => /smoke-stopper/.test(s)), test = steps.findIndex((s) => /Motor test/.test(s)), usb = steps.findIndex((s) => /Over USB/.test(s));
  ok(usb >= 0 && usb < smoke && smoke < test, `${k}: wiring sheet order of work: USB setup, then first battery power-up, then motor test`);
}

// A PM07 build's XT60 caution becomes a build step, with the connector in the kit
{
  const res = fullAnalysis(builds.smallPM07), g = buildGuide(res.a, res.checks, res.printed);
  const st = g.steps.find((s) => s.id === 'power-connector');
  ok(st && st.checks.some((c) => c.id === 'xt60') && /XT90/.test(st.title), 'small quad: "Fit a stronger battery connector (XT90)" step carries the XT60 check');
  ok(g.kit.some((i) => /XT90 connector pair/.test(i.name)), 'small quad: the replacement connectors are on the shopping list');
}

// motor positions and motor-test order follow ArduPilot's layouts
{
  const quad = motorRows(fullAnalysis(defaultBuild('small')).a);
  const by = Object.fromEntries(quad.rows.map((r) => [r.n, r]));
  ok(by[1].place === 'front right' && by[1].spin === 'CCW' && by[2].place === 'back left' && by[3].place === 'front left' && by[3].spin === 'CW' && by[4].place === 'back right', 'Quad X: 1 front-right CCW, 2 back-left, 3 front-left CW, 4 back-right');
  ok([1, 4, 2, 3].map((n) => by[n].test).join('') === 'ABCD', 'Quad X motor test runs clockwise from front right: 1, 4, 2, 3');
  const hex = motorRows(fullAnalysis(defaultBuild('hex')).a), hb = Object.fromEntries(hex.rows.map((r) => [r.n, r]));
  ok(hb[5].test === 'A' && hb[1].place === 'right' && hb[1].spin === 'CW', 'Hexa X: motor 5 (front right) is tested first; motor 1 is on the right, CW');
  const x8 = motorRows(fullAnalysis(defaultBuild('octo')).a);
  ok(x8.coax && x8.rows.every((r) => !r.test) && /upper/.test(x8.rows[0].place) && /lower/.test(x8.rows[4].place), 'X8: upper/lower positions, no guessed test order');
  ok(placeOf(0) === 'front' && placeOf(180) === 'back' && placeOf(-90) === 'left' && placeOf(300) === 'front left', 'positions in words from angles');
}

// every check that asks for a physical change points at a real step
ok([...BUILD_ACTION].every((id) => allIds.has(stepForCheck(id))), 'every "needs a change when you build" check links to an existing step');

// text from a design is escaped (designs can come from untrusted share links)
{
  const b = defaultBuild('small'); b.frameId = 'custom'; b.customFrame.name = '<img src=x onerror=alert(1)>';
  const res = fullAnalysis(b), g = buildGuide(res.a, res.checks, res.printed);
  const html = g.steps.map((s) => s.title + s.do.join('')).join('');
  ok(!/<img/i.test(html) && /&lt;img/.test(html), 'a hostile frame name is escaped in the guide');
}

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
