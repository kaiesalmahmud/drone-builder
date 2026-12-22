// Gallery: the example drones, the best reference design for each brief (computed from the parts
// catalog and labelled as such), and moderated community designs from community/gallery.json.
// No accounts, likes or counters; an empty community section says so instead of being padded.
import { h } from './panels.js';
import { PRESETS, defaultBuild } from '../data/components.js';
import { MISSIONS, CHALLENGES, refBuild, monthName, missionStatus, NON_BLOCKING } from '../data/missions.js';
import { fullAnalysis, metricsOf } from '../pipeline.js';
import { loadRefs } from './missions.js';
import { decodeBuild, shareURL } from '../share.js';
import { issueURL } from '../config.js';

let community = null;
const loadCommunity = async () => (community ||= await fetch('community/gallery.json').then((r) => r.json())
  .then((j) => (Array.isArray(j.designs) ? j.designs.filter((d) => d && typeof d.b === 'string').slice(0, 200) : [])).catch(() => []));
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

function stats(b) { try { const r = fullAnalysis(b, { discharge: false }); return { m: metricsOf(r), a: r.a }; } catch { return {}; } }
const NOTE = { pdb: 'needs a bigger power board', xt60: 'needs a bigger battery connector' };
function verdict(m, a, mission) {
  if (mission && missionStatus(mission, m, a).done) {
    const notes = m.fails.filter((c) => NON_BLOCKING.has(c.id)).map((c) => NOTE[c.id] || c.title);
    return h('em', { class: 'ok', title: notes.length ? 'Missions do not count this: a separate part fixes it.' : '' }, `meets its brief${notes.length ? ` · ${notes.join(', ')}` : ''}`);
  }
  return h('em', { class: m.fails.length ? 'bad' : 'ok' }, m.fails.length ? `${m.fails.length} issue${m.fails.length > 1 ? 's' : ''} to learn from` : 'no blocking issues');
}
// Isometric plan thumbnails use the same rotor locations as the simulation.
function silhouette(a){
  const span=Math.max(...a.rotors.map(r=>Math.hypot(r.x,r.z)));
  const motors=a.rotors.map(r=>[120+r.x*74/span,54+r.z*40/span+(r.lower?10:0)]);
  const radius=Math.min(38,a.r.prop.d*.0127*74/span);
  return h('div',{class:'gl-plan','aria-hidden':'true',html:'<svg viewBox="0 0 240 116">'+
    motors.map(([x,y])=>'<path d="M120 54 L'+x+' '+y+'" stroke="#8d9aa6" stroke-width="7"/>').join('')+
    '<rect x="100" y="38" width="40" height="32" fill="#475766" rx="6"/><path d="M120 41l-7 10h14z" fill="#fff"/>'+
    motors.map(([x,y])=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+radius+'" ry="'+radius*.39+'" fill="#1d5fb814" stroke="#1d5fb8"/><circle cx="'+x+'" cy="'+y+'" r="6" fill="#14212e"/>').join('')+'</svg>'});
}
const purpose={
 starter:'The drone from the lessons. A 50 cm kit that is easy to buy, build and repair.',
 small:'Start here · four motors and a compact frame for practicing your first hover.',
 quad:'More room for propellers. Try fixing the adapter before flying.',
 hex:'Six motors spread the load. Explore how motor order affects control.',
 octo:'Eight motors on four arms. Compare the compact layout with a flat six.',
 heavy:'Large propellers and two packs. Investigate the power board limit.',
 heavyBad:'Troubleshooting challenge · find the mismatched motor and propeller.'
};
function card(ctx, close, { title, by, note, tag, build, mission, preset }) {
  const { m, a } = stats(build);
  return h('div', { class: 'gl-card' },
    h('div', { class: 'gl-t' }, h('b', {}, title), tag ? h('span', { class: `gl-tag ${tag.k}` }, tag.l) : null),
    preset && a ? h('button',{class:'gl-preview',onclick:()=>{close();ctx.workshop('Motion','example:'+preset);}},silhouette(a),'Explore in 3D') : null,
    by ? h('div', { class: 'gl-by' }, by) : null,
    note ? h('p', {}, note) : null,
    h('div', { class: 'gl-m' }, m && ctx.state.simple ? `${m.n} motors · ${m.auw.toFixed(1)} kg · about ${m.endurance.toFixed(0)} min hovering` : m ? `${m.auw.toFixed(1)} kg · T/W ${m.tw.toFixed(1)} · ~${m.endurance.toFixed(0)} min · motor-out ${m.survivable}/${m.n}` : 'Could not analyse this design'),
    h('div', { class: 'gl-f' }, m ? verdict(m, a, mission) : h('em'),
      m ? h('button', { class: 'primary', onclick: () => { close(); ctx.openShared(build, title); } }, 'Open') : null));
}

export async function openGallery(ctx) {
  const ov = document.querySelector('#gallery') || document.body.appendChild(h('div', { id: 'gallery', class: 'overlay' }));
  ov.innerHTML = ''; ov.classList.remove('hidden');
  const close = () => ov.classList.add('hidden');
  ov.onclick = (e) => { if (e.target === ov) close(); };
  const sec = (title, sub, ...cards) => h('section', {}, h('h3', {}, title), sub ? h('p', { class: 'gl-sub' }, sub) : null, h('div', { class: 'gl-grid' }, ...cards));
  const presets = Object.entries(PRESETS);
  if (ctx.state.simple) presets.sort(([a],[b]) => Number(b === 'small') - Number(a === 'small'));
  const examples = presets.map(([k, p]) => card(ctx, close, { title: p.name, preset:k, note:purpose[k], tag: { k: 'ex', l: 'Example' }, build: defaultBuild(k) }));
  const refHost = h('div', { class: 'gl-grid' }, h('div', { class: 'gl-wait' }, 'Loading…')), comHost = h('div', { class: 'gl-grid' }, h('div', { class: 'gl-wait' }, 'Loading…'));
  const submit = h('button', { onclick: () => submitDesign(ctx) }, 'Submit your design');
  ov.append(h('div', { class: 'ms-wrap gl-wrap', role: 'dialog', 'aria-label': 'Gallery' },
    h('div', { class: 'ms-head' }, h('div', {}, h('div', { class: 'wl-kicker' }, 'Gallery'), h('h2', {}, 'Designs to open, study and remix'),
      h('p', {}, 'Open any design as a copy: your own build is kept and one click brings it back. Change anything and it is yours.')),
    h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '✕')),
    sec('Example drones', 'Real-world configurations to start from. Most have a problem or two worth finding and fixing.', ...examples),
    h('section', {}, h('h3', {}, 'Reference designs'), h('p', { class: 'gl-sub' }, 'For each mission brief, the longest-flying design the tool found by trying every combination of parts in the catalog. They are computed, not flown.'), refHost),
    h('section', {}, h('div', { class: 'gl-h' }, h('h3', {}, 'Community designs'), issueURL('gallery.yml') ? submit : null), h('p', { class: 'gl-sub' }, 'Designs people sent in, checked by the site owner before they appear here.'), comHost)));
  ov.querySelector('.x')?.focus({ preventScroll: true });

  const refs = (await loadRefs()).missions || {};
  refHost.innerHTML = '';
  for (const m of [...MISSIONS, ...CHALLENGES]) {
    const r = refs[m.id]?.best?.endurance; if (!r) continue;
    const b = refBuild(m, r, defaultBuild('quad')); b.name = `${m.title}: longest-flying reference`;
    refHost.append(card(ctx, close, { title: b.name, note: m.challenge ? `Challenge · ${monthName(m.month)}` : m.brief, tag: { k: 'ref', l: 'Computed' }, build: b, mission: m }));
  }
  const list = await loadCommunity();
  comHost.innerHTML = '';
  for (const d of list) {
    let b; try { b = await decodeBuild(d.b); } catch { continue; }
    const title = str(d.title, 60) || b.name || 'Untitled';
    comHost.append(card(ctx, close, { title, by: [str(d.by, 40) && `by ${str(d.by, 40)}`, str(d.added, 10)].filter(Boolean).join(' · '), note: str(d.note, 200), tag: { k: 'com', l: 'Community' }, build: { ...b, name: title } }));
  }
  if (!comHost.children.length) comHost.append(h('div', { class: 'gl-empty' }, issueURL('gallery.yml') ? 'No community designs yet. Yours could be the first: use “Submit your design” above.' : 'No community designs yet.'));
}
export const closeGallery = () => { const o = document.querySelector('#gallery'); if (!o || o.classList.contains('hidden')) return false; o.classList.add('hidden'); return true; };

async function submitDesign(ctx) {
  let link; try { link = await shareURL(ctx.state.build); } catch (e) { ctx.toast(`Could not create a link: ${e.message}`); return; }
  const url = issueURL('gallery.yml', { title: `Gallery: ${ctx.state.build.name || 'my design'}`, 'share-link': link });
  if (url) window.open(url, '_blank', 'noopener');
}
