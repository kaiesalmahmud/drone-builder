// Build mode: the step-by-step build guide in the left panel, with the current step's parts lit up
// in 3D. Progress and the "I have it" parts checklist are kept in localStorage on this device.
import { h } from './panels.js';
import { buildGuide } from '../assemble.js';
import { arduParams, download } from '../export.js';
import { openWiringSheet } from './wiring.js';
import { shownChecks } from '../plainChecks.js';

import { designKey, readSaved, shortages, stock as have, setStock } from '../workshop.js';
export let asmProgress = { done: {}, open: null };
let progressKey;
function syncProgress(ctx) {
  const key = 'ldb.assemble.v2.' + designKey(ctx.state.build);
  if (key !== progressKey) {
    progressKey = key;
    asmProgress = readSaved(key, { done: {}, open: null });
  }
}
const save = () => localStorage.setItem(progressKey, JSON.stringify(asmProgress));

let cache = null;
export function currentGuide(ctx) {
  syncProgress(ctx);
  const checks = shownChecks(ctx);
  // what blocks the build follows the verdict on screen; a caution that is only softened away stays as a note on its step
  if (!cache || cache.a !== ctx.analysis || cache.checks !== checks) cache = { a: ctx.analysis, checks, g: buildGuide(ctx.analysis, checks.map((c, i) => (ctx.checks[i].level === 'warn' ? ctx.checks[i] : c)), ctx.printed) };
  return cache.g;
}
export function currentStep(ctx) {
  const g = currentGuide(ctx);
  return g.steps.find((s) => s.id === asmProgress.open) || g.steps.find((s) => !asmProgress.done[s.id]) || g.steps.at(-1);
}
export const assembleSlots = (ctx) => currentStep(ctx)?.slots || [];
export function openStep(ctx, id) { syncProgress(ctx); asmProgress.open = id; save(); ctx.onAssembleStep?.(); ctx.rerenderLeft(); }

const WIRING_STAGES = new Set(['power', 'fc']);
const link = ([label, url]) => h('a', { href: url, target: '_blank', rel: 'noopener' }, `${label}`);

export function renderAssemble(ctx) {
  const g = currentGuide(ctx), cur = currentStep(ctx);
  const total = g.steps.length, doneN = g.steps.filter((s) => asmProgress.done[s.id]).length;
  const el = [];
  el.push(h('div', { class: 'as-head' },
    h('div', { class: 'as-top' }, h('span', {}, 'Real build guide'), h('span', { class: 'muted' }, `${doneN} of ${total} steps done`)),
    h('div', { class: 'as-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': doneN }, h('i', { style: `width:${(doneN / total) * 100}%` })),
  ));
  el.push(h('div',{ class:'as-overview' },
    h('p', { class: 'as-lede' }, h('b', {}, ctx.state.build.name || 'Your drone'), h('br'), 'Check off each step as you go. Each hardware configuration has its own checklist.'),
    h('button', { class:'as-practice', onclick: () => ctx.workshop('Build') },
      h('span',{},'Practice on the 3D workbench'),h('span',{'aria-hidden':true},'→')),
    h('div', { class: 'as-tools' },
      h('button', { onclick: () => printBook(ctx) }, 'Printable build book'),
      h('button', { onclick: () => openWiringSheet(ctx) }, 'Wiring sheet'),
      doneN ? h('button', { class: 'ghost', onclick: () => { if (confirm('Clear the ticks on every build step?')) { asmProgress.done = {}; asmProgress.open = null; save(); ctx.onAssembleStep?.(); ctx.rerenderLeft(); } } }, 'Start over') : null)));
  if (g.blocked.length) el.push(h('div', { class: 'as-block' },
    h('b', {}, `Fix ${g.blocked.length === 1 ? 'one problem' : `${g.blocked.length} problems`} in the design before you build`),
    h('ul', {}, ...g.blocked.map((c) => h('li', {}, c.title))),
    h('button', { class: 'primary', onclick: () => ctx.goFix?.(g.blocked[0]) }, 'Fix it in Design')));

  for (const st of g.stages) {
    const sd = st.steps.filter((s) => asmProgress.done[s.id]).length, open = st.steps.includes(cur);
    const sec = h('section', { class: `as-stage ${open ? 'open' : ''} ${sd === st.steps.length ? 'done' : ''}` },
      h('button', { class: 'as-sh', 'aria-expanded': String(open), onclick: () => openStep(ctx, (st.steps.find((s) => !asmProgress.done[s.id]) || st.steps[0]).id) },
        h('span', { class: 'as-si' }, sd === st.steps.length ? '✓' : g.stages.indexOf(st) + 1), h('b', {}, st.title), h('span', { class: 'as-sc' }, `${sd}/${st.steps.length}`)));
    if (open) {
      sec.append(h('p', { class: 'as-intro' }, st.intro));
      for (const s of st.steps) {
        const done = !!asmProgress.done[s.id], isCur = s === cur;
        const row = h('div', { class: `as-step ${isCur ? 'cur' : ''} ${done ? 'done' : ''} ${s.checks.some((c) => c.level === 'fail') ? 'bad' : s.fix || s.checks.some((c) => c.level === 'warn' && c.id !== 'motorI') ? 'warn' : ''}` },
          h('div', { class: 'as-row' },
            h('button', { class: 'as-tick', disabled: !!g.blocked.length, title: done ? 'Mark as not done' : 'Mark as done', 'aria-pressed': String(done), onclick: () => { toggle(s.id); ctx.rerenderLeft(); } }, done ? '✓' : ''),
            h('button', { class: 'as-st', 'aria-expanded': String(isCur), onclick: () => openStep(ctx, s.id), html: s.title })));
        if (isCur) row.append(stepBody(ctx, g, st, s));
        sec.append(row);
      }
    }
    el.push(sec);
  }
  return el;
}

function toggle(id) { if (asmProgress.done[id]) delete asmProgress.done[id]; else asmProgress.done[id] = 1; save(); }

function stepBody(ctx, g, st, s) {
  const body = h('div', { class: 'as-body' }, h('ol', { class: 'as-do' }, ...s.do.map((d) => h('li', { html: d }))));
  if (s.kit) body.append(kitBox(ctx, g));
  if (s.table === 'motors') body.append(motorTable(g.motors));
  for (const c of s.checks || []) body.append(checkNote(ctx, c));
  if (s.why) body.append(h('p', { class: 'as-why' }, h('b', {}, 'Why: '), s.why));
  const tools = h('div', { class: 'as-acts' });
  if (st.id === 'setup') tools.append(h('button', {onclick: () => ctx.workshop('Setup', s.id)}, 'Practice this step'));
  if (s.params && !g.blocked.length) tools.append(h('button', { onclick: () => { download(`${ctx.state.build.name || 'drone'}.param`, arduParams(ctx.analysis)); ctx.toast('Settings file downloaded'); } }, 'Download the settings file (.param)'));
  if (s.fly) tools.append(h('button', { onclick: () => ctx.goMode('fly') }, 'Open the simulator'));
  if (WIRING_STAGES.has(st.id)) tools.append(h('button', { onclick: () => ctx.workshop('Wire') }, 'Practice wiring'), h('button', { class: 'ghost', onclick: () => openWiringSheet(ctx) }, 'Show the wiring sheet'));
  if (s.slots.length && !WIRING_STAGES.has(st.id)) tools.append(h('button', { onclick: () => ctx.workshop('Discover', s.slots[0]) }, 'Inspect in 3D'));
  if (tools.childNodes.length) body.append(tools);
  if (s.src?.length) body.append(h('div', { class: 'as-src' }, h('span', {}, 'Based on: '), ...s.src.flatMap((x, i) => [i ? ' · ' : '', link(x)])));
  const next = () => { const i = g.steps.indexOf(s); asmProgress.done[s.id] = 1; asmProgress.open = (g.steps.slice(i + 1).find((x) => !asmProgress.done[x.id]) || g.steps.find(x => !asmProgress.done[x.id]) || s).id; save(); ctx.onAssembleStep?.(); ctx.rerenderLeft(); requestAnimationFrame(() => document.querySelector('.as-step.cur')?.scrollIntoView({ block: 'nearest' })); };
  const last = s === g.steps.at(-1);
  body.append(h('div', { class: 'as-nav' }, h('button', { class: 'primary', disabled: !!g.blocked.length, onclick: next }, g.blocked.length ? 'Preview only · fix design first' : last && g.steps.every(x => x === s || asmProgress.done[x.id]) ? '✓ Done: the build is complete' : '✓ Done, next step')));
  return body;
}

function checkNote(ctx, c) {
  const fail = c.level === 'fail';
  return h('div', { class: `as-check ${c.level}` },
    h('b', {}, fail ? '✗ Must be fixed in the design: ' : '! From your design checks: ', c.title),
    c.why ? h('p', {}, c.why) : h('p', {}, c.detail),
    c.fix?.length ? h('ul', {}, ...c.fix.map((f) => h('li', {}, f))) : null,
    fail ? h('button', { onclick: () => ctx.goFix?.(c) }, 'Fix it in Design') : null);
}

function motorTable(m) {
  return h('div', { class: 'as-mtw' }, h('table', { class: 'as-mt' },
    h('tr', {}, h('th', {}, 'Output'), h('th', {}, 'Motor position'), h('th', {}, 'Spin'), m.coax ? null : h('th', { title: 'The order Mission Planner\'s motor test spins them' }, 'Test')),
    ...m.rows.map((r) => h('tr', {}, h('td', {}, r.out), h('td', {}, r.place), h('td', { title: r.spin === 'CW' ? 'clockwise' : 'anticlockwise' }, r.spin === 'CW' ? '↻ CW' : 'CCW'), m.coax ? null : h('td', {}, r.test)))),
    h('p', {}, 'Front is where the flight controller\'s arrow points. CW = clockwise, CCW = anticlockwise, seen from above.' + (m.coax ? '' : ' Test = the order of Mission Planner\'s motor test.')));
}

// ---------------------------------------------------------------- parts and tools checklist
function kitBox(ctx, g) {
  const box = h('div', { class: 'kit' }), sum = h('div', { class: 'kit-sum' }), heads = [];
  // ticking updates the row and the counts in place, so keyboard focus stays where it is
  const refresh = () => {
    const need = shortages(g.kit, have);
    sum.className = `kit-sum ${need.length ? '' : 'ok'}`; sum.innerHTML = '';
    sum.append(need.length ? `${need.length} item${need.length > 1 ? 's' : ''} still to get` : '✓ You have everything you need',
      need.length ? h('span', {}, h('button', { onclick: () => copyList(ctx, need) }, 'Copy shopping list'), h('button', { class: 'ghost', onclick: () => download(`${ctx.state.build.name || 'drone'}-shopping-list.csv`, shoppingCSV(need), 'text/csv') }, '.csv')) : '');
    for (const [el, items] of heads) el.textContent = `${items.filter((i) => have[i.key] >= i.qty).length}/${items.length}`;
  };
  box.append(h('p', {}, 'Enter how many you own. The list shows how many you need.'), sum);
  for (const grp of [...new Set(g.kit.map((i) => i.group))]) {
    const items = g.kit.filter((i) => i.group === grp), count = h('span');
    heads.push([count, items]);
    box.append(h('div', { class: 'kit-g' }, h('h5', {}, grp, count),
      ...items.map((i) => {
        const row = h('label', { class: `kit-i ${have[i.key] >= i.qty ? 'have' : ''}` },
          h('input', { type: 'number', min: 0, step: 1, style: 'width:55px', 'aria-label': 'Owned '+i.name, value: have[i.key] || 0, onchange: e => { setStock(i.key, e.target.value); e.target.value = have[i.key]; row.classList.toggle('have', have[i.key] >= i.qty); refresh(); } }),
          h('span', { class: 'kq' }, `${i.qty}×`),
          h('span', { class: 'kn' }, i.name, i.optional ? h('em', {}, ' (optional)') : null, i.note ? h('small', {}, i.note) : null));
        return row;
      })));
  }
  refresh();
  return box;
}
const shoppingText = (items) => items.map((i) => `${i.qty} × ${i.name}${i.note ? ` (${i.note})` : ''}`).join('\n');
const shoppingCSV = (items) => 'Qty,Item,Note\n' + items.map((i) => [i.qty, i.name, i.note].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
function copyList(ctx, items) {
  const text = shoppingText(items);
  (navigator.clipboard?.writeText(text) || Promise.reject()).then(() => ctx.toast('Shopping list copied'), () => download(`${ctx.state.build.name || 'drone'}-shopping-list.txt`, text));
}

// ---------------------------------------------------------------- printable build book
function printBook(ctx) {
  const g = currentGuide(ctx), name = ctx.state.build.name || 'Drone';
  const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const motors = `<table><tr><th>Plug into</th><th>Motor position</th><th>Spin (from above)</th>${g.motors.coax ? '' : '<th>Test</th>'}</tr>${g.motors.rows.map((r) => `<tr><td>${r.out}</td><td>${r.place}</td><td>${r.spin}</td>${g.motors.coax ? '' : `<td>${r.test}</td>`}</tr>`).join('')}</table>`;
  const kit = [...new Set(g.kit.map((i) => i.group))].map((grp) => `<h3>${e(grp)}</h3><ul class="ck">${g.kit.filter((i) => i.group === grp).map((i) => `<li>${i.qty} × ${e(i.name)}${i.optional ? ' <i>(optional)</i>' : ''}${i.note ? `<br><small>${e(i.note)}</small>` : ''}</li>`).join('')}</ul>`).join('');
  const stages = g.stages.map((st, i) => `<h2>${i + 1}. ${e(st.title)}</h2><p class="intro">${e(st.intro)}</p>${st.steps.map((s) => `<div class="step"><h3>${s.title}</h3><ol>${s.do.map((d) => `<li>${d}</li>`).join('')}</ol>${s.table === 'motors' ? motors : ''}${(s.checks || []).map((c) => `<p class="note"><b>${c.level === 'fail' ? 'Must be fixed in the design' : 'From your design checks'}: ${e(c.title)}</b><br>${e(c.why || c.detail)}${c.fix?.length ? `<br>${c.fix.map(e).join(' ')}` : ''}</p>`).join('')}${s.why ? `<p class="why"><b>Why:</b> ${e(s.why)}</p>` : ''}${s.src?.length ? `<p class="src">Based on: ${s.src.map(([l, u]) => `${e(l)} (${e(u)})`).join(' · ')}</p>` : ''}</div>`).join('')}`).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${e(name)}: build book</title><style>
body{font:14px/1.5 Barlow,system-ui,sans-serif;color:#14212e;max-width:860px;margin:28px auto;padding:0 22px}h1{margin:0 0 4px;font-size:24px}h2{margin-top:30px;border-bottom:2px solid #d5dee4;padding-bottom:4px;font-size:19px}h3{font-size:15px;margin:16px 0 4px}
.step{break-inside:avoid;margin-bottom:10px}.intro{color:#475766;margin-top:0}ol{margin:4px 0;padding-left:22px}li{margin:2px 0}.why,.src{color:#475766;font-size:12.5px;margin:4px 0}.note{background:#fdf4e0;border-left:3px solid #d9a21b;padding:6px 10px;font-size:13px}
table{border-collapse:collapse;margin:8px 0;font-size:13px}td,th{border:1px solid #d5dee4;padding:4px 8px;text-align:left}ul.ck{list-style:square;padding-left:22px}small{color:#475766}.warn{border:2px solid #c22f2f;padding:8px 12px;border-radius:6px;color:#c22f2f}
@media print{body{margin:0}a{color:inherit}}</style></head><body>
<h1>${e(name)}: build book</h1><p>${g.steps.length} steps from parts to first flight. Generated by Drone Builder on ${new Date().toLocaleDateString()}. Estimates only: verify on the bench, and keep the props off until the last stage.</p>
${g.blocked.length ? `<p class="warn"><b>This design has ${g.blocked.length} problem(s) to fix before building:</b> ${g.blocked.map((c) => e(c.title)).join('; ')}</p>` : ''}
<h2>Parts, extras and tools</h2>${kit}${stages}</body></html>`;
  download(`${name}-build-book.html`, html, 'text/html');
  ctx.toast('Build book downloaded: open it and print');
}
