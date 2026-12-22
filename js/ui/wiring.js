// Wiring view: SVG connection diagram of the flight-controller carrier, devices, ESCs and motors, and a
// full-screen wiring sheet with the connection table, order of work, checks and ArduPilot parameters.
import { h } from './panels.js';
import { wiringPlan, WIRE_AMPS, BATT_CONNECTORS } from '../wiring.js';
import { arduParams, download } from '../export.js';

const COL = { power: '#c9430a', signal: '#1d5fb8', can: '#7a48b0', serial: '#1d7a4c', phase: '#64737f', none: '#a3b1bc' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CONF = { H: 'manufacturer doc', M: 'derived / reseller: check your part', L: 'not documented: verify before wiring' };

export function wiringDiagram(plan, a) {
  const W = 1120, H = 610, bx = 360, by = 170, bw = 420, bh = 190;
  const kore = plan.carrier.id === 'kore', pix = plan.carrier.id === 'pix6c', pm = pix ? 'PM02' : 'PM07';
  const linkTo = (port) => plan.links.find((l) => l.toPort === port);
  const out = [];
  const box = (x, y, w, hh, title, sub, slot, cls = '') => out.push(`<g class="wd-dev ${cls}" data-slot="${slot || ''}" transform="translate(${x},${y})"><rect width="${w}" height="${hh}" rx="8"/><text x="${w / 2}" y="${sub ? 18 : hh / 2 + 4}" class="t">${esc(title)}</text>${sub ? `<text x="${w / 2}" y="33" class="s">${esc(sub)}</text>` : ''}</g>`);
  const path = (d, kind, title, slot) => out.push(`<path class="wd-l" data-slot="${slot || ''}" d="${d}" stroke="${COL[kind]}" ${kind === 'can' || kind === 'serial' ? 'stroke-dasharray="6 4"' : ''}><title>${esc(title || '')}</title></path>`);
  const pos = {};
  const port = (x, y, w, hh, label, used, conf, id) => (id && (pos[id] = { x, y, w, h: hh }), out.push(`<g class="wd-port ${used ? 'used' : ''} ${conf === 'L' ? 'unv' : ''}" transform="translate(${x},${y})"><rect width="${w}" height="${hh}" rx="4"/><text x="${w / 2}" y="${hh / 2 + 3.5}">${esc(label)}</text></g>`));

  // board
  out.push(`<g class="wd-board" data-slot="cube"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="14"/><text x="${bx + bw / 2}" y="${by + bh / 2 - 6}" class="t">${kore ? 'Kore carrier' : pix ? 'Pixhawk 6C' : 'ADS-B carrier'}</text><text x="${bx + bw / 2}" y="${by + bh / 2 + 14}" class="s">${pix ? 'flight controller' : `Cube Orange+${kore ? ' · power distribution + V/I sense' : ''}`}</text></g>`);

  // top ports & devices
  const top = plan.carrier.ports.filter((p) => p.side === 'top');
  const tw = (bw - 20) / top.length;
  const topDevs = [];
  top.forEach((p, i) => {
    const x = bx + 10 + i * tw, l = linkTo(p.id);
    port(x + 2, by - 13, tw - 4, 24, p.label.split(' · ')[0], !!l, p.conf);
    if (l) topDevs.push({ l, p, px: x + tw / 2 });
  });
  // spread device boxes so they never overlap, centred over their ports
  const DW = 150, GAP = 14;
  topDevs.forEach((d, i) => { d.cx = Math.max(d.px, i ? topDevs[i - 1].cx + DW + GAP : -1e9); });
  const shift = topDevs.length ? ((topDevs[0].px + topDevs.at(-1).px) / 2 - (topDevs[0].cx + topDevs.at(-1).cx) / 2) : 0;
  topDevs.forEach((d, i) => {
    d.cx += shift; d.cx = Math.max(DW / 2 + 10, Math.min(W - 180 - DW / 2, d.cx));
    box(d.cx - DW / 2, 36, DW, 44, d.l.from, d.p.conn, d.l.slot);
    const yy = 104 + i * 8;
    path(`M${d.cx} 80 L${d.cx} ${yy} L${d.px} ${yy} L${d.px} ${by - 13}`, d.l.kind, `${d.l.from} → ${d.l.to}`, d.l.slot);
  });
  const ruko = plan.links.find((l) => l.id === 'ruko');
  if (ruko) box(W - 160, 40, 150, 44, 'Ruko R111 RID', 'standalone · no wires', 'ruko', 'ghost');

  // left: RC + power input
  const left = plan.carrier.ports.filter((p) => p.side === 'left');
  left.forEach((p, i) => {
    const y = by + 22 + i * ((bh - 30) / left.length), l = linkTo(p.id);
    port(bx - 60, y, 72, 24, p.id==='RCIN' && kore ? 'PPM' : p.label.replace('PPM/SBUS RC', 'RC IN').replace(' pads', '').replace(' (SBUS)', ''), !!l || p.id === 'PWR', p.conf);
    if (p.id === 'RCIN' && l) { box(110, y - 10, 150, 44, 'Archer R10 Pro', 'SBUS out', 'rx'); path(`M260 ${y + 12} L${bx - 60} ${y + 12}`, 'signal', 'SBUS → RC in', 'rx'); }
  });
  // battery & power path
  const batt = plan.links.find((l) => l.id === 'batt');
  const busY = 430, bY = 318;
  box(14, bY, 150, 44, batt.from, kore ? plan.currents.battConn : `XT60 (on ${pm})`, 'battery');
  let busL = Infinity, busR = -Infinity; const drop = (x) => { busL = Math.min(busL, x); busR = Math.max(busR, x); };
  if (kore) {
    const py = by + 22 + left.findIndex((p) => p.id === 'PWR') * ((bh - 30) / left.length) + 12;
    path(`M164 ${bY + 22} L${bx - 90} ${bY + 22} L${bx - 90} ${py} L${bx - 60} ${py}`, 'power', `${batt.from} → MAIN PWR · ${plan.currents.battGauge}`, 'battery');
    path(`M${bx + 30} ${by + bh + 10} L${bx + 30} ${busY}`, 'power', 'Kore corner ESC pads', 'pdb'); drop(bx + 30);
  } else {
    box(186, bY, 110, 44, pm, pix ? 'module + board' : 'XT60 · ESC pads', 'pdb');
    path(`M164 ${bY + 22} L186 ${bY + 22}`, 'power', `Battery → ${pm}`, 'battery');
    const py = by + 22 + left.findIndex((p) => p.id === 'POWER1') * ((bh - 30) / left.length) + 12;
    path(`M241 ${bY} L241 ${py} L${bx - 60} ${py}`, 'power', `${pm} → POWER1 (5 V + V/I sense)`, 'pdb');
    path(`M241 ${bY + 44} L241 ${busY}`, 'power', `${pm} to the speed controllers`, 'pdb'); drop(241);
  }

  // right: payload / UBEC
  const ub = plan.links.find((l) => l.id === 'ubec'), ubo = plan.links.find((l) => l.id === 'ubecout'), pay = plan.links.find((l) => l.id === 'payload');
  const right = plan.carrier.ports.filter((p) => p.side === 'right');
  right.forEach((p, i) => {
    const y = by + 16 + i * ((bh - 24) / right.length);
    const used = (ubo && p.id === 'AUX') || (pay && p.id === pay.toPort);
    port(bx + bw - 12, y, 112, 22, p.label, used, p.conf, p.id);
  });
  if (ub) {
    box(W - 190, by + 70, 170, 44, 'KDE UBEC', '5/6/8/12 V · 10 A', 'ubec');
    path(`M${W - 105} ${by + 114} L${W - 105} ${busY}`, 'power', 'Battery bus → UBEC input (16 AWG)', 'ubec'); drop(W - 105);
    const ax = pos.AUX; if (ubo && ax) { const ay = ax.y + ax.h / 2, xr = ax.x + ax.w; path(`M${W - 190} ${by + 92} L${xr + 24} ${by + 92} L${xr + 24} ${ay} L${xr} ${ay}`, 'power', `UBEC → ${ubo.to}`, 'ubec'); }
  }

  // bottom: MAIN outputs, ESCs, motors
  const n = a.rotors.length, sp = Math.min(130, (W - 80) / n), x0 = (W - sp * n) / 2;
  const mw = (bw - 20) / Math.max(n, 4);
  drop(x0 + sp / 2 + 12); drop(x0 + sp * (n - 1) + sp / 2 + 12);
  out.push(`<path class="wd-l bus" d="M${busL} ${busY} L${busR} ${busY}" stroke="${COL.power}"><title>Battery bus (${esc(plan.currents.battGauge)})</title></path>`);
  a.rotors.forEach((q, i) => {
    const mx = bx + 10 + i * mw + (bw - 20 - mw * n) / 2, ex = x0 + i * sp + sp / 2;
    port(mx + 2, by + bh - 12, mw - 4, 22, `M${q.n}`, true, 'H');
    path(`M${mx + mw / 2} ${by + bh + 10} C${mx + mw / 2} ${by + bh + 50}, ${ex - 12} ${busY - 40}, ${ex - 12} ${busY + 18}`, 'signal', `MAIN ${q.n} → ESC ${q.n} signal`, 'esc');
    path(`M${ex + 12} ${busY} L${ex + 12} ${busY + 18}`, 'power', `ESC ${q.n} power`, 'esc');
    box(ex - 46, busY + 18, 92, 34, `ESC ${q.n}`, null, 'esc');
    for (const k of [-8, 0, 8]) out.push(`<path class="wd-l thin" d="M${ex + k} ${busY + 52} L${ex + k} ${busY + 86}" stroke="${COL.phase}"/>`);
    const cw = q.spin === 'CW';
    out.push(`<g class="wd-mot ${cw ? 'cw' : 'ccw'}" data-slot="motor" transform="translate(${ex},${busY + 116})"><circle r="29"/><text y="-4" class="t">M${q.n}</text><text y="12" class="s">${cw ? 'CW' : 'CCW'}</text><text y="44" class="s2">${Math.round(q.angleDeg)}°${q.lower ? ' lower' : ''}</text></g>`);
  });

  // legend
  const lg = [['power', 'Power'], ['signal', 'PWM / SBUS'], ['can', 'CAN (DroneCAN)'], ['serial', 'Serial (MAVLink)'], ['phase', 'Motor phases']];
  out.push(`<g class="wd-legend" transform="translate(12,16)">${lg.map(([k, t], i) => `<g transform="translate(${i * 140},0)"><line x1="0" y1="0" x2="20" y2="0" stroke="${COL[k]}" stroke-width="3" ${k === 'can' || k === 'serial' ? 'stroke-dasharray="5 3"' : ''}/><text x="26" y="4">${t}</text></g>`).join('')}<g transform="translate(705,0)"><rect x="0" y="-7" width="14" height="14" rx="3" class="unvkey"/><text x="20" y="4">not in manual: verify</text></g></g>`);
  return `<svg class="wdiag" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${out.join('')}</svg>`;
}

function bindHover(root, ctx) {
  root.querySelectorAll('[data-slot]').forEach((el) => {
    const s = el.dataset.slot; if (!s) return;
    el.addEventListener('mouseenter', () => { ctx.highlight([s]); root.querySelectorAll(`[data-slot="${s}"]`).forEach((x) => x.classList.add('hot')); });
    el.addEventListener('mouseleave', () => { ctx.highlight(ctx.state.mode === 'learn' ? ctx.lessonSlots() : ctx.state.mode === 'assemble' ? ctx.assembleSlots() : null); root.querySelectorAll('.hot').forEach((x) => x.classList.remove('hot')); });
  });
}

const badge = (c, src) => `<a class="cb c${c}" ${src ? `href="${esc(src)}" target="_blank" rel="noopener"` : ''} title="${CONF[c]}">${c}</a>`;

export function renderWiringPreview(ctx, el) {
  const a = ctx.analysis, plan = wiringPlan(a);
  el.innerHTML = `<div class="wprev">${wiringDiagram(plan, a)}<button class="primary wopen">Open wiring sheet</button></div>`;
  el.querySelector('.wopen').onclick = () => openWiringSheet(ctx);
  el.querySelector('svg').addEventListener('click', () => openWiringSheet(ctx));
  bindHover(el, ctx);
}

export function openWiringSheet(ctx) {
  const a = ctx.analysis, plan = wiringPlan(a);
  let ov = document.querySelector('#wiring');
  if (!ov) { ov = h('div', { id: 'wiring' }); document.body.append(ov); }
  ov.classList.remove('hidden');
  const rows = plan.links.filter((l) => !/^(escP|ph|sig)\d+$/.test(l.id) || /^(escP|ph|sig)1$/.test(l.id)).map((l) => {
    const multi = /^(escP|ph|sig)1$/.test(l.id) && a.rotors.length > 1, nn = (s) => (multi ? s.replace(/\b1\b/, 'n').replace(/ \((CW|CCW)\)/, '') : s);
    return `<tr data-slot="${l.slot}" class="k-${l.kind}"><td><i style="background:${COL[l.kind]}"></i>${esc(nn(l.from))}${multi ? ` <em>× ${a.rotors.length}</em>` : ''}</td><td>${esc(nn(l.to))}</td><td>${esc(l.conn)}</td><td>${esc(l.wire)}</td><td class="nt">${esc(multi ? ({ sig: 'In this plan MAIN n drives motor n: see Motor outputs below for positions and spin.', ph: 'Swap any two of the three phase wires to reverse spin. Spin per the Motor outputs table.' }[l.id.replace(/\d+$/, '')] || l.detail) : l.detail)}</td><td>${badge(l.conf, l.src)}</td></tr>`;
  });
  const sigRows = plan.links.filter((l) => /^sig\d/.test(l.id));
  const motorTable = `<table class="wt mt"><tr><th>Output</th><th>Motor</th><th>Position</th><th>Spin</th><th>SERVOn_FUNCTION</th></tr>${sigRows.map((l) => `<tr data-slot="motor"><td>MAIN ${l.motor.n}</td><td>Motor ${l.motor.n}</td><td>${Math.round(l.motor.angleDeg)}° from nose${l.motor.lower ? ', lower' : (a.r.layout.frameClass === 4 ? ', upper' : '')}</td><td class="${l.motor.spin === 'CW' ? 'cw' : 'ccw'}">${l.motor.spin === 'CW' ? '↻ CW' : 'CCW'}</td><td>${32 + l.motor.n}</td></tr>`).join('')}</table>`;
  const portTable = `<table class="wt"><tr><th>Port</th><th>Connector</th><th>Pins</th><th>Used by</th><th>Source</th></tr>${plan.carrier.ports.map((p) => { const u = plan.links.filter((l) => l.toPort === p.id).map((l) => l.from).join(', '); return `<tr><td><b>${esc(p.label)}</b>${p.ref && p.ref !== p.label && p.ref !== '?' ? ` <em>${esc(p.ref)}</em>` : ''}</td><td>${esc(p.conn)}</td><td class="mono">${esc(p.pins)}</td><td>${u ? esc(u) : '<span class="dim">free</span>'}${p.note ? `<div class="nt">${esc(p.note)}</div>` : ''}</td><td>${badge(p.conf, plan.carrier.src)}</td></tr>`; }).join('')}</table>`;
  const lv = { pass: '✓', warn: '!', fail: '✗', info: 'i' };
  const checks = plan.checks.map((c) => `<div class="wc ${c.level}"><span>${lv[c.level]}</span><div><b>${esc(c.title)}</b> <code>${esc(c.value)}</code><div class="nt">${esc(c.detail)}</div></div></div>`).join('');
  const params = plan.params.map(([k, v, why, conf]) => `${k.padEnd(18)} ${v}`.padEnd(30) + `# ${why}${conf !== 'H' ? ` [${conf}]` : ''}`).join('\n');
  const gauges = WIRE_AMPS.map(([g, A]) => `<span>${g} AWG <b>${A} A</b></span>`).join('');
  ov.innerHTML = `<div class="ws">
  <div class="ws-head"><div><div class="wl-kicker">Wiring sheet</div><h2>${esc(a.build.name || 'Build')}</h2><div class="dim">${esc(plan.carrier.name)} · ${a.rotors.length} motors · ${a.r.layout.name} · ${a.r.pack.S}S${a.r.pack.P > 1 ? ` × ${a.r.pack.P} packs` : ''}</div></div>
    <div class="ws-act">${ctx.state.mode === 'assemble' ? '' : '<button id="wsGuide" class="primary">Step-by-step build guide</button>'}<button id="wsParams">.param</button><button id="wsPrint">Print</button><button class="x" id="wsClose" title="Close (Esc)">✕</button></div></div>
  <p class="ws-note">${esc(plan.carrier.note)} Schematic only. Check the connector orientation and pin numbering on your board revision. MAIN identifies an output and motor numbers identify positions. Verify assignments with propellers removed. Confidence: ${badge('H')} manufacturer doc · ${badge('M')} derived: check your part · ${badge('L')} not documented: verify before wiring.</p>
  <button class="ws-zoom" aria-pressed="false">Enlarge diagram</button>
  <div class="ws-diag" tabindex="0" aria-label="Wiring diagram">${wiringDiagram(plan, a)}</div>
  <h3>Connections</h3>
  <table class="wt conn"><tr><th>From</th><th>To</th><th>Connector</th><th>Wire</th><th>Notes</th><th></th></tr>${rows.join('')}</table>
  <div class="ws-cols">
    <div><h3>Motor outputs</h3>${motorTable}
      <h3>Order of work</h3><ol class="ws-steps">${plan.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p class="dim">The Build tab walks through each of these, step by step, with the parts lit up in 3D.</p>
      <h3>Why it's wired this way</h3><ul class="ws-why">
        <li><b>CAN</b> is a shared, error-checked bus: two data wires carry messages. Check power and termination for each bus.</li>
        <li><b>Serial (MAVLink)</b> is point-to-point: one radio per TELEM port. TELEM1 has flow control, ideal for the telemetry radio.</li>
        <li><b>SBUS</b> sends every RC channel on one wire; F.Port adds telemetry back to the transmitter.</li>
        <li><b>Power</b> runs on the thickest, shortest path: battery → distribution → ESCs. Signals never carry power here (KDE ESCs have no BEC).</li>
        <li><b>Motor order</b> is fixed by ArduPilot's frame definition: MAIN n drives motor n, whatever its position on the frame.</li>
      </ul></div>
    <div><h3>Wiring checks</h3>${checks}
      <h3>ArduPilot parameters (ports, CAN, outputs, sensing)</h3><pre class="ws-params">${esc(params)}</pre><button id="wsCopy">Copy parameters</button>
      <h3>Wire gauge rule of thumb</h3><div class="ws-gauge">${gauges}</div><div class="nt dim">Silicone wire, short runs in prop-wash. Battery connectors: ${BATT_CONNECTORS.map((c) => `${c.id} ${c.cont} A cont / ${c.burst} A burst`).join(' · ')}.</div></div>
  </div>
  <h3>${esc(plan.carrier.name)}: port reference</h3>${portTable}
</div>`;
  const zoom = ov.querySelector('.ws-zoom');
  zoom.onclick = () => {
    const enlarged = ov.querySelector('.ws-diag').classList.toggle('enlarged');
    zoom.setAttribute('aria-pressed',String(enlarged));
    zoom.textContent = enlarged ? 'Fit diagram · scroll to explore' : 'Enlarge diagram';
  };
  for (const table of ov.querySelectorAll('table')) {
    const wrap = document.createElement('div');
    wrap.className = 'ws-table-wrap';
    table.before(wrap); wrap.append(table);
  }
  ov.onclick = (e) => { if (e.target === ov) closeWiringSheet(ctx); };
  ov.querySelector('#wsClose').onclick = () => closeWiringSheet(ctx);
  ov.querySelector('#wsPrint').onclick = () => { document.body.classList.add('print-wiring'); window.print(); setTimeout(() => document.body.classList.remove('print-wiring'), 500); };
  const wg = ov.querySelector('#wsGuide'); if (wg) wg.onclick = () => { closeWiringSheet(ctx); ctx.goAssemble?.(); };
  ov.querySelector('#wsParams').onclick = () => download(`${a.build.name || 'build'}.param`, arduParams(a));
  ov.querySelector('#wsCopy').onclick = (e) => { navigator.clipboard?.writeText(params); e.target.textContent = 'Copied ✓'; };
  bindHover(ov, ctx);
}

export function closeWiringSheet(ctx) {
  const ov = document.querySelector('#wiring'); if (!ov || ov.classList.contains('hidden')) return false;
  ov.classList.add('hidden'); ctx?.highlight(ctx.state.mode === 'learn' ? ctx.lessonSlots() : ctx.state.mode === 'assemble' ? ctx.assembleSlots() : null); return true;
}
