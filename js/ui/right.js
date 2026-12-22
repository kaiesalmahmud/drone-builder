// Right panel: overall verdict, key metrics with target-band gauges and change deltas, and design checks
// that explain why they matter and how to fix them (with one-click fixes where safe).
import { h } from './panels.js';
import { BUILD_ACTION, stepForCheck } from '../assemble.js';
import { summarize } from '../physics/checks.js';
import { CHECK_HELP, PRINTED_HELP, GUIDE } from '../learn/content.js';
import { AUTOFIX } from '../learn/engine.js';
import { LESSON_FOR_CHECK, LESSON_NAMES, lessonURL } from '../links.js';
import { targetsFor } from '../data/purposes.js';

const $ = (s) => document.querySelector(s);

export function metricDefs(ctx) {
  const a = ctx.analysis, m = ctx.metrics, b = ctx.state.build, mt = a.r.frame.mtow_g / 1000;
  const target = b.mission?.endurance_min || 0, tg = targetsFor(b);
  const lv = (id) => ctx.checks.find((c) => c.id === id)?.level || '';
  return [
    { k: 'endurance', label: 'Flight time', term: 'dod', v: m.endurance.toFixed(1), unit: 'min', better: 1, fmtD: (d) => d.toFixed(1),
      sub: target ? `target ${target} min · hover, ${(b.usableFrac * 100).toFixed(0)}% of pack` : `hover, ${(b.usableFrac * 100).toFixed(0)}% of pack`, lvl: target ? (m.endurance >= target ? 'pass' : 'warn') : '',
      gauge: { min: 0, max: Math.max(target * 1.6, m.endurance * 1.25, 10), val: m.endurance, bands: target ? [[0, target, 'warn'], [target, 1e9, 'pass']] : [], mark: target || null } },
    { k: 'tw', label: 'Thrust / weight', term: 'tw', v: m.tw.toFixed(2), unit: '', better: 1, fmtD: (d) => d.toFixed(2), sub: `${(a.max.thrustN / 9.80665).toFixed(1)} kgf max thrust`, lvl: lv('tw'),
      gauge: { min: 0, max: Math.max(4, tg.tw[0] * 1.4), val: m.tw, bands: [[0, tg.tw[1], 'fail'], [tg.tw[1], tg.tw[0], 'warn'], [tg.tw[0], 99, 'pass']], mark: tg.tw[0] } },
    { k: 'hover', label: 'Hover throttle', term: 'hover', v: (m.hover * 100).toFixed(0), unit: '%', better: -1, fmtD: (d) => (d * 100).toFixed(0), sub: `busiest motor · ${a.hover.rpm.toFixed(0)} RPM`, lvl: lv('hover'),
      gauge: { min: 0, max: 100, val: m.hover * 100, bands: [[0, tg.hover[0], 'pass'], [tg.hover[0], tg.hover[1], 'warn'], [tg.hover[1], 100, 'fail']], mark: tg.hover[0] } },
    { k: 'auw', label: 'All-up weight', term: 'auw', v: m.auw.toFixed(2), unit: 'kg', better: -1, fmtD: (d) => d.toFixed(2), sub: `frame MTOW ${mt.toFixed(1)} kg`, lvl: lv('mtow'),
      gauge: { min: 0, max: mt * 1.15, val: m.auw, bands: [[0, mt * 0.9, 'pass'], [mt * 0.9, mt, 'warn'], [mt, 1e9, 'fail']] } },
    { k: 'gpw', label: 'Efficiency', term: 'gpw', v: m.gpw.toFixed(2), unit: 'g/W', better: 1, fmtD: (d) => d.toFixed(2), sub: `${a.hover.power.toFixed(0)} W to hover`, lvl: lv('eff') },
    { k: 'cost', label: 'Hardware cost', v: `$${Math.round(m.cost).toLocaleString('en-US')}`, unit: '', better: -1, fmtD: (d) => `$${Math.abs(d).toFixed(0)}`, sub: 'list prices + est. battery', lvl: '' },
    { k: 'maxI', label: 'Max current', term: 'crate', v: m.maxI.toFixed(0), unit: 'A', better: -1, fmtD: (d) => d.toFixed(0), sub: `${m.motorI.toFixed(1)} A per motor · hover ${a.hover.current.toFixed(0)} A`, lvl: [lv('pdb'), lv('motorI'), lv('escI')].includes('fail') ? 'fail' : [lv('motorI'), lv('escI')].includes('warn') ? 'warn' : '' },
    { k: 'survivable', label: 'Motor-out', term: 'motorout', v: `${m.survivable}/${m.n}`, unit: '', better: 1, fmtD: (d) => d.toFixed(0), sub: m.yawOnly ? `${m.yawOnly} more if yaw is sacrificed` : m.n <= 4 ? 'quads cannot survive one' : 'full control after any failure', lvl: lv('motorout') },
    { k: 'cg', label: 'CG offset', term: 'cg', v: m.cg.toFixed(1), unit: 'mm', better: -1, fmtD: (d) => d.toFixed(1), sub: `${(a.mp.cg[1] * 1000).toFixed(0)} mm vertical vs hub`, lvl: lv('cg') },
    { k: 'inertia', label: 'Inertia', term: 'inertia', v: `${a.mp.J[0].toFixed(2)} · ${a.mp.J[4].toFixed(2)} · ${a.mp.J[8].toFixed(2)}`, unit: 'kg·m²', sub: 'pitch · yaw · roll', lvl: '' },
  ];
}

// ghost: the value before the last edit (a faint tick); from: where the needle was last drawn (it slides)
function gauge(g, ghost = null, from = null) {
  const span = g.max - g.min, pct = (v) => `${Math.max(0, Math.min(100, (v - g.min) / span * 100))}%`;
  const needle = h('b', { class: 'needle', style: `left:${pct(from ?? g.val)}` });
  if (from != null && from !== g.val) requestAnimationFrame(() => requestAnimationFrame(() => { needle.classList.add('slide'); needle.style.left = pct(g.val); }));
  return h('div', { class: 'gauge' },
    ...g.bands.map(([a, b, c]) => h('i', { class: `band ${c}`, style: `left:${pct(a)};width:calc(${pct(Math.min(b, g.max))} - ${pct(a)})` })),
    g.mark != null ? h('i', { class: 'mark', style: `left:${pct(g.mark)}` }) : null,
    ghost != null && Math.abs(ghost - g.val) > span * 0.004 ? h('i', { class: 'ghostmark', title: 'Before your last edit', style: `left:${pct(ghost)}` }) : null,
    needle);
}
// count a number in a formatted value from its last shown value to the new one
const NUM = /-?\d+(?:\.\d+)?/, shown = {}, tweens = {};
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function countTo(el, k, text) {
  cancelAnimationFrame(tweens[k]);
  const m = text.match(NUM), prev = shown[k]; shown[k] = m ? +m[0] : null;
  if (!m || prev == null || prev === +m[0] || still()) { el.textContent = text; return; }
  const to = +m[0], dec = (m[0].split('.')[1] || '').length, t0 = performance.now(), D = 450;
  const step = (t) => { const u = Math.min(1, (t - t0) / D), e = 1 - (1 - u) ** 3; el.textContent = text.replace(NUM, (prev + (to - prev) * e).toFixed(dec)); if (u < 1) tweens[k] = requestAnimationFrame(step); };
  el.textContent = text.replace(NUM, prev.toFixed(dec)); tweens[k] = requestAnimationFrame(step);
}
const lastNeedle = {}, prevShown = {};

export function verdictOf(checks) {
  const s = summarize(checks), fails = checks.filter((c) => c.level === 'fail');
  const lvl = s.fail ? 'fail' : s.warn ? 'warn' : 'pass';
  const title = s.fail ? 'Not ready to fly' : s.warn ? 'Flyable, with cautions' : 'Ready to fly';
  const sub = s.fail ? `${s.fail} blocking issue${s.fail > 1 ? 's' : ''}. Start with: ${fails[0].title}` : s.warn ? `${s.warn} caution${s.warn > 1 ? 's' : ''} to review` : 'All design checks pass';
  return { s, fails, lvl, title, sub, icon: s.fail ? '✗' : s.warn ? '!' : '✓' };
}
export function renderVerdict(ctx) {
  const el = $('#verdict'); if (!el) return;
  let { s, fails, lvl, title, sub, icon } = verdictOf(ctx.checks);
  if (ctx.state.simple) {
    // plain words; cautions are notes for later, not an alarm
    if (s.fail) { title = 'Not ready to fly yet'; sub = `${s.fail} thing${s.fail > 1 ? 's' : ''} to fix first. Start with: ${fails[0].title}`; }
    else if(s.warn) { lvl='warn'; icon='!'; title='Ready for simulation'; sub=s.warn===1?'Review one caution before building.':'Review '+s.warn+' cautions before building.'; }
    else { lvl='pass'; icon='✓'; title='Simulation checks passed'; sub='No issues found in this model.'; }
  }
  el.className = `verdict ${lvl}`; el.innerHTML = '';
  const rb = document.querySelector('#btnResults'); if (rb) { rb.dataset.lvl = lvl; rb.title = title; }
  el.append(...[h('div', { class: 'v-icon' }, icon), h('div', { class: 'v-txt' }, h('b', {}, title), h('span', {}, sub), h('span', { class: 'disc' }, 'Estimate only: verify on the bench before flying.')),
    s.fail ? h('button', { onclick: () => { ctx.ui.openCheck = fails[0].id + fails[0].title; ctx.state.checkFilter = 'issues'; renderChecks(ctx); document.querySelector('.check.open')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 'Show') : null].filter(Boolean));
}

const CORE = ['endurance', 'tw', 'hover', 'auw'];
// simple view: everyday names and one-line meanings for the four key numbers
const PLAIN = {
  cost: () => ({ label: 'Estimated cost', sub: 'parts with known prices + battery estimate' }),
  cg: () => ({ label: 'Balance offset', sub: 'how far the weight sits from the centre' }),
  endurance: () => ({ sub: 'minutes of hovering on one battery' }),
  tw: (m) => ({ label: 'Spare lift', v: m.tw.toFixed(1), unit: '×', sub: 'how many times its own weight it can lift', fmtD: (d) => d.toFixed(1) }),
  hover: () => ({ label: 'Throttle to hover', sub: 'lower leaves more room to steer' }),
  auw: () => ({ label: 'Weight', sub: 'everything on board, battery included' }),
};
const CHART_FOR = { endurance: 'capacity', tw: 'thrust', hover: 'thrust', auw: 'mass', gpw: 'props', maxI: 'thrust', survivable: 'motorout', cg: 'mass', inertia: 'mass' };
export function renderMetrics(ctx) {
  const el = $('#metrics'); el.innerHTML = '';
  const base = ctx.baseline, more = !!ctx.ui.moreMetrics;
  const simple = ctx.state.simple;
  const defs = metricDefs(ctx).map((d) => (simple && PLAIN[d.k] ? { ...d, ...PLAIN[d.k](ctx.metrics) } : d));
  // the motor-out card joins the core set when the mission asks for redundancy or the build has >4 motors
  const core = simple ? [...CORE,'cost','cg'] : [...CORE, ...(ctx.metrics.n > 4 || ctx.state.build.mission?.redundancy === 'motorout' ? ['survivable'] : [])];
  for (const d of defs) {
    if ((simple || !more) && !core.includes(d.k)) continue;
    const raw = ctx.metrics[d.k], prev = base?.[d.k];
    let delta = null;
    if (prev != null && typeof raw === 'number' && Math.abs(raw - prev) > 1e-6 && d.fmtD && d.fmtD(Math.abs(raw - prev)).replace(/[$0.]/g, '') !== '') {
      const dd = raw - prev, good = dd * d.better > 0;
      delta = h('span', { class: `delta ${good ? 'good' : 'bad'}`, title: 'Change from before your last edit' }, `${dd > 0 ? '▲' : '▼'} ${d.fmtD(Math.abs(dd))}`);
    }
    const chart = ['endurance', 'tw', 'hover', 'auw', 'gpw', 'maxI', 'survivable', 'cg', 'cost'].includes(d.k);
    const animate = !ctx.liveDrag && !still(), num = h('span', { class: 'num' });
    if (animate) countTo(num, d.k, d.v); else { num.textContent = d.v; shown[d.k] = +(d.v.match(NUM)?.[0] ?? NaN); }
    const ghost = d.gauge && prev != null ? (d.k === 'hover' ? prev * 100 : prev) : null, from = animate ? lastNeedle[d.k] : null;
    if (d.gauge) lastNeedle[d.k] = d.gauge.val;
    const flash = animate && delta && prevShown[d.k] != null && prevShown[d.k] !== d.v ? (delta.classList.contains('good') ? 'flash-good' : 'flash-bad') : '';
    prevShown[d.k] = d.v;
    el.append(h('div', { class: `metric ${d.lvl || ''} ${d.k === 'inertia' ? 'wide' : ''} ${chart ? 'click' : ''} ${flash}`, title: chart ? 'Click: how is this calculated?' : '', onclick: chart ? (e) => { if (!e.target.closest('.term')) ctx.inspect?.(d.k); } : null },
      h('div', { class: 'k' }, d.term ? h('span', { class: 'term', 'data-term': d.term }, d.label) : d.label, chart ? h('span', { class: 'go' }, 'how? ›') : null),
      h('div', { class: 'vrow' }, h('div', { class: 'v' }, num, h('small', {}, d.unit)), delta),
      d.gauge ? gauge(d.gauge, ghost, from) : null,
      h('div', { class: 's' }, d.sub)));
  }
  if (!more && el.children.length % 2) el.lastChild.classList.add('wide');
  if (simple) return;
  const hidden = defs.length - core.length;
  el.append(h('button', { class: 'metrics-more', onclick: () => { ctx.ui.moreMetrics = !more; renderMetrics(ctx); } }, more ? 'Fewer numbers' : `More numbers (${hidden}): efficiency, cost, current, CG`));
  if (!more) return;
  const a = ctx.analysis;
  const src = a.unit.mode === 'table' ? (a.unit.otherVoltage ? 'Test data, extrapolated to this voltage' : `Measured ${a.r.motor.source || 'KDE'} test data`) : 'Physics model, untested pairing (low confidence)';
  el.append(h('div', { class: `metric wide datasrc ${a.unit.mode === 'table' && !a.unit.otherVoltage ? 'pass' : 'warn'}` }, h('div', { class: 'k' }, 'Propulsion numbers come from'), h('div', { class: 's' }, src)));
}

export function renderChecks(ctx) {
  if (ctx.state.simple) return renderChecksSimple(ctx);
  const head = document.querySelector('.checkhead h3'); if (head) head.textContent = 'Design checks';
  const s = summarize(ctx.checks);
  $('#checkSummary').innerHTML = (ctx.state.checkFilter || 'issues') === 'issues' ? '' : ['fail', 'warn', 'pass', 'info'].filter((l) => s[l]).map((l) => `<span class="lvl-${l}">${s[l]} ${l}</span>`).join('');
  const f = $('#checkFilter'); f.innerHTML = '';
  const filt = ctx.state.checkFilter || 'issues';
  const chips = [['issues', `Problems (${s.fail + s.warn})`], ['all', `All ${ctx.checks.length}`]];
  if (filt !== 'issues') chips.push(['Electrical', 'Electrical'], ['Compatibility', 'Compat.'], ['Wiring', 'Wiring'], ['Geometry', 'Geometry'], ['Printed parts', 'Printed']);
  for (const [k, label] of chips) f.append(h('button', { class: filt === k ? 'on' : '', onclick: () => { ctx.state.checkFilter = k; renderChecks(ctx); } }, label));
  const order = { fail: 0, warn: 1, info: 2, pass: 3 };
  const list = ctx.checks.filter((c) => filt === 'all' || (filt === 'issues' ? (c.level === 'fail' || c.level === 'warn') : c.cat === filt)).sort((x, y) => order[x.level] - order[y.level]);
  const el = $('#checks'); el.innerHTML = '';
  if (!list.length) el.append(h('div', { class: 'empty' }, filt === 'issues' ? '✓ No failing or caution checks. Nice work.' : 'Nothing in this category.'));
  for (const c of list) el.append(checkCard(ctx, c));
  if (filt === 'issues' && (s.pass || s.info)) el.append(h('div', { class: 'passed-line' }, h('span', {}, `✓ ${s.pass} checks passed${s.info ? ` · ${s.info} notes` : ''}`), h('button', { class: 'ghost', onclick: () => { ctx.state.checkFilter = 'all'; renderChecks(ctx); } }, 'Show all')));
}

// simple view: only what blocks flight, explained in words; cautions fold into "notes for later"
function renderChecksSimple(ctx) {
  const head = document.querySelector('.checkhead h3'); if (head) head.textContent = 'Things to fix';
  $('#checkSummary').innerHTML = ''; $('#checkFilter').innerHTML = '';
  const fails = ctx.checks.filter((c) => c.level === 'fail'), warns = ctx.checks.filter((c) => c.level === 'warn');
  const el = $('#checks'); el.innerHTML = '';
  if (!fails.length && !warns.length) el.append(h('div', { class: 'empty' }, '✓ Nothing to fix.'));
  for (const c of fails) el.append(checkCard(ctx, c, { plain: true }));
  if (warns.length) {
    const open = !!ctx.ui.simpleNotes;
    el.append(h('button', { class: 'notes-tog', 'aria-expanded': String(open), onclick: () => { ctx.ui.simpleNotes = !open; renderChecks(ctx); } }, `${open ? '▾' : '▸'} ${warns.length} note${warns.length > 1 ? 's' : ''} to read before you build`, h('span', {}, warns.some((c) => BUILD_ACTION.has(c.id)) ? 'not blockers, but at least one needs a change when you build' : 'not blockers, but worth knowing')));
    if (open) for (const c of warns) el.append(checkCard(ctx, c, { plain: true }));
  }
}
function checkCard(ctx, c, { plain = false } = {}) {
  const key = c.id + c.title, open = ctx.ui.openCheck === key;
  const help = CHECK_HELP[c.id] || (c.cat === 'Printed parts' ? PRINTED_HELP : null);
  const card = h('div', { class: `check ${c.level} ${open ? 'open' : ''}`, onclick: (e) => { if (e.target.closest('button,a')) return; ctx.ui.openCheck = open ? null : key; renderChecks(ctx); } },
    h('div', { class: 't' }, h('span', { class: `dot ${c.level}` }), h('b', {}, c.title), BUILD_ACTION.has(c.id) && c.level !== 'pass' && c.level !== 'info' ? h('span', { class: 'bt', title: 'Needs a change when you build it' }, 'when building') : null, plain ? null : h('span', { class: 'v' }, c.value)),
    h('div', { class: 'd' }, plain && help ? help.why : c.detail));
  if (open) {
    const ex = h('div', { class: 'ck-more' });
    if (help) {
      if (plain) ex.append(h('div', { class: 'ck-tech' }, h('b', {}, 'In numbers: '), `${c.value} · ${c.detail}`));
      else ex.append(h('div', { class: 'ck-why' }, h('b', {}, 'Why it matters: '), help.why));
      if (help.fix?.length && c.level !== 'pass') ex.append(h('div', { class: 'ck-fix' }, h('b', {}, 'How to fix'), h('ul', {}, ...help.fix.map((x) => h('li', {}, x)))));
      const row = h('div', { class: 'row' });
      if(c.id==='crate' && ['warn','fail'].includes(c.level)){
        const pack=ctx.analysis.r.pack;
        const required = Math.ceil(ctx.analysis.max.currentFull/(0.6*pack.capAh));
        ex.append(h('div',{class:'ck-fix'},h('b',{},'Replacement pack target · '+required+'C or higher'),
          h('p',{},'For the same voltage, capacity and pack count, this meets the simulator’s current margin. Verify the pack specifications and weight. Enter only the rating printed on the replacement.')));
      }
      const af = help.autofix && AUTOFIX[help.autofix];
      if (af && c.level !== 'pass' && (!af.when || af.when(ctx.analysis))) row.append(h('button', { class: 'primary', onclick: () => { ctx.set((B) => af.run(B, ctx.analysis)); ctx.toast(`Fixed: ${af.label}`); } }, `${af.label}`));
      if (BUILD_ACTION.has(c.id) && c.level !== 'pass' && c.level !== 'info') row.append(h('button', { onclick: () => ctx.goAssemble?.(stepForCheck(c.id)) }, 'Show the build step'));
      if (help.slot && GUIDE[help.slot]) row.append(h('button', { onclick: () => ctx.focusSlot(help.slot) }, 'Show me'), h('button', { class: 'ghost', onclick: () => ctx.openGuide(help.slot) }, `About ${GUIDE[help.slot].name.toLowerCase()}`));
      if (c.src) row.append(h('a', { class: 'src', href: c.src, target: '_blank', rel: 'noopener' }, 'source'));
      const L = LESSON_FOR_CHECK[c.id]; if (L) row.append(h('a', { class: 'to-lesson', href: lessonURL(L) }, `Lesson: ${LESSON_NAMES[L]}`));
      ex.append(row);
    } else if (c.src) ex.append(h('a', { class: 'src', href: c.src, target: '_blank', rel: 'noopener' }, 'source'));
    card.append(ex);
  } else if (help && c.level !== 'pass' && c.level !== 'info') card.append(h('div', { class: 'ck-hint' }, plain ? 'How to fix' : 'Why & how to fix'));
  return card;
}
