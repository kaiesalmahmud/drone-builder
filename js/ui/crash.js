// Cheap, informative failure: the last seconds of flight are recorded; after a crash a card explains the
// likely cause (from the flight record, the sim's events and the design checks) and offers a slow-motion
// replay, flying again, or going straight back to the build.
import { h } from './panels.js';

const KEEP_S = 8, SLOW = 0.3;

export class CrashRecorder {
  constructor() { this.clear(); }
  clear() { this.buf = []; this.seen = false; this.replay = null; document.querySelector('#crashCard')?.remove(); }
  record(f) {
    this.buf.push({ t: f.t, pos: [...f.pos], att: [...f.att], vel: [...f.vel], rpm: [...f.rpm], sat: !!f.sat, alt: f.pos[1] + f.footY });
    while (this.buf.length && f.t - this.buf[0].t > KEEP_S) this.buf.shift();
  }
  // returns true while a replay is driving the model (the sim stays paused)
  replayStep(f, dt) {
    const R = this.replay; if (!R) return false;
    R.t += dt * SLOW;
    let k = this.buf.findIndex((s) => s.t >= R.t); if (k < 0) k = this.buf.length - 1;
    const s = this.buf[k];
    f.pos = [...s.pos]; f.att = [...s.att]; f.vel = [...s.vel]; f.rpm = [...s.rpm];
    if (R.t >= this.buf[this.buf.length - 1].t + 0.6) { Object.assign(f, R.saved); this.replay = null; R.done(); }
    return true;
  }
  startReplay(f, done) {
    if (this.buf.length < 10) return;
    const tEnd = this.buf[this.buf.length - 1].t;
    this.replay = { t: Math.max(this.buf[0].t, tEnd - 5), saved: { pos: [...f.pos], att: [...f.att], vel: [...f.vel], rpm: [...f.rpm] }, done };
  }
}

// Plain-language causes, most specific first.
export function diagnose(f, a, rec, mode) {
  const out = [], tCrash = f.t;
  const ev = f.events.filter((e) => tCrash - e.t <= 8);
  const why = (ev.findLast?.((e) => e.e.startsWith('CRASH')) || ev.filter((e) => e.e.startsWith('CRASH')).pop())?.e.replace('CRASH: ', '') || 'crash';
  const last = rec.buf[rec.buf.length - 1], before = rec.buf.filter((s) => tCrash - s.t <= 2);
  const vz = Math.min(...rec.buf.filter((s) => tCrash - s.t <= 0.4).map((s) => s.vel[1]), 0);
  const fails = ev.filter((e) => /MOTOR \d+ FAILED/.test(e.e));
  const satFrac = before.length ? before.filter((s) => s.sat).length / before.length : 0;
  const n = a.ctrl.n, surv = a.ctrl.survivable;
  if (fails.length) {
    const dt = (tCrash - fails[0].t).toFixed(1);
    out.push(`${fails.map((e) => e.e.match(/MOTOR \d+/)[0].replace('MOTOR', 'Motor')).join(' and ')} failed ${dt} s before the crash.`);
    out.push(surv < n
      ? `This layout cannot keep full control after losing a motor (motor-out check: ${surv} of ${n} cases survive${a.ctrl.yawOnly ? `, ${a.ctrl.yawOnly} more only by giving up yaw` : ''}). A coaxial X8 survives any single failure; a hexa with the PPNNPN pattern survives 4 of 6.`
      : 'This layout can survive a motor failure, so the crash came from how it was flown afterwards: keep inputs gentle and land soon.');
  }
  if (ev.some((e) => e.e === 'BATTERY LOW')) out.push('The battery reached its cut-off voltage, so the motors could no longer make enough thrust.');
  if (satFrac > 0.3 && !fails.length) out.push(`The motors were at full throttle (thrust limit) for ${Math.round(satFrac * 100)}% of the last 2 s: no power left to catch the drone. This design's thrust-to-weight is ${a.max.tw.toFixed(2)}${a.max.tw < 1.6 ? ', which is low' : ''}.`);
  if (why === 'hard impact') out.push(`It hit the ground at ${Math.abs(vz).toFixed(1)} m/s; more than 3.5 m/s counts as a hard impact. Descend slowly for the last few metres.`);
  if (why === 'tip-over') out.push('It tipped over at touchdown. Landing while drifting sideways or tilted catches a leg: stop, then descend.');
  if (why === 'prop strike') out.push('A propeller touched the ground: the drone was tilted steeply while close to it.');
  if (mode === 'stabilize' && !fails.length) out.push('In Manual you hold the throttle yourself. Beginner mode holds height and position for you.');
  if (!out.length) out.push(`Impact at ${Math.abs(vz).toFixed(1)} m/s from ${Math.max(...rec.buf.map((s) => s.alt)).toFixed(1)} m.`);
  return { why, notes: out, hadReplay: rec.buf.length >= 10, lastAlt: last?.alt };
}

export function showCrashCard(ctx, { why, notes, hadReplay }, { onReplay, onReset, onBuild }) {
  document.querySelector('#crashCard')?.remove();
  const card = h('div', { id: 'crashCard', class: 'pd-card glass', role: 'alertdialog', 'aria-label': 'Crash report' },
    h('div', { class: 'pd-k bad' }, '💥 Crashed'),
    h('h3', {}, why[0].toUpperCase() + why.slice(1)),
    h('div', { class: 'pd-p' }, 'What went wrong:'),
    h('ul', { class: 'cr-notes' }, ...notes.map((t) => h('li', {}, t))),
    h('div', { class: 'pd-row end' },
      hadReplay ? h('button', { onclick: () => { card.remove(); onReplay(); } }, '⏪ Replay in slow motion') : null,
      h('button', { class: 'ghost', onclick: () => { card.remove(); onBuild(); } }, 'Back to the design'),
      h('button', { class: 'primary', onclick: () => { card.remove(); onReset(); } }, 'Fly again (R)')));
  document.querySelector('#viewport').append(card);
}
