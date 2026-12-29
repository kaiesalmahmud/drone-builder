// Left-panel forms for the builder. Every control mutates ctx.state.build via ctx.set(); specs show
// provenance (confidence badge + source link), and unverified fields are flagged.
import { avionicsFor, FRAMES, LAYOUTS, MOTORS, ESCS, PROPS, ADAPTERS, PDBS, AVIONICS, CHEMISTRY, MATERIALS, PRESETS, LAYOUT_NOTE, ESC_NOTE } from '../data/components.js';
import { TEMPLATES, newPart } from '../geometry/printed.js';
import { tablesFor } from '../physics/propulsion.js';
import { pickerOptions, incompat } from '../compat.js';
import { issueURL } from '../config.js';
import { GUIDE } from '../learn/content.js';
// simple view: each section opens with what the part does; specs fold away
const isSimple = () => document.body.classList.contains('simple');

export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
};
// Section heading with a "Why?" button that opens the component guide for that slot.
function head(ctx, title, slot, extra) {
  const el = h('h4', { 'data-part':slot }, h('span', {}, title), h('span', { class: 'h4r' }, extra || null, slot ? h('button', { class: 'why', title: 'What is this, why do I need it, how do I choose?', onclick: () => ctx.openGuide(slot) }, 'Why?') : null));
  const role = isSimple() && slot && GUIDE[slot]?.role;
  return role ? h('div', { class: 'sec-hw' }, el, h('p', { class: 'sec-role' }, role)) : el;
}
const conf = (c) => h('span', { class: `conf ${c}`, title: { H: 'Manufacturer data', M: 'Reseller / third-party', L: 'Estimated / inferred', GAP: 'Unknown' }[c] }, c);
const src = (url) => (url ? h('a', { class: 'src', href: url, target: '_blank', rel: 'noopener' }, 'source') : null);
// shown only when the site has a GitHub repo configured (js/config.js)
const wrong = (id) => { const u = issueURL('wrong-spec.yml', { title: `Wrong spec: ${id}`, part: id }); return u ? h('a', { class: 'src dim', href: u, target: '_blank', rel: 'noopener', title: 'Tell the site owner a number here is wrong' }, 'wrong?') : null; };

function select(value, options, onchange) {
  const s = h('select', { onchange: (e) => onchange(e.target.value) });
  for (const o of options) { const op = h('option', { value: o.value }, o.label); if (o.value === value) op.selected = true; if (o.disabled) op.disabled = true; s.append(op); }
  return s;
}
// Part picker: incompatible parts are hidden (or greyed with the reason when "show all" is on).
function picker(ctx, kind, list, current, label, onchange) {
  const showAll = !!ctx.ui.showAllParts;
  const { opts, hidden } = pickerOptions(kind, list, ctx.state.build, current, label, showAll, isSimple());
  const wrap = h('div', { class: 'picker' }, select(current, opts, onchange));
  if (hidden || showAll) wrap.append(h('button', { class: 'linkbtn', title: 'Parts that would break this build are hidden', onclick: () => { ctx.ui.showAllParts = !showAll; ctx.rerenderLeft(); } }, showAll ? 'Hide parts that don\'t fit' : `${hidden} hidden that don't fit · show`));
  if(opts.some(o=>o.disabled)) wrap.append(h('small',{class:'part-help'},'Grey choices conflict with your design. Use Advanced controls to compare them.'));
  else if(!isSimple() && opts.some(o=>o.conflict)) wrap.append(h('small',{class:'part-help'},'These options have conflicts. Select one to inspect the trade-off.'));
  return wrap;
}
const fieldHelp={
  'Cells (S)':'More cells in series raise voltage.',
  'Capacity mAh':'Charge stored in each pack.',
  'C rating':'Discharge rating on the pack label.',
  'Usable capacity':'Share of charge used before reserve.',
  'Packs in parallel':'More packs add capacity and weight at the same voltage.',
  'Measured mass g':'Total for all packs. Leave blank to estimate.',
  'Wiring/fasteners':'Extra weight for wires, screws and connectors.'
};
function field(label, control) {
  const hint=isSimple() && fieldHelp[label];
  return h('label',{class:'field'},h('span',{},label,hint && h('small',{class:'part-help'},hint)),control);
}
function num(value, onchange, { min, max, step = 1, placeholder } = {}) { return h('input', { type: 'number', value, min, max, step, placeholder, onchange: (e) => {
  // typed values can be empty or far outside the limits: keep the last good one, or the nearest allowed
  const raw = e.target.value.trim();
  if (!raw && !placeholder) { e.target.value = value; return; }
  let v = Number(raw); if (step === 1) v = Math.round(v);
  if (raw) { v = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v)); e.target.value = v; }
  onchange(v);
} }); }
function range(value, { min, max, step = 1, fmt = (v) => v }, oninput, onchange) {
  const out = h('output', {}, fmt(value));
  const r = h('input', { type: 'range', min, max, step, value, oninput: (e) => { out.textContent = fmt(+e.target.value); oninput(+e.target.value); }, onchange: (e) => onchange?.(+e.target.value) });
  return h('div', { class: 'rng' }, r, out);
}
function specList(rec, rows) {
  const unv = new Set(rec.unverified || []);
  const t = h('div', { class: 'spec' }, ...rows.flatMap(([k, key, fmt]) => [h('span', {}, k), h('b', { class: unv.has(key) ? 'unv' : '', title: unv.has(key) ? 'Unverified: measure to confirm' : '' }, fmt ? fmt(rec[key], rec) : String(rec[key] ?? '—'))]));
  return isSimple() ? h('details', { class: 'spec-d' }, h('summary', {}, 'Specs'), t) : t;
}

export const LEFT_TABS = [
  { id: 'airframe', label: 'Frame', icon: '✚' }, { id: 'propulsion', label: 'Propulsion', icon: '✢' }, { id: 'power', label: 'Power', icon: '▮' },
  { id: 'avionics', label: 'Avionics', icon: '◎' }, { id: 'printed', label: 'Printed', icon: '⬡' }, { id: 'env', label: 'Air', icon: '☁' },
];

import { payloadClearance } from '../physics/checks.js';

export function clearanceView(p,gearHeight,set) {
  const {mount,ground,fix,fitY}=payloadClearance(p,gearHeight);
  const gap=(label,n)=>h('div',{class:n<0?'overlap':n<10?'close':'clear'},label,
    h('strong',{},n<0?Math.abs(n)+' mm overlap':n===0?'0 mm · touching':n+' mm gap'));
  return h('div',{id:'payloadClearance',hidden:!p.mass_g},
    gap('↑ Mount',mount),gap('↓ Ground',ground),
    fix && h('span',{role:'status'},fitY==null?fix:mount<0?'Too high · overlaps the mount':'Too low · touches the ground'),
    fitY!=null && h('button',{id:'fitHeight',onclick:()=>set(B=>{B.payload.offset[1]=fitY;})},(fitY<p.offset[1]?'Lower':'Raise')+' by '+Math.abs(fitY-p.offset[1])+' mm to fit'));
}

export function canCenterPayload(p) {
  return !!p.mass_g && !!(p.offset[0] || p.offset[2]);
}

export function balanceText(ctx) {
  if (!ctx.state.build.payload.mass_g) return 'Try a camera under the frame.';
  return 'Orange dot · Center of gravity is ' + ctx.analysis.cgOffset_mm.toFixed(1) + ' mm off center.';
}

const roles = {cube:'Flight controller',here4:'GPS & compass',rx:'Radio receiver',ubec:'Accessory power',sik:'Telemetry radio',cubeid:'CubeID',ruko:'External beacon',gpsmast:'GPS mount',rail:'Payload rail'};
function avionicsRows(ctx) {
  const av = ctx.state.build.avionics;
  const simple = isSimple();
  const double = av.cubeid && av.ruko;
  const row = (id) => {
    const a = avionicsFor(ctx.state.build,id);
    const exclusive = simple && ['cubeid','ruko'].includes(id) && !double;
    return h('label', {class:'chk','data-part':id,title:simple ? '' : a.notes || ''},
      h('input',{type:exclusive?'radio':'checkbox',name:exclusive?'remoteID':null,checked:!!av[id],
        onchange:e=>ctx.set(B=>{
          if(exclusive) B.avionics.cubeid = B.avionics.ruko = 0;
          B.avionics[id] = Number(e.target.checked);
        })}),
      h('span',{}, simple ? [h('b',{},roles[id] || GUIDE[id]?.name),h('small',{class:'part-help'},a.name)] : a.name),
      !simple && conf(a.conf),h('span',{class:'m'},a.mass_g+' g'),
      h('button',{class:'why mini','aria-label':'About '+roles[id],onclick:e=>{e.preventDefault();ctx.openGuide(id);}},'i'));
  };
  if (!simple) return Object.keys(AVIONICS).map(row);
  const heading = text => h('h5',{class:'av-group'},text);
  const warn = text => h('div',{class:'note warn',role:'status'},text);
  return [
    heading('Flight controls'),row('cube'),
    !av.cube && warn('Select the flight controller to enable guided hover. It coordinates the motors.'),
    row('rx'),!av.rx && warn('Add a receiver to connect a radio controller.'),
    row('here4'),row('gpsmast'),
    heading('Remote identification'),row('cubeid'),row('ruko'),
    double ? warn('Two devices selected. Uncheck the extra one.') :
      h('label',{class:'chk'},h('input',{type:'radio',name:'remoteID',checked:!av.cubeid && !av.ruko,
        onchange:()=>ctx.set(B=>{B.avionics.cubeid = B.avionics.ruko = 0;})}),'No device'),
    ctx.checks.some(c=>c.id==='rid' && c.level==='fail') && warn(isSimple() ? 'Check the rules where you live before you fly without Remote ID.' : 'This design check needs one Remote ID device.'),
    heading('Additional equipment'),row('ubec'),row('sik'),row('rail')
  ];
}

export function renderLeft(ctx, tab) {
  const b = ctx.state.build, el = [];
  const set = (fn, opts) => ctx.set(fn, opts);
  if (tab === 'airframe') {
    const fr = b.frameId === 'custom' ? { ...FRAMES.custom, ...b.customFrame } : FRAMES[b.frameId];
    el.push(h('div', { class: 'sec' }, head(ctx, 'Frame', 'frame'),
      field('Frame', picker(ctx, 'frame', Object.values(FRAMES), b.frameId, (f) => f.name, (v) => set((B) => { B.frameId = v; }))),
      h('div', { class: 'card' }, h('b', {}, fr.name), conf(fr.conf), ' ', src(fr.src), ' ', wrong(fr.id),
        specList(fr, [['Layout', 'layout', (v) => LAYOUTS[v].name], ['Wheelbase', 'wheelbase', (v) => `${v} mm`], ['Arm tube', 'armTube', (v) => `Ø${v} mm`], ['Hub plate', 'hubDia', (v) => `Ø${v} mm`], ['Frame mass', 'mass_g', (v) => `${v} g`], ['MTOW', 'mtow_g', (v) => `${+(v / 1000).toFixed(2)} kg`], ['Gear height', 'gearHeight', (v) => `${v} mm`]]),
        fr.notes ? h('div', { class: 'note' }, fr.notes) : null)));
    if (b.frameId === 'custom') {
      const cf = b.customFrame; const upd = (k) => (v) => set((B) => { B.customFrame[k] = v; });
      el.push(h('div', { class: 'sec' }, head(ctx, 'Custom geometry', 'layout'),
        field('Layout', select(cf.layout, Object.entries(LAYOUTS).map(([k, l]) => ({ value: k, label: l.name })), upd('layout'))),
        field('Wheelbase mm', range(cf.wheelbase, { min: 250, max: 2000, step: 10 }, (v) => set((B) => { B.customFrame.wheelbase = v; }, { live: true }), () => set(() => {}))),
        field('Arm tube Ø mm', num(cf.armTube, upd('armTube'), { min: 8, max: 50 })),
        field('Arm wall mm', num(cf.armWall, upd('armWall'), { min: 0.5, max: 5, step: 0.1 })),
        field('Hub Ø mm', num(cf.hubDia, upd('hubDia'), { min: 80, max: 800 })),
        field('Frame mass g', num(cf.mass_g, upd('mass_g'), { min: 100, max: 20000, step: 10 })),
        field('MTOW g', num(cf.mtow_g, upd('mtow_g'), { min: 500, max: 60000, step: 100 })),
        field('Gear height mm', num(cf.gearHeight, upd('gearHeight'), { min: 80, max: 800 })),
        field('Gear spread mm', num(cf.gearSpread, upd('gearSpread'), { min: 80, max: 1200 }))));
    }
    if (fr.layout === 'hexx') el.push(h('div', { class: 'sec' }, head(ctx, 'Motor spin pattern', 'layout'),
      field('Hexa pattern', select(b.hexPattern, [{ value: 'PNPNPN', label: 'PNPNPN (ArduPilot standard)' }, { value: 'PPNNPN', label: 'PPNNPN (fault-tolerant, Du et al.)' }], (v) => set((B) => { B.hexPattern = v; }))),
      h('div', { class: 'note' }, 'Du et al. show a standard PNPNPN hexacopter loses full controllability after any single motor failure; PPNNPN keeps it for 4 of 6. Changing it needs a custom ArduPilot motor matrix (Lua/scripted frame).')));
    if (fr.layout === 'x8coax') el.push(h('div', { class: 'sec' }, head(ctx, 'Coaxial interference', 'layout'),
      field('Lower thrust factor', range(b.coaxLowerFactor, { min: 0.6, max: 1, step: 0.01, fmt: (v) => v.toFixed(2) }, (v) => set((B) => { B.coaxLowerFactor = v; }, { live: true }), () => set(() => {}))),
      h('div', { class: 'note' }, `Lower rotor thrust at equal RPM, relative to an isolated rotor. Literature (16" props, Brazinskas 2016): pair efficiency loss 22% at z/D>0.25, 27% at 0.05. No 21–28" coaxial data exist; calibrate on the thrust stand.`)));
    el.push(h('div', { class: 'note' }, LAYOUT_NOTE));
  }

  if (tab === 'propulsion') {
    const m = MOTORS[b.motorId], p = PROPS[b.propId], e = ESCS[b.escId], ad = ADAPTERS[b.adapterId];
    const adapterVisible = !isSimple() || ctx.ui.focusPart==='adapter' || ctx.checks?.some(c=>c.id==='adapter' && c.level!=='pass');
    const tested = new Set(); for (const t of Object.values(ctx.tables || {}).flat()) if (t.motor === b.motorId) tested.add(t.prop);
    el.push(h('div', { class: 'sec' }, head(ctx, 'Motor', 'motor'),
      field('Motor', picker(ctx, 'motor', Object.values(MOTORS), b.motorId, (x) => `${x.id} (Kv ${x.kv})`, (v) => set((B) => { B.motorId = v; autoAdapter(B); }))),
      h('div', { class: 'card' }, h('b', {}, m.id), conf(m.conf), ' ', src(m.src), ' ', wrong(m.id),
        specList(m, [['Kv / Kt', 'kv', (v, r) => `${v} rpm/V · ${r.kt} Nm/A`], ['Rm / I0', 'rm', (v, r) => `${v} Ω · ${r.i0} A`], ['Continuous', 'iCont', (v, r) => `${v} A · ${r.pCont} W (180 s)`], ['Voltage', 'cells', (v) => `${v[0]}–${v[1]}S`], ['Mass', 'mass_g', (v, r) => `${v} g (${r.massBare_g} g bare)`], ['Size', 'dia', (v, r) => `Ø${v} × ${r.height} mm`], ['Rotor J', 'rotorJ_kgcm2', (v) => `${v} kg·cm²`]]))));
    el.push(h('div', { class: 'sec' }, head(ctx, 'Propeller', 'prop', h('span', { class: 'src' }, `${tested.size} tested`)),
      field('Prop', picker(ctx, 'prop', Object.values(PROPS), b.propId, (x) => `${tested.has(x.id) ? '● ' : '○ '}${x.id} ${x.d}×${x.p} ${x.blades}-blade`, (v) => set((B) => { B.propId = v; autoAdapter(B); }))),
      isSimple() && h('div',{class:'prop-key'},h('span',{},'● Tested with this motor'),h('span',{},'○ Estimated')),
      !adapterVisible ? null : field('Blade screws', select(b.bladeScrew, [{ value: 'M4', label: 'M4 (current production)' }, { value: 'M3', label: 'M3 (legacy)' }, ...(b.bladeScrew === 'lock' ? [{ value: 'lock', label: 'Quick-lock hub' }] : [])], (v) => set((B) => { B.bladeScrew = v; }))),
      h('div', { class: 'card' }, h('b', {}, p.id), conf(p.conf), ' ', src(p.src), ' ', wrong(p.id),
        specList(p, [['Size', 'd', (v, r) => `${v}" × ${r.p}" · ${r.blades} blades`], ['Blade mass', 'bladeMass_g', (v) => `${v} g each`], ['C_T / C_Q', 'ct', () => { const c = ctx.analysis?.unit?.coef; return c ? `${c.ct.toFixed(4)} / ${c.cq.toFixed(5)}` : '—'; }], ['Coefficient source', 'id', () => ctx.analysis?.unit?.coef?.source ?? '—']]),
        tablesFor(b.motorId, b.propId).length ? h('div', { class: 'note' }, `Tested by ${m.source || 'KDE'} at ${tablesFor(b.motorId, b.propId).map((t) => t.cells + 'S').join(', ')}`) : h('div', { class: 'note warn engineering' }, 'No test data for this motor and propeller. Performance is estimated.'))));
    if (adapterVisible) el.push(h('div', { class: 'sec' }, head(ctx, 'Prop adapter', 'adapter'),
      field('Adapter', picker(ctx, 'adapter', Object.values(ADAPTERS), b.adapterId, (x) => `${x.id} (${x.blades}-blade, ${x.screw})`, (v) => set((B) => { B.adapterId = v; }))),
      compatibleAdapter(b) ? h('div', { class: 'row' }, h('button', { onclick: () => set((B) => autoAdapter(B, true)) }, 'Pick compatible adapter'))
        : h('p',{class:'note warn'},'No matching adapter in this catalog. Check the actual screw size and choose a compatible motor and propeller.'),
      ad?.notes ? h('div', { class: 'note' }, ad.notes) : null));
    el.push(h('div', { class: 'sec' }, head(ctx, isSimple() ? 'Speed controller (ESC)' : 'ESC', 'esc'),
      field('ESC', picker(ctx, 'esc', Object.values(ESCS), b.escId, (x) => `${x.id} (${x.iCont} A, ${x.cells[0]}–${x.cells[1]}S)`, (v) => set((B) => { B.escId = v; }))),
      h('div', { class: 'card' }, h('b', {}, e.id), conf(e.conf), ' ', src(e.src), ' ', wrong(e.id), specList(e, [['Current', 'iCont', (v, r) => `${v} A cont. · ${r.iPeak} A 5 s`], ['Voltage', 'cells', (v) => `${v[0]}–${v[1]}S`], ['Mass', 'mass_g', (v) => `${v} g`]]), /^KDE/.test(e.id) ? h('div', { class: 'note' }, ESC_NOTE) : null)));
  }

  if (tab === 'power') {
    const bt = b.battery, pk = ctx.analysis?.r?.pack;
    const upd = (k) => (v) => set((B) => { B.battery[k] = v; });
    el.push(h('div', { class: 'sec' }, head(ctx, 'Battery', 'battery'),
      h('p', { class: 'part-help' }, 'The battery sits on the top deck. Match the numbers on your pack or try the example values.'),
      field('Chemistry', select(bt.chem, Object.entries(CHEMISTRY).map(([k, c]) => ({ value: k, label: c.name })), upd('chem'))),
      field('Cells (S)', range(bt.cells, { min: 2, max: 14 }, (v) => set((B) => { B.battery.cells = v; }, { live: true }), () => set(() => {}))),
      field('Capacity mAh', range(bt.capacity, { min: 1000, max: 32000, step: 500 }, (v) => set((B) => { B.battery.capacity = v; }, { live: true }), () => set(() => {}))),
      field('Packs in parallel', num(bt.packs, upd('packs'), { min: 1, max: 4 })),
      field('C rating', num(bt.cRating, upd('cRating'), { min: 5, max: 100 })),
      field('Measured mass g', num(bt.mass_g_override || '', (v) => set((B) => { B.battery.mass_g_override = v || null; }), { min: 0, step: 1, placeholder: pk ? 'Est. ' + Math.round(pk.Wh / pk.chem.whkg * 1000) + ' g' : '' })),
      pk ? h('div', { class: 'card' }, specList({}, [['Energy', 'x', () => `${pk.Wh.toFixed(0)} Wh`], ['Voltage', 'x', () => `${pk.vFull.toFixed(1)} full · ${pk.vNom.toFixed(1)} nom · ${pk.vCut.toFixed(1)} cut`], ['Mass', 'x', () => `${(pk.mass_g / 1000).toFixed(2)} kg ${bt.mass_g_override ? '(measured)' : '(est. ' + pk.chem.whkg + ' Wh/kg)'}`], ['Pack R (est.)', 'x', () => `${(pk.R0 * 1000).toFixed(1)} mΩ`], ['Max current', 'x', () => `${pk.iMaxC.toFixed(0)} A (C rating)`]])) : null,
      field('Usable capacity', range(b.usableFrac, { min: 0.5, max: 0.95, step: 0.01, fmt: (v) => `${(v * 100).toFixed(0)}%` }, (v) => set((B) => { B.usableFrac = v; }, { live: true }), () => set(() => {})))));
    const pd = PDBS[b.pdb];
    el.push(h('div', { class: 'sec' }, head(ctx, isSimple() ? 'Power board' : 'Power distribution & sensing', 'pdb'),
      field('Board', select(b.pdb, [{value:'kore',label:'Kore carrier'}, {value:'pm07',label:'ADS-B + PM07'}, ...(PDBS.pm02 ? [{value:'pm02',label:'Pixhawk 6C + PM02'}] : [])], (v) => set((B) => { B.pdb = v; }))),
      h('p',{class:'part-help'},pd.id==='kore'
        ? 'Kore holds the Cube flight controller and distributes battery power on the same board.'
        : pd.id==='pm02' ? 'A Pixhawk 6C with its own power module. The PM02 feeds the controller, and its board shares battery power between the speed controllers.'
        : 'The ADS-B carrier holds the Cube. A separate PM07 power board distributes battery power and measures voltage and current.'),
      h('div', { class: 'card' }, h('b', {}, pd.name), conf(pd.conf), ' ', src(pd.src), ' ', wrong(pd.id), specList(pd, [['Current', 'iCont', (v, r) => `${v} A cont. · ${r.iSurge} A surge`], ['Voltage', 'cells', (v) => `${v[0]}–${v[1]}S`], ['Mass', 'mass_g', (v) => `${v} g`]]), pd.notes ? h('div', { class: 'note warn' }, pd.notes) : null)));
    el.push(h('div', { class: 'sec' }, h('button', { class: 'wbtn', onclick: () => ctx.openWiring?.() }, 'Open wiring sheet: ports, connectors, motor order')));
    el.push(h('div', { class: 'sec' }, h('h4', {}, 'Wiring allowance'),
      field('Wiring/fasteners', range(b.wiringFrac, { min: 0, max: 0.15, step: 0.005, fmt: (v) => `${(v * 100).toFixed(1)}%` }, (v) => set((B) => { B.wiringFrac = v; }, { live: true }), () => set(() => {})))));
  }

  if (tab === 'avionics') {
    el.push(h('div', { class: 'sec' }, head(ctx, 'Avionics & accessories', 'cube'),
      ...avionicsRows(ctx),
      h('button', { class: 'wbtn', onclick: () => ctx.openWiring?.() }, 'Open wiring sheet: ports, connectors, motor order')));
    const p = b.payload;
    const grams=h('input',{id:'payloadGrams',type:'number',inputmode:'decimal',min:0,max:20000,step:'any',value:p.mass_g,
      'aria-label':'Payload mass in grams',onchange:()=>{
        if(!grams.value || !grams.validity.valid){grams.reportValidity();grams.value=p.mass_g;return;}
        if(+grams.value!==p.mass_g)set(B=>{B.payload.mass_g=+grams.value;});
      }});
    const weight=range(p.mass_g,{min:0,max:20000,step:1},v=>{
      grams.value=v;
      set(B=>{B.payload.mass_g=v;},{live:true});
    },()=>set(()=>{}));
    weight.querySelector('output').replaceWith(grams);
    weight.querySelector('input').setAttribute('aria-label','Slide to change payload mass in grams');
    el.push(h('div', { class: 'sec payload-controls' }, head(ctx, 'Payload', 'payload'),
      h('div',{class:'field'},h('label',{for:'payloadGrams'},'Mass (g)'),weight),
      h('div',{class:'balance-help'},
        h('span',{id:'balanceReadout'},balanceText(ctx)),
        ...(!p.mass_g ? [h('button',{id:'samplePayload',onclick:()=>set(B=>{ B.payload.mass_g=300; })},'＋ Try a 300 g payload')] : []),
        p.mass_g>0 && h('button',{id:'removePayload',onclick:()=>set(B=>{B.payload.mass_g=0;})},'Remove'),
        h('button',{id:'centerPayload',disabled:!canCenterPayload(p),onclick:()=>set(B=>{ B.payload.offset[0]=B.payload.offset[2]=0; })},'Center payload')),
      field(isSimple()?'Left ↔ Right':'Offset X (right)', range(p.offset[0], { min: -300, max: 300, step: 5, fmt: (v) => `${v} mm` }, (v) => set((B) => { B.payload.offset[0] = v; }, { live: true }), () => set(() => {}))),
      field(isSimple()?'Down ↔ Up':'Offset Y (up)', range(p.offset[1], { min: -400, max: 100, step: 5, fmt: (v) => `${v} mm` }, (v) => set((B) => { B.payload.offset[1] = v; }, { live: true }), () => set(() => {}))),
      clearanceView(p,ctx.analysis.r.frame.gearHeight,set),
      field(isSimple()?'Front ↔ Back':'Offset Z (aft)', range(p.offset[2], { min: -400, max: 400, step: 5, fmt: (v) => `${v} mm` }, (v) => set((B) => { B.payload.offset[2] = v; }, { live: true }), () => set(() => {}))),
      h('div', { class: 'note' }, 'Move the payload off-centre to see the CG shift, uneven motor loading and loss of control authority (ACAI) update live.')));
  }

  if (tab === 'printed') {
    el.push(h('div', { class: 'sec' }, head(ctx, 'Add a printed part', 'printed'),
      h('div', { class: 'tplgrid' }, ...Object.entries(TEMPLATES).filter(([k]) => k !== 'stl').map(([k, t]) => h('button', { onclick: () => set((B) => { const part = newPart(k);
        if (k==='gpsMast') part.params.offsetZ = Math.round(ctx.analysis.r.mounts.avionics.gpsmast[2]*1000);
        B.printed.push(part); }) }, t.name)),
        h('button', { onclick: () => ctx.openSTL() }, 'Import STL…')),
      h('div', { class: 'note' }, 'Mass uses a shell + infill model (Tier 1) from the mesh; inertia from exact polyhedral integrals. Strength checks are closed-form (cantilever, bolt preload, plate bending, resonance vs rotor/blade-pass frequency). Export 3MF/STL from the More menu.')));
    const sums = new Map((ctx.printed?.summaries || []).map((s) => [s.part.uid, s]));
    b.printed.forEach((part, idx) => {
      const T = TEMPLATES[part.template], s = sums.get(part.uid);
      const upd = (k, live) => (v) => set((B) => { B.printed[idx][k] = v; }, live ? { live: true } : {});
      const collapsed = ctx.ui.collapsed?.[part.uid];
      const body = h('div', { class: 'body' },
        field('Material', select(part.material, Object.entries(MATERIALS).map(([k, m]) => ({ value: k, label: `${m.name} · HDT ${m.hdt} °C` })), upd('material'))),
        h('div', { class: 'note' }, MATERIALS[part.material].note),
        field('Infill', range(part.infill, { min: 0, max: 100, step: 5, fmt: (v) => `${v}%` }, upd('infill', true), () => set(() => {}))),
        field('Perimeters', num(part.perimeters, upd('perimeters'), { min: 1, max: 10 })),
        field('Layer height', num(part.layerH, upd('layerH'), { min: 0.08, max: 0.4, step: 0.02 })),
        field('Print Z axis', select(part.printAxis, [{ value: 'y', label: 'Part Y (up)' }, { value: 'x', label: 'Part X' }, { value: 'z', label: 'Part Z' }], upd('printAxis'))),
        ...Object.entries(T.params).map(([k, d]) => field(d.label, range(part.params[k], { min: d.min, max: d.max, step: d.step || 1 }, (v) => set((B) => { B.printed[idx].params[k] = v; }, { live: true }), () => set(() => {})))),
        s ? h('div', { class: 'spec' }, h('span', {}, 'Volume'), h('b', {}, `${s.est.volume_cm3.toFixed(1)} cm³`), h('span', {}, 'Shell / core'), h('b', {}, `${s.est.shell_cm3.toFixed(1)} / ${s.est.core_cm3.toFixed(1)} cm³`), h('span', {}, 'Mass each'), h('b', {}, `${s.est.mass_g.toFixed(1)} g × ${s.count}`)) : null,
        h('div', { class: 'row', style: 'margin-top:8px' },
          h('button', { onclick: () => set((B) => { B.printed[idx].enabled = !B.printed[idx].enabled; }) }, part.enabled ? 'Disable' : 'Enable'),
          h('button', { onclick: () => set((B) => { const c = structuredClone({ ...B.printed[idx], _stlGeometry: undefined }); c.uid = Math.random().toString(36).slice(2, 9); c._stlGeometry = B.printed[idx]._stlGeometry; B.printed.push(c); }) }, 'Duplicate'),
          h('button', { class: 'danger', onclick: () => set((B) => { B.printed.splice(idx, 1); }) }, 'Remove')));
      el.push(h('div', { class: `ppart${collapsed ? ' collapsed' : ''}` },
        h('header', { onclick: () => { ctx.ui.collapsed = { ...ctx.ui.collapsed, [part.uid]: !collapsed }; ctx.rerenderLeft(); } }, h('b', {}, part.name || T.name), h('span', { class: 'm' }, s ? `${(s.est.mass_g * s.count).toFixed(0)} g` : part.enabled ? '' : 'off'), h('span', {}, collapsed ? '▸' : '▾')),
        body));
    });
  }

  if (tab === 'env') {
    const e = b.env;
    el.push(h('div', { class: 'sec' }, h('h4', {}, 'Atmosphere'),
      field('Altitude m', range(e.alt_m, { min: 0, max: 4500, step: 50 }, (v) => set((B) => { B.env.alt_m = v; }, { live: true }), () => set(() => {}))),
      field('Temperature °C', range(e.temp_C, { min: -20, max: 50 }, (v) => set((B) => { B.env.temp_C = v; }, { live: true }), () => set(() => {}))),
      h('div', { class: 'note' }, `Air density ρ = ${ctx.analysis?.rho.toFixed(3) ?? '—'} kg/m³ (the motor test data is for ρ ≈ 1.11). Thrust and torque scale with ρ at a given RPM.`)));
    el.push(h('div', { class: 'sec' }, h('h4', {}, 'Wind (flight sim)'),
      field('Mean wind m/s', range(e.wind_ms, { min: 0, max: 15, step: 0.5 }, (v) => set((B) => { B.env.wind_ms = v; }, { live: true }), () => set(() => {}))),
      field('Gust σ m/s', range(e.gust_ms, { min: 0, max: 6, step: 0.25 }, (v) => set((B) => { B.env.gust_ms = v; }, { live: true }), () => set(() => {})))));
  }
  return el;
}

// Choose the first adapter compatible with motor, prop blade count/size and blade screw.
export const compatibleAdapter=b=>Object.values(ADAPTERS).find(x=>!incompat('adapter',x.id,b).length);
export function autoAdapter(B, force = false) {
  // quick-lock propellers bring their own hub, everything else is screwed on
  const lock = PROPS[B.propId]?.screw;
  if (lock) B.bladeScrew = lock;
  else if (B.bladeScrew === 'lock') B.bladeScrew = PROPS[B.propId]?.d <= 12.5 ? 'M3' : 'M4';
  if (!force && ADAPTERS[B.adapterId] && !incompat('adapter',B.adapterId,B).length) return;
  const pick=compatibleAdapter(B);
  if(pick) B.adapterId=pick.id;
}

export function presetOptions() { return Object.entries(PRESETS).map(([k, p]) => ({ value: k, label: p.name })); }
export { select, field, range, num, conf, src };
