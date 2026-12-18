import { PURPOSES } from '../data/purposes.js';
import { milestoneList } from '../milestones.js';
import { puzzleBox } from './puzzles.js';
import { basicsProgress, BASICS_STEPS } from './basics.js';
// Learning UI: course panel, component guide sheet ("Why do I need this?"), compare-alternatives
// tables, mission form + design assistant, quizzes.
import { h } from '../ui/panels.js';
import { GUIDE, LESSONS, GLOSSARY, GLOSS_MATCH } from './content.js';
import { COMPARE_SLOTS, compareSlot, suggestBuilds, explainBuild } from './engine.js';
import { metricsOf } from '../pipeline.js';

const GUIDE_TERM = { esc: 'esc', cube: 'fc', here4: 'gnss', pdb: 'pdb', rx: 'rc', sik: 'telemetry', payload: 'payload', motor: 'brushless', battery: 'lipo' };
const NEED = { essential: ['Essential', 'need-ess'], recommended: ['Recommended', 'need-rec'], optional: ['Optional', 'need-opt'], situational: ['Depends on mission', 'need-sit'] };
const PROGRESS_KEY = 'ldb.learn.v1';
export const progress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{"done":{},"quiz":{},"lesson":0}');
const saveProgress = () => localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));

// --------------------------------------------------------------- compare table
const COLS = [
  { k: 'endurance', label: 'Flight', unit: 'min', fmt: (v) => v.toFixed(1), better: 1, tip: 'Hover endurance' },
  { k: 'tw', label: 'T/W', unit: '', fmt: (v) => v.toFixed(2), better: 1, tip: 'Thrust-to-weight' },
  { k: 'hover', label: 'Hover', unit: '%', fmt: (v) => (v * 100).toFixed(0), better: -1, tip: 'Hover throttle (busiest motor)' },
  { k: 'cost', label: 'Cost', unit: '$', fmt: (v) => `${(v / 1000).toFixed(1)}k`, better: -1, tip: 'Estimated hardware cost' },
];
const cache = new Map();
export function compareTable(ctx, slot, { onApply } = {}) {
  const wrap = h('div', { class: 'cmp' }, h('div', { class: 'cmp-loading' }, 'Comparing options…'));
  const key = slot + '|' + JSON.stringify(ctx.state.build, (k, v) => (k === '_stlGeometry' ? undefined : v));
  setTimeout(() => {
    let rows = cache.get(key);
    if (!rows) { rows = compareSlot(ctx.state.build, slot); cache.set(key, rows); if (cache.size > 40) cache.delete(cache.keys().next().value); }
    const cur = rows.find((r) => r.current)?.m;
    const best = {}; for (const c of COLS) { const vals = rows.filter((r) => r.m && !r.m.fails.length).map((r) => r.m[c.k]); if (vals.length) best[c.k] = c.better > 0 ? Math.max(...vals) : Math.min(...vals); }
    wrap.innerHTML = '';
    const t = h('table', { class: 'cmp-t' }, h('tr', {}, h('th', {}, COMPARE_SLOTS[slot].label), ...COLS.map((c) => h('th', { title: c.tip }, c.label)), h('th', {}, 'Checks')));
    for (const r of rows) {
      if (r.error) { t.append(h('tr', { class: 'err' }, h('td', {}, r.label), h('td', { colspan: COLS.length + 1 }, 'cannot evaluate'))); continue; }
      const m = r.m, nf = m.fails.length, nw = m.warns.length;
      const tr = h('tr', { class: `${r.current ? 'cur' : ''} ${nf ? 'bad' : ''}`, title: r.current ? `Current choice · AUW ${m.auw.toFixed(2)} kg` : `Click to use ${r.label} · AUW ${m.auw.toFixed(2)} kg${nf ? `\n✗ ${m.fails.map((f) => f.title).join('\n✗ ')}` : ''}`, onclick: () => { if (r.current) return; ctx.set((B) => { COMPARE_SLOTS[slot].options(B).find((o) => o.key === r.key).apply(B); }); ctx.toast(`Switched to ${r.label.replace(/^[●○] /, '')}`); onApply?.(); } },
        h('td', {}, h('div', { class: 'cmp-name' }, r.label, r.current ? h('span', { class: 'cur-badge' }, 'current') : null), h('div', { class: 'cmp-sub' }, r.sub)),
        ...COLS.map((c) => {
          const v = m[c.k], d = cur && !r.current ? v - cur[c.k] : 0;
          const good = d * c.better > 1e-9, badd = d * c.better < -1e-9;
          return h('td', { class: `${best[c.k] === v && !nf ? 'best' : ''}` }, c.fmt(v), c.unit && c.k !== 'cost' ? h('small', {}, c.unit) : null,
            cur && !r.current && Math.abs(d) > 1e-6 ? h('div', { class: `dl ${good ? 'up' : badd ? 'down' : ''}` }, `${d > 0 ? '+' : '−'}${c.k === 'cost' ? '$' + Math.abs(d).toFixed(0) : c.k === 'hover' ? (Math.abs(d) * 100).toFixed(0) : c.fmt(Math.abs(d))}`) : null);
        }),
        h('td', { class: 'cmp-chk' }, nf ? h('span', { class: 'pill fail' }, `${nf} ✗`) : nw ? h('span', { class: 'pill warn' }, `${nw} !`) : h('span', { class: 'pill pass' }, '✓')));
      t.append(tr);
    }
    wrap.append(t, h('div', { class: 'cmp-foot' }, 'Same build, one part swapped. Green deltas are better than current. Bright green marks the best option that passes every check. Click a row to apply it (Ctrl+Z undoes).'));
  }, 10);
  return wrap;
}

// --------------------------------------------------------------- guide sheet (slot explainer)
export function guideBody(ctx, slot, { compact = false } = {}) {
  const g = GUIDE[slot]; if (!g) return h('div', {}, 'No guide for this part yet.');
  const need = NEED[g.need] || NEED.optional;
  const el = h('div', { class: 'guide' },
    h('div', { class: 'g-head' }, h('span', { class: 'g-icon' }, g.icon), h('div', {}, h('h3', {}, g.name), h('span', { class: `need ${need[1]}` }, need[0]))),
    h('p', { class: 'g-role' }, g.role),
    h('div', { class: 'g-sec' }, h('h5', {}, 'Why it matters'), h('p', { html: g.why })));
  if(!compact && g.tab && ctx.focusSlot) el.append(h('button',{class:'primary edit-part',onclick:()=>ctx.focusSlot(slot)},'Edit in Design →'));
  if (g.choose?.length) el.append(h('div', { class: 'g-sec' }, h('h5', {}, 'How to choose'), h('ul', {}, ...g.choose.map((c) => h('li', { html: c })))));
  if (g.tradeoffs?.length) el.append(h('div', { class: 'g-sec' }, h('h5', {}, 'Trade-offs'), h('table', { class: 'trade' }, h('tr', {}, h('th', {}, 'Choice'), h('th', {}, 'You gain'), h('th', {}, 'You pay')), ...g.tradeoffs.map(([a, b, c]) => h('tr', {}, h('td', {}, a), h('td', { class: 'gain' }, b), h('td', { class: 'cost' }, c))))));
  if (g.mistakes?.length && !compact) el.append(h('div', { class: 'g-sec' }, h('h5', {}, 'Common mistakes'), h('ul', { class: 'mist' }, ...g.mistakes.map((c) => h('li', { html: c })))));
  const cmpSlot = { frame: 'frame', motor: 'motor', prop: 'prop', esc: 'esc', battery: 'capacity', pdb: 'pdb', layout: 'layout' }[slot];
  if (cmpSlot && !compact) {
    el.append(h('div', { class: 'g-sec' }, h('h5', {}, `Try the alternatives on your build`), compareTable(ctx, cmpSlot)));
    if (slot === 'battery') el.append(compareTable(ctx, 'cells'));
  }
  return glossify(el, new Set([GUIDE_TERM[slot]]));   // no definition for the part the sheet is about
}

// ---------------------------------------------------------------- definitions in running text
// Wraps the first mention of each glossary term in a dotted-underlined span; hovering, tapping or
// focusing it shows the definition (see wireGlobalUI in main.js). `used` skips terms already explained.
const GLOSS_SKIP = 'code,a,button,kbd,h2,h3,h5,th,select,option,.term,.need';
export function glossify(root, used = new Set()) {
  for (const [k, re] of GLOSS_MATCH) {
    if (used.has(k) || !GLOSSARY[k]) continue;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.parentElement?.closest(GLOSS_SKIP)) continue;
      const m = re.exec(n.data); if (!m) continue;
      const hit = n.splitText(m.index); hit.splitText(m[0].length);
      const span = h('span', { class: 'term', 'data-term': k, tabindex: '0' }, hit.data);
      hit.replaceWith(span); used.add(k); break;
    }
  }
  return root;
}

// ---------------------------------------------------------------- gentle reading
// In simple view a lesson arrives in short chunks: each paragraph is one chunk, and long lists are
// split into groups of about 45 words. A paragraph that ends with a colon stays with its list.
const nWords = (el) => (el.textContent || '').split(/\s+/).filter(Boolean).length;
export function lessonChunks(html) {
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const out = [];
  for (const b of [...tmp.children]) {
    if (b.tagName !== 'UL' && b.tagName !== 'OL') { out.push([b]); continue; }
    let group = [], first = 1, words = 0;
    const flush = () => {
      if (!group.length) return;
      const list = document.createElement(b.tagName); list.className = b.className;
      if (b.tagName === 'OL' && first > 1) list.start = first;
      list.append(...group);
      const prev = out.at(-1);
      if (first === 1 && prev?.length === 1 && prev[0].tagName === 'P' && /:\s*$/.test(prev[0].textContent)) prev.push(list); else out.push([list]);
      first += group.length; group = []; words = 0;
    };
    for (const li of [...b.children]) { const w = nWords(li); if (group.length && words + w > 45) flush(); group.push(li); words += w; }
    flush();
  }
  return out;
}
export function openGuide(ctx, slot) {
  closeGuide();
  const sheet = h('div', { class: 'sheet', id: 'guideSheet' },
    h('div', { class: 'sheet-bar' }, h('span', {}, 'Component guide'), h('button', { class: 'x', 'aria-label': 'Close', onclick: () => { closeGuide(); ctx.highlight(null); } }, '✕')),
    h('div', { class: 'sheet-body' }, guideBody(ctx, slot)));
  document.querySelector('#left').append(sheet);
  ctx.highlight([slot === 'layout' ? 'frame' : slot]);
}
export function closeGuide() { document.querySelector('#guideSheet')?.remove(); }

// --------------------------------------------------------------- mission + assistant
let lastSuggest = null;
function missionPanel(ctx) {
  const b = ctx.state.build, ms = { payload_g: b.payload.mass_g, endurance_min: 20, redundancy: 'any', maxSize_mm: 0, ...(b.mission || {}) };
  ms.payload_g = b.payload.mass_g;
  const upd = (k, v) => ctx.set((B) => { B.mission = { ...ms, [k]: v }; if (k === 'payload_g') B.payload.mass_g = v; });
  const out = h('div', { class: 'assist-out' });
  const num = (k, attrs) => h('input', { type: 'number', value: ms[k], ...attrs, onchange: (e) => upd(k, +e.target.value) });
  const form = h('div', { class: 'mission' },
    h('label', {}, h('span', {}, 'Purpose'), h('select', { onchange: (e) => upd('purpose', e.target.value) }, ...Object.entries(PURPOSES).map(([k, p]) => h('option', { value: k, selected: (ms.purpose || 'general') === k }, p.label)))),
    h('label', {}, h('span', {}, 'Payload'), num('payload_g', { min: 0, max: 15000, step: 100 }), h('em', {}, 'g')),
    h('label', {}, h('span', {}, 'Flight time target'), num('endurance_min', { min: 5, max: 60, step: 1 }), h('em', {}, 'min')),
    h('label', {}, h('span', {}, 'Max size'), h('select', { onchange: (e) => upd('maxSize_mm', +e.target.value) }, ...[[0, 'Any'], [600, '≤ 600 mm (backpack)'], [1000, '≤ 1 m'], [1400, '≤ 1.4 m']].map(([v, l]) => h('option', { value: v, selected: ms.maxSize_mm === v }, l)))),
    h('label', {}, h('span', {}, 'Redundancy'), h('select', { onchange: (e) => upd('redundancy', e.target.value) }, h('option', { value: 'any', selected: ms.redundancy !== 'motorout' }, 'Not required'), h('option', { value: 'motorout', selected: ms.redundancy === 'motorout' }, 'Must survive a motor failure'))),
    h('button', { class: 'primary wide', onclick: async (e) => {
      e.target.disabled = true; out.innerHTML = ''; const bar = h('div', { class: 'progress' }, h('i')); out.append(h('div', { class: 'cmp-loading' }, 'Searching the parts catalog…'), bar);
      lastSuggest = await suggestBuilds({ ...ms }, ctx.state.build, (f) => { bar.firstChild.style.width = `${(f * 100).toFixed(0)}%`; });
      e.target.disabled = false; renderSuggest(ctx, out);
    } }, '✦ Suggest builds for this mission'));
  if (lastSuggest) renderSuggest(ctx, out);
  return h('div', {}, form, out);
}
function renderSuggest(ctx, out) {
  const r = lastSuggest; out.innerHTML = '';
  const ms = ctx.state.build.mission;
  out.append(h('div', { class: 'note' }, `Evaluated ${r.evaluated} combinations. ${r.viable} have no failed checks, and ${r.meets} also meet ${ms.endurance_min} min.${r.meets ? '' : ' None meet the target: try a lighter payload or shorter flight, or see how close the best gets.'}`));
  for (const p of r.picks) {
    const m = p.c.m, needPdb = m.fails.some((f) => f.id === 'pdb');
    out.append(h('div', { class: 'pick' },
      h('div', { class: 'pick-tag' }, p.tag),
      h('div', { class: 'pick-kpis' }, kpi(m.endurance.toFixed(1), 'min', m.endurance >= ms.endurance_min ? 'pass' : 'warn'), kpi(m.tw.toFixed(2), 'T/W'), kpi((m.hover * 100).toFixed(0), '% hover'), kpi(m.auw.toFixed(1), 'kg'), kpi(`$${(m.cost / 1000).toFixed(1)}k`, 'est.')),
      h('p', {}, explainBuild(p.c.b, m)), h('p', { class: 'pick-why' }, p.why),
      needPdb ? h('div', { class: 'note warn' }, 'Needs a separate high-current PDB: the Kore carrier is rated 140 A.') : null,
      h('button', { onclick: () => { ctx.applyBuild(p.c.b, `${p.tag}`); } }, 'Use this build →')));
  }
}
const kpi = (v, l, lvl = '') => h('div', { class: `kpi ${lvl}` }, h('b', {}, v), h('span', {}, l));

// --------------------------------------------------------------- course
export function renderCourse(ctx) {
  const i = Math.min(progress.lesson || 0, LESSONS.length - 1), L = LESSONS[i];
  const el = [];
  const steps = h('div', { class: 'steps' }, ...LESSONS.map((x, k) => h('button', { class: `step ${k === i ? 'on' : ''} ${progress.done[x.id] ? 'done' : ''}`, title: x.title, onclick: () => goLesson(ctx, k) }, h('span', {}, progress.done[x.id] ? '✓' : k + 1))));
  const doneN = Object.keys(progress.done).length;
  el.push(h('div', { class: 'course-head' }, h('div', { class: 'course-top' }, h('span', {}, 'Build-a-drone course'), h('span', { class: 'muted' }, `${doneN}/${LESSONS.length} complete`)), steps));
  if (!basicsProgress.done) el.push(h('button', { class: 'basics-nudge', onclick: () => ctx.openBasics?.() }, h('b', {}, 'New to drones?'), h('span', {}, `Start with the basics: ${BASICS_STEPS} short visual steps, no jargon →`)));
  // simple view: read in short chunks (a finished lesson shows in full); full view: everything at once
  const gentle = !!ctx.state.simple && !progress.done[L.id];
  const chunks = lessonChunks(L.body);
  progress.read ||= {};
  let shown = gentle ? Math.min(chunks.length, Math.max(1, progress.read[L.id] || 1)) : chunks.length;
  const text = h('div', { class: 'lesson-text' });
  const chunkEls = chunks.map((c, k) => { const d = h('div', { class: 'chunk' }); d.append(...c); d.hidden = k >= shown; text.append(d); return d; });
  glossify(text);
  const body = h('div', { class: 'lesson' },
    h('div', { class: 'lesson-kicker' }, `Lesson ${i + 1} of ${LESSONS.length}`),
    h('h2', {}, h('span', { class: 'l-icon' }, L.icon), L.title),
    text);
  const rest = h('div', { class: 'lesson-rest' });   // activities, takeaways, quiz, navigation
  if (shown < chunks.length) {
    rest.hidden = true;
    const count = h('span', { class: 'read-count' }, `${shown} of ${chunks.length}`);
    const bar = h('div', { class: 'read-bar' });
    const reveal = (all) => {
      const to = all ? chunks.length : shown + 1;
      for (let k = shown; k < to; k++) { chunkEls[k].hidden = false; chunkEls[k].classList.add('fresh'); }
      shown = to; progress.read[L.id] = shown; saveProgress();
      if (shown >= chunks.length) { bar.remove(); rest.hidden = false; } else count.textContent = `${shown} of ${chunks.length}`;
      chunkEls[to - 1].scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      if (shown < chunks.length) bar.querySelector('.primary')?.focus({ preventScroll: true });
    };
    bar.append(h('button', { class: 'primary', onclick: () => reveal(false) }, 'Continue ↓'), count, h('button', { class: 'ghost', onclick: () => reveal(true) }, 'Show all'));
    body.append(bar);
  }
  body.append(rest);
  // big tables fold away in simple view until asked for
  const fold = (title, node) => (ctx.state.simple ? h('details', { class: 'l-fold' }, h('summary', {}, title), node) : node);
  const pz = puzzleBox(ctx, L.id); if (pz) rest.append(pz);
  if (L.mission) rest.append(missionPanel(ctx));
  if (L.tab) rest.append(h('div', { class: 'row', style: 'margin:10px 0' }, h('button', { onclick: () => ctx.goBuild(L.tab) }, `Open the ${L.tab} settings in Design ↗`), ...(L.slots || []).filter((s) => GUIDE[s]).slice(0, 2).map((s) => h('button', { class: 'ghost', onclick: () => openGuide(ctx, s) }, `Guide: ${GUIDE[s].name}`))));
  if (L.compare) rest.append(fold('🧪 Experiment: swap one part and compare', h('div', { class: 'g-sec' }, h('h5', {}, 'Experiment: swap one part on your build'), compareTable(ctx, L.compare, { onApply: () => {} }))));
  if (L.id === 'frame') rest.append(fold('🧪 Compare frame layouts', compareTable(ctx, 'layout')));
  if (L.takeaways?.length) rest.append(h('div', { class: 'takeaways' }, h('h5', {}, 'Key takeaways'), h('ul', {}, ...L.takeaways.map((t) => h('li', {}, t)))));
  if (L.quiz?.length) rest.append(quiz(ctx, L));
  rest.append(h('div', { class: 'lesson-nav' },
    h('button', { disabled: i === 0, onclick: () => goLesson(ctx, i - 1) }, '← Back'),
    L.final ? h('button', { class: 'primary', onclick: () => { progress.done[L.id] = 1; saveProgress(); ctx.goAssemble?.(); } }, '🔧 Open the build guide') : h('button', { class: 'primary', onclick: () => { progress.done[L.id] = 1; saveProgress(); goLesson(ctx, i + 1); } }, 'Next lesson →')));
  if (L.final) rest.append(h('div', { class: 'puzzle' }, h('h5', {}, '🏁 What next?'), h('p', {}, 'Put it all together: design a drone for a real brief and see how it compares with the reference designs.'), h('button', { class: 'primary', onclick: () => ctx.openMissions?.() }, 'Open missions')));
  const ml = milestoneList(); if (ml) rest.append(ml);
  el.push(body);
  if (LESSONS.every((x) => progress.done[x.id])) ctx.milestone?.('course');
  return el;
}
function quiz(ctx, L) {
  const box = h('div', { class: 'quiz' }, h('h5', {}, 'Check yourself'));
  L.quiz.forEach((q, qi) => {
    const key = `${L.id}.${qi}`, ans = progress.quiz[key];
    const fb = h('div', { class: 'quiz-fb' });
    const opts = h('div', { class: 'quiz-o' }, ...q.o.map((o, oi) => h('button', { class: ans != null ? (oi === q.a ? 'right' : oi === ans ? 'wrong' : '') : '', onclick: () => { progress.quiz[key] = oi; saveProgress(); ctx.rerenderLeft(); } }, o)));
    if (ans != null) fb.append(h('b', {}, ans === q.a ? '✓ Correct. ' : '✗ Not quite. '), q.why);
    box.append(h('p', { class: 'quiz-q' }, q.q), opts, fb);
  });
  return box;
}
export function goLesson(ctx, k) {
  progress.lesson = Math.max(0, Math.min(LESSONS.length - 1, k)); saveProgress();
  const L = LESSONS[progress.lesson];
  ctx.onLesson(L);
  ctx.rerenderLeft();
  document.querySelector('#leftBody').scrollTop = 0;
}
export function currentLesson() { return LESSONS[Math.min(progress.lesson || 0, LESSONS.length - 1)]; }

// glossary lookup used by the global tooltip
export function termInfo(k) { const g = GLOSSARY[k]; return g ? { title: g[0], text: g[1] } : null; }
export { metricsOf };
