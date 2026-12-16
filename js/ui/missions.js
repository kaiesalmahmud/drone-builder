// Missions: pick a brief, build towards it with the live mission bar, then submit to see where the design
// sits among the reference designs (one dot per design, so it stays honest when there are only a few).
// Progress is a private record in localStorage: no points, no streaks.
import { h } from './panels.js';
import { MISSIONS, AXES, missionById, missionStatus, beats, currentChallenge, CHALLENGES, monthName, refBuild } from '../data/missions.js';
import { metricsOf } from '../pipeline.js';

const KEY = 'ldb.missions.v1', ACTIVE = 'ldb.activeMission';
let refs = null;
export const loadRefs = async () => (refs ||= await fetch('js/data/mission_refs.json').then((r) => r.json()).catch(() => ({ missions: {} })));
const record = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const saveRecord = (r) => { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* storage full */ } };
export const activeMission = () => missionById(localStorage.getItem(ACTIVE));

// ---------------------------------------------------------------- picker
export function openMissions(ctx) {
  const rec = record();
  const ov = document.querySelector('#missions') || document.body.appendChild(h('div', { id: 'missions', class: 'overlay' }));
  ov.innerHTML = ''; ov.classList.remove('hidden');
  const close = () => ov.classList.add('hidden');
  ov.onclick = (e) => { if (e.target === ov) close(); };
  ov.append(h('div', { class: 'ms-wrap', role: 'dialog', 'aria-label': 'Missions' },
    h('div', { class: 'ms-head' }, h('div', {}, h('div', { class: 'wl-kicker' }, 'Missions'), h('h2', {}, 'Design to a brief'),
      h('p', {}, 'Each mission is a real-world brief. Any design that meets it completes the mission; then you see how yours compares with the reference designs the parts catalog allows, on cost, weight, flight time and power margin.')),
    h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '✕')),
    challengeBlock(ctx, rec, close),
    h('div', { class: 'ms-grid' }, ...MISSIONS.map((m) => {
      const r = rec[m.id];
      return h('div', { class: `ms-card ${r?.done ? 'done' : ''}` },
        h('div', { class: 'ms-top' }, h('span', { class: 'ms-ic' }, m.icon), h('b', {}, m.title), h('span', { class: 'ms-lv', title: `Difficulty ${m.level} of 3` }, '●'.repeat(m.level) + '○'.repeat(3 - m.level))),
        h('p', {}, m.brief),
        h('ul', {}, ...m.req.map(([, , , label]) => h('li', {}, label))),
        r?.done ? h('div', { class: 'ms-best' }, `✓ Completed · best ${AXES.filter((a) => r.best?.[a.k] != null).map((a) => a.fmt(r.best[a.k])).slice(0, 3).join(' · ')}`) : null,
        h('button', { class: 'primary', onclick: () => { close(); startMission(ctx, m.id); } }, r?.done ? 'Improve on it →' : 'Start →'));
    }))));
  ov.querySelector('.ms-card button')?.focus({ preventScroll: true });
  // opened before community/challenges.json arrived: show the challenge once it does
  if (!CHALLENGES.length && ctx.challengesReady && !openMissions.waiting) {
    openMissions.waiting = true;
    ctx.challengesReady.then(() => { openMissions.waiting = false; if (CHALLENGES.length && !ov.classList.contains('hidden') && !ov.querySelector('.ms-challenge')) openMissions(ctx); });
  }
}
// this month's challenge (from community/challenges.json) above the standing missions, with past ones listed
function challengeBlock(ctx, rec, close) {
  const c = currentChallenge(); if (!c) return null;
  const r = rec[c.id], env = c.env?.alt_m || c.env?.temp_C != null ? [c.env.alt_m ? `${c.env.alt_m.toLocaleString()} m altitude` : null, c.env.temp_C != null ? `${c.env.temp_C} °C` : null].filter(Boolean).join(' · ') : '';
  const past = CHALLENGES.filter((x) => x.month < c.month).reverse();
  return h('div', { class: `ms-challenge ${r?.done ? 'done' : ''}` },
    h('div', { class: 'ms-ch-k' }, c.isCurrent ? `Challenge of the month · ${monthName(c.month)}` : `Latest challenge · ${monthName(c.month)}`),
    h('div', { class: 'ms-top' }, h('span', { class: 'ms-ic' }, c.icon), h('b', {}, c.title), h('span', { class: 'ms-lv', title: `Difficulty ${c.level} of 3` }, '●'.repeat(c.level) + '○'.repeat(3 - c.level))),
    h('p', {}, c.brief), env ? h('div', { class: 'ms-env' }, `Conditions: ${env}`) : null,
    h('ul', {}, ...c.req.map(([, , , label]) => h('li', {}, label))),
    r?.done ? h('div', { class: 'ms-best' }, `✓ Completed · best ${AXES.filter((a) => r.best?.[a.k] != null).map((a) => a.fmt(r.best[a.k])).slice(0, 3).join(' · ')}`) : null,
    h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { close(); startMission(ctx, c.id); } }, r?.done ? 'Improve on it →' : 'Take the challenge →'),
      past.length ? h('details', { class: 'ms-past' }, h('summary', {}, `Past challenges (${past.length})`), ...past.map((p) => h('button', { class: 'linkbtn', onclick: () => { close(); startMission(ctx, p.id); } }, `${p.icon} ${p.title} · ${monthName(p.month)}${rec[p.id]?.done ? ' ✓' : ''}`))) : null));
}
export const closeMissions = () => { const o = document.querySelector('#missions'); if (!o || o.classList.contains('hidden')) return false; o.classList.add('hidden'); return true; };

export function startMission(ctx, id) {
  const m = missionById(id); if (!m) return;
  localStorage.setItem(ACTIVE, id);
  const get = (k) => m.req.find((r) => r[0] === k)?.[2];
  ctx.set((B) => {
    B.payload.mass_g = m.payload_g;
    B.mission = { ...(B.mission || {}), purpose: m.purpose, payload_g: m.payload_g, endurance_min: get('endurance') || B.mission?.endurance_min || 20, redundancy: get('motorout') ? 'motorout' : 'any', maxSize_mm: get('size') || 0 };
    if (m.env && Object.keys(m.env).length) B.env = { ...B.env, ...m.env };
  });
  ctx.goMode('build');
  loadRefs();
  ctx.toast(`${m.challenge ? 'Challenge' : 'Mission'}: ${m.title}. Payload and purpose${m.env?.alt_m || m.env?.temp_C != null ? ', altitude and temperature' : ''} are set; the bar on the right tracks the brief.`);
}
export function leaveMission(ctx) { localStorage.removeItem(ACTIVE); closeResults(); renderMissionBar(ctx); }

// ---------------------------------------------------------------- live bar (top of the results panel)
export function renderMissionBar(ctx) {
  const el = document.querySelector('#missionBar'); if (!el) return;
  const m = activeMission(); el.innerHTML = '';
  if (!m || ctx.state.mode === 'fly' || !ctx.analysis) { el.classList.add('hidden'); return; }
  const st = missionStatus(m, ctx.metrics, ctx.analysis);
  el.classList.remove('hidden'); el.classList.toggle('met', st.done);
  el.append(
    h('div', { class: 'mb-top' }, h('span', {}, m.icon, ' ', h('b', {}, m.title)), h('button', { class: 'linkbtn', title: 'Leave this mission', onclick: () => leaveMission(ctx) }, 'Leave')),
    h('ul', { class: 'mb-req' }, ...st.req.map((r) => h('li', { class: r.ok ? 'ok' : 'no', title: r.blocking?.length ? r.blocking.map((c) => c.title).join(', ') : '' },
      h('i', {}, r.ok ? '✓' : '✗'), r.label, r.k === 'checks' && !r.ok ? ` (${r.value})` : r.ok ? '' : ` · now ${fmtReq(r)}`))),
    st.done ? h('button', { class: 'primary wide', onclick: () => submitMission(ctx) }, 'Brief met: submit and compare →') : h('div', { class: 'mb-hint' }, 'Change parts on the left until every line is ticked.'));
}
const fmtReq = (r) => ({ cost: `$${Math.round(r.value)}`, auw: `${r.value.toFixed(2)} kg`, endurance: `${r.value.toFixed(1)} min`, tw: r.value.toFixed(2), hover: `${r.value.toFixed(0)}%`, size: `${r.value} mm`, motorout: 'no' }[r.k] ?? r.value);

// ---------------------------------------------------------------- submit & results
export async function submitMission(ctx) {
  const m = activeMission(); if (!m) return;
  const st = missionStatus(m, ctx.metrics, ctx.analysis); if (!st.done) return;
  const R = (await loadRefs()).missions?.[m.id] || { n: 0 };
  const rec = record(), prev = rec[m.id]?.best || {};
  const first = !rec[m.id]?.done;
  const best = { ...prev };
  for (const ax of AXES) { const v = st.scores[ax.k]; if (best[ax.k] == null || (ax.better === 'low' ? v < best[ax.k] : v > best[ax.k])) best[ax.k] = v; }
  rec[m.id] = { done: true, best, at: Date.now(), tries: (rec[m.id]?.tries || 0) + 1 }; saveRecord(rec);
  if (first) ctx.milestone?.('mission', `Your design met the “${m.title}” brief.`);
  showResults(ctx, m, st, R, prev);
}
function strip(ax, R, you, prev) {
  const vals = R[ax.k] || [], all = [...vals, you, ...(prev != null ? [prev] : [])];
  let lo = Math.min(...all), hi = Math.max(...all); if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const W = 300, X = (v) => 8 + ((v - lo) / (hi - lo)) * (W - 16);
  const dots = vals.map((v, i) => `<circle cx="${X(v).toFixed(1)}" cy="${(22 + ((i * 37) % 9) - 4).toFixed(1)}" r="4" class="ref"/>`).join('');
  const pv = prev != null ? `<circle cx="${X(prev).toFixed(1)}" cy="22" r="6.5" class="prev"><title>Your previous best</title></circle>` : '';
  const better = ax.better === 'low' ? 'left' : 'right';
  return `<svg viewBox="0 0 ${W} 44" class="ms-strip" role="img" aria-label="${ax.label}: you ${ax.fmt(you)} among ${vals.length} reference designs"><line x1="8" x2="${W - 8}" y1="22" y2="22"/>${dots}${pv}<path d="M${X(you).toFixed(1)} 8 l6 -7 h-12 z" class="you"/><line x1="${X(you).toFixed(1)}" x2="${X(you).toFixed(1)}" y1="8" y2="36" class="you"/><text x="${better === 'left' ? 8 : W - 8}" y="43" text-anchor="${better === 'left' ? 'start' : 'end'}">better</text></svg>`;
}
function showResults(ctx, m, st, R, prev) {
  closeResults();
  const rows = AXES.map((ax) => {
    const you = st.scores[ax.k], f = beats(ax, you, R[ax.k]);
    const verdict = R.n ? (f >= 0.999 ? `Best of all ${R.n} reference designs` : f === 0 ? `Behind all ${R.n} reference designs` : `${{ cost: 'Cheaper than', auw: 'Lighter than', endurance: 'Flies longer than', tw: 'More power margin than' }[ax.k]} ${Math.round(f * R.n)} of ${R.n} reference designs`) : 'No reference designs to compare with';
    return h('div', { class: 'ms-row' }, h('div', { class: 'ms-rl' }, h('b', {}, ax.label), h('span', {}, ax.fmt(you))), h('div', { html: strip(ax, R, you, prev?.[ax.k]) }), h('div', { class: 'ms-v' }, verdict));
  });
  const refPick = h('select', {}, ...AXES.filter((ax) => R.best?.[ax.k]).map((ax) => h('option', { value: ax.k }, { cost: 'Cheapest', auw: 'Lightest', endurance: 'Longest flight', tw: 'Most power' }[ax.k])));
  const host = document.querySelector('#right');
  const sheet = h('div', { class: 'sheet ms-results', role: 'dialog', 'aria-label': 'Mission results' },
    h('div', { class: 'sheet-bar' }, h('span', {}, 'Mission results'), h('button', { class: 'x', 'aria-label': 'Close', onclick: closeResults }, '✕')),
    h('div', { class: 'sheet-body' },
      h('div', { class: 'ms-done' }, h('span', {}, m.icon), h('div', {}, h('b', {}, `${m.title}: brief met`), h('p', {}, R.n ? `${R.n} reference designs from the parts catalog also meet this brief (searched ${R.evaluated} combinations). Each dot is one of them; the marker is yours${prev && Object.keys(prev).length ? ', the ring is your previous best' : ''}.` : 'Your design meets the brief.'))),
      ...rows,
      h('p', { class: 'ms-note' }, 'There is no single winner: the cheapest design is rarely the longest-flying. Pick the trade-off the client would want.'),
      R.best && Object.keys(R.best).length ? h('div', { class: 'ms-ref' }, h('span', {}, 'Study a reference design:'), refPick,
        h('button', { onclick: () => loadReference(ctx, m, R.best[refPick.value], refPick.selectedOptions[0].textContent) }, 'Load it')) : null,
      h('div', { class: 'ins-actions' },
        h('button', { class: 'primary', onclick: () => { closeResults(); ctx.goMode('fly'); } }, '✈ Fly it'),
        h('button', { onclick: closeResults }, 'Keep improving'),
        h('button', { class: 'ghost', onclick: () => { closeResults(); openMissions(ctx); } }, 'Other missions'))));
  host.append(sheet);
  if (matchMedia('(max-width: 1279px)').matches) ctx.sheet?.('right');
}
export function closeResults() { document.querySelector('#right .ms-results')?.remove(); }
function loadReference(ctx, m, r, label) {
  const b = refBuild(m, r, ctx.state.build); b.name = `${m.title}: ${label.toLowerCase()} reference`;
  ctx.applyBuild(b, `${label} reference design`);
}
export { metricsOf };
