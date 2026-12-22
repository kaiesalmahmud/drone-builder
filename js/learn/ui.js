import { milestoneList } from '../milestones.js';
import { puzzleBox } from './puzzles.js';
import { activity } from './activities.js';
// Learning UI: course panel, component guide sheet ("Why do I need this?"), compare-alternatives
// tables, mission form + design assistant, quizzes.
import { h } from '../ui/panels.js';
import { LESSON_FOR_PART, LESSON_NAMES, lessonURL } from '../links.js';
import { GUIDE, LESSONS, GLOSSARY, GLOSS_MATCH } from './content.js';
import { COMPARE_SLOTS, compareSlot } from './engine.js';
import { metricsOf } from '../pipeline.js';

const GUIDE_TERM = { esc: 'esc', cube: 'fc', here4: 'gnss', pdb: 'pdb', rx: 'rc', sik: 'telemetry', payload: 'payload', motor: 'brushless', battery: 'lipo' };
const NEED = { essential: ['Essential', 'need-ess'], recommended: ['Recommended', 'need-rec'], optional: ['Optional', 'need-opt'], situational: ['Depends on mission', 'need-sit'] };
const PROGRESS_KEY = 'ldb.learn.v1';
const readProgress = () => {
  let p; try { p = JSON.parse(localStorage.getItem(PROGRESS_KEY)); } catch { /* damaged: start again */ }
  const map = (v) => (v && typeof v === 'object' ? v : {});
  return { ...map(p), done: map(p?.done), quiz: map(p?.quiz), lesson: LESSONS[p?.lesson] ? p.lesson : 0 };
};
export const progress = readProgress();
const saveProgress = () => localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));

// --------------------------------------------------------------- compare table
const COLS = [
  { k: 'endurance', label: 'Flight', unit: 'min', fmt: (v) => v.toFixed(1), better: 1, tip: 'Hover endurance' },
  { k: 'tw', label: 'T/W', unit: '', fmt: (v) => v.toFixed(2), better: 1, tip: 'Thrust-to-weight' },
  { k: 'hover', label: 'Hover', unit: '%', fmt: (v) => (v * 100).toFixed(0), better: -1, tip: 'Hover throttle (busiest motor)' },
  { k: 'cost', label: 'Cost', unit: '$', fmt: (v) => Math.round(v).toLocaleString('en-US'), better: -1, tip: 'Estimated hardware cost' },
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
    h('div', { class: 'g-head' }, h('div', {}, h('h3', {}, g.name), h('span', { class: `need ${need[1]}` }, need[0]))),
    h('p', { class: 'g-role' }, g.role),
    h('div', { class: 'g-sec' }, h('h5', {}, 'Why it matters'), h('p', { html: g.why })));
  const L = LESSON_FOR_PART[slot]; if (L) el.append(h('a', { class: 'to-lesson', href: lessonURL(L) }, `Lesson: ${LESSON_NAMES[L]}`));
  if(!compact && g.tab && ctx.focusSlot) el.append(h('button',{class:'primary edit-part',onclick:()=>ctx.focusSlot(slot)},'Edit in Design'));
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

export function openGuide(ctx, slot) {
  closeGuide();
  const sheet = h('div', { class: 'sheet', id: 'guideSheet' },
    h('div', { class: 'sheet-bar' }, h('span', {}, 'Component guide'), h('button', { class: 'x', 'aria-label': 'Close', onclick: () => { closeGuide(); ctx.highlight(null); } }, '✕')),
    h('div', { class: 'sheet-body' }, guideBody(ctx, slot)));
  document.querySelector('#left').append(sheet);
  ctx.highlight([slot]);
}
export function closeGuide() { document.querySelector('#guideSheet')?.remove(); }

// --------------------------------------------------------------- course
export function renderCourse(ctx) {
  const i = Math.min(progress.lesson || 0, LESSONS.length - 1), L = LESSONS[i];
  const menu = h('select',{'aria-label':'Jump to topic',onchange:e=>goLesson(ctx,Number(e.target.value))},
    ...LESSONS.map((x,k)=>h('option',{value:k,selected:k===i},(k+1)+'. '+x.title+(progress.done[x.id]?' ✓':''))));
  const count=LESSONS.filter(x=>progress.done[x.id]).length;
  const header=h('div',{class:'course-head'},h('p',{class:'topic-intro'},'In-depth topics on your own drone. New to this? ',h('a',{href:'./#/'},'Start with the lessons'),'.'),menu,
    h('div',{class:'course-progress'},h('progress',{max:LESSONS.length,value:count,'aria-label':'Topics finished'}),
      h('span',{},count+' of '+LESSONS.length+' done')));
  const body=h('div',{class:'lesson'},activity(ctx,L.id));
  const details=(title,...kids)=>h('details',{class:'l-fold'},h('summary',{},title),...kids);
  body.append(h('button',{class:'lesson-design lesson-motion',onclick:()=>ctx.workshop('Motion',L.id)},'See it in 3D'));
  const puzzle=puzzleBox(ctx,L.id);
  if(puzzle) body.append(puzzle);
  if(L.mission) body.append(h('button',{class:'lesson-design assistant-link',onclick:ctx.openGuided},'Try the design assistant'));
  if(L.id==='wiring') body.append(h('button',{class:'lesson-design wiring-link',onclick:()=>ctx.openWiring()},'See my wiring sheet'));
  body.append(quiz(L));
  const more=details('How it works',glossify(h('div',{class:'lesson-text',html:L.body})));
  if(L.tab) more.append(h('button',{onclick:()=>ctx.goBuild(L.tab)},'Try in Design'));
  if(L.chart) more.append(h('button',{onclick:()=>ctx.openChart(L.chart)},'View chart'));
  body.append(more);
  if(L.compare) body.append(details('Compare parts on my design',compareTable(ctx,L.compare)));
  if(L.id==='frame') body.append(details('Compare motor layouts',compareTable(ctx,'layout')));
  const finish=()=>{
    progress.done[L.id]=1; saveProgress();
    if(L.final) ctx.goAssemble(); else goLesson(ctx,i+1);
    if(LESSONS.every(x=>progress.done[x.id])) ctx.milestone?.('course');
  };
  body.append(h('div',{class:'lesson-nav'},
    i>0 && h('button',{onclick:()=>goLesson(ctx,i-1)},'Back'),
    h('button',{class:'primary',onclick:finish},L.final?'Finish · Open the build guide':'Next · '+LESSONS[i+1].title)));
  if(L.final){
    body.append(h('button',{class:'lesson-design',onclick:()=>ctx.openMissions()},'Optional missions'));
    const milestones=milestoneList();
    if(milestones) body.append(milestones);
  }
  return [header,body];
}

function quiz(L) {
  const box=h('div',{class:'quiz'},h('h5',{},'Quick check'));
  L.quiz.forEach((q,qi)=>{
    const key='visual.'+L.id+'.'+qi;
    const fb=h('div',{class:'quiz-fb',role:'status'});
    const opts=h('div',{class:'quiz-o'});
    function answer(index){
      [...opts.children].forEach((b,n)=>{
        b.className=n===index ? (n===q.a?'right':'wrong') : '';
        b.setAttribute('aria-pressed',String(index===n));
      });
      fb.textContent=index==null?'':index===q.a?'✓ Correct. '+q.why:'Try again. '+q.why;
    }
    q.o.forEach((choice,n)=>opts.append(h('button',{onclick:()=>{
      progress.quiz[key]=n;saveProgress();answer(n);
      const panel=document.querySelector('#leftBody');
      const gap=fb.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom;
      if(gap>0) panel.scrollTop+=gap+8;
    }},choice)));
    answer(progress.quiz[key]);
    const question=h('div',{},h('p',{class:'quiz-q'},q.q),opts,fb);
    if(qi) box.append(h('details',{class:'l-fold'},h('summary',{},q.shortTitle || 'Extra check '+qi),question));
    else box.append(question);
  });
  return box;
}
export function goLesson(ctx, k) {
  progress.lesson = Math.max(0, Math.min(LESSONS.length - 1, k)); saveProgress();
  const L = LESSONS[progress.lesson];
  ctx.ui.example=null;
  ctx.onLesson(L);
  ctx.rerenderLeft();
  document.querySelector('#leftBody').scrollTop = 0;
  document.querySelector('.course-head select')?.focus({preventScroll:true});
}
export function currentLesson() { return LESSONS[Math.min(progress.lesson || 0, LESSONS.length - 1)]; }

// glossary lookup used by the global tooltip
export function termInfo(k) { const g = GLOSSARY[k]; return g ? { title: g[0], text: g[1] } : null; }
export { metricsOf };
