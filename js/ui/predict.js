// "Place your bets" before flying a design (Nicky Case's explorable-explanation pattern): guess whether it
// hovers and how long it flies, then see the simulation's answer beside the guess. Guesses are kept locally
// so the user can see their intuition improve; nothing is scored or ranked.
import { h } from './panels.js';

const OFF = 'ldb.predict.off', HIST = 'ldb.predictions.v1';
let lastKey = null;
const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return (x >>> 0).toString(36); };
const history = () => { try { return JSON.parse(localStorage.getItem(HIST)) || []; } catch { return []; } };

// Ask only when this exact design has not been predicted yet in this session.
export function maybePredict(ctx) {
  if (localStorage.getItem(OFF)) return;
  const key = hash(JSON.stringify({ ...ctx.state.build, name: '', printed: (ctx.state.build.printed || []).map((p) => p.uid) }));
  if (key === lastKey) return;
  lastKey = key;
  open(ctx);
}
export function closePredict() { const el = document.querySelector('#predict'); if (!el) return false; el.remove(); return true; }

function open(ctx) {
  closePredict();
  const st = { hover: null, minutes: 10 };
  const card = h('div', { class: 'pd-card glass', role: 'dialog', 'aria-label': 'Predict before you fly' });
  const wrap = h('div', { id: 'predict' }, card);
  const ask = () => {
    card.innerHTML = '';
    const yes = h('button', { class: 'pd-yn', onclick: () => { st.hover = true; yes.classList.add('on'); no.classList.remove('on'); go.disabled = false; } }, 'Yes, it will hover');
    const no = h('button', { class: 'pd-yn', onclick: () => { st.hover = false; no.classList.add('on'); yes.classList.remove('on'); go.disabled = false; } }, 'No, too heavy');
    const out = h('b', { class: 'pd-out' }, `${st.minutes} min`);
    const go = h('button', { class: 'primary', disabled: true, onclick: reveal }, 'Lock in my guess');
    card.append(
      h('div', { class: 'pd-k' }, '🎯 Place your bets'),
      h('h3', {}, 'Before you fly it: what do you expect?'),
      h('p', { class: 'pd-p' }, 'Guessing first makes the answer stick. Nobody else sees this.'),
      h('div', { class: 'pd-q' }, h('span', {}, '1. Will it hover?'), h('div', { class: 'pd-row' }, yes, no)),
      h('label', { class: 'pd-q' }, h('span', {}, '2. How long will one battery last at hover?'), out,
        h('input', { type: 'range', min: 0, max: 45, step: 1, value: st.minutes, oninput: (e) => { st.minutes = +e.target.value; out.textContent = `${st.minutes} min`; } })),
      h('div', { class: 'pd-row end' },
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', onchange: (e) => (e.target.checked ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF)) }), 'Don\'t ask before flights'),
        h('button', { class: 'ghost', onclick: closePredict }, 'Skip'), go));
  };
  const reveal = () => {
    const a = ctx.analysis, m = ctx.metrics;
    const hovers = !a.hover.saturated && a.max.tw > 1.02;
    const sim = hovers ? m.endurance : 0;
    const err = hovers ? (st.minutes - sim) / Math.max(sim, 0.1) : null;
    const hist = history(); if (err != null) { hist.push({ e: Math.abs(err), t: Date.now() }); localStorage.setItem(HIST, JSON.stringify(hist.slice(-50))); }
    if (err != null && Math.abs(err) <= 0.1) ctx.milestone?.('predict', 'Called it: your flight-time guess was within 10% of the simulation');
    const max = Math.max(st.minutes, sim, 1), bar = (v, cls, label) => h('div', { class: 'pd-bar' }, h('span', {}, label), h('div', {}, h('i', { class: cls, style: `width:${(v / max * 100).toFixed(1)}%` })), h('b', {}, `${v.toFixed(v < 10 ? 1 : 0)} min`));
    const avg = (xs) => xs.reduce((s, x) => s + x.e, 0) / xs.length;
    const trend = hist.length >= 6 ? `Your last 5 guesses were ${Math.round(avg(hist.slice(-5)) * 100)}% off on average; your first 5 were ${Math.round(avg(hist.slice(0, 5)) * 100)}% off.` : hist.length > 1 ? `${hist.length} guesses so far. After a few more you'll see whether your intuition is improving.` : '';
    const why = !hovers ? 'It cannot hover: the motors and props cannot lift this weight. Arm it and watch it strain on the ground.'
      : err < -0.25 ? 'You expected less. Efficient big props and a large battery often fly longer than people think.'
      : err > 0.25 ? 'You expected more. Weight grows with every extra amp-hour, so flight time rises more slowly than battery size.'
      : 'Close. You have a feel for the energy balance: usable watt-hours divided by hover power.';
    card.innerHTML = '';
    card.append(...[
      h('div', { class: 'pd-k' }, '🎯 How did you do?'),
      h('div', { class: 'pd-res' }, h('span', { class: (st.hover === hovers) ? 'ok' : 'no' }, st.hover === hovers ? '✓' : '✗'),
        h('div', {}, h('b', {}, hovers ? `It hovers, at ${(m.hover * 100).toFixed(0)}% throttle` : 'It cannot hover'), h('div', { class: 'pd-p' }, `You said ${st.hover ? 'it would' : 'it would not'}.`))),
      hovers ? h('div', { class: 'pd-bars' }, bar(st.minutes, 'guess', 'Your guess'), bar(sim, 'sim', 'Simulated')) : null,
      h('p', { class: 'pd-p' }, why),
      trend ? h('p', { class: 'pd-p dim' }, trend) : null,
      h('div', { class: 'pd-row end' },
        hovers ? h('button', { class: 'ghost', onclick: () => { closePredict(); ctx.goMode('build'); ctx.inspect('endurance'); } }, 'How is it worked out?') : null,
        h('button', { class: 'primary', onclick: closePredict }, hovers ? 'Fly it →' : 'Try anyway →'))].filter(Boolean));
    card.querySelector('.primary')?.focus({ preventScroll: true });
  };
  ask();
  document.querySelector('#viewport').append(wrap);
}
