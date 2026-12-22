// The course: starter data, the checks behind each choice, wiring answers and lesson structure. Run: node tests/course.test.js
import fs from 'node:fs';
import { FRAMES, MOTORS, defaultBuild } from '../js/data/components.js';

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
ok(!FRAMES.x500 && !MOTORS['2216-920'], 'the workbench catalogue does not carry the course-only starter parts');

// the lesson modules expect a page around them
globalThis.document ||= { createElement: () => ({ style: {} }) };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const { loadTables, SETS, BOARDS } = await import('../course/data.js');
loadTables(JSON.parse(read('js/data/kde_tables.json')));
const { evaluate, withFrame, withPart, options, JOBS, issues, batterySweep } = await import('../course/model.js');
const { wiring, whyNot } = await import('../course/wires.js');
const { CHAPTERS, LESSONS } = await import('../course/chapters.js');
const { WORDS } = await import('../course/words.js');
const { trainer } = await import('../course/flight.js');
const { workbenchable } = await import('../course/plan.js');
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
    ok(cables.every((c) => ids.every((p) => p === c.to || whyNot(c.id, p).length > 10)), `${f} on ${pdb}: every wrong ${side} socket explains itself`);
  }
}
ok(wiring(evaluate(withPart(withFrame('zd550', 'learn'), 'board', 'kore')).a).signal.cables.find((c) => c.id === 'rx').to === 'rc' && /output/.test(whyNot('rx', 'sbus')), 'on Kore the receiver goes to PPM and SBUS is refused as an output');

ok(CHAPTERS.length === 7 && new Set(LESSONS.map((l) => l.id)).size === LESSONS.length, `7 chapters, ${LESSONS.length} lessons, unique addresses`);
ok(LESSONS.every((l) => l.title && l.learned && typeof l.Body === 'function'), 'every lesson has a title, an exercise and a summary');
ok(LESSONS.every((l) => (l.src || []).every(([t, u]) => t && u.startsWith('https://'))), 'every source is a secure link');
ok(WORDS.every(([, , id]) => !id || LESSONS.some((l) => l.id === id)), 'glossary links lead to lessons');
ok(!workbenchable(SETS.x500()) && workbenchable(SETS.zd550()), 'only builds the workbench can load offer to open there');
ok(saved.get().build.frameId === 'x500', 'a new learner starts with the starter drone');

// the practice flight can be flown on every frame: up, hold, along, down
for (const f of Object.keys(SETS)) {
  const s = trainer(evaluate(withFrame(f, 'learn')).a), go = (sec, o) => s.advance(sec, { thr: 0.5, roll: 0, pitch: 0, yaw: 0, mode: 'loiter', ...o }), h = () => s.pos[1] + s.footY;
  s.arm(true); go(3, { thr: 1 }); const up = h(); go(4, {}); const held = Math.abs(h() - up); go(3, { pitch: 0.8 }); const along = -s.pos[2]; go(3, {}); go(8, { thr: 0 });
  ok(up > 2 && held < 0.5 && along > 4 && s.landed && !s.crashed, `${f}: climbs to ${up.toFixed(1)} m, holds, moves ${along.toFixed(0)} m and lands`);
}
ok(defaultBuild('small').frameId !== 'x500', 'workbench defaults are unchanged');
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
