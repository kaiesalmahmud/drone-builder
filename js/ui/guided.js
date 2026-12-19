// Guided first build: four short steps beside the live 3D view (purpose → size & payload → goals →
// pick a suggestion), ending in the full editor. Each step changes the real build, so the drone and
// the numbers respond as the user answers.
import { h } from './panels.js';
import { PURPOSES, targetsFor } from '../data/purposes.js';
import { defaultBuild } from '../data/components.js';
import { suggestBuilds, explainBuild } from '../learn/engine.js';

const SIZES = [
  { key: 'small', preset: 'small', label: 'Small', sub: 'Up to 600 mm', max: 600 },
  { key: 'medium', preset: 'quad', label: 'Medium', sub: 'Up to 1 m', max: 1000 },
  { key: 'large', preset: 'octo', label: 'Large', sub: 'Up to 1.4 m', max: 1400 },
];
let st = null;

export function openGuided(ctx) {
  const lesson = ctx.state.mode === 'learn' ? document.querySelector('#leftBody').scrollTop : null;
  const purpose=targetsFor(ctx.state.build);
  const size=SIZES.find(s=>ctx.analysis.r.frame.wheelbase<=s.max) || SIZES.at(-1);
  st = { lesson, step: 0, purpose: purpose.key, size: size.key, payload: ctx.state.build.payload?.mass_g || 0, endurance: purpose.endurance, motorout: false, result: null };
  ctx.goMode('build');
  render(ctx);
  ctx.sheet?.(matchMedia('(max-width: 919px)').matches ? 'left' : null);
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
  const resume = () => {
    const top = st.lesson;
    closeGuided();
    ctx.goMode('learn');
    const panel = document.querySelector('#leftBody');
    panel.scrollTop = top;
    panel.querySelector('.assistant-link')?.focus({preventScroll:true});
  };
  const steps = ['Purpose', 'Size', 'Goals', 'Your drone'];
  const body = h('div', { class: 'sheet-body gd-body' });
  const sheet = h('div', { id: 'guided', class: 'sheet' },
    h('div', { class: 'sheet-bar' }, h('span', {}, `Design assistant · step ${st.step + 1} of 4`), h('button', { class: 'x', 'aria-label': 'Close', title: 'Close', onclick: st.lesson == null ? closeGuided : resume }, '✕')),
    h('div', { class: 'gd-steps' }, ...steps.map((s, i) => h('span', { class: i === st.step ? 'on' : i < st.step ? 'done' : '' }, i < st.step ? '✓ ' : '', s))),
    body);
  const nav = (back, next, nextLabel = 'Next →') => h('div', { class: 'gd-nav' },
    back ? h('button', { class: 'ghost', onclick: () => { st.step--; render(ctx); } }, '← Back') : h('span'),
    next ? h('button', { class: 'primary', onclick: next }, nextLabel) : null);

  if(st.chosen){
    const m=ctx.metrics;
    const leave=fn=>{closeGuided();ctx.sheet?.(null);fn();};
    body.append(h('div',{class:'gd-ready'},'✓ Design loaded'),
      h('h3',{},ctx.analysis.r.frame.name),
      h('p',{class:'gd-p'},m.auw.toFixed(2)+' kg · '+m.endurance.toFixed(1)+' min estimated hover'),
      h('p',{},m.warns.length?'Review '+m.warns.length+' caution'+(m.warns.length===1?'':'s')+' before building.':'Simulation checks passed. Verify your hardware before building.'),
      h('div',{class:'gd-actions'},
        h('button',{class:'primary',onclick:()=>leave(()=>ctx.workshop('Build'))},'Practice assembly →'),
        h('button',{onclick:()=>leave(()=>ctx.goMode('fly'))},'Try the simulator'),
        h('button',{onclick:()=>leave(()=>ctx.goAssemble())},'Open build guide'),
        h('button',{class:'ghost',onclick:closeGuided},'Edit design'),
        st.lesson != null && h('button',{class:'primary resume-lesson',onclick:resume},'Continue lesson →')));
  } else if (st.step === 0) {
    body.append(h('h3', {}, 'What will your drone do?'), h('p', { class: 'gd-p' }, 'This sets what "good" means: a camera drone needs smooth reserve power, a mapping drone needs flight time, a sport drone needs punch.'),
      h('div', { class: 'gd-cards' }, ...Object.entries(PURPOSES).map(([k, p]) => h('button', { class: `gd-card ${st.purpose === k ? 'on' : ''}`, onclick: () => { st.purpose = k; st.endurance = p.endurance; setMission(ctx); render(ctx); } },
        h('i', {}, p.icon), h('b', {}, p.label), h('span', {}, p.blurb), h('em', {}, `hover ≤ ${p.hover[0]}% · T/W ≥ ${p.tw[0]}`)))),
      nav(false, () => { setMission(ctx); st.step = 1; render(ctx); }));
  } else if (st.step === 1) {
    const pay = h('b', { class: 'gd-val' }, `${(st.payload / 1000).toFixed(1)} kg`);
    body.append(h('h3', {}, 'How much room do you have?'), h('p', { class: 'gd-p' }, 'The preview starts at your current size. Search includes smaller frames that fit your limit.'),
      h('div', { class: 'gd-cards three' }, ...SIZES.map((s) => h('button', { class: `gd-card ${st.size === s.key ? 'on' : ''}`, onclick: () => { st.size = s.key; ctx.applyBuild({ ...defaultBuild(s.preset), mission: ctx.state.build.mission, payload: { ...defaultBuild(s.preset).payload, mass_g: st.payload } }, `${s.label} starting frame`); setMission(ctx); render(ctx); } },
        h('b', {}, s.label), h('span', {}, s.sub)))),
      h('label', { class: 'gd-range' }, h('span', {}, 'Payload (camera, sensor, parcel)'), pay,
        h('input', { type: 'range', min: 0, max: 6000, step: 100, value: st.payload, oninput: (e) => { st.payload = +e.target.value; pay.textContent = `${(st.payload / 1000).toFixed(1)} kg`; }, onchange: () => setMission(ctx) })),
      h('p', { class: 'gd-hint' }, 'The payload is extra weight. Leave it at zero if you just want to practice flying.'),
      nav(true, () => { setMission(ctx); st.step = 2; render(ctx); }));
  } else if (st.step === 2) {
    const ev = h('b', { class: 'gd-val' }, `${st.endurance} min`);
    body.append(h('h3', {}, 'What must it achieve?'),
      h('label', { class: 'gd-range' }, h('span', {}, 'Flight time you need'), ev,
        h('input', { type: 'range', min: 5, max: 45, step: 1, value: st.endurance, oninput: (e) => { st.endurance = +e.target.value; ev.textContent = `${st.endurance} min`; }, onchange: () => setMission(ctx) })),
      h('label', { class: 'gd-check' }, h('input', { type: 'checkbox', checked: st.motorout, onchange: (e) => { st.motorout = e.target.checked; setMission(ctx); } }),
        h('span', {}, h('b', {}, 'Must keep flying if a motor fails'), h('br'), 'Look for a design that can stay balanced in the simulation after losing any one motor. Extra motors add weight and cost.')),
      nav(true, async () => { setMission(ctx); st.step = 3; st.result = null; render(ctx); }, 'Find my drone ✦'));
  } else {
    body.append(h('h3', {}, !st.result ? 'Finding your drone…' : st.result.meets ? 'Designs for your goal' : st.result.picks.length ? 'Closest alternatives' : 'Try a different goal'));
    if (!st.result) {
      const bar = h('div', { class: 'progress' }, h('i'));
      body.append(h('p', { class: 'gd-p' }, 'Testing catalog combinations and simulating flight time…'), bar);
      const request = st.request = {};
      suggestBuilds({ ...ctx.state.build.mission }, ctx.state.build, (f) => { bar.firstChild.style.width = `${(f * 100).toFixed(0)}%`; })
        .then((r) => { if (st?.request !== request || st.step !== 3) return; st.result = r; render(ctx); })
        .catch(() => { if (st?.request === request) bar.replaceWith('Could not complete the search. Go back and try again.'); });
    } else {
      const r = st.result, ms = ctx.state.build.mission, goal=targetsFor(ctx.state.build);
      body.append(h('p', { class: 'gd-p' }, r.picks.length ? `${r.viable} of ${r.evaluated} designs pass the guided search${r.meets ? `; ${r.meets} reach ${ms.endurance_min} min` : `, but none reach ${ms.endurance_min} min: the closest are below`}.` : 'No match in this search. Try a lighter payload, a shorter flight time or another purpose.'));
      body.append(h('details', { class:'gd-rules' }, h('summary', {}, 'Why these designs?'),
        h('p', {}, 'For '+goal.label.toLowerCase()+', we look for at least '+goal.tw[0]+'× weight in lift and no more than '+goal.hover[0]+'% throttle to hover. We exclude failed checks and flag estimates below your flight time goal.')));
      for (const p of r.picks) {
        const m = p.c.m;
        body.append(h('div', { class: 'pick' }, h('div', { class: 'pick-tag' }, p.tag),
          h('p', {}, m.endurance < ms.endurance_min ? 'Falls '+(ms.endurance_min-m.endurance).toFixed(1)+' min short of your '+ms.endurance_min+' min goal.' : p.why),
          h('div', { class: 'pick-kpis' }, ...[[m.endurance.toFixed(1), 'min', m.endurance >= ms.endurance_min ? 'pass' : 'warn'], [m.tw.toFixed(1) + '×', 'lift vs weight'], [m.auw.toFixed(1), 'kg'], [`$${(m.cost / 1000).toFixed(1)}k`, 'cost']].map(([v, l, c]) => h('div', { class: `kpi ${c || ''}` }, h('b', {}, v), h('span', {}, l)))),
          h('p', {}, m.warns.length ? m.warns.length + ' cautions · review before building' : 'Simulation only'),
          h('details', {}, h('summary', {}, 'Parts and engineering details'), h('p', {}, explainBuild(p.c.b, m)), ...m.warns.map(w => h('p', {}, w.title))),
          h('button', { class: 'primary', onclick: () => { ctx.applyBuild({ ...p.c.b, mission: ms }, p.tag,{quiet:true}); st.chosen=true; render(ctx); } }, 'Use this build →')));
      }
      body.append(nav(true, null));
    }
    if (!st.result) body.append(nav(true, null));
  }
  const controls = body.querySelector('.gd-nav');
  if (controls) sheet.append(controls);
  host.append(sheet);
}
