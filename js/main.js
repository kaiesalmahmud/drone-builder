import { loadJourney, stops, resumeStep, path } from './learn/journey.js';
import { openWorkshop } from './ui/workshop.js';
// Drone Builder — application controller.
import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { setTables, getTables, findTable, validateAgainstTable } from './physics/propulsion.js';
import { defaultBuild, PRESETS, MOTORS, PROPS, ADAPTERS, FRAMES } from './data/components.js';
import { processPrinted, export3MF, geometryToMM, newPart, TEMPLATES } from './geometry/printed.js';
import { fullAnalysis, metricsOf } from './pipeline.js';
import { renderMetrics as rMetrics, renderChecks as rChecks, renderVerdict, verdictOf } from './ui/right.js';
import { drawShareCard } from './ui/sharecard.js';
import { PURPOSES } from './data/purposes.js';
import { Drawer } from './ui/drawer.js';
import { openWiringSheet, closeWiringSheet } from './ui/wiring.js';
import { openInspector, closeInspector, refreshInspector } from './ui/inspector.js';
import { openGuided, closeGuided } from './ui/guided.js';
import { shareURL, decodeBuild, sanitizeBuild } from './share.js';
import { renderCourse, openGuide, closeGuide, currentLesson, goLesson, progress as learnProgress, termInfo } from './learn/ui.js';
import { GUIDE, LESSONS, CHECK_HELP } from './learn/content.js';
import { buildDroneModel } from './geometry/droneModel.js';
import { mats } from './geometry/materials.js';
import { Stage } from './scene.js';
import { clearanceView, canCenterPayload, balanceText, renderLeft, LEFT_TABS, h, presetOptions, autoAdapter, select, field, range } from './ui/panels.js';
import { bomCSV, arduParams, buildJSON, reportHTML, download } from './export.js';
import { FlightSim, quat } from './sim/flight.js';
import { PilotInput } from './input.js';
import { TouchSticks } from './ui/touchsticks.js';
import { openMissions, closeMissions, renderMissionBar, closeResults } from './ui/missions.js';
import { registerChallenges } from './data/missions.js';
import { openGallery, closeGallery } from './ui/gallery.js';
import { openAbout, closeAbout } from './ui/about.js';
import { maybePredict, closePredict } from './ui/predict.js';
import { CrashRecorder, diagnose, showCrashCard } from './ui/crash.js';
import { milestone, FlightMilestones } from './milestones.js';
import { openPalette, closePalette } from './ui/palette.js';
import { DrillRun } from './sim/drills.js';
import { renderAssemble, assembleSlots, currentStep as asmStep, openStep as asmOpen } from './ui/assemble.js';
import { PropWash, MotorSound, attachHeat, setHeat, HeatModel } from './fx.js';
import { buildCourse, styleCourse, drillBar, showDrillResult, closeDrillResult, drillMenu } from './ui/drills.js';
import { openBasics, closeBasics, basicsActive, basicsFrame, basicsCallouts, basicsName, basicsPick, basicsProgress, setBasicsExits } from './learn/basics.js';

const $ = (s) => document.querySelector(s);
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = {
  build: null, mode: 'build', leftTab: 'airframe', chartTab: 'thrust', checkFilter: 'issues',
  simple: localStorage.getItem('ldb.simple') != null ? localStorage.getItem('ldb.simple') === '1' : !localStorage.getItem('ldb.seen'),
  toggles: { cg: true, thrust: true, spin: !matchMedia('(prefers-reduced-motion: reduce)').matches, printedOnly: false, labels: false }, explode: 0, pinned: [], highlight: null,
};
const ctx = { state, ui: { collapsed: {} }, analysis: null, printed: null, checks: [], tables: null };
let stage, model = null, flight = null, flightModel = null, input, drawer;
const history = { past: [], future: [] };

// ---------------------------------------------------------------- persistence & history
const stlStore = new Map(); // uid → BufferGeometry (not JSON-serialisable)
function snapshot() { return JSON.stringify(state.build, (k, v) => (k === '_stlGeometry' ? undefined : v)); }
function restore(json) {
  const b = JSON.parse(json);
  for (const p of b.printed || []) if (stlStore.has(p.uid)) p._stlGeometry = stlStore.get(p.uid);
  state.build = b;
}
const history_replace = (u) => { try { window.history.replaceState(null, '', u); } catch { /* sandboxed */ } };
function saveLocal() {
  if (basicsActive()) return;
  try { localStorage.setItem('ldb.build.v1', JSON.stringify(JSON.parse(buildJSON(state.build)))); }
  catch {
    try { localStorage.setItem('ldb.build.v1', snapshot()); } catch { /* storage unavailable */ }
    if (!saveLocal.warned) { saveLocal.warned = true; toast('Imported meshes are too big to keep in the browser. Use File → Save build to keep them.'); }
  }
}
function loadBuildObject(b) {
  // every build that enters the app (saved, file, share link, preset, suggestion) is validated the same way
  const merged = sanitizeBuild(b, { keepSTL: true });
  for (const p of merged.printed || []) {
    if (p.stlPositions) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.stlPositions, 3)); g.computeVertexNormals(); p._stlGeometry = g; stlStore.set(p.uid, g); delete p.stlPositions; }
  }
  state.build = merged;
}

// ctx.set: mutate the build. live = slider drag (no undo entry, no left re-render).
let pendingLive = null;
let liveActive = false, liveSnap = null;
ctx.set = (fn, opts = {}) => {
  ctx.liveDrag = !!opts.live;
  if (opts.live) { if (!liveActive) { ctx.baseline = ctx.metrics; liveActive = true; liveSnap = snapshot(); } }
  else { if (!liveActive) ctx.baseline = ctx.metrics; }
  if (!opts.live) {
    // a slider drag ends with a non-live commit: the undo point is the state before the drag began
    history.past.push(liveActive && liveSnap ? liveSnap : snapshot()); liveActive = false; liveSnap = null;
    if (history.past.length > 100) history.past.shift(); history.future = [];
  }
  fn(state.build);
  if (opts.live) {
    const center = document.getElementById('centerPayload');
    document.getElementById('payloadClearance')?.replaceWith(clearanceView(state.build.payload,ctx.analysis.r.frame.gearHeight,ctx.set));
    if (center) center.disabled = !canCenterPayload(state.build.payload);
  }
  for (const p of state.build.printed) if (p._stlGeometry) stlStore.set(p.uid, p._stlGeometry);
  if (opts.live) { if (!pendingLive) pendingLive = requestAnimationFrame(() => { pendingLive = null; recompute({ light: true }); }); }
  else { ctx.userEdit = true; recompute(); ctx.userEdit = false; renderLeftPanel(); saveLocal(); }
};
ctx.rerenderLeft = () => renderLeftPanel();
function undo() { if (!history.past.length) return; ctx.baseline = ctx.metrics; history.future.push(snapshot()); restore(history.past.pop()); recompute(); renderLeftPanel(); toast('Undo'); }
function redo() { if (!history.future.length) return; ctx.baseline = ctx.metrics; history.past.push(snapshot()); restore(history.future.pop()); recompute(); renderLeftPanel(); toast('Redo'); }

// ---------------------------------------------------------------- analysis pipeline

let lastModelBuild = 0;
function recompute({ light = false } = {}) {
  let res;
  try { res = fullAnalysis(state.build); } catch (e) { console.error(e); toast(`Analysis error: ${e.message}`); return; }
  const hadFails = ((ctx.userEdit ? ctx.baseline : null) || ctx.metrics)?.fails?.length > 0; // a slider drag compares with its start
  ctx.analysis = res.a; ctx.printed = res.printed; ctx.checks = res.checks; ctx.metrics = metricsOf(res);
  if (hadFails && !ctx.metrics.fails.length && !light && ctx.userEdit) ctx.milestone('pass');
  $('#buildName').value = state.build.name || '';
  renderMetrics(); renderChecks(); renderChart(); refreshInspector(ctx); renderMissionBar(ctx);
  const now = performance.now();
  if (!light || now - lastModelBuild > 90) { rebuildModel(); lastModelBuild = now; }
  else { clearTimeout(recompute._t); recompute._t = setTimeout(rebuildModel, 120); }
  if (state.mode === 'analyze') renderAnalyzeSide();
}

// ---------------------------------------------------------------- 3D model
function disposeTree(obj) {
  const shared = new Set(Object.values(mats()));
  obj.traverse((o) => {
    if (o.geometry && !o.userData.keepGeo) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) if (!shared.has(m)) { if (!m.map?.userData.shared) m.map?.dispose(); m.dispose(); }
  });
}
function rebuildModel() {
  const a = ctx.analysis; if (!a) return;
  const keepCam = !!model;
  if (model) { stage.studio.remove(model.group); disposeTree(model.group); }
  model = buildDroneModel(a, ctx.printed.meshes);
  model.group.position.y = -model.footY; // stand on the floor
  stage.studio.add(model.group);
  stage.pickRoot = model.group;
  model.heat = attachHeat(model);
  applyToggles(); stage.invalidate();
  model.setExplode(state.explode * Math.max(0.6, a.r.frame.wheelbase / 1000));
  if (!keepCam) stage.frameObject(model.group);
}
function applyToggles() {
  if (!model) return; stage.invalidate();
  const balancing = state.simple && state.mode === 'build' && state.leftTab === 'avionics' && state.build.payload.mass_g > 0;
  model.cg.visible = state.toggles.cg || balancing;
  const readout = $('#balanceReadout');
  if (readout) readout.textContent = balanceText(ctx); model.thrustArrows.visible = state.toggles.thrust;
  // A removed component (or an empty payload) has no mesh to spotlight.
  let matches = false;
  if (state.highlight) model.group.traverse(o => {
    if (o.isMesh && state.highlight.has(o.userData.info?.slot)) matches = true;
  });
  model.group.traverse((o) => { if (o.isMesh && !o.userData.isDisc) applyHighlightTo(o, matches); });
}

// motors/ESCs glow when the full-throttle current check warns (warm) or fails (hot)
const heatOf = (id) => ({ fail: 2, warn: 1 }[ctx.checks.find((c) => c.id === id)?.level] || 0);
// basics: no glow; simple view: only real overloads glow (not cautions)
const glowOf = (id) => (basicsActive() ? 0 : state.simple ? (heatOf(id) === 2 ? 2 : 0) : heatOf(id));
function buildHeatFrame(t) { if (!model?.heat) return; setHeat(model.heat.motors, glowOf('motorI'), t); setHeat(model.heat.escs, glowOf('escI'), t); }

// ---------------------------------------------------------------- right panel & charts (modules)
const fmtMin = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
function renderMetrics() {
  if (state.mode === 'fly') return renderFlightTelemetry();
  renderVerdict(ctx); rMetrics(ctx);
}
function renderChecks() { if (state.mode === 'fly') return; rChecks(ctx); }
function renderChart() { drawer?.render(); }
function renderChartTabs() { drawer?.tabs(); }

// ---------------------------------------------------------------- simple view
// Simple view (default for new visitors): plain labels, only real problems, no chart drawer, no Analyze
// mode, part labels on. "Advanced controls" turns everything back on; the choice is remembered.
const SIMPLE_HIDDEN_TABS = ['printed', 'env'];
function setSimple(on, { initial = false } = {}) {
  const first = localStorage.getItem('ldb.simple') == null;
  simpleChart = false;
  state.simple = on; localStorage.setItem('ldb.simple', on ? '1' : '0');
  if (on && (!initial || first)) Object.assign(state.toggles, { cg: false, thrust: false, labels: true });
  document.body.classList.toggle('simple', on);
  const mi = $('#actSimple'); if (mi) mi.textContent = on ? '⊞ Advanced controls' : '◻ Simple view';
  const b = $('#btnSimple'); if (b) { b.textContent = on ? 'Advanced controls' : 'Simple view'; b.title = on ? 'Show every panel, number and chart' : 'Hide the advanced panels: plain labels and only real problems'; b.classList.toggle('on', !on); }
  if (initial) return;
  if (on && state.mode === 'analyze') { setMode('build'); return; }
  applyToggles(); applyDrawer(); renderLeftPanel(); renderMetrics(); renderChecks(); setTimeout(() => stage.resize(), 30);
  toast(on ? 'Simple view: advanced panels hidden' : 'All tools shown');
}
ctx.setSimple = (on) => setSimple(on);

// ---------------------------------------------------------------- left panel
function wireExamples(pre) {
  pre.append(h('option',{value:'',disabled:true,selected:true},'Open an example drone…'));
  for (const o of presetOptions()) pre.append(h('option', { value: o.value }, o.label));
  pre.onchange = () => {
    if (!pre.value) return;
    const key = pre.value;
    pre.value = '';
    closeGuided();
    ctx.applyBuild(defaultBuild(key), PRESETS[key].name);
    if (state.mode !== 'build') setMode('build');
  };
}

function renderLeftPanel() {
  const body = $('#leftBody');
  const key = state.mode === 'learn' ? 'lesson:' + currentLesson().id : state.mode + ':' + state.leftTab;
  const same = body.dataset.panel === key;
  const scroll = same ? body.scrollTop : 0;
  const folds = same ? [...body.querySelectorAll('details')].map(d => d.open) : [];
  const controls = 'button,input,select,summary,[tabindex="0"]';
  const active = document.activeElement;
  const index = same && body.contains(active) ? [...body.querySelectorAll(controls)].indexOf(active) : -1;
  body.dataset.panel = key;
  fillLeftPanel();
  body.querySelectorAll('details').forEach((d,i) => { if (i < folds.length) d.open = folds[i]; });
  if (index >= 0) {
    const next = body.querySelectorAll(controls)[index];
    if (next?.tagName === active.tagName && next.type === active.type && next.textContent === active.textContent)
      next.focus({preventScroll:true});
  }
  body.scrollTop = scroll;
}
function fillLeftPanel() {
  const tabs = $('#leftTabs'), body = $('#leftBody');
  tabs.innerHTML = ''; body.innerHTML = ''; tabs.classList.remove('hidden', 'icontabs');
  if (state.mode === 'fly') { tabs.append(h('button', { class: 'active' }, 'Flight')); body.append(...flightPanel()); return; }
  if (state.mode === 'analyze') { tabs.append(h('button', { class: 'active' }, 'Design explorer')); body.append(...analyzePanel()); return; }
  if (state.mode === 'learn') { tabs.classList.add('hidden'); body.append(...renderCourse(ctx)); return; }
  if (state.mode === 'assemble') { tabs.classList.add('hidden'); body.append(...renderAssemble(ctx)); return; }
  tabs.classList.remove('hidden'); tabs.classList.add('icontabs');
  const tabList = LEFT_TABS.filter((t) => !state.simple || !SIMPLE_HIDDEN_TABS.includes(t.id) || t.id === GUIDE[ctx.ui.focusPart]?.tab);
  if (!tabList.some((t) => t.id === state.leftTab)) state.leftTab = tabList[0].id;
  for (const t of tabList) tabs.append(h('button', { class: state.leftTab === t.id ? 'active' : '', onclick: () => { state.leftTab = t.id; ctx.ui.focusPart=null; closeGuide(); ctx.highlight(null); renderLeftPanel(); } }, h('span', { class: 'ti' }, t.icon), h('span', {}, t.label + (t.id === 'printed' && state.build.printed.length ? ` ${state.build.printed.length}` : ''))));
  const examples = h('select', { id:'panelPreset', 'aria-label':'Open an example drone' });
  wireExamples(examples);
  body.append(h('div',{class:'design-start',hidden:state.leftTab!=='airframe'},
    h('button',{id:'panelAssistant',onclick:()=>ctx.openGuided()},'✦ Design assistant'),examples),
    ...renderLeft(ctx, state.leftTab));
}

// ---------------------------------------------------------------- analyze mode: sweep / optimiser + compare
let sweepResults = null;
function analyzePanel() {
  const el = [];
  el.push(h('div', { class: 'sec' }, h('h4', {}, 'Propulsion & battery sweep'),
    h('div', { class: 'note' }, 'Evaluates every KDE-tested motor + prop + voltage combination with a range of battery sizes on the current frame, avionics, payload and printed parts. Builds with any failing check are hidden unless you allow them.'),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: 'swAllMotors', checked: true }), 'Include all motors (not just current)'),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', id: 'swShowFail' }), 'Show builds with failing checks'),
    field('Rank by', select('endurance', [{ value: 'endurance', label: 'Hover endurance' }, { value: 'tw', label: 'Thrust/weight' }, { value: 'eff', label: 'Efficiency g/W' }, { value: 'payload', label: 'Payload capacity (T/W 1.8)' }], () => {})),
    h('button', { class: 'primary', onclick: runSweep }, 'Run sweep'), h('div', { id: 'sweepOut', style: 'margin-top:10px' })));
  el.push(h('div', { class: 'sec' }, h('h4', {}, 'Pinned builds'), h('div', { class: 'note' }, 'Pin builds from the File menu, then compare them side by side on the right.'),
    ...state.pinned.map((p, i) => h('div', { class: 'row', style: 'margin:4px 0' }, h('span', { style: 'flex:1' }, p.name), h('button', { onclick: () => { history.past.push(snapshot()); loadBuildObject(JSON.parse(p.json)); recompute(); toast(`Loaded ${p.name}`); } }, 'Load'), h('button', { class: 'danger', onclick: () => { state.pinned.splice(i, 1); renderLeftPanel(); renderAnalyzeSide(); } }, '✕')))));
  return el;
}
async function runSweep() {
  const out = $('#sweepOut'); out.textContent = 'Running…';
  const rankBy = document.querySelector('#leftBody select')?.value || 'endurance';
  const all = $('#swAllMotors').checked, showFail = $('#swShowFail').checked;
  const T = getTables(), res = [], allRes = [];
  const caps = [5000, 8000, 10000, 12000, 16000, 22000, 30000];
  const jobs = [];
  for (const [mid, list] of Object.entries(T)) {
    if (!all && mid !== state.build.motorId) continue;
    for (const t of list) for (const cap of caps) for (const packs of [1, 2]) jobs.push({ mid, t, cap, packs });
  }
  let n = 0;
  for (const j of jobs) {
    const b = structuredClone({ ...state.build, printed: [] }); b.printed = state.build.printed;
    b.motorId = j.mid; b.propId = j.t.prop; b.battery = { ...b.battery, cells: j.t.cells, capacity: j.cap, packs: j.packs, mass_g_override: null };
    if (!PROPS[b.propId]) continue;
    autoAdapter(b, true);
    try {
      const { a, checks } = fullAnalysis(b);
      const fails = checks.filter((c) => c.level === 'fail').length;
      if (!showFail && fails) { allRes.push({ tw: a.max.tw, endurance: a.endurance.time_s / 60, fails }); continue; }
      if (a.hover.saturated) continue;
      const payloadCap = Math.max(0, a.max.thrustN / 9.80665 / 1.8 - a.mp.mass);
      res.push({ b, a, fails, warns: checks.filter((c) => c.level === 'warn').length, endurance: a.endurance.time_s / 60, tw: a.max.tw, eff: a.hover.gPerW, payload: payloadCap });
    } catch (e) { /* skip invalid combos */ }
    if (++n % 25 === 0) { out.textContent = `Running… ${n}/${jobs.length}`; await new Promise((r) => setTimeout(r)); }
  }
  res.sort((x, y) => y[rankBy] - x[rankBy]);
  sweepResults = res.slice(0, 40);
  ctx.sweep = [...res.map((r) => ({ tw: r.tw, endurance: r.endurance, fails: r.fails })), ...allRes];
  state.chartTab = 'tradeoff'; renderChartTabs(); renderChart();
  out.innerHTML = '';
  out.append(h('div', { class: 'note' }, `${res.length} viable of ${jobs.length} evaluated. Click a row to apply.`));
  const tbl = h('table', { class: 'compare' }, h('tr', {}, h('th', {}, 'Motor · prop · pack'), h('th', {}, 'min'), h('th', {}, 'T/W'), h('th', {}, 'kg')));
  for (const r of sweepResults) tbl.append(h('tr', { style: 'cursor:pointer', title: `${r.fails} fail · ${r.warns} warn · ${r.eff.toFixed(2)} g/W · payload ${r.payload.toFixed(1)} kg`, onclick: () => ctx.set((B) => { B.motorId = r.b.motorId; B.propId = r.b.propId; B.adapterId = r.b.adapterId; B.battery = r.b.battery; }) },
    h('td', {}, `${r.b.motorId.replace('KDE', '').replace('XF', '')} · ${r.b.propId.replace('KDE-', '')} · ${r.b.battery.cells}S ${r.b.battery.packs > 1 ? r.b.battery.packs + '×' : ''}${r.b.battery.capacity / 1000}Ah${r.fails ? ' ⚠' : ''}`),
    h('td', {}, r.endurance.toFixed(1)), h('td', {}, r.tw.toFixed(2)), h('td', {}, r.a.mp.mass.toFixed(1))));
  out.append(tbl);
}
function renderAnalyzeSide() {
  const el = $('#metrics'); if (state.mode !== 'analyze') return;
  const rows = [['AUW kg', (a) => a.mp.mass.toFixed(2)], ['T/W', (a) => a.max.tw.toFixed(2)], ['Hover thr %', (a) => (a.hover.throttleMax * 100).toFixed(0)], ['Hover A', (a) => a.hover.current.toFixed(1)], ['Endurance min', (a) => (a.endurance.time_s / 60).toFixed(1)], ['g/W', (a) => a.hover.gPerW.toFixed(2)], ['Max A', (a) => a.max.currentFull.toFixed(0)], ['Motor-out', (a) => `${a.ctrl.survivable}/${a.ctrl.n}`], ['Fails', (a, c) => c.filter((x) => x.level === 'fail').length]];
  const cols = [{ name: 'Current', a: ctx.analysis, c: ctx.checks }, ...state.pinned.map((p) => { const b = JSON.parse(p.json); const r = fullAnalysis(b); return { name: p.name, a: r.a, c: r.checks }; })];
  renderMetrics();
  if (!state.pinned.length) return;
  el.append(h('div', { class: 'metric wide' }, h('div', { class: 'k' }, 'Comparison'), h('table', { class: 'compare' }, h('tr', {}, h('th', {}, ''), ...cols.map((c) => h('th', {}, c.name.slice(0, 14)))), ...rows.map(([k, f]) => h('tr', {}, h('td', {}, k), ...cols.map((c) => h('td', {}, String(f(c.a, c.c)))))))));
}

// ---------------------------------------------------------------- fly mode
const flight_ = { mode: localStorage.getItem('ldb.assist') || 'loiter', cam: 'chase', camPos: new THREE.Vector3(), tune: 1, paused: false, lastT: 0, trailT: 0 };
let demoUntil = 0;
function enterFly() {
  demoUntil = 0;
  if (!ctx.analysis) return;
  const { a } = fullAnalysis(state.build, { discharge: false });
  flight = new FlightSim(a); flight.gains(flight_.tune); crashRec.clear();
  if (flightModel) { stage.field.remove(flightModel.holder); disposeTree(flightModel.group); }
  flightModel = buildDroneModel(a, processPrinted(a, state.build).meshes);
  flightModel.markers.visible = false;
  // shift model so its origin is the CG (physics state is at the CG)
  flightModel.inner = flightModel.group; const holder = new THREE.Group(); flightModel.group.position.set(-a.mp.cg[0], -a.mp.cg[1], -a.mp.cg[2]); holder.add(flightModel.group); flightModel.holder = holder;
  stage.field.add(holder);
  flightModel.heat = attachHeat(flightModel); heatModel = new HeatModel(flight, a.r.motor.iCont, a.r.esc.iCont);
  (wash ||= new PropWash(stage.field)).clear(); sound.bind(flight);
  if (localStorage.getItem('ldb.sound') === '1' && !sound.on) sound.setOn(true, flight);
  flight_.camPos.set(0, 3, 8); stage.camera.position.set(0, 2.5, 8);
  stage.controls.target.set(0, 1, 0);
  stage.trailPts = []; flight_.started = performance.now();
  input.thrStab = 0;
  buildHud();
}
const crashRec = new CrashRecorder();
let wash = null, heatModel = null; const sound = new MotorSound();
function toggleSound() { sound.setOn(!sound.on, flight); localStorage.setItem('ldb.sound', sound.on ? '1' : '0'); const b = $('#hudSound'); if (b) { b.textContent = sound.on ? '🔊' : '🔇'; b.setAttribute('aria-pressed', String(sound.on)); } toast(sound.on ? 'Motor sound on: pitch follows each motor\'s RPM (M to mute)' : 'Motor sound off'); }
function resetFlight() {
  demoUntil = 0;
  if (!flight) return; crashRec.clear(); wash?.clear(); flight_.paused = false; flight.reset(drill ? drill.startPos : undefined); input.thrStab = 0; input.touch?.reset(); stage.trailPts = []; stage.updateTrail();
  if (drill) { drill.restart(); closeDrillResult(); flight_.camPos.set(drill.startPos[0], 3, drill.startPos[2] + 8); }
}
// ---------------------------------------------------------------- drills
let drill = null, drillGroup = null;
const drillSpan = () => ctx.analysis.r.frame.wheelbase / 1000 + ctx.analysis.r.prop.d * 0.0254;
function startDrill(id) {
  if (state.mode !== 'fly') setMode('fly');
  endDrill();
  drill = new DrillRun(id, drillSpan()); drillGroup = buildCourse(drill.L); stage.field.add(drillGroup);
  resetFlight(); renderLeftPanel();
  toast(`${drill.def.title}: ${drill.def.brief}`);
}
function endDrill() {
  if (drillGroup) { stage.field.remove(drillGroup); disposeTree(drillGroup); }
  drill = null; drillGroup = null; drillBar(null); closeDrillResult();
}
ctx.startDrill = startDrill;
function flightPanel() {
  const el = [], f = flight;
  el.push(h('div', { class: 'sec' }, h('h4', {}, 'Flight'),
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { f.armed ? f.arm(false) : f.arm(true); } }, 'Arm / Disarm (Space)'), h('button', { onclick: resetFlight }, 'Reset (R)')),
    h('div', { class: 'assist' }, h('div', { class: 'assist-l' }, 'Assist level'),
      ...[['loiter', 'Beginner', 'Holds position and height when you let go (GPS Loiter)'], ['althold', 'Intermediate', 'Holds height; drifts with the wind (AltHold)'], ['stabilize', 'Manual', 'Self-levels, you control the throttle (Stabilize)']].map(([v, l, d]) =>
        h('button', { class: `assist-b ${flight_.mode === v ? 'on' : ''}`, title: d, onclick: () => { flight_.mode = v; localStorage.setItem('ldb.assist', v); input.touch.reset(); renderLeftPanel(); } }, h('b', {}, l), h('span', {}, d)))),
    field('Camera', select(flight_.cam, [{ value: 'chase', label: 'Chase' }, { value: 'pilot', label: 'Pilot (line of sight)' }, { value: 'fpv', label: 'FPV / gimbal' }, { value: 'orbit', label: 'Orbit (mouse)' }], (v) => { flight_.cam = v; })),
    field('Controller gain', range(flight_.tune, { min: 0.4, max: 1.8, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` }, (v) => { flight_.tune = v; f.gains(v); }))));
  el.push(drillMenu(drill?.id, startDrill));
  if (drill) el.push(h('button', { class: 'ghost', style: 'margin:-4px 0 8px', onclick: () => { endDrill(); resetFlight(); renderLeftPanel(); } }, 'Leave the drill: free flight'));
  const adv = [];
  adv.push(h('div', { class: 'sec' }, h('h4', {}, 'Wind & gusts'),
    field('Mean wind m/s', range(state.build.env.wind_ms, { min: 0, max: 15, step: 0.5 }, (v) => { state.build.env.wind_ms = v; })),
    field('Direction °', range(state.build.env.windDir ?? 270, { min: 0, max: 359, step: 5 }, (v) => { state.build.env.windDir = v; })),
    field('Gust σ m/s', range(state.build.env.gust_ms, { min: 0, max: 6, step: 0.25 }, (v) => { state.build.env.gust_ms = v; }))));
  adv.push(h('div', { class: 'sec' }, h('h4', {}, 'Failure injection'),
    h('div', { class: 'row' }, ...f.rotors.map((r, i) => h('button', { class: 'danger', onclick: () => f.failMotor(i), title: `${r.spin}${r.lower ? ' lower' : ''}` }, `M${r.n}`)), h('button', { onclick: () => { f.failed.fill(false); f.failT = []; } }, 'Restore')),
    h('div', { class: 'note' }, `ACAI predicts ${ctx.analysis.ctrl.survivable}/${ctx.analysis.ctrl.n} single failures keep full control${ctx.analysis.ctrl.yawOnly ? `, ${ctx.analysis.ctrl.yawOnly} yaw-sacrificed` : ''}. The mixer reconfigures 0.25 s after a failure (like ArduPilot's motor-loss detection).`)));
  const pad = input.pad();
  const mapUI = h('div', { class: 'sec' }, h('h4', {}, 'Controller input'),
    h('div', { class: 'note' }, pad ? `Gamepad: ${pad.id}` : 'No gamepad detected — using keyboard. Connect a Taranis X9D+ by USB (joystick mode) or any gamepad and press a button.'),
    ...['thr', 'yaw', 'pitch', 'roll'].map((ch) => field(ch.toUpperCase(), h('div', { class: 'row', style: 'flex-wrap:nowrap' },
      select(String(input.map[ch].axis), Array.from({ length: 8 }, (_, i) => ({ value: String(i), label: `Axis ${i}` })), (v) => { input.map[ch].axis = +v; input.saveMap(); }),
      h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: input.map[ch].invert, onchange: (e) => { input.map[ch].invert = e.target.checked; input.saveMap(); } }), 'inv')))),
    h('div', { class: 'row' }, h('button', { onclick: () => { input.useTaranis(); renderLeftPanel(); } }, 'Taranis preset'), h('button', { onclick: () => { input.useDefault(); renderLeftPanel(); } }, 'Gamepad preset')),
    h('div', { id: 'axisLive', class: 'kbd', style: 'font-size:11px;margin-top:6px;color:#8b97a9' }));
  adv.push(mapUI);
  adv.push(h('div', { class: 'sec' }, h('h4', {}, 'Telemetry'), h('button', { onclick: () => download(`${state.build.name || 'flight'}-telemetry.csv`, f.logCSV(), 'text/csv') }, 'Download log (.csv, 20 Hz)')));
  el.push(h('details',{class:'more-opts flight-events'},h('summary',{},'Flight events'),h('div',{id:'flLog'},h('div',{class:'k'},'Recent events'))));
  el.push(h('div', { class: 'sec keys' }, h('h4', {}, input.pad() ? '🎮 Gamepad: A arm · B reset · X fail a motor · Y camera' : 'Keys (Mode 2)'),
    h('div', { html: '<kbd>Space</kbd> arm · <kbd>W</kbd>/<kbd>S</kbd> throttle/climb · <kbd>A</kbd>/<kbd>D</kbd> yaw<br><kbd>↑</kbd>/<kbd>↓</kbd> pitch · <kbd>←</kbd>/<kbd>→</kbd> roll · <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> modes<br><kbd>C</kbd> camera · <kbd>F</kbd> fail random motor · <kbd>R</kbd> reset · <kbd>P</kbd> pause · <kbd>M</kbd> sound' })));
  el.push(h('details', { class: 'more-opts' }, h('summary', {}, 'More: wind, motor failures, controller mapping, telemetry'), ...adv));
  return el;
}
function buildHud() {
  const hud = $('#flightHud'); hud.innerHTML = '';
  hud.append(
    h('div', { class: 'tl glass' }, h('div', { id: 'hudMode', class: 'hudbig' }), h('div', { class: 'hudgrid', id: 'hudL' })),
    h('div', { class: 'tr glass' }, h('div', { id: 'hudBatt', class: 'hudbig' }), h('div', { class: 'hudgrid', id: 'hudR' }),
      h('button', { id: 'hudSound', class: 'ghost', title: 'Motor sound (M)', 'aria-label': 'Motor sound', 'aria-pressed': String(sound.on), onclick: toggleSound }, sound.on ? '🔊' : '🔇')),
    h('div', { class: 'bl glass' }, h('canvas', { id: 'horizon', width: 300, height: 300 }), h('div', { style: 'margin-top:6px' }, h('div', { class: 'stick', id: 'stickL' }, h('i')), h('div', { class: 'stick', id: 'stickR' }, h('i')))),
    h('div', { class: 'br glass' }, h('div', { style: 'font-size:11px;color:#8b97a9' }, 'Motor throttle'), h('div', { class: 'motorbars', id: 'mbars' })),
    h('div', { class: 'hudmsg', id: 'hudMsg', onclick: e => {
      if (!e.target.closest('#fixFlight')) return;
      const issue = ctx.metrics.fails[0];
      if (!issue) return;
      const slot = CHECK_HELP[issue.id]?.slot;
      if (GUIDE[slot]) return ctx.focusSlot(slot);
      setMode('build');
      if ($('#btnResults').offsetWidth) ctx.sheet('right');
      $('#verdict button')?.click();
    } }));
  hud.append(h('button', {id:'demoHover', class:'primary', hidden:true, onclick: () => {
    if (!flight || flight.crashed || drill || flight_.mode !== 'loiter' || $('#predict')) return;
    if (!flight.armed) flight.arm(true);
    flight_.paused = false;
    demoUntil = flight.t + 2.5;
  }}, '↑ Try a guided hover'));
  const mb = $('#mbars'); for (const r of flight.rotors) mb.append(h('div', {}, h('i'), h('em', {}, r.n)));
}
function drawHorizon(f) {
  const c = $('#horizon'); if (!c) return; const g = c.getContext('2d'), W = c.width, H = c.height;
  const e = f.euler();
  g.save(); g.clearRect(0, 0, W, H); g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2); g.clip();
  g.translate(W / 2, H / 2); g.rotate(e.roll); const py = e.pitch * 180 / Math.PI * 4;
  g.fillStyle = '#3a78c2'; g.fillRect(-W, -H * 2 + py, W * 2, H * 2); g.fillStyle = '#6b4a2b'; g.fillRect(-W, py, W * 2, H * 2);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-W, py); g.lineTo(W, py); g.stroke();
  g.font = '18px Inter'; g.fillStyle = '#fff'; g.lineWidth = 1.5;
  for (let d = -40; d <= 40; d += 10) { if (!d) continue; const y = py - d * 4; const w = d % 20 ? 25 : 45; g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); g.fillText(Math.abs(d), w + 6, y + 6); }
  g.restore();
  g.strokeStyle = '#ffd400'; g.lineWidth = 4; g.beginPath(); g.moveTo(W / 2 - 60, H / 2); g.lineTo(W / 2 - 20, H / 2); g.lineTo(W / 2 - 10, H / 2 + 10); g.moveTo(W / 2 + 60, H / 2); g.lineTo(W / 2 + 20, H / 2); g.lineTo(W / 2 + 10, H / 2 + 10); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2); g.strokeStyle = '#ffffff40'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 20px JetBrains Mono, monospace'; g.textAlign = 'center'; g.fillText(`${(Math.round(-e.yaw * 180 / Math.PI) % 360 + 360) % 360}°`, W / 2, 28);
}
function updateHud(f, inp) {
  // Limit DOM work independently from the physics and WebGL animation rates.
  const now = performance.now();
  if (now - (flight_.lastDisplay || 0) < 100 || !$('#hudMode')) return;
  flight_.lastDisplay = now;
  const write = (id, html) => {
    const el = $(id);
    if (el.rendered !== html) { el.innerHTML = html; el.rendered = html; }
  };
  const sp = Math.hypot(f.vel[0], f.vel[2]), alt = f.pos[1] + f.footY;
  write('#hudMode', `${flight_.mode.toUpperCase()} <small>${f.crashed ? '<span style="color:#ff6b7d">CRASHED</span>' : f.armed ? '<span style="color:#57e3a4">ARMED</span>' : 'DISARMED'}</small>`);
  write('#hudL', `<span>ALT</span><b>${alt.toFixed(1)} m</b><span>VS</span><b>${f.vel[1].toFixed(1)} m/s</b><span>GS</span><b>${sp.toFixed(1)} m/s</b><span>DIST</span><b>${Math.hypot(f.pos[0], f.pos[2]).toFixed(0)} m</b><span>WIND</span><b>${Math.hypot(f.wind[0], f.wind[2]).toFixed(1)} m/s</b><span>TIME</span><b>${fmtMin(f.flightTime)}</b>`);
  const pct = Math.max(0, f.soc * 100);
  write('#hudBatt', `${f.V.toFixed(1)}<small>V · ${pct.toFixed(0)}%</small>`);
  write('#hudR', `<span>CURRENT</span><b>${f.I.toFixed(1)} A</b><span>POWER</span><b>${(f.I * f.V / 1000).toFixed(2)} kW</b><span>USED</span><b>${f.mAh.toFixed(0)} mAh</b><span>PER CELL</span><b>${(f.V / f.pack.S).toFixed(2)} V</b><span>CTRL</span><b>${inp.source || ''}</b>`);
  const bars = $('#mbars').children;
  f.rotors.forEach((r, i) => { const b = bars[i]; b.classList.toggle('dead', f.failed[i]); b.firstChild.style.height = `${(f.failed[i] ? 100 : f.sigma[i] * 100).toFixed(0)}%`; b.firstChild.style.background = f.sigma[i] > 0.95 ? '#ff5c6c' : f.sigma[i] > 0.8 ? '#ffb020' : ''; });
  const stick = (id, x, y) => { const i = $(id).firstChild; i.style.left = `${50 + x * 45}%`; i.style.top = `${50 - y * 45}%`; };
  stick('#stickL', inp.yaw, inp.thr * 2 - 1); stick('#stickR', inp.roll, inp.pitch);
  const ev = f.events.slice(-3).filter((e) => f.t - e.t < 4).map((e) => `<div class="${/CRASH|FAIL|LOW/.test(e.e) ? 'bad' : 'ok'}">${e.e}</div>`).join('');
  const sat = f.armed && f.sat ? '<div class="bad">THRUST LIMIT</div>' : '';
  const sticks = document.body.classList.contains('touchfly');
  $('#demoHover').hidden = !ctx.state.simple || !!drill || flight_.mode !== 'loiter' || f.crashed || alt > 0.25 || demoUntil > 0 || !!$('#predict') || !!ctx.metrics.fails.length;
  const first = !$('#demoHover').hidden ? 'Start here for automatic takeoff' : demoUntil ? 'Climbing to hover · move a control to take over' : !f.armed ? (sticks ? 'Tap Arm to start the motors' : 'Press Space to start the motors')
    : flight_.mode !== 'loiter' ? ''
    : alt < 0.4 ? (sticks ? 'Push the left stick up to lift off' : 'Hold W to lift off')
    : alt < 2 && f.vel[1] > 0.2 ? (sticks ? 'Centre the stick to hover' : 'Release W to hover')
    : (sticks ? 'Right stick to steer · left down to land' : 'Arrow keys to steer · S to land');
  const issue = ctx.metrics.fails[0];
  const hint = issue && !f.armed && !f.crashed && !drill
    ? '<button id="fixFlight">Guided hover unavailable · ' + escH(issue.title) + '<b>Fix in Design →</b></button>'
    : !f.crashed && !drill && first && (!f.armed || ctx.state.simple) ? '<div class="flight-tip">'+first+'</div>' : '';
  write('#hudMsg', crashRec.replay ? '<div class="bad">⏪ REPLAY · 0.3× speed</div>' : hint + ev + sat);
  drawHorizon(f);
  const ab = document.querySelector('.ts-btns button'), action = f.armed ? 'Disarm' : 'Arm';
  if (ab && ab.textContent !== action) ab.textContent = action;
  const al = $('#axisLive'); const p = input.pad(); if (al && p) al.textContent = p.axes.map((v, i) => `${i}:${v.toFixed(2)}`).join('  ');
}
function renderFlightTelemetry() {
  const el = $('#metrics'); el.innerHTML = ''; $('#checks').innerHTML = ''; $('#checkSummary').innerHTML = ''; $('#checkFilter').innerHTML = '';
  // The flight panel owns the log so the simulator can use the full view.
}
function flightFrame(dt) {
  const f = flight; if (!f) return;
  let inp = input.read(dt, flight_.mode);
  if (demoUntil) {
    // A short stick demonstration in the simulator. Any pilot input cancels it.
    const takeover = Math.max(Math.abs(inp.thr - 0.5), Math.abs(inp.roll), Math.abs(inp.pitch), Math.abs(inp.yaw)) > 0.08;
    if (takeover || !f.armed || f.crashed || f.t >= demoUntil || f.pos[1] + f.footY >= 2 || flight_.mode !== 'loiter') demoUntil = 0;
    else inp = { ...inp, thr:0.8 };
  }
  if (crashRec.replayStep(f, dt)) { /* replay drives the model */ }
  else if (!flight_.paused && !$('#predict')) f.step(Math.min(dt, 0.05), { ...inp, mode: flight_.mode }, { wind_ms: state.build.env.wind_ms, gust_ms: state.build.env.gust_ms, windDir: state.build.env.windDir ?? 270 });
  if (!crashRec.replay && !flight_.paused && (f.armed || f.crashed) && !crashRec.seen) crashRec.record(f);
  if (!crashRec.replay && !flight_.paused) flightMs.update(ctx, f, dt);
  if (drill) {
    if (!crashRec.replay && !flight_.paused && drill.update(f, Math.min(dt, 0.05)) === 'done') {
      const run = drill; renderLeftPanel();
      setTimeout(() => { if (drill === run && state.mode === 'fly') showDrillResult(ctx, run, f, { onAgain: resetFlight, onNext: startDrill, onBuild: () => setMode('build') }); }, 700);
    }
    styleCourse(drillGroup, drill, performance.now() / 1000);
    drillBar(drill, { onRestart: resetFlight, onQuit: () => { endDrill(); renderLeftPanel(); } });
  }
  if (f.crashed && !crashRec.seen) {
    crashRec.seen = true;
    setTimeout(() => {
      if (state.mode !== 'fly' || flight !== f) return;
      const d = diagnose(f, ctx.analysis, crashRec, flight_.mode);
      const show = () => showCrashCard(ctx, d, { onReplay: () => crashRec.startReplay(f, show), onReset: resetFlight, onBuild: () => setMode('build') });
      show();
    }, 900);
  }
  const H = flightModel.holder; H.position.set(...f.pos); H.quaternion.set(f.att[1], f.att[2], f.att[3], f.att[0]);
  // props
  flightModel.rotors.forEach(({ mesh }, i) => {
    const rpm = f.rpm[i]; mesh.rotation.y += mesh.userData.spinDir * Math.min(rpm, 900) / 60 * 2 * Math.PI * dt * 0.35;
    mesh.children.forEach((c) => { if (c.userData.isDisc) c.material.opacity = Math.min(0.22, rpm / 8000); });
  });
  // juice: downwash, live heat, motor sound
  if (!flight_.paused || crashRec.replay) {
    wash.update(Math.min(dt, 0.05) * (crashRec.replay ? 0.3 : 1), f, flightModel.rotors, H.quaternion, stage.renderer.domElement.clientHeight);
    const hl = heatModel.update(f, dt); setHeat(flightModel.heat.motors, hl.motors, f.t); setHeat(flightModel.heat.escs, hl.escs, f.t);
  }
  if (flight_.paused) sound.silence(); else sound.update(f);
  // camera
  const cam = stage.camera, p = new THREE.Vector3(...f.pos), yaw = f.yaw();
  if (flight_.cam === 'orbit') { stage.controls.enabled = true; stage.controls.target.lerp(p, 0.2); }
  else {
    stage.controls.enabled = false;
    const span = Math.max(1.2, ctx.analysis.r.frame.wheelbase / 1000);
    if (flight_.cam === 'chase') { const want = p.clone().add(new THREE.Vector3(Math.sin(yaw) * 2.8 * span, 1.1 * span, Math.cos(yaw) * 2.8 * span)); flight_.camPos.lerp(want, Math.min(1, dt * 3)); cam.position.copy(flight_.camPos); cam.lookAt(p.clone().add(new THREE.Vector3(0, 0.2, 0))); }
    else if (flight_.cam === 'pilot') { cam.position.set(0, 1.7, 10); cam.lookAt(p); }
    else if (flight_.cam === 'fpv') { const o = new THREE.Vector3(0, -0.12, -0.25 * span).applyQuaternion(H.quaternion).add(p); cam.position.copy(o); const fwd = new THREE.Vector3(Math.sin(-yaw) * -1, -0.18, -Math.cos(yaw)).normalize(); cam.lookAt(o.clone().add(new THREE.Vector3(-Math.sin(yaw), -0.15, -Math.cos(yaw)))); void fwd; }
  }
  // sun & shadows follow the drone; trail; wind sock
  stage.sun.position.set(p.x + 30, p.y + 60, p.z + 20); stage.sun.target.position.copy(p);
  stage.shadowBlob.position.set(p.x, 0.015, p.z); stage.shadowBlob.material.opacity = Math.max(0, 0.3 - f.pos[1] * 0.01);
  flight_.trailT += dt; if (flight_.trailT > 0.1 && f.armed) { flight_.trailT = 0; stage.trailPts.push(p.clone()); if (stage.trailPts.length > 600) stage.trailPts.shift(); stage.updateTrail(); }
  const w = f.wind; stage.windSock.rotation.y = Math.atan2(-w[2], w[0]); stage.windSock.rotation.z = -Math.max(0, 1 - Math.hypot(w[0], w[2]) / 8) * 1.2;
  updateHud(f, inp);
  const log = $('#flLog'); if (log && log.childElementCount - 1 !== Math.min(14, f.events.length)) { log.innerHTML = '<div class="k">Events</div>' + f.events.slice(-14).reverse().map((e) => `<div class="s">${e.t.toFixed(1)} s · ${e.e}</div>`).join(''); }
}

// ---------------------------------------------------------------- modes
const drawerPref = (() => { try { return JSON.parse(localStorage.getItem('ldb.drawer')) || {}; } catch { return {}; } })();
const DRAWER_DEFAULT = { build: false, learn: true, analyze: true, assemble: false };
let simpleChart = false;
function applyDrawer() { const open = state.mode !== 'fly' && (state.simple && state.mode!=='learn' ? simpleChart : (drawerPref[state.mode] ?? DRAWER_DEFAULT[state.mode])); document.body.classList.toggle('drawer-min', !open); }
ctx.toggleDrawer = (open) => {
  if (narrow()) { ctx.sheet(open ?? !document.body.classList.contains('show-drawer') ? 'drawer' : null); return; }
  const now = !document.body.classList.contains('drawer-min'), want = open ?? !now;
  if(state.simple && state.mode!=='learn') simpleChart=want;
  else {drawerPref[state.mode] = want; localStorage.setItem('ldb.drawer', JSON.stringify(drawerPref));}
  applyDrawer();
  setTimeout(() => { stage.resize(); renderChartTabs(); renderChart(); }, 220);
};
const narrow = () => matchMedia('(max-width: 919px)').matches;
ctx.sheet = (which) => {
  for (const k of ['left', 'right', 'drawer']) document.body.classList.toggle(`show-${k}`, k === which);
  if (which === 'drawer') setTimeout(() => { renderChartTabs(); renderChart(); }, 260);
};
ctx.openChart = (id) => {
  if (narrow()) { if (id) state.chartTab = id; ctx.sheet('drawer'); return; } if (id) state.chartTab = id; if (document.body.classList.contains('drawer-min')) ctx.toggleDrawer(true); else { renderChartTabs(); renderChart(); } };
function hideNavHint() { $('#navHint')?.classList.add('hidden'); localStorage.setItem('ldb.navhint', '1'); }
function setMode(m) {
  if (basicsActive()) closeBasics();
  if (m !== 'build') closeGuided();
  if (m !== state.mode) { closeInspector(); closeResults(); $('#milestone')?.remove(); }
  if(state.mode!==m) simpleChart=false;
  state.mode = m; applyDrawer();
  document.body.classList.toggle('fly', m === 'fly'); document.body.classList.toggle('learn', m === 'learn'); document.body.classList.toggle('assemble', m === 'assemble'); document.querySelector('.checkhead').classList.toggle('hidden', m === 'fly');
  closeGuide();
  document.querySelectorAll('.modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === m));
  $('#viewTools').classList.toggle('hidden', m === 'fly'); $('#flightHud').classList.toggle('hidden', m !== 'fly');
  input.touch.show(m === 'fly' && (narrow() || matchMedia('(pointer: coarse)').matches || input.touch.active));
  stage.setMode(m === 'fly' ? 'fly' : 'build');
  if (m === 'fly') {
    enterFly();
    const firstHover = state.simple && !localStorage.getItem('ldb.simVisited') && !ctx.metrics.fails.length;
    if(firstHover) localStorage.setItem('ldb.simVisited','1');
    else if(!ctx.metrics.fails.length) maybePredict(ctx);
  }
  else { closePredict(); crashRec.clear(); endDrill(); sound.silence(); wash?.clear(); stage.controls.enabled = true; if (model) stage.frameObject(model.group); }
  if (narrow()) ctx.sheet(m === 'learn' || m === 'assemble' ? 'left' : null);
  if (m === 'learn') ctx.onLesson(currentLesson()); else if (m === 'assemble') ctx.onAssembleStep(); else { if (state.explode && ['learn', 'assemble'].includes(document.body.dataset.prevMode)) { state.explode = 0; $('#explode').value = 0; model?.setExplode(0); } ctx.highlight(null); if (state.chartTab === 'anatomy') state.chartTab = 'thrust'; }
  localStorage.setItem('ldb.mode', m); document.body.dataset.prevMode = m;
  renderLeftPanel(); renderMetrics(); renderChecks(); renderMissionBar(ctx); renderChartTabs(); setTimeout(() => { stage.resize(); renderChart(); }, 30);
  if (m === 'analyze') renderAnalyzeSide();
}

// ---------------------------------------------------------------- misc UI
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.add('hidden'), 2200); }
function showTooltip(hit) {
  const t = $('#tooltip');
  if (!hit) { t.classList.add('hidden'); if (stage.hoverBox) { stage.studio.remove(stage.hoverBox); stage.hoverBox = null; } return; }
  const i = hit.info;
  const g = i.slot && GUIDE[i.slot];
  const hot = (i.slot === 'motor' && heatOf('motorI')) || (i.slot === 'esc' && heatOf('escI'));
  t.innerHTML = `<b>${escH(i.title)}</b>${g ? `<div class="role">${g.role}</div>` : ''}${hot ? `<div class="hot">${hot > 1 ? '🔥 Glowing: over' : 'Warm glow: close to'} its continuous current rating at full throttle (see Design checks)</div>` : ''}${i.mass != null ? `<div>${escH(i.mass)} g${i.conf ? ` <span class="conf ${escH(i.conf)}">${escH(i.conf)}</span>` : ''}</div>` : ''}${i.notes && !state.simple ? `<div class="n">${escH(i.notes)}</div>` : ''}${g ? '<div class="n">click: what is this & why?</div>' : i.src ? '<div class="n">click to open source</div>' : ''}`;
  t.style.left = `${hit.x + 14}px`; t.style.top = `${hit.y + 14}px`; t.classList.remove('hidden');
  let top = hit.object; while (top.parent && top.parent !== model.group) top = top.parent;
  if (!stage.hoverBox || stage.hoverBox.userData.target !== top) {
    if (stage.hoverBox) stage.studio.remove(stage.hoverBox);
    stage.hoverBox = new THREE.BoxHelper(top, 0x4ea1ff); stage.hoverBox.userData.target = top; stage.studio.add(stage.hoverBox);
  }
}

function wireTopbar() {
  wireExamples($('#preset'));
  $('#btnStartMobile').onclick = $('#btnHome').onclick = () => showWelcome();
  $('#buildName').onchange = (e) => ctx.set((B) => { B.name = e.target.value; });
  document.querySelectorAll('.modes button').forEach((b) => (b.onclick = () => {
    setMode(b.dataset.mode);
    if (b.dataset.mode === 'build' && narrow()) ctx.sheet('left');
  }));
  $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
  $('#actSave').onclick = () => download(`${(state.build.name || 'build').replace(/[^\w-]+/g, '_')}.json`, buildJSON(state.build), 'application/json');
  $('#actLoad').onclick = () => $('#fileInput').click();
  $('#fileInput').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { history.past.push(snapshot()); loadBuildObject(JSON.parse(await f.text())); recompute(); renderLeftPanel(); stage.frameObject(model.group); toast(`Opened ${f.name}`); } catch (err) { toast(`Could not open: ${err.message}`); } e.target.value = ''; };
  $('#actCompareAdd').onclick = () => { state.pinned.push({ name: state.build.name || `Build ${state.pinned.length + 1}`, json: snapshot() }); toast('Pinned for comparison (Analyze tab)'); if (state.mode === 'analyze') { renderLeftPanel(); renderAnalyzeSide(); } };
  $('#actBOM').onclick = () => download(`${state.build.name || 'build'}-BOM.csv`, bomCSV(ctx.analysis, ctx.printed), 'text/csv');
  $('#actShare').onclick = async () => {
    let url;
    try { url = await shareURL(state.build); } catch (e) { toast(`Could not create link: ${e.message}`); return; }
    try { await navigator.clipboard.writeText(url); toast('Share link copied. Anyone with it can open this build (imported meshes are not included).'); }
    catch { window.prompt('Copy this link to share the build:', url); }
  };
  // a square, tightly framed render for the card; the user's view is restored afterwards
  const cardShot = () => {
    const cam = stage.camera, saved = { pos: cam.position.clone(), tgt: stage.controls.target.clone(), near: cam.near, far: cam.far, mk: model.markers.visible, hb: stage.hoverBox?.visible, fog: [stage.studio.fog.near, stage.studio.fog.far] };
    const c2 = document.createElement('canvas');
    try {
      model.markers.visible = false; if (stage.hoverBox) stage.hoverBox.visible = false;
      stage.renderer.setSize(640, 630, false); cam.aspect = 640 / 630; cam.clearViewOffset(); cam.updateProjectionMatrix();
      stage.frameObject(model.group, 1.0); stage.renderer.render(stage.scene, cam);
      const src = stage.renderer.domElement; c2.width = src.width; c2.height = src.height; c2.getContext('2d').drawImage(src, 0, 0);
    } finally {
      model.markers.visible = saved.mk; if (stage.hoverBox) stage.hoverBox.visible = saved.hb;
      cam.position.copy(saved.pos); stage.controls.target.copy(saved.tgt); cam.near = saved.near; cam.far = saved.far; [stage.studio.fog.near, stage.studio.fog.far] = saved.fog; stage.resize();
    }
    return c2;
  };
  $('#actCard').onclick = async () => {
    if (state.mode === 'fly') setMode('build');
    const m = ctx.metrics, v = verdictOf(ctx.checks), p = PURPOSES[state.build.mission?.purpose || 'general'];
    const info = { name: state.build.name, purpose: `${p?.label || 'General purpose'} · ${ctx.analysis.r.frame.name}`, verdict: v, site: location.protocol.startsWith('http') && !/^(127\.|localhost)/.test(location.hostname) ? location.host : '',
      tiles: [['Flight time', m.endurance.toFixed(1), 'min'], ['Thrust / weight', m.tw.toFixed(2), ''], ['All-up weight', m.auw.toFixed(2), 'kg'], ['Motor-out', `${m.survivable}/${m.n}`, 'survivable']] };
    const blob = await drawShareCard(cardShot(), info), fname = `${(state.build.name || 'drone').replace(/[^\w-]+/g, '_')}-card.png`;
    const file = new File([blob], fname, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: state.build.name || 'Drone design' }); return; } catch { /* cancelled: fall back to download */ } }
    download(fname, blob); toast('Share image saved. Add the share link so people can open the design itself.');
  };
  const vm = $('.viewmore');
  $('#btnViewMore').onclick = (e) => { e.stopPropagation(); vm.classList.toggle('open'); };
  document.addEventListener('click', (e) => { if (!e.target.closest('.viewmore')) vm.classList.remove('open'); });
  $('#navHint button').onclick = () => hideNavHint();
  const host=$('#canvasHost');
  let origin;
  host.addEventListener('pointerdown',e=>{origin=[e.clientX,e.clientY];});
  host.addEventListener('pointermove',e=>{
    if(origin && e.buttons && Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>8){
      origin=null; hideNavHint();
    }
  });
  for(const event of ['pointerup','pointercancel'])host.addEventListener(event,()=>{origin=null;});
  host.addEventListener('wheel',hideNavHint,{once:true,passive:true});
  $('#actWiring').onclick = () => openWiringSheet(ctx);
  $('#actGuide').onclick = () => ctx.goAssemble();
  $('#btnGuided').onclick = () => openGuided(ctx);
  $('#actMissions').onclick = () => openMissions(ctx);
  $('#actPalette').onclick = () => openPalette(ctx);
  $('#actGallery').onclick = () => openGallery(ctx);
  $('#actAbout').onclick = () => openAbout(ctx);
  $('#btnParts').onclick = (e) => { e.stopPropagation(); ctx.sheet(document.body.classList.contains('show-left') ? null : 'left'); };
  $('#btnResults').onclick = (e) => { e.stopPropagation(); ctx.sheet(document.body.classList.contains('show-right') ? null : 'right'); };
  // Orbit and zoom without dismissing the lesson or moving the model under a finger.
  $('#canvasHost').addEventListener('pointerdown', () => { if (state.mode === 'fly') ctx.sheet(null); });
  if (narrow() || matchMedia('(pointer: coarse)').matches) $('#navHintText').textContent = '☝ Drag to orbit · pinch to zoom · two fingers to pan · tap a part to learn what it does';
  window.addEventListener('gamepadconnected', (e) => { toast(`🎮 ${e.gamepad.id.slice(0, 40)} connected: left stick throttle/yaw, right stick pitch/roll, A arms`); if (state.mode === 'fly') renderLeftPanel(); });
  ctx.openWiring = () => openWiringSheet(ctx);
  $('#actParams').onclick = () => download(`${state.build.name || 'build'}.param`, arduParams(ctx.analysis));
  $('#actReport').onclick = () => { const shot = stage.renderer.domElement.toDataURL('image/png'); const html = reportHTML(ctx.analysis, ctx.checks, ctx.printed, shot); const w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); } else download('design-report.html', html, 'text/html'); };
  $('#actShot').onclick = () => { stage.render(); stage.renderer.domElement.toBlob((b) => download(`${state.build.name || 'drone'}.png`, b)); };
  $('#act3MF').onclick = () => { const s = ctx.printed?.summaries || []; if (!s.length) return toast('No printed parts in this build'); download(`${state.build.name || 'build'}-printed.3mf`, export3MF(s)); toast('Printed parts are untested until you load-test them: check fit and strength before flight.'); };
  $('#actSTL').onclick = () => {
    const s = ctx.printed?.summaries || []; if (!s.length) return toast('No printed parts in this build');
    const ex = new STLExporter();
    toast('Printed parts are untested until you load-test them: check fit and strength before flight.');
    s.forEach((x, i) => setTimeout(() => { const m = new THREE.Mesh(geometryToMM(x.geo)); download(`${TEMPLATES[x.part.template].name.replace(/[^\w]+/g, '_')}_x${x.count}.stl`, new Blob([ex.parse(m, { binary: true })])); }, i * 300));
  };
  $('#explode').oninput = (e) => { state.explode = +e.target.value; model?.setExplode(state.explode * Math.max(0.6, ctx.analysis.r.frame.wheelbase / 1000)); if (stage.hoverBox) stage.hoverBox.update(); };
  $('#explode').onchange = fitStudio;
  document.querySelectorAll('.tog').forEach((b) => b.classList.toggle('on', !!state.toggles[b.dataset.tog]));
  document.querySelectorAll('.tog').forEach((b) => (b.onclick = () => { const k = b.dataset.tog; state.toggles[k] = !state.toggles[k]; b.classList.toggle('on', state.toggles[k]); applyToggles(); }));
  $('#btnFrame').onclick = fitStudio;
  $('#stlInput').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const geo = new STLLoader().parse(await f.arrayBuffer());
    const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
    ctx.set((B) => { const p = newPart('stl', { name: f.name }); p._stlGeometry = g; stlStore.set(p.uid, g); B.printed.push(p); });
    toast(`Imported ${f.name} (${(g.attributes.position.count / 3) | 0} triangles). Set scale/position in Printed parts.`); e.target.value = '';
  };
  ctx.openSTL = () => $('#stlInput').click();
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.querySelector('#palette') ? closePalette() : openPalette(ctx); return; }
    if (e.target?.matches?.('input, select, textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  });
}

// ---------------------------------------------------------------- shared designs: keep the visitor's own build
const MINE = 'ldb.build.mine';
function stashMine(json) { if (json && !localStorage.getItem(MINE)) try { localStorage.setItem(MINE, json); } catch { /* storage full */ } }
function sharedBanner() {
  $('#sharedBanner')?.remove();
  if (!localStorage.getItem(MINE)) return;
  const el = h('div', { id: 'sharedBanner', class: 'glass', role: 'status' },
    h('span', {}, '📎 Opened ', h('b', {}, `“${state.build.name || 'untitled'}”`), ' as a copy. Your own build is kept.'),
    h('button', { onclick: backToMine }, 'Back to my build'),
    h('button', { class: 'ghost', onclick: () => { localStorage.removeItem(MINE); el.remove(); toast('This design is now your build'); } }, 'Keep this one'));
  $('#viewport').append(el);
}
ctx.openShared = (b, label) => { stashMine(snapshot()); ctx.applyBuild(b, label); if (state.mode !== 'build') setMode('build'); sharedBanner(); };
function backToMine() {
  const j = localStorage.getItem(MINE); if (!j) return;
  ctx.baseline = ctx.metrics; history.past.push(snapshot());
  try { loadBuildObject(JSON.parse(j)); } catch { state.build = defaultBuild('quad'); }
  localStorage.removeItem(MINE); $('#sharedBanner')?.remove();
  recompute(); renderLeftPanel(); saveLocal(); if (model) stage.frameObject(model.group); toast('Back to your own build');
}

// ---------------------------------------------------------------- learning helpers: highlight, callouts, guide, welcome
ctx.toast = (m) => toast(m);
ctx.milestone = (id, text) => milestone(ctx, id, text);
const flightMs = new FlightMilestones();
ctx.fullAnalysis = fullAnalysis;
ctx.openGuide = (slot) => {
  if (state.mode === 'fly') setMode('build');
  if (narrow()) ctx.sheet('left');
  openGuide(ctx, slot);
};
ctx.inspect = (k) => openInspector(ctx, k);
ctx.openGuided = () => openGuided(ctx);
ctx.openMissions = () => openMissions(ctx);
ctx.openGallery = () => openGallery(ctx);
ctx.workshop = (tab, slot) => openWorkshop(ctx, tab, slot);
ctx.goMode = (m) => setMode(m);
ctx.goLessonById = (id) => { const k = LESSONS.findIndex((l) => l.id === id); if (k < 0) return; setMode('learn'); goLesson(ctx, k); };
ctx.goBuild = (tab) => {
  state.leftTab = tab;
  if (state.simple && SIMPLE_HIDDEN_TABS.includes(tab)) ctx.ui.focusPart = tab;
  setMode('build');
  if (narrow()) ctx.sheet('left');
};
ctx.focusSlot = (slot) => {
  const g = GUIDE[slot];
  closeGuide(); closeGuided();
  ctx.ui.focusPart=slot;
  if(g?.tab) state.leftTab=g.tab;
  if(state.mode!=='build') setMode('build'); else renderLeftPanel();
  ctx.sheet(narrow() ? 'left' : null);
  ctx.highlight([slot]);
  const target = $('#leftBody label[data-part="'+slot+'"]') || $('#leftBody [data-part="'+slot+'"]')?.closest('.sec') || (g?.tab === 'airframe' ? $('#leftBody .sec') : null);
  if(target){
    target.classList.add('edit-target');
    requestAnimationFrame(()=>{
      target.scrollIntoView({block:'nearest'});
      target.querySelector('select,input')?.focus({preventScroll:true});
    });
  }
};
ctx.applyBuild = (b, label, opts = {}) => {
  ctx.ui.focusPart=null; closeInspector();
  if (state.mode === 'build') ctx.highlight(null);
  ctx.baseline = ctx.metrics;
  if (!opts.practice) { history.past.push(snapshot()); history.future = []; }
  loadBuildObject(structuredClone({ ...b, printed: [] })); state.build.printed = b.printed || [];
  recompute(); renderLeftPanel(); if (!opts.practice) saveLocal(); if (model) stage.frameObject(model.group); if (!opts.quiet) toast(`Loaded: ${label}`);
};
ctx.snapshotBuild = () => snapshot();
ctx.restoreBuild = (json) => { ctx.baseline = ctx.metrics; restore(json); recompute(); renderLeftPanel(); };
ctx.getModel = () => model;
// A disposable preview never touches the saved design, undo history or hardware checklist.
ctx.previewModel = res => {
  const trial = buildDroneModel(res.a, res.printed.meshes);
  trial.group.position.y = -trial.footY;
  trial.thrustArrows.visible = false;
  trial.cg.visible = res.a.cgOffset_mm > 2;
  stage.studio.add(trial.group);
  stage.frameObject(trial.group, 0.87);
  const dispose = () => { stage.studio.remove(trial.group); disposeTree(trial.group); };
  dispose.model = trial;
  dispose.group = trial.group;
  return dispose;
};
ctx.openBasics = (opts) => { $('#welcome').classList.add('hidden'); if (state.mode !== 'build') setMode('build'); openBasics(ctx, opts); };
ctx.lessonSlots = () => (state.mode === 'learn' ? currentLesson().slots : null);
function fitStudio() {
  if (!model || basicsActive() || ctx.workshopFrame || state.mode === 'fly') return;
  stage.frameObject(model.group, stage.container.clientHeight < 300 ? 0.9 : 1.08);
}
ctx.onLesson = (L) => {
  ctx.highlight(L.slots?.length ? L.slots : null);
  state.explode = L.id === 'anatomy' ? 0.45 : 0; const ex = $('#explode'); if (ex) ex.value = state.explode;
  if (model && ctx.analysis) model.setExplode(state.explode * Math.max(0.6, ctx.analysis.r.frame.wheelbase / 1000));
  fitStudio();
  state.chartTab = L.chart || state.chartTab; renderChartTabs(); renderChart();
};
// Build mode: light up the parts of the current step (and spread them a little where it helps)
ctx.onAssembleStep = () => {
  if (state.mode !== 'assemble') return;
  const s = asmStep(ctx);
  ctx.highlight(s?.slots?.length ? s.slots : null);
  state.explode = s?.explode || 0; const ex = $('#explode'); if (ex) ex.value = state.explode;
  if (model && ctx.analysis) model.setExplode(state.explode * Math.max(0.6, ctx.analysis.r.frame.wheelbase / 1000));
  fitStudio();
};
ctx.assembleSlots = () => assembleSlots(ctx);
ctx.goAssemble = (stepId) => { $('#welcome').classList.add('hidden'); if (stepId) asmOpen(ctx, stepId); setMode('assemble'); };
// open a failing check in Design, from the build guide
ctx.goFix = (c) => {
  setMode('build');
  ctx.ui.openCheck = c.id + c.title; state.checkFilter = 'issues'; renderChecks();
  if (narrow()) ctx.sheet('right');
  setTimeout(() => document.querySelector('.check.open')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
};
ctx.showTip = (html, rect) => { const t = $('#tooltip'); if (!html) { t.classList.add('hidden'); return; } t.innerHTML = html; t.style.left = `${rect.left}px`; t.style.top = `${rect.top - 70}px`; t.classList.remove('hidden'); };
const meshSlots = { layout: 'frame', adapter: 'prop' };
ctx.highlight = (slots) => {
  state.highlight = slots?.length ? new Set(slots.map(slot => meshSlots[slot] || slot)) : null;
  applyToggles();
};

// Ghost everything not in the highlighted slots; printed-only toggle reuses the same mechanism.
function applyHighlightTo(o, matches) {
  const hl = matches && state.highlight, printedOnly = state.toggles.printedOnly;
  const slot = o.userData.info?.slot;
  let show = true;
  if (printedOnly) show = slot === 'printed';
  else if (hl) show = hl.has(slot) || (hl.has('frame') && slot === 'gear');
  if (!show) { if (!o.userData._origMat) o.userData._origMat = o.material; o.material = mats().ghost; }
  else if (o.userData._origMat) { o.material = o.userData._origMat; delete o.userData._origMat; }
}

// 3D callout labels (projected each frame)
const CALLOUT_NAMES = { frame: 'Frame & arms', motor: 'Motor', prop: 'Propeller', esc: 'ESC', battery: 'Battery', gear: 'Landing gear', pdb: 'Power module', cube: 'Flight controller', here4: 'GNSS + compass', gpsmast: 'GNSS mast', rx: 'RC receiver', sik: 'Telemetry radio', cubeid: 'Remote ID', ubec: 'BEC', rail: 'Payload rail', payload: 'Payload', ruko: 'Remote ID (2nd)' };
// the words the basics taught, for simple view
const SIMPLE_NAMES = { esc: 'Speed controller (ESC)', here4: 'GPS + compass', gpsmast: 'GPS mast', rx: 'Radio receiver', pdb: 'Power board', sik: 'Telemetry radio' };
function calloutSlots() {
  if (state.mode === 'fly' || !model) return [];
  if (basicsActive()) return basicsCallouts();
  if (state.mode === 'assemble') return assembleSlots(ctx);
  if (state.mode === 'learn') { const L = currentLesson(); return L.callouts === 'all' ? ['prop', 'motor', 'esc', 'frame', 'battery', 'cube', 'here4', 'rx', 'gear', 'pdb'] : (L.slots || []); }
  return state.toggles.labels ? ['prop', 'motor', 'esc', 'frame', 'battery', 'cube', 'here4', model.anchors.payload ? 'payload' : 'gear'] : [];
}
let calloutKey = '';
function updateCallouts() {
  const host = $('#callouts'); if (!host) return;
  const slots = calloutSlots().filter((s) => model?.anchors?.[s]);
  const bz = basicsActive(), key = slots.join(',') + (model?.group.uuid || '') + bz + state.simple;
  if (key !== calloutKey) {
    calloutKey = key; host.innerHTML = '';
    if (slots.length) host.append(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    for (const s of slots) host.append(bz
      ? h('div', { class: `callout bz-c ${s}`, 'data-slot': s, onclick: () => basicsPick(s) }, h('span', {}, basicsName(s) || CALLOUT_NAMES[s] || s))
      : h('button', { class: 'callout', 'data-slot': s, onclick: () => ctx.openGuide(s), onmouseenter: () => ctx.highlight([s]), onmouseleave: () => ctx.highlight(ctx.lessonSlots()) }, h('span', {}, (state.simple && SIMPLE_NAMES[s]) || CALLOUT_NAMES[s] || s)));
  }
  if (!slots.length) return;
  // project anchors, then lay labels out in two columns (left/right of the model) without overlap
  const W = host.clientWidth, H = host.clientHeight, v = new THREE.Vector3();
  const projection = stage.camera.view;
  const width = projection?.enabled ? projection.width : W;
  const height = projection?.enabled ? projection.height : H;
  model.group.updateMatrixWorld();
  const pts = [...host.querySelectorAll('.callout')].map((el) => {
    const exp = model.anchorObjs?.[el.dataset.slot];
    if (exp) exp.getWorldPosition(v); else { v.set(...model.anchors[el.dataset.slot]); model.group.localToWorld(v); }
    v.project(stage.camera);
    return { el, x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, vis: v.z < 1 };
  }).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!pts.length) return;
  // Keep both columns within the visible stage even when all anchors project to one side.
  pts.sort((a,b) => a.x-b.x);
  const gap = Math.min(32, (H-4)/Math.ceil(pts.length/2));
  const split = pts.length === 1 ? Number(pts[0].x < W/2) : Math.ceil(pts.length/2);
  const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x));
  const colL = Math.max(8, minX - 150), colR = Math.min(W - 150, maxX + 40);
  for (const side of ['L', 'R']) {
    const col = (side === 'L' ? pts.slice(0,split) : pts.slice(split)).sort((a,b)=>a.y-b.y);
    let y = 2-gap/2;
    for (const [i,p] of col.entries()) {
      const limit = H-2-gap*(col.length-i-0.5);
      p.ly = y = Math.min(limit, Math.max(p.y, y+gap));
    }
    for (const p of col) p.lx = side === 'L' ? colL : colR, p.side = side;
  }
  const svg = host.querySelector('svg'); let lines = '';
  for (const p of pts) {
    p.el.style.display = p.vis ? '' : 'none';
    const w = p.el.offsetWidth;
    const lx = Math.max(4, Math.min(W - w - 4, p.side === 'L' ? Math.min(p.lx, p.x - 30 - w) : Math.max(p.lx, p.x + 30)));
    p.el.style.transform = `translate(${lx.toFixed(1)}px, ${p.ly.toFixed(1)}px)`;
    const ex = p.side === 'L' ? lx + w : lx;
    if (p.vis) lines += `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${p.ly.toFixed(1)}"/><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5"/>`;
  }
  svg.innerHTML = lines;
}

function showWelcome() {
  localStorage.setItem('ldb.seen', '1');
  const w = $('#welcome'); w.innerHTML = ''; w.classList.remove('hidden');
  const close = () => { w.classList.add('hidden'); localStorage.removeItem('ldb.learning'); };
  const bp = basicsProgress, doneN = Object.keys(learnProgress.done).length, started = bp.step > 0 && !bp.done;
  const course = () => { goLesson(ctx, doneN && doneN < LESSONS.length ? learnProgress.lesson : 0); setMode('learn'); };
  const journey = loadJourney();
  const step = resumeStep(journey);
  const building = bp.done || journey.done.some(k=>path.includes(k)) || path.includes(journey.current);
  const stageIndex = !step ? 4 : !building ? 0 : step==='fly' ? 3 : path.indexOf(step)<3 ? 1 : 2;
  const start = () => {
    close();
    if (!step) openGuided(ctx);
    else if (building) ctx.workshop('Journey',step);
    else ctx.openBasics();
  };
  const learner = building || started || !step;
  const action = !step ? 'Design your own drone' : building ? 'Continue · '+stops.find(s=>s[0]===step)[1] : started ? 'Continue the basics' : 'Start with the basics';
  const more = [
    ['◎', 'Drone basics', 'replay the tour', () => ctx.openBasics({restart:true})],
    ['◇', 'Guided practice', 'sample quadcopter', () => ctx.workshop('Journey',step || 'frame')],
    ['✦', 'Practice', 'use your design', () => ctx.workshop()],
    ['🎓', 'Lessons', `${LESSONS.length} lessons`, course],
    ['✦', 'Design assistant', '4 questions', () => openGuided(ctx)],
    ['🛠', 'Designer', 'every part and number', () => { setMode('build'); if (state.simple) setSimple(false); }],
    ['🔧', 'Build guide', 'parts to first flight', () => ctx.goAssemble()],
    ['🏁', 'Missions', 'design challenges', () => openMissions(ctx)],
    ['▦', 'Examples', 'drones to explore', () => openGallery(ctx)],
    ['✈', 'Simulator', 'practice flying', () => setMode('fly')],
  ];
  w.append(h('div', { class: 'wl wl-simple' },
    h('div',{class:'wl-hero'},
      h('img',{class:'wl-drone',src:'assets/quad.svg',alt:''}),
      h('div',{class:'wl-kicker'},'Drone Builder'),
      h('h1',{},!step?'Ready to design?':learner?'Pick up where you left off':'The workbench'),
      h('p',{},!step?'You’ve landed the practice drone. Choose parts for your own design.':learner?'Explore the parts and try a flight. No equipment needed.':'Every part, number and tool, for people who know their way around a drone. New here? Take the course first.')),
    learner && h('ol',{class:'wl-path','aria-label':'Learning path'},...['Basics','Practice','Setup','Fly'].map((label,i)=>
      h('li',{class:i<stageIndex?'past':i===stageIndex?'now':'','aria-current':i===stageIndex?'step':null},h('b',{},i<stageIndex?'✓':i+1),label))),
    learner ? h('button',{class:'wl-go',onclick:start},action+' →') : h('a',{class:'wl-go',href:'./'},'Take the course →'),
    learner ? h('a',{class:'linkbtn',href:'./'},'New: the seven-chapter course') : h('button',{class:'linkbtn',onclick:()=>{ close(); setMode('build'); }},'Go to the designer'),
    h('details',{class:'wl-explore',open:!learner},h('summary',{},'Explore independently'),
      h('div', { class: 'wl-more' }, ...more.map(([i, t, sub, fn]) => h('button', { onclick: () => { close(); fn(); } }, h('span', { class: 'wi' }, i), h('b', {}, t), h('small', {}, sub))))),
    h('div', { class: 'wl-foot' }, h('button', { class: 'linkbtn', onclick: () => { close(); openAbout(ctx); } }, 'About · privacy · credits'), h('span', {}, 'Estimates only: verify on the bench before flying.')),
    h('button', { class: 'wl-close', onclick: close }, 'Close ✕')));
}

function wireGlobalUI() {
  // glossary tooltips on any [data-term]
  // (hover with a mouse, tap on touch, or Tab to it with the keyboard)
  const showTerm = (el) => {
    const t = termInfo(el.dataset.term); if (!t) return false;
    const r = el.getBoundingClientRect(), tip = $('#tooltip');
    tip.innerHTML = `<b>${t.title}</b><div class="n">${t.text}</div>`; tip.classList.remove('hidden');
    const th = tip.offsetHeight;
    tip.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - Math.min(330, tip.offsetWidth + 12)))}px`;
    tip.style.top = `${r.bottom + 6 + th > window.innerHeight - 8 ? Math.max(8, r.top - th - 6) : r.bottom + 6}px`;
    return true;
  };
  const hideTip = () => $('#tooltip').classList.add('hidden');
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest?.('[data-term]'); if (!el || !showTerm(el)) return;
    el.addEventListener('mouseleave', hideTip, { once: true });
  });
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest?.('[data-term]'); if (!el || !showTerm(el)) return;
    el.addEventListener('focusout', hideTip, { once: true });
  });
  document.addEventListener('click', (e) => { const el = e.target.closest?.('.term[data-term]'); if (el) showTerm(el); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.closest?.('[data-term]')) hideTip(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (basicsActive() && !document.querySelector('#palette:not(.hidden)')) { closeBasics(); return; } closePalette(); closeMissions(); closeGallery(); closeAbout(); closeResults(); closePredict(); closeDrillResult(); closeInspector(); closeWiringSheet(ctx); closeGuide(); $('#welcome').classList.add('hidden'); if (state.mode !== 'learn') ctx.highlight(null); } });
}

// ---------------------------------------------------------------- boot
async function boot() {
  stage = new Stage($('#canvasHost'));
  new ResizeObserver(fitStudio).observe($('#canvasHost'));
  stage.hoverCb = (hit) => showTooltip(basicsActive() ? null : hit);
  stage.clickCb = (hit) => { if (basicsActive()) { basicsPick(hit.info.slot); return; } if (hit.info.slot && GUIDE[hit.info.slot] && state.mode !== 'fly') { if (state.mode === 'analyze') setMode('build'); ctx.openGuide(hit.info.slot); } else if (hit.info.src) window.open(hit.info.src, '_blank', 'noopener'); };
  input = new PilotInput();
  input.active = () => state.mode === 'fly';
  input.touch = new TouchSticks($('#viewport'), { onAction: (c) => input.onAction?.(c), getMode: () => flight_.mode });
  input.onAction = (code) => {
    if (state.mode !== 'fly' || !flight || document.querySelector('#predict')) return;
    if (code === 'Space') flight.armed ? flight.arm(false) : flight.arm(true);
    if (code === 'KeyR') resetFlight();
    const dm = { Digit1: 'stabilize', Digit2: 'althold', Digit3: 'loiter' }[code]; if (dm) { flight_.mode = dm; localStorage.setItem('ldb.assist', dm); input.touch.reset(); }
    if (code === 'KeyC') { const order = ['chase', 'pilot', 'fpv', 'orbit']; flight_.cam = order[(order.indexOf(flight_.cam) + 1) % order.length]; }
    if (code === 'KeyF') { const live = flight.failed.map((f, i) => (!f ? i : -1)).filter((i) => i >= 0); if (live.length) flight.failMotor(live[(Math.random() * live.length) | 0]); }
    if (code === 'KeyP') flight_.paused = !flight_.paused;
    if (code === 'KeyM') toggleSound();
    if (/Digit[123]|KeyC/.test(code)) renderLeftPanel();
  };
  const tables = await (await fetch('js/data/kde_tables.json')).json();
  setTables(tables); ctx.tables = tables.tables;
  ctx.challengesReady = fetch('community/challenges.json').then((r) => r.json()).then((j) => { registerChallenges(j.challenges); renderMissionBar(ctx); }).catch(() => { /* no challenges file */ });
  const saved = localStorage.getItem('ldb.build.v1');
  if (saved) { try { loadBuildObject(JSON.parse(saved)); } catch { state.build = defaultBuild('small'); } } else state.build = defaultBuild('small');
  // corrupt or outdated saved build: start fresh rather than leave the app unusable
  try { fullAnalysis(state.build, { discharge: false }); } catch (e) { console.warn('saved build unusable', e); state.build = defaultBuild('quad'); }
  const clearHash = () => history_replace(location.pathname + location.search);
  const hash0 = location.hash.slice(1);
  if (PRESETS[hash0]) { history.past.push(snapshot()); state.build = defaultBuild(hash0); clearHash(); }
  let sharedOpen = false;
  if (hash0.startsWith('b=')) { try { const prev = snapshot(), mine = localStorage.getItem('ldb.build.v1'); loadBuildObject(await decodeBuild(hash0.slice(2))); history.past.push(prev); stashMine(mine); sharedOpen = true; } catch (e) { console.warn('share link', e); setTimeout(() => toast(`This share link could not be opened: ${e.message}`), 600); } clearHash(); }
  window.addEventListener('hashchange', async () => {
    const hsh = location.hash.slice(1);
    if (PRESETS[hsh]) { ctx.applyBuild(defaultBuild(hsh), PRESETS[hsh].name); clearHash(); }
    else if (hsh.startsWith('b=')) { try { const b = await decodeBuild(hsh.slice(2)); stashMine(snapshot()); ctx.applyBuild(b, 'shared build'); sharedBanner(); } catch (e) { toast(`This share link could not be opened: ${e.message}`); } clearHash(); }
  });
  drawer = new Drawer(ctx); ctx.stage = stage;
  setBasicsExits({workshop:()=>ctx.workshop('Journey',resumeStep(loadJourney()) || 'frame')});
  setSimple(state.simple, { initial: true });
  wireTopbar(); wireGlobalUI();
  // Recompute the visible area when a phone rotates or a bottom sheet becomes a sidebar.
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (ctx.workshopFrame || basicsActive() || !model) return;
      const open = ['left','right','drawer'].find(k => document.body.classList.contains('show-'+k));
      ctx.sheet(narrow() ? open || (['learn','assemble'].includes(state.mode) ? 'left' : null) : null);
      stage.resize();
      if (state.mode !== 'fly') stage.frameObject(model.group);
      else input.touch.show(narrow() || matchMedia('(pointer: coarse)').matches || input.touch.active);
    }, 120);
  });
  $('#btnMotion').onclick = () => { $('.viewmore').classList.remove('open'); ctx.workshop('Motion'); };
  $('#btnWorkshop').onclick = () => ctx.workshop();
  $('#btnSimple').onclick = () => setSimple(!state.simple);
  $('#actSimple').onclick = () => setSimple(!state.simple);
  recompute(); ctx.baseline = null;
  const firstVisit = !localStorage.getItem('ldb.seen');
  setMode(firstVisit ? 'build' : (localStorage.getItem('ldb.mode') === 'fly' ? 'build' : localStorage.getItem('ldb.mode') || 'build'));
  $('#loading').remove();
  if (!hash0 && !location.hash && (firstVisit || localStorage.getItem('ldb.learning')==='1')) showWelcome();
  if (sharedOpen) { toast(`Opened a shared design: ${state.build.name || 'untitled'}`); saveLocal(); }
  sharedBanner();
  if (!localStorage.getItem('ldb.navhint')) $('#navHint').classList.remove('hidden');
  let last = performance.now(), lastInput = performance.now();
  for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) window.addEventListener(ev, () => { lastInput = performance.now(); stage.invalidate(); }, { passive: true });
  stage.onContextChange = (lost) => {
    $('#ctxLost')?.remove();
    if (lost) $('#viewport').append(h('div', { id: 'ctxLost', class: 'glass', role: 'status' }, h('b', {}, '3D view paused'), h('span', {}, 'The browser reclaimed graphics memory. It usually comes back by itself in a moment.'), h('button', { onclick: () => { saveLocal(); location.reload(); } }, 'Reload the view')));
    else { rebuildModel(); toast('3D view restored'); }
  };
  const loop = (t) => {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    // draw only when something moves: flying, spinning props or pulsing heat (paused after 30 s without
    // input to save battery), or within a short window after any change
    const idle = t - lastInput > 30000, heatPulse = !matchMedia('(prefers-reduced-motion: reduce)').matches && (glowOf('motorI') || glowOf('escI'));
    const busy = state.mode === 'fly' || basicsActive() || (!idle && model && (state.toggles.spin || heatPulse)) || t < stage.dirtyUntil;
    if (!busy || stage.lost) { requestAnimationFrame(loop); return; }
    if (state.mode === 'fly') flightFrame(dt);
    else if (basicsActive()) basicsFrame(dt);
    else if (model && state.toggles.spin) for (const { mesh } of model.rotors) {
      mesh.rotation.y += mesh.userData.spinDir * dt * 9;
      for (const c of mesh.children) if (c.userData.isDisc) c.material.opacity = 0.06;
    } else if (model) for (const { mesh } of model.rotors) for (const c of mesh.children) if (c.userData.isDisc) c.material.opacity = 0;
    if (state.mode !== 'fly') buildHeatFrame(t / 1000);
    if (stage.hoverBox) stage.hoverBox.update();
    stage.render();
    if (ctx.workshopFrame) ctx.workshopFrame(); else updateCallouts();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  window.__ldb = { state, ctx, stage, get flight() { return flight; }, setMode, showWelcome };
}
boot().catch((e) => {
  console.error(e);
  const el = document.querySelector('#loading'); if (!el) return;
  const gl = /WebGL|context/i.test(String(e?.message));
  el.innerHTML = '';
  el.append(h('div', { class: 'bootfail' }, h('b', {}, 'Drone Builder could not start'),
    h('p', {}, gl ? 'Your browser or device did not provide 3D graphics (WebGL). Try a recent Chrome, Edge, Firefox or Safari, and check that hardware acceleration is turned on.' : `Something went wrong while loading: ${e?.message || e}. Reloading usually fixes it.`),
    h('button', { class: 'primary', onclick: () => location.reload() }, 'Reload')));
});
