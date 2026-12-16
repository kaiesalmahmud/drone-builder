// Drill course objects in the flying field, the drill bar in the HUD and the result card.
// Results are a private record in localStorage (no points): time, and the battery charge the run cost,
// so a lighter or more efficient design shows up as more laps per pack.
import * as THREE from 'three';
import { h } from './panels.js';
import { DRILLS, drillById, HOLD_S, LAND_VMAX } from '../sim/drills.js';

const KEY = 'ldb.drills.v1';
const record = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const fmtT = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- 3D course
export function buildCourse(L) {
  const g = new THREE.Group(); g.name = 'drill';
  const ringMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, roughness: 0.4, transparent: true, opacity: 0.55 });
  g.userData.rings = L.points.map((P, i) => {
    const prev = i ? L.points[i - 1].p : [L.start[0], P.p[1], L.start[1]], next = L.points[i + 1]?.p || P.p;
    const dir = new THREE.Vector3(next[0] - prev[0], 0, next[2] - prev[2]); if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(P.r, P.kind === 'gate' ? 0.09 : 0.06, 10, 56), ringMat());
    ring.position.set(...P.p); ring.lookAt(ring.position.clone().add(dir.normalize()));
    if (P.kind === 'gate') { // posts make gates read as gates from far away
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, P.p[1] - P.r, 8), new THREE.MeshStandardMaterial({ color: 0x9aa4b2 }));
      post.position.set(P.p[0], (P.p[1] - P.r) / 2, P.p[2]); post.castShadow = true; g.add(post);
    }
    const num = label(String(i + 1)); num.position.set(P.p[0], P.p[1] + P.r + 0.6, P.p[2]); ring.userData.num = num; g.add(num);
    g.add(ring); return ring;
  });
  for (const [x, z] of L.poles || []) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7, 12), new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.6 }));
    pole.position.set(x, 3.5, z); pole.castShadow = true; g.add(pole);
  }
  if (L.box) {
    const b = L.box, hgt = b.y1 - b.y0;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r, hgt, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false }));
    wall.position.set(b.c[0], b.y0 + hgt / 2, b.c[1]); g.add(wall); g.userData.wall = wall;
    for (const y of [b.y0, b.y1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(b.r, 0.03, 6, 64), new THREE.MeshBasicMaterial({ color: 0x22d3ee })); r.rotation.x = Math.PI / 2; r.position.set(b.c[0], y, b.c[1]); g.add(r); }
  }
  if (L.pad && L.pad.r < 3) { // the inner landing ring (the field's H pad is 3 m)
    const r = new THREE.Mesh(new THREE.RingGeometry(L.pad.r - 0.06, L.pad.r, 64), new THREE.MeshBasicMaterial({ color: 0x57e3a4, side: THREE.DoubleSide }));
    r.rotation.x = -Math.PI / 2; r.position.set(L.pad.c[0], 0.03, L.pad.c[1]); g.add(r);
  }
  if (L.start[0] || L.start[1]) {
    const s = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
    s.rotation.x = -Math.PI / 2; s.position.set(L.start[0], 0.03, L.start[1]); g.add(s);
  }
  return g;
}
function label(text) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = 'rgba(14,17,22,.75)'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 34px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 32, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.setScalar(0.9); s.renderOrder = 5; return s;
}
function stripes() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f5f5f5' : '#d7263d'; x.fillRect(0, i * 8, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// passed rings go green and faint, the next one glows (and pulses), later ones stay white
export function styleCourse(g, run, t) {
  const rings = g.userData.rings || [];
  rings.forEach((r, i) => {
    const m = r.material, next = i === run.i && !run.done;
    m.color.set(i < run.i ? 0x57e3a4 : next ? 0xffd400 : 0xffffff); m.emissive.set(next ? 0x806a00 : i < run.i ? 0x0f4030 : 0x000000);
    m.opacity = i < run.i ? 0.25 : next ? 0.95 : 0.45;
    r.scale.setScalar(next && !reduced() ? 1 + Math.sin(t * 5) * 0.04 : 1);
    r.userData.num.visible = i >= run.i;
  });
  if (g.userData.wall) g.userData.wall.material.opacity = 0.08 + run.progress() * 0.22;
}

// ---------------------------------------------------------------- HUD bar and result card
export function drillBar(run, { onRestart, onQuit } = {}) {
  let el = document.querySelector('#drillBar');
  if (!run) { el?.remove(); return; }
  if (!el) {
    el = h('div', { id: 'drillBar', class: 'glass' }, h('span', { class: 'db-ic' }), h('div', { class: 'db-txt' }, h('b'), h('span')), h('div', { class: 'db-prog' }, h('i')),
      h('button', { class: 'ghost', title: 'Start this drill again (R)', onclick: onRestart }, '↺'), h('button', { class: 'ghost', 'aria-label': 'Quit drill', title: 'Quit drill', onclick: onQuit }, '✕'));
    document.querySelector('#flightHud')?.append(el);
  }
  el.querySelector('.db-ic').textContent = run.def.icon;
  el.querySelector('.db-txt b').textContent = `${run.def.title} · ${run.t0 === null ? 'take off to start' : fmtT(run.time)}`;
  el.querySelector('.db-txt span').textContent = run.failed ? run.note : run.t0 === null ? run.def.goal : run.note || run.def.goal;
  el.querySelector('.db-prog i').style.width = `${(run.progress() * 100).toFixed(0)}%`;
  el.classList.toggle('bad', !!run.failed);
}

// res: DrillRun.result; ctx gives the design. Returns the stored entry list for this drill.
function save(res, name, auw) {
  const r = record(); const list = r[res.id] ||= [];
  list.push({ t: +res.time.toFixed(2), mAh: Math.round(res.mAh), name: name || 'untitled', auw: +auw.toFixed(2), when: Date.now() });
  if (list.length > 40) list.splice(0, list.length - 40);
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* storage full */ }
  return list;
}
export function showDrillResult(ctx, run, f, { onAgain, onNext, onBuild }) {
  closeDrillResult();
  const res = run.result, name = ctx.state.build.name, list = save(res, name, ctx.metrics.auw);
  const prev = list.slice(0, -1), best = prev.reduce((b, e) => (!b || e.t < b.t ? e : b), null);
  const sameDesign = prev.filter((e) => e.name === (name || 'untitled'));
  const usable = f.pack.capAh * 1000 * (ctx.state.build.usableFrac || 0.8), perPack = res.mAh > 1 ? usable / res.mAh : null;
  const i = DRILLS.findIndex((d) => d.id === run.id), next = DRILLS[i + 1];
  const rows = [
    ['Time', fmtT(res.time), best ? (res.time < best.t ? `new best (was ${fmtT(best.t)})` : `best ${fmtT(best.t)}${best.name !== (name || 'untitled') ? ` with “${best.name}”` : ''}`) : 'first run'],
    ['Battery used', `${Math.round(res.mAh)} mAh`, perPack ? `about ${perPack >= 10 ? Math.round(perPack) : perPack.toFixed(1)} runs per pack` : ''],
    res.vTouch != null ? ['Touchdown', `${res.vTouch.toFixed(2)} m/s`, `${(res.landErr * 100).toFixed(0)} cm from centre · limit ${LAND_VMAX} m/s`] : null,
  ].filter(Boolean);
  const other = prev.filter((e) => e.name !== (name || 'untitled')).slice(-1)[0];
  const insight = other && Math.abs(other.mAh - res.mAh) > 5
    ? `Your last run with “${other.name}” (${other.auw} kg) used ${other.mAh} mAh. ${res.mAh < other.mAh ? 'This design spent less' : 'This design spent more'} on the same drill: weight, prop efficiency and how hard you flew all count.`
    : 'Try the same drill with another design (or a lighter battery) and compare the battery used: that is the design talking, not just the pilot.';
  const card = h('div', { id: 'drillCard', class: 'glass', role: 'dialog', 'aria-label': 'Drill result' },
    h('div', { class: 'dc-head' }, h('span', { class: 'dc-ic' }, run.def.icon), h('div', {}, h('b', {}, `${run.def.title}: done`), h('span', {}, sameDesign.length ? `run ${sameDesign.length + 1} with this design` : 'first run with this design'))),
    h('table', { class: 'dc-rows' }, ...rows.map(([k, v, s]) => h('tr', {}, h('td', {}, k), h('td', {}, h('b', {}, v)), h('td', {}, s)))),
    h('p', { class: 'dc-note' }, insight),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { closeDrillResult(); onAgain(); } }, 'Again (R)'),
      next ? h('button', { onclick: () => { closeDrillResult(); onNext(next.id); } }, `Next: ${next.title} →`) : null,
      h('button', { class: 'ghost', onclick: () => { closeDrillResult(); onBuild(); } }, 'Change the design')));
  document.querySelector('#viewport').append(card);
  card.querySelector('button.primary')?.focus({ preventScroll: true });
}
export const closeDrillResult = () => document.querySelector('#drillCard')?.remove();

// flight panel section: the four drills with the stored best time
export function drillMenu(active, onStart) {
  const rec = record();
  return h('div', { class: 'sec drills' }, h('h4', {}, 'Drills'),
    h('div', { class: 'note' }, 'Fly your design through the classic training drills, in the order instructors teach them.'),
    ...DRILLS.map((d) => {
      const best = (rec[d.id] || []).reduce((b, e) => (b == null || e.t < b ? e.t : b), null);
      return h('button', { class: `drill-b ${active === d.id ? 'on' : ''}`, title: d.teaches, onclick: () => onStart(d.id) },
        h('span', { class: 'di' }, d.icon), h('span', { class: 'dt' }, h('b', {}, d.title), h('span', {}, d.brief)), best != null ? h('em', {}, fmtT(best)) : null);
    }));
}
export { drillById, HOLD_S };
