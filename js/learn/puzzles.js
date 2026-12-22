// Lesson puzzles (PhET-style constrained live builds): each starts from a broken or weak build and unlocks
// exactly one control. The goal is tested live against the real analysis; solving it explains the physics.
// Solutions were checked against the KDE data (see tests/checks.test.js for the underlying behaviour).
import { fullAnalysis, metricsOf } from '../pipeline.js';
import { h, select, range, field, autoAdapter } from '../ui/panels.js';
import { defaultBuild, PROPS, MOTORS, ESCS } from '../data/components.js';

const KEY = 'ldb.puzzles.v1';
const solved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const lvl = (ctx, id) => ctx.checks.find((c) => c.id === id)?.level;
const failing = (ctx, ...ids) => ids.some((id) => lvl(ctx, id) === 'fail');

export const PUZZLES = {
  props: {
    goal: "Reach 55% hover throttle or less with a propeller that fits this motor.",
    start: () => { const b = defaultBuild('quad'); b.propId = 'KDE-CF125-DP'; autoAdapter(b, true); return b; },
    control: (ctx, set) => field('Propeller', select(ctx.state.build.propId, Object.values(PROPS).map((p) => ({ value: p.id, label: `${p.id.replace('KDE-', '')} · ${p.d}″ ${p.blades}-blade` })), (v) => set((B) => { B.propId = v; autoAdapter(B, true); }))),
    status: (ctx) => `Hover throttle ${(ctx.metrics.hover * 100).toFixed(0)}%${failing(ctx, 'propsize', 'pair') ? ' · this prop is outside what the motor supports' : ''}`,
    test: (ctx) => ctx.metrics.hover <= 0.55 && !failing(ctx, 'propsize', 'pair', 'hover'),
    why: "A wider propeller can move more air with less effort, up to the motor’s limit.",
  },
  motors: {
    goal: "Find a tested motor that can lift at least 2.5 times the weight of this six-motor drone.",
    start: () => { const b = defaultBuild('hex'); b.motorId = 'KDE7215XF-135'; return b; },
    control: (ctx, set) => field('Motor', select(ctx.state.build.motorId, Object.values(MOTORS).map((m) => ({ value: m.id, label: `${m.id} (Kv ${m.kv})` })), (v) => set((B) => { B.motorId = v; }))),
    status: (ctx) => `Thrust-to-weight ${ctx.metrics.tw.toFixed(2)}${failing(ctx, 'pair', 'propsize') ? ' · this motor was never tested with these props' : ''}`,
    test: (ctx) => ctx.metrics.tw >= 2.5 && !failing(ctx, 'pair', 'propsize'),
    why: "Matching the motor to the propeller gives the drone more lift.",
  },
  battery: {
    goal: "Reach 25 minutes without exceeding the frame weight limit.",
    start: () => { const b = defaultBuild('quad'); b.battery.capacity = 4000; return b; },
    control: (ctx, set) => field('Capacity', range(ctx.state.build.battery.capacity, { min: 2000, max: 32000, step: 1000, fmt: (v) => `${(v / 1000).toFixed(0)} Ah` }, (v) => set((B) => { B.battery.capacity = v; }, { live: true }), () => set(() => {}))),
    status: (ctx) => `Flight time ${ctx.metrics.endurance.toFixed(1)} min · weight ${ctx.metrics.auw.toFixed(2)} kg${failing(ctx, 'mtow') ? ' · over the frame limit' : ''}`,
    test: (ctx) => ctx.metrics.endurance >= 25 && !failing(ctx, 'mtow'),
    why: "Extra charge adds weight, so flight time grows more slowly than capacity.",
  },
  power: {
    goal: "Choose an ESC that passes the current check at full throttle.",
    start: () => defaultBuild('quad'),
    control: (ctx, set) => field('ESC', select(ctx.state.build.escId, Object.values(ESCS).map((e) => ({ value: e.id, label: `${e.id} (${e.iCont} A continuous)` })), (v) => set((B) => { B.escId = v; }))),
    status: (ctx) => { const c = ctx.checks.find((x) => x.id === 'escI'); return c ? `ESC current ${c.value} (${c.level})` : ''; },
    test: (ctx) => lvl(ctx, 'escI') === 'pass',
    why: "The controller can now handle the load in this example.",
  },
  balance: {
    goal: "Move the camera until the balance point is within 10 mm of center.",
    start: () => { const b = defaultBuild('small'); b.payload.mass_g = 600; b.payload.offset = [140, -120, 0]; return b; },
    control: (ctx, set) => field('Payload left/right', range(ctx.state.build.payload.offset[0], { min: -200, max: 200, step: 5, fmt: (v) => `${v} mm` }, (v) => set((B) => { B.payload.offset[0] = v; }, { live: true }), () => set(() => {}))),
    status: (ctx) => `Balance point · ${ctx.metrics.cg.toFixed(1)} mm from center`,
    test: (ctx) => ctx.metrics.cg <= 10,
    why: "A centered load shares the work more evenly.",
  },
  redundancy: {
    goal: "Change the spin order so the drone keeps control in four of six motor-loss tests.",
    start: () => defaultBuild('hex'),
    control: (ctx, set) => field('Spin pattern', select(ctx.state.build.hexPattern, [{ value: 'PNPNPN', label: 'PNPNPN (alternating)' }, { value: 'PPNNPN', label: 'PPNNPN (two alike first)' }], (v) => set((B) => { B.hexPattern = v; }))),
    status: (ctx) => `Survives ${ctx.metrics.survivable} of ${ctx.metrics.n} motor failures`,
    test: (ctx) => ctx.metrics.survivable >= 4,
    why: "Changing spin order changes which motors can counter a twist. This is a simulated layout.",
  },
};

// Sample builds are local to the exercise. Never mutate the editor or its history.
export function puzzleBox(ctx, id) {
  const P=PUZZLES[id];
  if (!P) return null;
  const box=h('details',{class:'puzzle'});
  const name=h('summary',{},'Try a sample build');
  const body=h('div');
  const status=h('div',{class:'pz-status',role:'status'});
  const reason=h('div',{class:'pz-why'});
  const control=h('div');
  const sample={state:{}};
  const gauge=id==='balance' ? h('div',{class:'sample-balance','aria-hidden':'true'},h('span',{},'Left'),h('i'),h('span',{},'Right')) : null;
  const reset=()=>{
    sample.state.build=P.start();
    control.replaceChildren(P.control(sample,fn=>{fn(sample.state.build);update();}));
    update();
  };
  function update(){
    const result=fullAnalysis(sample.state.build);
    sample.checks=result.checks;
    sample.metrics=metricsOf(result);
    const ok=P.test(sample);
    if(gauge){
      // Display the signed lateral displacement on a ±60 mm scale.
      const x=result.a.mp.cg[0]*1000;
      gauge.style.setProperty('--marker',Math.max(2,Math.min(98,50+x/60*50))+'%');
      gauge.classList.toggle('balanced',ok);
    }
    status.classList.toggle('ok',ok);
    status.textContent=(ok?'✓ ':'')+P.status(sample);
    reason.textContent=ok?P.why:'';
    if(ok && !solved()[id]){
      const done=solved();done[id]=Date.now();
      localStorage.setItem(KEY,JSON.stringify(done));
    }
    name.textContent=solved()[id]?'✓ Sample challenge':'Try a sample build';
  }
  const hint={
    props:'Try a 15.5-inch propeller.',motors:'Look for a motor rated 465 Kv.',
    battery:'Try 22 Ah.',power:'Try the 95 A controller.',
    balance:'Slide toward 0 mm.',redundancy:'Try the second spin pattern.'
  };
  body.append(h('p',{},P.goal),control,...(gauge?[gauge]:[]),status,reason,
    h('details',{},h('summary',{},'Need a hint?'),hint[id]),
    h('button',{onclick:reset},'Reset sample'),
    h('small',{class:'part-help'},'Only this sample changes. Your drone stays the same.'));
  box.append(name,body);
  if(solved()[id]) name.textContent='✓ Sample challenge';
  box.ontoggle=()=>{if(box.open && !sample.state.build) reset();};
  return box;
}
