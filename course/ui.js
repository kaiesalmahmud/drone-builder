// Shared building blocks: the template tag, saved progress and small controls.
import { h, render } from 'preact';
import { useState, useEffect, useRef, useMemo, useCallback } from 'preact/hooks';
import htm from 'htm';
import { sanitizeBuild } from '../js/share.js';
import { withFrame, evaluate, JOBS } from './model.js';

export const html = htm.bind(h);
export { h, render, useState, useEffect, useRef, useMemo, useCallback };
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ saved progress
const KEY = 'ldb.course.v1';
const fresh = () => ({ done: [], last: null, job: 'learn', build: null, ticks: [] });
const texts = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 300) : []);
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first visit, or storage is off */ }
  const job = Object.hasOwn(JOBS, s.job) ? s.job : 'learn';
  return { ...fresh(), done: texts(s.done), ticks: texts(s.ticks), last: typeof s.last === 'string' ? s.last : null, job, build: s.build ? sanitizeBuild(s.build) : withFrame('x500', job) };
}
let state = null;
const listeners = new Set();
export const store = {
  get: () => (state ||= load()),
  set(patch) {
    state = { ...store.get(), ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* progress lasts until the tab closes */ }
    listeners.forEach((f) => f());
  },
  reset() { state = { ...fresh(), build: withFrame('x500', 'learn') }; store.set({}); },
};
export function useStore() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  return store.get();
}
let memo = { key: '', value: null };
export function useDesign() {
  const { build } = useStore(), key = JSON.stringify(build);
  if (memo.key !== key) memo = { key, value: evaluate(build) };
  return { build, ...memo.value };
}

// ------------------------------------------------------------------ controls
export const Btn = ({ kind = '', children, ...p }) => html`<button type="button" class=${'btn ' + kind} ...${p}>${children}</button>`;

export const Choice = ({ on, bad, onClick, title, line, note, tag, side }) => html`
  <button type="button" class=${'opt' + (on ? ' on' : '') + (bad ? ' bad' : '')} aria-pressed=${!!on} onClick=${onClick}>
    <span class="opt-dot" aria-hidden="true"></span>
    <span class="opt-main"><b>${title}</b>${tag && html`<em>${tag}</em>`}${line && html`<span>${line}</span>`}${note && html`<span class="opt-note">${note}</span>`}</span>
    ${side && html`<span class="opt-side">${side}</span>`}
  </button>`;

export const Say = ({ tone = '', children }) => html`<p class=${'say ' + tone} role="status" aria-live="polite">${children}</p>`;

// A bar with an optional green target range. All values share one scale.
export function Meter({ label, value, max, text, lo, hi, tone }) {
  const pc = (v) => Math.max(0, Math.min(100, v / max * 100)) + '%';
  return html`<div class="meter"><div class="meter-top"><span>${label}</span><b>${text}</b></div>
    <div class="meter-bar">${lo != null && html`<i class="meter-ok" style=${{ left: pc(lo), right: `calc(100% - ${pc(hi ?? max)})` }}></i>`}
    <i class=${'meter-fill ' + (tone || '')} style=${{ width: pc(value) }}></i></div></div>`;
}

export const Stat = ({ label, value, unit, tone }) => html`<div class=${'stat ' + (tone || '')}><span>${label}</span><b>${value}${unit && html`<small> ${unit}</small>`}</b></div>`;

// One question. Wrong answers explain themselves and can be tried again.
export function Quiz({ q, options, onRight }) {
  const [pick, setPick] = useState(null);
  const right = pick != null && options[pick][1];
  return html`<fieldset class="quiz"><legend>${q}</legend>
    ${options.map(([label, ok], i) => html`<button type="button" key=${i} class=${'quiz-o' + (pick === i ? (ok ? ' right' : ' wrong') : '')} disabled=${right && pick !== i}
      onClick=${() => { setPick(i); if (ok) onRight?.(); }}>${label}</button>`)}
    ${pick != null && html`<${Say} tone=${right ? 'ok' : 'bad'}>${options[pick][2]}</${Say}>`}
  </fieldset>`;
}

// A run of quick decisions, one card at a time.
export function Rounds({ rounds, onDone, onShow, noun = 'question' }) {
  const [i, setI] = useState(0), [pick, setPick] = useState(null);
  const r = rounds[i], ok = pick != null && r.options[pick][1], last = i === rounds.length - 1;
  useEffect(() => { onShow?.(r, i); }, [i]);
  return html`<div class="rounds">
    <p class="count">${noun[0].toUpperCase() + noun.slice(1)} ${i + 1} of ${rounds.length}</p>
    ${r.figure}
    <p class="rounds-q">${r.q}</p>
    <div class="rounds-o">${r.options.map(([label, good], k) => html`<button type="button" key=${i + '-' + k} class=${'quiz-o' + (pick === k ? (good ? ' right' : ' wrong') : '')} disabled=${ok && pick !== k}
      onClick=${() => { setPick(k); if (good && last) onDone?.(); }}>${label}</button>`)}</div>
    ${pick != null && html`<${Say} tone=${ok ? 'ok' : 'bad'}>${r.options[pick][2]}</${Say}>`}
    ${ok && !last && html`<${Btn} kind="go" onClick=${() => { setPick(null); setI(i + 1); }}>Next ${noun}</${Btn}>`}
  </div>`;
}

// Runs fn(dt, t) every frame while mounted.
export function useFrame(fn) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    let id, last = performance.now(), t = 0;
    const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; ref.current(dt, t); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}
export const fmt = { kg: (x) => x.toFixed(1), min: (x) => Math.round(x), usd: (x) => '$' + (Math.round(x / 5) * 5).toLocaleString('en-US'), a: (x) => Math.round(x) };
