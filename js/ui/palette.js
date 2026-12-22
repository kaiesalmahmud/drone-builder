// Command palette (Ctrl+K / ⌘K): type to jump to any action, part, lesson, mission, chart or number.
// Experts skip the menus; novices never need to know it exists.
import { h } from './panels.js';
import { FRAMES, MOTORS, PROPS, ESCS, PRESETS, defaultBuild } from '../data/components.js';
import { LESSONS } from '../learn/content.js';
import { MISSIONS } from '../data/missions.js';
import { DRILLS } from '../sim/drills.js';
import { autoAdapter, LEFT_TABS } from './panels.js';

function commands(ctx) {
  const C = [];
  const add = (group, label, run, hint = '') => C.push({ group, label, run, hint });
  for (const [m, l] of [['learn', 'In-depth topics'], ['build', 'Design: choose the parts'], ['analyze', 'Analyze: sweep and compare'], ['assemble', 'Build guide'], ['fly', 'Fly in the simulator']]) add('Go to', l, () => ctx.goMode(m));
  add('Go to', 'Lessons: the course', () => { location.href = './'; });
  add('Go to', 'My build plan', () => { location.href = './#/plan'; });
  add('Go to', 'Glossary', () => { location.href = './#/words'; });
  add('Do', 'Design assistant', () => ctx.openGuided());
  add('View', 'Simple view / Advanced controls', () => ctx.setSimple(!ctx.state.simple));
  add('Do', 'Missions', () => ctx.openMissions());
  add('Do', 'Gallery: example, reference and community designs', () => ctx.openGallery());
  add('Do', 'Share image (.png card)', () => document.querySelector('#actCard').click());
  add('Do', 'Copy share link', () => document.querySelector('#actShare').click());
  add('Do', 'Save build file', () => document.querySelector('#actSave').click());
  add('Do', 'Open build file…', () => document.querySelector('#actLoad').click());
  add('Do', 'Wiring sheet', () => ctx.openWiring());
  add('Do', 'Build guide: step-by-step, parts to first flight', () => ctx.goAssemble());
  add('Do', 'Shopping list: parts, extras and tools', () => ctx.goAssemble('prep-kit'));
  add('Do', 'Design report', () => document.querySelector('#actReport').click());
  add('Do', 'Export ArduPilot parameters (.param)', () => document.querySelector('#actParams').click());
  add('Do', 'Export bill of materials (.csv)', () => document.querySelector('#actBOM').click());
  add('Do', 'About, privacy and credits', () => document.querySelector('#actAbout').click());
  for (const t of LEFT_TABS) add('Settings', `${t.label} settings`, () => ctx.goBuild(t.id));
  for (const [k, p] of Object.entries(PRESETS)) add('Open example drone', p.name, () => ctx.applyBuild(defaultBuild(k), p.name));
  LESSONS.forEach((L) => add('Topic', L.title, () => ctx.goLessonById(L.id)));
  for (const m of MISSIONS) add('Mission', m.title, () => ctx.openMissions(), m.brief);
  for (const d of DRILLS) add('Fly a drill', d.title, () => ctx.startDrill(d.id), d.brief);
  for (const [k, l] of [['endurance', 'Flight time'], ['tw', 'Thrust-to-weight'], ['hover', 'Hover throttle'], ['auw', 'All-up weight'], ['gpw', 'Efficiency (g/W)'], ['maxI', 'Max current'], ['survivable', 'Motor-out'], ['cg', 'CG offset'], ['cost', 'Hardware cost']]) add('Explain', l, () => { ctx.goMode('build'); ctx.inspect(k); });
  const set = (label, fn) => () => { ctx.set(fn); ctx.toast(label); };
  for (const f of Object.values(FRAMES)) add('Frame', f.name, set(`Frame: ${f.name}`, (B) => { B.frameId = f.id; }));
  for (const m of Object.values(MOTORS)) add('Motor', `${m.id} (Kv ${m.kv})`, set(`Motor: ${m.id}`, (B) => { B.motorId = m.id; autoAdapter(B); }));
  for (const p of Object.values(PROPS)) add('Prop', `${p.id} ${p.d}×${p.p}`, set(`Prop: ${p.id}`, (B) => { B.propId = p.id; autoAdapter(B); }));
  for (const e of Object.values(ESCS)) add('ESC', `${e.id} (${e.iCont} A)`, set(`ESC: ${e.id}`, (B) => { B.escId = e.id; }));
  return C;
}

// subsequence match with bonuses for word starts and contiguous runs
function score(q, text) {
  const t = text.toLowerCase(); let i = 0, s = 0, run = 0;
  for (const ch of q) {
    const j = t.indexOf(ch, i); if (j < 0) return -1;
    run = j === i ? run + 1 : 0; s += 1 + run * 2 + (j === 0 || /[\s(·:-]/.test(t[j - 1]) ? 3 : 0) - Math.min(3, (j - i) * 0.1); i = j + 1;
  }
  return s - t.length * 0.01;
}

export function openPalette(ctx) {
  closePalette();
  const all = commands(ctx);
  let sel = 0, list = [];
  const input = h('input', { type: 'text', placeholder: 'Type a command, part, lesson or number…', 'aria-label': 'Command', autocomplete: 'off', spellcheck: 'false' });
  const ul = h('div', { class: 'cp-list', role: 'listbox' });
  const run = (c) => { closePalette(); c?.run(); };
  const render = () => {
    const q = input.value.trim().toLowerCase();
    list = q ? all.map((c) => ({ c, s: Math.max(score(q, c.label), score(q, `${c.group} ${c.label}`) - 2) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s).slice(0, 40).map((x) => x.c) : all.filter((c) => ['Go to', 'Do'].includes(c.group));
    sel = Math.min(sel, Math.max(0, list.length - 1));
    ul.innerHTML = '';
    list.forEach((c, i) => ul.append(h('div', { class: `cp-item ${i === sel ? 'on' : ''}`, role: 'option', 'aria-selected': i === sel ? 'true' : 'false', onmousemove: () => { if (sel !== i) { sel = i; render(); } }, onclick: () => run(c) },
      h('span', { class: 'cp-g' }, c.group), h('span', { class: 'cp-l' }, c.label), c.hint ? h('span', { class: 'cp-h' }, c.hint) : null)));
    if (!list.length) ul.append(h('div', { class: 'cp-empty' }, 'Nothing matches.'));
    ul.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  };
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(list.length - 1, sel + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { run(list[sel]); e.preventDefault(); }
    else if (e.key === 'Escape') { closePalette(); e.stopPropagation(); }
  });
  const ov = h('div', { id: 'palette', class: 'overlay', onclick: (e) => { if (e.target.id === 'palette') closePalette(); } },
    h('div', { class: 'cp-box', role: 'dialog', 'aria-label': 'Command palette' }, input, ul, h('div', { class: 'cp-foot' }, '↑↓ to choose · Enter to run · Esc to close')));
  document.body.append(ov); render(); input.focus();
}
export function closePalette() { const p = document.querySelector('#palette'); if (!p) return false; p.remove(); return true; }
