// Shared building blocks: the template tag, saved progress and small controls.
import { h, render } from 'preact';
import { useState, useEffect, useRef, useMemo, useCallback } from 'preact/hooks';
import htm from 'htm';
import { sanitizeBuild } from '../js/share.js';
import { withFrame, evaluate, JOBS } from './model.js';
import { teachable } from './data.js';

export const html = htm.bind(h);
export { h, render, useState, useEffect, useRef, useMemo, useCallback };
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------------ saved progress
const KEY = 'ldb.course.v1';
// The drone itself is shared with the workbench: same key, same format.
const SHARED = 'ldb.build.v1', MINE = 'ldb.build.mine';
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const sharedBuild = () => { const raw = read(SHARED); return raw && !raw.printed?.length && teachable(raw) ? sanitizeBuild(raw) : null; };
// The design set aside when the workbench opened an example or a shared link. One the lessons set aside themselves does not count:
// there the learner already sees the drone they are working on.
const opened = () => { const mine = read(MINE); return mine?.frameId && mine.by !== 'lessons' ? mine : null; };
function share(build) {
  try {
    const old = read(SHARED), mine = opened();
    if (old && !teachable(old)) {
      // an opened design the lessons cannot show: they kept working on the learner's own, so this change ends the visit
      if (mine && teachable(mine)) localStorage.removeItem(MINE);
      // a workbench design the lessons cannot show is set aside, and the workbench offers it back
      else if (mine || !localStorage.getItem(MINE)) localStorage.setItem(MINE, JSON.stringify({ ...(mine || old), by: 'lessons' }));
    }
    localStorage.setItem(SHARED, JSON.stringify(build));
  } catch { /* storage is off */ }
}
const fresh = () => ({ done: [], last: null, job: 'learn', build: null, synced: false, ticks: [] });
const texts = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 300) : []);
function load() {
  const s = read(KEY) || {}, own = s.build ? sanitizeBuild(s.build) : null;
  // progress saved before the two were connected keeps its own drone until the learner changes something
  const mine = opened(), shared = !own || s.synced ? sharedBuild() || (mine && teachable(mine) ? sanitizeBuild(mine) : null) : null;
  const job = Object.hasOwn(JOBS, s.job) ? s.job : 'learn';
  return { ...fresh(), done: texts(s.done), ticks: texts(s.ticks), last: typeof s.last === 'string' ? s.last : null, job, synced: !!shared || !own || !!s.synced, build: shared || own || withFrame('x500', job) };
}
let state = null;
const listeners = new Set();
// Coming back with the browser's Back button, or from another tab: pick up what the workbench changed.
if (typeof addEventListener === 'function') for (const ev of ['pageshow', 'storage']) addEventListener(ev, () => {
  if (!state) return;
  state = load(); listeners.forEach((f) => f());
});
export const store = {
  get: () => (state ||= load()),
  set(patch) {
    const was = store.get().build;
    state = { ...store.get(), ...patch };
    if (patch.build && JSON.stringify(patch.build) !== JSON.stringify(was)) { state.synced = true; share(state.build); }
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* progress lasts until the tab closes */ }
    listeners.forEach((f) => f());
  },
  aside() { const mine = store.get().synced && sharedBuild() && opened(); return mine && { fits: !!teachable(mine) }; },
  takeBack() {
    const mine = opened(); if (!mine) return;
    try { localStorage.setItem(SHARED, JSON.stringify(mine)); localStorage.removeItem(MINE); } catch { return; }
    store.set({ build: sanitizeBuild(mine), synced: true });
  },
  keepThis() { localStorage.removeItem(MINE); listeners.forEach((f) => f()); },
  reset() {
    // starting over makes the starter drone the learner's own; what was set aside stays available in the workbench
    const mine = opened(); if (mine) try { localStorage.setItem(MINE, JSON.stringify({ ...mine, by: 'lessons' })); } catch { /* storage is off */ }
    const build = withFrame('x500', 'learn'); store.set({ ...fresh(), build });
  },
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
