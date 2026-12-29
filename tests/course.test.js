// The course: starter data, the checks behind each choice, wiring answers and lesson structure. Run: node tests/course.test.js
import fs from 'node:fs';
import { defaultBuild, PRESETS, FRAMES } from '../js/data/components.js';
import { FIX_FOR_CHECK, LESSON_FOR_CHECK } from '../js/links.js';

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// the lesson modules expect a page around them
globalThis.document ||= { createElement: () => ({ style: {} }) };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { loadTables, SETS, BOARDS } = await import('../course/data.js');
loadTables(JSON.parse(read('js/data/kde_tables.json')));
const { evaluate, withFrame, withPart, hasRemoteId, options, JOBS, issues, PLAIN, batterySweep } = await import('../course/model.js');
const { wiring, whyNot } = await import('../course/wires.js');
const { BOARD, SCENES, fits, portsOn } = await import('../course/boards.js');
const { CHAPTERS, LESSONS } = await import('../course/chapters.js');
const { WORDS } = await import('../course/words.js');
const { trainer } = await import('../course/flight.js');
const { teachable } = await import('../course/data.js');
const { fullAnalysis, metricsOf } = await import('../js/pipeline.js');
const { wiringPlan } = await import('../js/wiring.js');
const { buildGuide } = await import('../js/assemble.js');
const { store: saved } = await import('../course/ui.js');

// starter drone against the maker's published figure
const x = evaluate(SETS.x500());
const full = x.a.endurance.time_s / 60 / 0.8; // our figure stops at 20% left, theirs is a full pack
ok(Math.abs(full - 18) / 18 < 0.1, `X500 V2 hovers ${full.toFixed(1)} min on a full pack (Holybro states about 18)`);
ok(x.m.kg > 1.6 && x.m.kg < 2 && x.m.lift > 2.2, `X500 V2 weighs ${x.m.kg.toFixed(2)} kg and lifts ${x.m.lift.toFixed(2)} times that`);

for (const f of Object.keys(SETS)) for (const j of Object.keys(JOBS)) {
  const bad = issues(evaluate(withFrame(f, j)).checks).filter((i) => i.level === 'fail');
  ok(!bad.length, `${f} for “${j}” has no blocking problem${bad.length ? ': ' + bad.map((b) => b.id) : ''}`);
}
// every choice screen offers at least one working answer, and the starting part is one of them
for (const f of Object.keys(SETS)) {
  const b = withFrame(f, 'learn'), now = { prop: b.propId, motor: b.motorId, esc: b.escId, board: b.pdb };
  for (const [k, id] of Object.entries(now)) ok(options(k, b).find((o) => o.id === id)?.why === '', `${f}: the starting ${k} is accepted by its own lesson`);
}
ok(options('prop', withFrame('x500', 'learn')).some((o) => o.why), 'the propeller lesson has wrong answers to learn from');
const sweep = batterySweep(withFrame('x500', 'learn'));
ok(sweep.every((s, i) => !i || s.lift < sweep[i - 1].lift), 'a bigger battery always costs lift');

for (const f of Object.keys(SETS)) for (const pdb of Object.keys(BOARDS)) {
  const { a } = evaluate(withPart(withFrame(f, 'learn'), 'board', pdb)), w = wiring(a);
  for (const side of ['power', 'signal']) {
    const { cables, ports } = w[side], ids = ports.map((p) => p.id);
    ok(cables.every((c) => ids.includes(c.to)) && new Set(cables.map((c) => c.to)).size === cables.length, `${f} on ${pdb}: every ${side} cable has its own socket`);
    ok(cables.every((c) => fits(c.end, ports.find((p) => p.id === c.to).plug)), `${f} on ${pdb}: every ${side} plug fits the socket it is sent to`);
    ok(portsOn(pdb, side).every((q) => ids.includes(q.id)), `${f} on ${pdb}: every drawn ${side} socket is one the lesson knows`);
    ok(cables.every((c) => ids.every((p) => p === c.to || whyNot(c.id, p).length > 10)), `${f} on ${pdb}: every wrong ${side} socket explains itself`);
  }
}
ok(wiring(evaluate(withPart(withFrame('zd550', 'learn'), 'board', 'kore')).a).signal.cables.find((c) => c.id === 'rx').to === 'rc' && /output/.test(whyNot('rx', 'sbus')), 'on Kore the receiver goes to PPM and SBUS is refused as an output');

// the drawings follow the makers' documents
const portAt = (b, id) => BOARD[b].ports.find((q) => q.id === id), { a: onPm02 } = evaluate(withFrame('x500', 'learn')), pm02 = wiring(onPm02);
ok(portAt('cube', 'can2').x < portAt('cube', 'can1').x, 'on the ADS-B carrier CAN2 sits left of CAN1');
const ubec = (f, pdb) => { const b = withPart(withFrame(f, 'learn'), 'board', pdb); return wiringPlan(evaluate({ ...b, avionics: { ...b.avionics, ubec: 1 } }).a).links.find((l) => l.id === 'ubecout').detail; };
ok(/PWM board/.test(ubec('x500', 'pm02')) && !/servo rail/.test(ubec('x500', 'pm02')) && /7 V/.test(ubec('zd550', 'pm07')), 'regulator advice matches the board it plugs into');
const kore = wiringPlan(evaluate(withPart(withFrame('zd550', 'learn'), 'board', 'kore')).a).params, koreValue = (k) => kore.find(([n]) => n === k)[1];
ok(koreValue('BATT_VOLT_PIN') === 14 && koreValue('BATT_CURR_PIN') === 15 && koreValue('BATT_AMP_PERVLT') === 69 && koreValue('BATT_AMP_OFFSET') === 0.38, 'Kore v1.3.1 with a Cube Orange+ uses the maker\'s sensor settings');
ok(portAt('pix', 'main').plug === 'gh10' && pm02.signal.cables.find((c) => c.id === 'esc').to === 'pwm' && pm02.signal.cables.find((c) => c.id === 'pwmc').to === 'main', 'on the Pixhawk 6C the motor signals go through the PWM board');
ok(pm02.power.cables.find((c) => c.id === 'battery').to === 'batt' && pm02.power.cables.find((c) => c.id === 'pmout').to === 'pdbin', 'the PM02 feeds the distribution board');
for (const [pdb, s] of Object.entries(SCENES)) for (const side of ['power', 'signal']) ok(s[side].wide.at.every(([b]) => s[side].tall.at.some(([t]) => t === b)), `${pdb}: the phone shows the same ${side} boards`);

ok(CHAPTERS.length === 7 && new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, `7 chapters, ${LESSONS.length} lessons, unique addresses`);
ok(LESSONS.every((l) => l.title && l.learned && typeof l.Body === 'function'), 'every lesson has a title, an exercise and a summary');
ok(LESSONS.every((l) => (l.src || []).every(([t, u]) => t && u.startsWith('https://'))), 'every source is a secure link');
ok(WORDS.every(([, , id]) => !id || LESSONS.some((l) => l.id === id)), 'glossary links lead to lessons');

// one drone, two views: the lessons and the workbench must agree about it
for (const f of Object.keys(SETS)) {
  const b = SETS[f](), here = evaluate(b), there = fullAnalysis(b);
  ok(teachable(b) && !there.checks.some((c) => c.level === 'fail'), `${f}: no failed check in the workbench either`);
  ok(here.checks.every((c) => { const t = there.checks.find((x) => x.id === c.id && x.title === c.title); return t && t.value === c.value; }), `${f}: both show the same numbers`);
}
{
  const { a, checks } = fullAnalysis(defaultBuild('starter')), plan = wiringPlan(a), text = JSON.stringify(buildGuide(a, checks, null).stages);
  ok(PRESETS.starter && plan.carrier.id === 'pix6c' && plan.links.find((l) => l.id === 'here4').toPort === 'GPS1', 'the starter drone wires to a Pixhawk 6C, GPS on GPS1');
  ok(!/Cube|PM07|Here4|KDE/.test(text), 'its build guide names only its own parts');
  ok(plan.params.some(([k, v]) => k === 'BATT_VOLT_PIN' && v === 8), 'and uses the Pixhawk battery pins');
}
ok(!teachable(defaultBuild('octo')) && !teachable(defaultBuild('small')) && !teachable(null), 'designs outside the lessons stay in the workbench');
ok(saved.get().build.frameId === 'x500', 'a new learner starts with the starter drone');

// the practice flight can be flown on every frame: up, hold, along, down
for (const f of Object.keys(SETS)) {
  const s = trainer(evaluate(withFrame(f, 'learn')).a), go = (sec, o) => s.advance(sec, { thr: 0.5, roll: 0, pitch: 0, yaw: 0, mode: 'loiter', ...o }), h = () => s.pos[1] + s.footY;
  s.arm(true); go(3, { thr: 1 }); const up = h(); go(4, {}); const held = Math.abs(h() - up); go(3, { pitch: 0.8 }); const along = -s.pos[2]; go(3, {}); go(8, { thr: 0 });
  ok(up > 2 && held < 0.5 && along > 4 && s.landed && !s.crashed, `${f}: climbs to ${up.toFixed(1)} m, holds, moves ${along.toFixed(0)} m and lands`);
}
// no dead ends: every choice the lessons allow leads to a design with nothing left to fix
{
  let designs = 0; const bad = [];
  const walk = (b, kinds, path) => {
    if (!kinds.length) { designs++; const f = evaluate(b).checks.filter((c) => c.level === 'fail'); if (f.length) bad.push(`${path.join('/')}: ${f.map((c) => c.id)}`); return; }
    const open = options(kinds[0], b).filter((o) => !o.why);
    if (!open.length && kinds[0] !== 'motor') bad.push(`${path.join('/')}: no ${kinds[0]} to choose`); // the motor page explains this case and links back
    for (const o of open) walk(o.build, kinds.slice(1), [...path, o.id]);
  };
  for (const j of Object.keys(JOBS)) for (const f of Object.keys(SETS)) walk(withFrame(f, j), ['prop', 'motor', 'esc', 'board'], [j, f]);
  ok(designs > 100 && !bad.length, `all ${designs} designs the lessons allow pass every check ${bad.slice(0, 3).join('; ')}`);
}
{
  const off = withFrame('x500', 'learn'); off.avionics.ruko = 0; off.avionics.cubeid = 0;
  ok(!hasRemoteId(withPart(off, 'board', 'kore')) && hasRemoteId(withPart(withFrame('x500', 'learn'), 'board', 'kore')), 'changing the board keeps the Remote ID choice');
}
for (const f of Object.keys(SETS)) {
  const b = withFrame(f, 'learn'), e = evaluate(b), w = metricsOf(fullAnalysis(b));
  ok(e.m.cost === w.cost && Math.abs(e.m.minutes - w.endurance) < 0.01, `${f}: same price and flight time in the lessons and the workbench`);
}
// the shared drone
store['ldb.build.v1'] = JSON.stringify(defaultBuild('octo'));
saved.set({ build: SETS.zd550() });
ok(JSON.parse(store['ldb.build.v1']).frameId === 'zd550' && JSON.parse(store['ldb.build.mine']).frameId === 'd130x8', 'changing the drone in a lesson updates the workbench and sets an untaught design aside');
ok(!saved.aside(), 'a design the lessons set aside themselves raises no notice in the lessons');

// an example or shared link opened in the workbench: the lessons say so and give the learner's own drone back
{
  const mine = { ...SETS.zd550(), name: 'Mine' }, visit = { ...SETS.tarotx4(), name: 'Visit' };
  const open = async (own, shown) => { // what the workbench leaves in storage, read by a freshly loaded lessons page
    store['ldb.build.mine'] = JSON.stringify(own); store['ldb.build.v1'] = JSON.stringify(shown);
    store['ldb.course.v1'] = JSON.stringify({ done: ['lift'], job: 'learn', synced: true, build: SETS.x500() });
    return (await import('../course/ui.js?' + Math.random())).store;
  };
  let s = await open(mine, visit);
  ok(s.get().build.name === 'Visit' && s.aside()?.fits, 'lessons that show an opened design say so');
  s.takeBack();
  ok(s.get().build.name === 'Mine' && JSON.parse(store['ldb.build.v1']).name === 'Mine' && !store['ldb.build.mine'] && !s.aside() && s.get().done.includes('lift'), 'taking your own drone back restores it on both pages and keeps your progress');
  s = await open(mine, visit); s.keepThis();
  ok(s.get().build.name === 'Visit' && !s.aside() && !store['ldb.build.mine'], 'keeping the opened design makes it yours');
  s = await open(defaultBuild('octo'), visit);
  ok(s.aside() && !s.aside().fits, 'an own design the lessons cannot show is offered back in Design');
  s.reset(); ok(!s.aside() && store['ldb.build.mine'], 'starting over ends the notice without deleting the design set aside');
  s = await open(mine, defaultBuild('octo'));
  ok(s.get().build.name === 'Mine' && !s.aside(), 'an opened design the lessons cannot show leaves them on your own drone');
  s.set({ build: withPart(s.get().build, 'board', 'pm07') }); ok(JSON.parse(store['ldb.build.v1']).pdb === 'pm07' && !store['ldb.build.mine'], 'and a change there carries on with it');
}
// every problem the review page can name has a way to fix it
ok(Object.keys(PLAIN).every((id) => FIX_FOR_CHECK[id]), `review: every problem links to its fix ${Object.keys(PLAIN).filter((id) => !FIX_FOR_CHECK[id])}`);
ok(Object.keys(PLAIN).every((id) => LESSON_FOR_CHECK[id]), `workbench: every such check links to its lesson ${Object.keys(PLAIN).filter((id) => !LESSON_FOR_CHECK[id])}`);
ok(Object.values(FIX_FOR_CHECK).every((to) => to === 'workbench.html#design/avionics' || LESSONS.some((l) => to === '#/' + l.id)), 'and every fix link exists');
{ // the cell limit of the frame counts like that of the motor
  const b = SETS.x500(); Object.assign(b, { motorId: 'KDE2814XF-515', escId: 'KDEXF-UAS35' }); b.battery.cells = 6;
  const volt = evaluate(b).checks.find((c) => c.id === 'volt');
  ok(FRAMES.x500.maxCells === 4 && volt.level === 'fail' && /Frame/.test(volt.detail) && !/Motor|ESC/.test(volt.detail), 'a battery over the frame’s own limit fails the voltage check');
}
{ // Design and the last page of chapter 3 give one verdict and one list for the same drone
  const { fullAnalysis } = await import('../js/pipeline.js'), { issues, soften, verdict, blockers } = await import('../js/plainChecks.js');
  const heavy = SETS.x500(), hexa = SETS.tarotx6(), noId = SETS.x500(), noSpare = withPart(SETS.tarotx6(), 'motor', 'KDE5215XF-330'); heavy.battery.cells = 12; noId.avionics.ruko = 0;
  for (const [name, b, lvl] of [['starter', SETS.x500(), 'pass'], ['wrong battery', heavy, 'fail'], ['hexacopter', hexa, 'pass'], ['hexacopter that cannot lose a motor', noSpare, 'pass'], ['no Remote ID', noId, 'pass']]) {
    const lesson = issues(evaluate(b).checks), r = fullAnalysis(b), design = issues(soften(r.checks, r.a)), key = (l) => l.map((x) => x.id + x.level).join();
    ok(key(lesson) === key(design) && verdict(design).lvl === lvl, `one verdict in the lessons and in Design: ${name}`);
  }
  // Fly and Build ask the same question as the verdict: does anything block this drone?
  for (const [name, b, id] of [['no Remote ID', noId, 'rid'], ['a hexacopter that cannot lose a motor', noSpare, 'motorout']]) {
    const r = fullAnalysis(b), ctx = (simple) => ({ state: { simple }, checks: r.checks, analysis: r.a });
    ok(!blockers(ctx(true)).length && blockers(ctx(false)).some((c) => c.id === id), `${name} blocks nothing in the simple view and still blocks under Advanced controls`);
  }
  const wrong = fullAnalysis(heavy), first = blockers({ state: { simple: true }, checks: wrong.checks, analysis: wrong.a })[0];
  ok(first?.title === PLAIN[first.id], 'a real blocker is named in the words of the verdict list');
  ok(verdict([]).head === 'Design checks', 'a design with nothing to report has a neutral heading');
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
