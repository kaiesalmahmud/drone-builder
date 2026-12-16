// Guided first build: four short steps beside the live 3D view (purpose → size & payload → goals →
// pick a suggestion), ending in the full editor. Each step changes the real build, so the drone and
// the numbers respond as the user answers.
import { h } from './panels.js';
import { PURPOSES } from '../data/purposes.js';
import { defaultBuild } from '../data/components.js';
import { suggestBuilds, explainBuild } from '../learn/engine.js';

const SIZES = [
  { key: 'small', preset: 'small', label: 'Small', sub: '≈ 550 mm · fits a backpack', max: 600 },
  { key: 'medium', preset: 'quad', label: 'Medium', sub: '≈ 1 m · car boot', max: 1000 },
  { key: 'large', preset: 'octo', label: 'Large', sub: '≈ 1.3 m · heavy lift, van', max: 1400 },
];
let st = null;

export function openGuided(ctx) {
  st = { step: 0, purpose: ctx.state.build.mission?.purpose || 'general', size: 'medium', payload: ctx.state.build.payload?.mass_g || 0, endurance: 20, motorout: false, result: null };
  ctx.goMode('build');
  render(ctx);
  ctx.sheet?.(matchMedia('(max-width: 839px)').matches ? 'left' : null);
}
export function closeGuided() { document.querySelector('#guided')?.remove(); st = null; }

function setMission(ctx) {
  ctx.set((B) => {
    B.mission = { ...(B.mission || {}), purpose: st.purpose, payload_g: st.payload, endurance_min: st.endurance, redundancy: st.motorout ? 'motorout' : 'any', maxSize_mm: SIZES.find((s) => s.key === st.size).max };
    B.payload.mass_g = st.payload;
  });
}

function render(ctx) {
  const host = document.querySelector('#left');
  host.querySelector('#guided')?.remove();
  const steps = ['Purpose', 'Size', 'Goals', 'Your drone'];
  const body = h('div', { class: 'sheet-body gd-body' });
  const sheet = h('div', { id: 'guided', class: 'sheet' },
    h('div', { class: 'sheet-bar' }, h('span', {}, `Guided design · step ${st.step + 1} of 4`), h('button', { class: 'x', 'aria-label': 'Close', title: 'Close', onclick: closeGuided }, '✕')),
    h('div', { class: 'gd-steps' }, ...steps.map((s, i) => h('span', { class: i === st.step ? 'on' : i < st.step ? 'done' : '' }, i < st.step ? '✓ ' : '', s))),
    body);
  const nav = (back, next, nextLabel = 'Next →') => h('div', { class: 'gd-nav' },
    back ? h('button', { class: 'ghost', onclick: () => { st.step--; render(ctx); } }, '← Back') : h('span'),
    next ? h('button', { class: 'primary', onclick: next }, nextLabel) : null);

  if (st.step === 0) {
    body.append(h('h3', {}, 'What will your drone do?'), h('p', { class: 'gd-p' }, 'This sets what "good" means: a camera drone needs smooth reserve power, a mapping drone needs flight time, a sport drone needs punch.'),
      h('div', { class: 'gd-cards' }, ...Object.entries(PURPOSES).map(([k, p]) => h('button', { class: `gd-card ${st.purpose === k ? 'on' : ''}`, onclick: () => { st.purpose = k; st.endurance = p.endurance; setMission(ctx); render(ctx); } },
        h('i', {}, p.icon), h('b', {}, p.label), h('span', {}, p.blurb), h('em', {}, `hover ≤ ${p.hover[0]}% · T/W ≥ ${p.tw[0]}`)))),
      nav(false, () => { setMission(ctx); st.step = 1; render(ctx); }));
  } else if (st.step === 1) {
    const pay = h('b', { class: 'gd-val' }, `${(st.payload / 1000).toFixed(1)} kg`);
    body.append(h('h3', {}, 'How big, and what does it carry?'), h('p', { class: 'gd-p' }, 'Bigger frames swing bigger props, which lift more per watt, but they are heavier and harder to transport.'),
      h('div', { class: 'gd-cards three' }, ...SIZES.map((s) => h('button', { class: `gd-card ${st.size === s.key ? 'on' : ''}`, onclick: () => { st.size = s.key; ctx.applyBuild({ ...defaultBuild(s.preset), mission: ctx.state.build.mission, payload: { ...defaultBuild(s.preset).payload, mass_g: st.payload } }, `${s.label} starting frame`); setMission(ctx); render(ctx); } },
        h('b', {}, s.label), h('span', {}, s.sub)))),
      h('label', { class: 'gd-range' }, h('span', {}, 'Payload (camera, sensor, parcel)'), pay,
        h('input', { type: 'range', min: 0, max: 6000, step: 100, value: st.payload, oninput: (e) => { st.payload = +e.target.value; pay.textContent = `${(st.payload / 1000).toFixed(1)} kg`; }, onchange: () => setMission(ctx) })),
      h('p', { class: 'gd-hint' }, 'Watch the drone and the numbers on the right change as you choose.'),
      nav(true, () => { setMission(ctx); st.step = 2; render(ctx); }));
  } else if (st.step === 2) {
    const ev = h('b', { class: 'gd-val' }, `${st.endurance} min`);
    body.append(h('h3', {}, 'What must it achieve?'),
      h('label', { class: 'gd-range' }, h('span', {}, 'Flight time you need'), ev,
        h('input', { type: 'range', min: 5, max: 45, step: 1, value: st.endurance, oninput: (e) => { st.endurance = +e.target.value; ev.textContent = `${st.endurance} min`; }, onchange: () => setMission(ctx) })),
      h('label', { class: 'gd-check' }, h('input', { type: 'checkbox', checked: st.motorout, onchange: (e) => { st.motorout = e.target.checked; setMission(ctx); } }),
        h('span', {}, h('b', {}, 'Must keep flying if a motor fails'), h('br'), 'Needs 8 motors (coaxial X8). Heavier and pricier, but it can land safely after a failure.')),
      nav(true, async () => { setMission(ctx); st.step = 3; st.result = null; render(ctx); }, 'Find my drone ✦'));
  } else {
    body.append(h('h3', {}, 'Builds that fit'));
    if (!st.result) {
      const bar = h('div', { class: 'progress' }, h('i'));
      body.append(h('p', { class: 'gd-p' }, 'Trying every frame, motor, prop and battery size in the catalog…'), bar);
      suggestBuilds({ ...ctx.state.build.mission }, ctx.state.build, (f) => { bar.firstChild.style.width = `${(f * 100).toFixed(0)}%`; })
        .then((r) => { if (!st) return; st.result = r; render(ctx); });
    } else {
      const r = st.result, ms = ctx.state.build.mission;
      body.append(h('p', { class: 'gd-p' }, r.picks.length ? `${r.viable} of ${r.evaluated} combinations pass every check${r.meets ? `; ${r.meets} reach ${ms.endurance_min} min` : `, but none reach ${ms.endurance_min} min: the closest are below`}.` : 'Nothing in the parts catalog passes every check for these goals. Try a lighter payload, a shorter flight time or another purpose.'));
      for (const p of r.picks) {
        const m = p.c.m;
        body.append(h('div', { class: 'pick' }, h('div', { class: 'pick-tag' }, p.tag),
          h('div', { class: 'pick-kpis' }, ...[[m.endurance.toFixed(1), 'min', m.endurance >= ms.endurance_min ? 'pass' : 'warn'], [m.tw.toFixed(2), 'T/W'], [(m.hover * 100).toFixed(0), '% hover'], [m.auw.toFixed(1), 'kg'], [`$${(m.cost / 1000).toFixed(1)}k`, 'cost']].map(([v, l, c]) => h('div', { class: `kpi ${c || ''}` }, h('b', {}, v), h('span', {}, l)))),
          h('p', {}, explainBuild(p.c.b, m)),
          h('button', { class: 'primary', onclick: () => { ctx.applyBuild({ ...p.c.b, mission: ms }, p.tag); closeGuided(); ctx.toast('Designed! Click any number to see how it is worked out. When you are ready, the Build tab shows how to put it together.'); } }, 'Use this build →')));
      }
      body.append(nav(true, null));
    }
    if (!st.result) body.append(nav(true, null));
  }
  host.append(sheet);
}
