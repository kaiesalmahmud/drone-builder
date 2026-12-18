// Drone basics: a first course for people who know nothing about drones. One idea per step, a live
// 3D demo per step, and none of the builder's panels, numbers or warnings. It ends by handing over to
// the guided build or the full course. main.js calls basicsFrame() every frame while it is open.
import * as THREE from 'three';
import { h } from '../ui/panels.js';
import { defaultBuild } from '../data/components.js';
import { fullAnalysis, metricsOf } from '../pipeline.js';

const KEY = 'ldb.basics.v1';
export const basicsProgress = (() => {
  try { return { step: 0, done: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { step: 0, done: false }; }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(basicsProgress)); } catch { /* storage unavailable */ } };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// plain names and one-line explanations, in the order the parts step walks through them
export const PARTS = [
  ['frame', 'Frame', 'The skeleton. Its arms hold the motors apart, and the middle carries everything else.'],
  ['motor', 'Motors', 'One at the end of each arm. Each spins a propeller thousands of times a minute.'],
  ['prop', 'Propellers', 'Shaped blades that push air down. Half spin clockwise and half the other way, so the drone itself doesn\'t spin.'],
  ['battery', 'Battery', 'The fuel tank. It stores the energy for everything on board, and it is usually the heaviest part.'],
  ['pdb', 'Power board', 'Shares the battery\'s power out to the motors and measures how much is used.'],
  ['esc', 'Speed controllers', 'One per motor (you\'ll see them called ESCs). Each sets its motor\'s speed exactly as the flight controller asks.'],
  ['cube', 'Flight controller', 'The brain. Its sensors feel every tilt, and hundreds of times a second it decides how fast each motor should spin.'],
  ['here4', 'GPS and compass', 'Tell the drone where it is and which way it faces, so it can hold still in the wind or fly home by itself.'],
  ['rx', 'Radio receiver', 'Picks up the commands from your remote control and passes them to the flight controller.'],
];
const NAMES = { ...Object.fromEntries(PARTS.map(([k, n]) => [k, n])), lift: 'Lift', weight: 'Weight', front: 'Front', gear: 'Landing gear', gpsmast: 'GPS and compass' };
const PICK_ALIAS = { gear: 'frame', gpsmast: 'here4' };
const PATHS = {
  power: { label: 'Energy', slots: ['battery', 'pdb', 'esc', 'motor', 'prop'], chain: ['Battery', 'Power board', 'Speed controllers', 'Motors', 'Propellers'],
    text: 'Energy flows one way: from the battery, through the power board and speed controllers, into the motors that spin the propellers.' },
  command: { label: 'Commands', slots: ['rx', 'here4', 'cube', 'esc'], chain: ['Remote control', 'Radio receiver', 'Flight controller', 'Speed controllers'],
    text: 'Commands flow from your remote control to the flight controller. It mixes them with what its sensors and the GPS feel, then tells each speed controller what to do.' },
};
const STEER = {
  hover: ['Hover', 'All motors at the same speed: it stays where it is.'],
  forward: ['Forward', 'The back motors speed up and the front ones slow down. The nose dips, so part of the lift now pushes forward.'],
  right: ['Sideways', 'The left motors speed up. The drone leans right and slides that way.'],
  turn: ['Turn', 'The propellers spinning clockwise speed up and the others slow down. Their twist turns the whole drone.'],
};

// ------------------------------------------------------------------ steps
const STEPS = [
  { id: 'hello', title: 'Meet a drone', body: '<p>This is a <b>multirotor drone</b>: a flying machine held up by spinning propellers. It has no wings and no rudder. Everything it does, it does by changing how fast each propeller spins.</p><p class="bz-hint">Drag to turn it around. Scroll to zoom.</p>' },
  { id: 'lift', title: 'Propellers make lift', body: '<p>Each propeller is a small spinning wing. It pushes air <b>down</b>, and the air pushes the drone <b>up</b>. That push is called <b>thrust</b>, or lift.</p><p>The arrows show each propeller\'s push.</p>' },
  { id: 'hover', title: 'Lift against weight', body: '<p>Gravity pulls the drone down with its <b>weight</b>. To <b>hover</b>, the propellers must push up exactly as hard. The <b>throttle</b> sets how hard they push.</p>' },
  { id: 'steer', title: 'How it steers', body: '<p>To move, the drone speeds some motors up and slows others down. Watch the arrows and the propellers.</p>' },
  { id: 'parts', title: 'Meet the parts', body: '' },
  { id: 'paths', title: 'Energy and commands', body: '<p>Two things travel through every drone: <b>energy</b> to turn the propellers, and <b>commands</b> that say how fast.</p>' },
  { id: 'battery', title: 'The battery trade-off', body: '<p>A bigger battery stores more energy, but it is heavier, so the motors work harder to carry it. Slide to see what happens to flight time.</p>' },
  { id: 'done', title: 'You know the basics', body: '' },
];
export const BASICS_STEPS = STEPS.length;

// ------------------------------------------------------------------ state
let C = null; // ctx while open
let card = null, prevSnap = null, keep = false;
let layoutObserver;
let S = null; // per-run demo state
let attached = null; // model the demo objects are attached to

function fresh() {
  return { i: Math.min(basicsProgress.step || 0, STEPS.length - 1), throttle: 0, hovered: false, steer: 'hover', part: 0, seen: new Set(), path: 'power', cap: null, series: null, cur: { y: 0, rx: 0, rz: 0, ry: 0, thr: [] }, framed: -1 };
}
export const basicsActive = () => !!C;

export function openBasics(ctx, { restart = false } = {}) {
  if (C) return;
  C = ctx; keep = false;
  if (restart) { basicsProgress.step = 0; save(); }
  prevSnap = ctx.snapshotBuild();
  ctx.applyBuild(defaultBuild('small'), 'Small quadcopter', { quiet: true });
  S = fresh();
  document.body.classList.add('basics');
  card = h('div', { id: 'basics', role: 'dialog', 'aria-label': 'Drone basics' });
  document.querySelector('#viewport').append(card);
  ctx.stage.setBottomInset(0);
  ctx.stage.frameArea = document.querySelector('#callouts');
  layoutObserver = new ResizeObserver(layoutCard);
  layoutObserver.observe(card);
  layoutObserver.observe(card.parentElement);
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', layoutCard);
  go(S.i);
}
export function closeBasics({ keepBuild = false } = {}) {
  if (!C) return;
  const ctx = C;
  resetModel();
  window.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', layoutCard);
  layoutObserver.disconnect();
  card.parentElement.style.removeProperty('--lesson-bottom');
  card?.remove(); card = null;
  document.body.classList.remove('basics');
  ctx.stage.frameArea = null;
  ctx.stage.resize();
  ctx.stage.controls.autoRotate = false; ctx.stage.setBottomInset(0);
  C = null; attached = null;
  if (!keepBuild && !keep && prevSnap) ctx.restoreBuild(prevSnap);
  ctx.highlight(null);
  setTimeout(() => { ctx.stage.resize(); const m = ctx.getModel(); if (m) ctx.stage.frameObject(m.group); }, 30);
}
function onKey(e) {
  if (e.target.closest?.('input, select, textarea')) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); next(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(S.i - 1); }
}

function next() {
  const st = STEPS[S.i];
  if (st.id === 'parts' && S.seen.size < PARTS.length) { const j = PARTS.findIndex(([k]) => !S.seen.has(k)); pickPart(j); return; }
  go(S.i + 1);
}
function go(i) {
  i = Math.max(0, Math.min(STEPS.length - 1, i));
  S.i = i; basicsProgress.step = i; if (i === STEPS.length - 1) basicsProgress.done = true; save();
  const st = STEPS[i];
  if (st.id === 'parts' && !S.seen.size) { S.part = 0; S.seen.add(PARTS[0][0]); }
  if (st.id === 'battery' && !S.series) S.series = batterySeries();
  if (st.id === 'hover') S.throttle = S.hovered ? S.throttle : 0;
  if (st.id === 'battery' && S.series) S.cap ??= Math.max(0, S.series.findIndex(p => p.base));
  C.stage.controls.autoRotate = st.id === 'hello' && !reduced(); C.stage.controls.autoRotateSpeed = 0.8;
  applyScene();
  render();
}

// ------------------------------------------------------------------ card UI
function layoutCard() {
  if (!card || !C) return;
  // Frame the drone in the label area while the floor continues under the card.
  const viewport = card.parentElement;
  const bottom = Math.ceil(viewport.getBoundingClientRect().bottom - card.getBoundingClientRect().top) + 8;
  viewport.style.setProperty('--lesson-bottom', bottom + 'px');
  C.stage.resize();
  S.framed = -1;
}
function render() {
  const st = STEPS[S.i], n = STEPS.length;
  card.innerHTML = '';
  card.dataset.step = st.id;
  const dots = h('div', { class: 'bz-dots' }, ...STEPS.map((x, k) => h('button', { class: `${k === S.i ? 'on' : ''} ${k < S.i ? 'past' : ''}`, 'aria-label': `Step ${k + 1}: ${x.title}`, title: x.title, onclick: () => go(k) })));
  card.append(
    h('div', { class: 'bz-top' }, h('span', { class: 'bz-kicker' }, `Drone basics · ${S.i + 1} of ${n}`), dots, h('button', { class: 'bz-x', onclick: () => closeBasics(), title: 'Leave the basics (your place is saved)' }, 'Exit ✕')),
    h('h2', {}, st.title));
  if (st.body) card.append(h('div', { class: 'bz-body', html: st.body }));
  const demo = DEMOS[st.id]?.(); if (demo) card.append(demo);
  const content = h('div', {class:'bz-content',tabindex:0});
  while (card.children.length > 1) content.append(card.children[1]);
  card.append(content);
  const last = S.i === n - 1;
  if (!last) card.append(h('div', { class: 'bz-nav' },
    h('button', { class: 'ghost', disabled: S.i === 0, onclick: () => go(S.i - 1) }, '← Back'),
    h('button', { class: 'primary', onclick: next }, st.id === 'parts' && S.seen.size < PARTS.length ? 'Next part →' : 'Next →')));
  layoutCard();
}

const DEMOS = {
  hover() {
    const m = C.metrics, W = m.auw;
    const out = h('div', { class: 'bz-read' });
    const goal = h('div', { class: 'bz-goal', role: 'status' });
    const percent = h('output');
    const upd = () => {
      percent.textContent = Math.round(S.throttle*100)+'%';
      const T = thrustAt(S.throttle), r = T / W;
      out.innerHTML = '';
      out.append(h('span', { class: 'bz-chip lift' }, `Lift ${T.toFixed(1)} kg`), h('span', { class: 'bz-chip weight' }, `Weight ${W.toFixed(1)} kg`),
        h('b', {}, S.throttle === 0 ? 'Motors off.' : r < 0.97 ? 'Not enough lift: it stays on the ground.' : r <= 1.04 ? 'Hovering: lift equals weight.' : 'More lift than weight: it climbs.'));
      if (!S.hovered && r >= 0.97 && r <= 1.04) S.hovered = true;
      goal.innerHTML = '';
      goal.append(S.hovered
        ? h('p', { class: 'ok' }, `✓ It hovers at about ${Math.round(m.hover * 100)}% throttle. The rest is spare power for climbing, wind and steering. A good drone can lift about twice its own weight; this one manages ${m.tw.toFixed(1)}×.`)
        : h('p', {}, 'Slide until lift matches weight. Use + and − for small changes.'));
    };
    const slider = h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(S.throttle * 100), 'aria-label': 'Throttle', oninput: (e) => { S.throttle = +e.target.value / 100; upd(); C.stage.invalidate(); } });
    const trim = delta => h('button', { type:'button', 'aria-label': (delta>0?'Raise':'Lower')+' throttle by one percent', onclick: () => {
      slider.value = +slider.value + delta;
      slider.dispatchEvent(new Event('input'));
    } }, delta>0?'+':'−');
    upd();
    return h('div', { class: 'bz-demo' }, h('div', { class: 'bz-slider' }, h('span', {}, 'Throttle'), trim(-1), slider, trim(1), percent), out, goal);
  },
  steer() {
    const say = h('p', { class: 'bz-say' }, STEER[S.steer][1]);
    const btns = h('div', { class: 'bz-seg' }, ...Object.entries(STEER).map(([k, [l]]) => h('button', { class: k === S.steer ? 'on' : '', onclick: () => { S.steer = k; render(); C.stage.invalidate(); } }, l)));
    return h('div', { class: 'bz-demo' }, btns, say);
  },
  parts() {
    const [k, name, text] = PARTS[S.part];
    const chips = h('div', { class: 'bz-parts' }, ...PARTS.map(([pk, pn], j) => h('button', { class: `${j === S.part ? 'on' : ''} ${S.seen.has(pk) ? 'seen' : ''}`, onclick: () => pickPart(j) }, pn)));
    return h('div', { class: 'bz-demo' }, h('p', { class: 'bz-part' }, h('b', {}, name), ' ', text),
      chips, h('p', { class: 'bz-hint' }, `${S.seen.size} of ${PARTS.length} parts · click a part on the drone or a name above`));
  },
  paths() {
    const P = PATHS[S.path];
    const seg = h('div', { class: 'bz-seg' }, ...Object.entries(PATHS).map(([k, p]) => h('button', { class: k === S.path ? 'on' : '', onclick: () => { S.path = k; applyScene(); render(); } }, p.label)));
    const chain = h('div', { class: `bz-chain ${S.path}` }, ...P.chain.flatMap((c, j) => (j ? [h('i', {}, '→'), h('span', {}, c)] : [h('span', {}, c)])));
    return h('div', { class: 'bz-demo' }, seg, chain, h('p', { class: 'bz-say' }, P.text));
  },
  battery() {
    const ser = S.series; if (!ser?.length) return null;
    const demo = h('div', { class: 'bz-demo' });
    const update = () => {
      const p = ser[S.cap];
      const best = Math.max(...ser.map((q) => q.endurance));
      const status = p.tw < 1 ? ['bad', 'Too heavy to take off! The motors can\'t lift this much battery.'] : p.tw < 1.5 ? ['warn', 'Heavy: it flies, but with little power left for wind and steering.'] : p.endurance < best * 0.5 ? ['', 'Light and nimble, but the flight is short.'] : ['ok', 'A good balance of flight time and spare power.'];
      while (demo.children.length > 1) demo.lastChild.remove();
      demo.append(
        h('div', { class: 'bz-read' }, h('span', { class: 'bz-chip' }, `${p.cap.toLocaleString()} mAh`), h('span', { class: 'bz-chip' }, `drone weighs ${p.auw.toFixed(1)} kg`),
          h('b', {}, p.tw < 1 ? 'No flight' : `about ${Math.round(p.endurance)} min in the air`)),
        batteryChart(ser, S.cap),
        h('p', { class: `bz-say ${status[0]}` }, status[1], ' ', h('span', { class: 'bz-hint' }, 'Battery size is measured in mAh: more mAh, more stored energy.')));
    };
    const slider = h('input', { type: 'range', min: 0, max: ser.length - 1, step: 1, value: S.cap, 'aria-label': 'Battery size', oninput: (e) => { S.cap = +e.target.value; update(); applyScene(); } });
    demo.append(h('label', { class: 'bz-slider' }, h('span', {}, 'Battery size'), slider));
    update();
    return demo;
  },
  done() {
    const ideas = ['Propellers push air down to make <b>lift</b>.', 'To <b>hover</b>, lift must equal weight; spare lift is for climbing and wind.', 'It <b>steers</b> by speeding some motors up and others down.', 'The <b>flight controller</b> is the brain; <b>speed controllers</b> drive the motors; the <b>battery</b> feeds it all.', 'A bigger battery is not always better: it adds <b>weight</b>.'];
    const leave = (fn, keepBuild) => { keep = keepBuild; closeBasics({ keepBuild }); fn(); };
    return h('div', { class: 'bz-demo' },
      h('details', { class:'bz-recap' }, h('summary', {}, 'Review the five big ideas'), h('ul', { class: 'bz-ideas' }, ...ideas.map((t) => h('li', { html: t })))),
      h('p', {}, 'Pick a design in four steps, or practice putting this drone together in 3D.'),
      h('div', { class: 'bz-cta' },
        h('button', { class: 'primary', onclick: () => leave(() => C_after.guided(), true) }, '✦ Design my first drone'),
        h('button', { onclick: () => leave(() => C_after.course(), true) }, '🎓 Go deeper: the full course'),
        h('button', { class: 'ghost', onclick: () => leave(() => C_after.workshop(), true) }, 'Practice in 3D')),
      h('button', { class: 'linkbtn', onclick: () => go(0) }, '↺ Start the basics again'));
  },
};
// what the end-of-basics buttons open (set by main.js)
let C_after = { guided() {}, course() {}, builder() {}, workshop() {} };
export function setBasicsExits(x) { C_after = x; }

function pickPart(j) {
  if (j < 0) return;
  S.part = j; S.seen.add(PARTS[j][0]);
  applyScene(); render();
}
export function basicsPick(slot) {
  if (!C) return false;
  const k = PICK_ALIAS[slot] || slot, j = PARTS.findIndex(([p]) => p === k);
  if (STEPS[S.i].id === 'parts') pickPart(j);
  return true;
}

// ------------------------------------------------------------------ physics helpers (from the live analysis)
// thrust vs throttle through two known points: lift = weight at hover throttle, lift = T/W × weight at full
function thrustAt(th) {
  const m = C.metrics; if (th <= 0) return 0;
  const k = Math.log(m.tw) / Math.log(1 / Math.max(0.05, Math.min(0.95, m.hover)));
  return m.auw * m.tw * Math.pow(th, k);
}
function batterySeries() {
  const b0 = structuredClone(C.state.build), c0 = b0.battery.capacity;
  const caps = [0.2, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8].map((f) => Math.round((c0 * f) / 500) * 500);
  return [...new Set(caps)].map((cap) => {
    const b = structuredClone(b0); b.battery.capacity = cap;
    try { const m = metricsOf(fullAnalysis(b, { discharge: false })); return { cap, endurance: m.tw < 1 ? 0 : m.endurance, auw: m.auw, tw: m.tw, base: cap === c0 }; } catch { return null; }
  }).filter(Boolean);
}
function batteryChart(ser, sel) {
  const W = 300, H = 104, pad = 6, maxE = Math.max(...ser.map((p) => p.endurance), 1), n = ser.length;
  // the bottom 12 px hold the axis label, so the data never runs into it
  const X = (i) => pad + (i / (n - 1)) * (W - 2 * pad), Y = (e) => H - pad - 12 - (e / maxE) * (H - 2 * pad - 22);
  const pts = ser.map((p, i) => `${X(i).toFixed(1)},${Y(p.endurance).toFixed(1)}`).join(' ');
  const dots = ser.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.endurance).toFixed(1)}" r="${i === sel ? 5 : 2.5}" class="${p.tw < 1 ? 'bad' : p.tw < 1.5 ? 'warn' : 'ok'}${i === sel ? ' sel' : ''}"/>`).join('');
  return h('div', { class: 'bz-chart', html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Flight time against battery size"><polyline points="${pts}"/>${dots}<text x="${pad}" y="10">flight time ↑</text><text x="${W - pad}" y="${H - 1}" text-anchor="end">bigger battery →</text>${ser[n - 1].tw < 1 ? `<text x="${X(n - 1) - 9}" y="${Y(0) + 4}" text-anchor="end" class="bad">too heavy to fly</text>` : ''}</svg>` });
}

// ------------------------------------------------------------------ 3D scene
const ARROW = new THREE.Color(0x3ecf8e);
const smooth = (cur, target, dt, rate = 4) => cur + (target - cur) * (1 - Math.exp(-dt * rate));
function attach(model) {
  attached = model;
  // Hidden force arrows can extend well beyond the landing gear and propellers.
  const box = new THREE.Box3();
  model.group.updateWorldMatrix(true, false);
  for (const part of model.parts) box.expandByObject(part);
  const R = Math.max(0.15, Math.max(...model.rotors.map((r) => Math.hypot(r.q.x, r.q.z))));
  const top = Math.max(...model.rotors.map((r) => r.q.discY));
  const cgY = model.cg.position.y;
  const mk = (color) => {
    const a = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.1, color, 0.07, 0.05);
    a.traverse((o) => { if (o.material) { o.material.depthTest = false; o.material.transparent = true; } o.renderOrder = 11; });
    model.group.add(a); return a;
  };
  const lift = mk(0x3ecf8e), weight = mk(0xff5c6c); weight.setDirection(new THREE.Vector3(0, -1, 0));
  lift.position.set(0, top + 0.02, 0); weight.position.set(0, cgY, 0);
  const frontZ = Math.min(...model.rotors.map((r) => r.q.z));
  model.anchors.front = [0, top * 0.3, frontZ * 1.05];
  S.extra = { lift, weight, R, top, cgY, baseY: model.group.position.y, centerY: box.getCenter(new THREE.Vector3()).y };
  S.cur.thr = model.rotors.map(() => 0);
  S.framed = -1;
  applyScene(true);
}
function resetModel() {
  const m = attached; if (!m || !S?.extra) return;
  m.group.remove(S.extra.lift, S.extra.weight);
  m.group.position.y = S.extra.baseY; m.group.rotation.set(0, 0, 0);
  for (const a of m.thrustArrows.children) a.visible = true;
  m.thrustArrows.visible = C?.state.toggles.thrust ?? false;
  m.setExplode(0); delete m.anchors.front;
  for (const r of m.rotors) for (const c of r.mesh.children) if (c.userData.isDisc) c.material.opacity = 0;
  setBatteryScale(m, 1);
}
function setBatteryScale(m, s) { m.group.traverse((o) => { if (o.isMesh && o.userData.info?.slot === 'battery') o.scale.set(1, Math.min(1.6, Math.max(0.6, Math.sqrt(s))), Math.min(2, Math.max(0.5, s))); }); }

// highlight, explode and markers for the current step (per-frame motion is in basicsFrame)
function applyScene(fromAttach = false) {
  const m = C.getModel(); if (!m) return;
  if (m !== attached && !fromAttach) { attach(m); return; }
  const id = STEPS[S.i].id, scale = Math.max(0.6, (C.analysis?.r.frame.wheelbase || 500) / 1000);
  const hl = id === 'parts' ? [PARTS[S.part][0]] : id === 'paths' ? PATHS[S.path].slots : id === 'battery' ? ['battery'] : null;
  C.highlight(hl);
  m.setExplode((id === 'parts' || id === 'paths' ? 0.35 : 0) * scale);
  m.thrustArrows.visible = id === 'lift' || id === 'steer';
  m.cg.visible = false;
  if (S.extra) { S.extra.lift.visible = S.extra.weight.visible = id === 'hover'; }
  setBatteryScale(m, id === 'battery' && S.series ? S.series[S.cap]?.cap / C.state.build.battery.capacity || 1 : 1);
  C.stage.invalidate();
}
export function basicsCallouts() {
  if (!C) return null;
  const id = STEPS[S.i].id;
  if (id === 'hello') return ['prop', 'motor', 'battery', 'frame'];
  if (id === 'hover') return S.throttle > 0 ? ['lift', 'weight'] : ['weight'];
  if (id === 'steer') return ['front'];
  if (id === 'parts') return [PARTS[S.part][0]];
  if (id === 'paths') return PATHS[S.path].slots;
  if (id === 'battery') return ['battery'];
  return [];
}
export const basicsName = (slot) => NAMES[slot];

// per-frame: propeller speeds, arrows, height and tilt
export function basicsFrame(dt) {
  if (!C) return;
  const m = C.getModel(); if (!m) return;
  if (m !== attached) attach(m);
  const X = S.extra, id = STEPS[S.i].id, met = C.metrics; if (!X || !met) return;
  const hov = Math.min(0.9, met.hover), n = m.rotors.length;
  // target per-rotor throttle, height (multiples of hover height) and attitude
  const airborne = id === 'hello' || id === 'lift' || id === 'done';
  let thr = m.rotors.map(() => (airborne ? hov : 0)), lift = airborne ? 1 : 0, rx = 0, rz = 0, yawRate = 0;
  if (id === 'hover') {
    thr = thr.map(() => S.throttle);
    const r = thrustAt(S.throttle) / met.auw; lift = r < 0.97 ? 0 : r <= 1.04 ? 1 : 1.6;
  }
  if (id === 'steer') {
    lift = 1;
    thr = m.rotors.map(({ q, mesh }) => {
      if (S.steer === 'forward') return hov * (q.z > 0 ? 1.35 : 0.7);
      if (S.steer === 'right') return hov * (q.x < 0 ? 1.35 : 0.7);
      if (S.steer === 'turn') return hov * (mesh.userData.spinDir < 0 ? 1.35 : 0.7); // clockwise props speed up → frame turns anticlockwise (left)
      return hov;
    });
    if (S.steer === 'forward') rx = -0.22; if (S.steer === 'right') rz = -0.22; if (S.steer === 'turn') yawRate = 0.7;
  }
  const still = reduced();
  const hoverH = Math.max(0.25, X.R * 1.1);
  if (id === 'hello' && S.framed !== S.i) S.cur.y = hoverH;
  S.cur.y = smooth(S.cur.y, lift * hoverH, dt, 2.5);
  S.cur.rx = smooth(S.cur.rx, rx, dt); S.cur.rz = smooth(S.cur.rz, rz, dt);
  m.group.position.y = X.baseY + S.cur.y + (lift === 1 && !still ? Math.sin(performance.now() / 700) * 0.01 : 0);
  m.group.rotation.x = S.cur.rx; m.group.rotation.z = S.cur.rz;
  if (yawRate && !still) m.group.rotation.y += yawRate * dt;
  // propellers: speed and blur disc follow each rotor's throttle
  m.rotors.forEach(({ mesh }, i) => {
    S.cur.thr[i] = smooth(S.cur.thr[i] ?? 0, thr[i], dt, 5);
    const t = S.cur.thr[i];
    if (!still && t > 0.01) mesh.rotation.y += mesh.userData.spinDir * dt * (3 + 45 * t);
    for (const c of mesh.children) if (c.userData.isDisc) c.material.opacity = t > 0.15 && !still ? 0.05 + 0.08 * t : 0;
  });
  // per-rotor arrows (lift and steer steps)
  if (m.thrustArrows.visible) m.thrustArrows.children.forEach((a, i) => {
    const t = S.cur.thr[i] ?? 0, len = Math.max(0.02, X.R * 1.1 * t);
    a.setLength(len, Math.min(0.05, len * 0.4), 0.03);
    a.setColor(ARROW);
  });
  // lift vs weight arrows (hover step): weight arrow fixed, lift arrow scales with thrust
  if (X.lift.visible) {
    const Lw = X.R * 0.8, T = thrustAt(S.throttle), Ll = Math.max(0.001, Lw * (T / met.auw));
    X.weight.setLength(Lw, 0.08, 0.06); X.lift.setLength(Ll, Math.min(0.08, Ll * 0.5), 0.06);
    m.anchors.lift = [0, X.top + 0.02 + Ll * 0.75, 0]; m.anchors.weight = [0, X.cgY - Lw * 0.75, 0];
  }
  // Center on the airframe. Reserve travel in both directions for the throttle demo.
  if (S.framed !== S.i) {
    S.framed = S.i;
    const st = C.stage, want = id === 'hover' ? 0.8 : lift, pad = { hello: 1.04, lift: 1.12, hover: 1.4, steer: 1.2, parts: 1.1, paths: 1.1, battery: 1.06, done: 1.04 }[id] || 1.1;
    st.frameObject(m.group, pad);
    const up = X.centerY + want * hoverH - st.controls.target.y;
    st.controls.target.y += up; st.camera.position.y += up;
  }
  C.stage.invalidate();
}
