// First-time milestones: a short, non-blocking note that says what the user just demonstrated, with a link
// to the lesson behind it. They describe an accomplishment after the fact (informational feedback) and are
// never announced in advance, scored or counted towards anything.
import { h } from './ui/panels.js';

const KEY = 'ldb.milestones.v1';
export const MILESTONES = {
  pass: { icon: '✅', title: 'Clean design', text: 'You fixed every blocking problem: this build passes all design checks.', lesson: 'verify' },
  hover: { icon: '🚁', title: 'First hover', text: 'Your build lifted off and held itself in the air for three seconds.', lesson: 'battery' },
  motorout: { icon: '🛡', title: 'Survived a motor failure', text: 'A motor failed in flight and the drone stayed up. That is redundancy working.', lesson: 'redundancy' },
  mission: { icon: '🏁', title: 'Mission complete', text: '', lesson: null },
  predict: { icon: '🎯', title: 'Called it', text: '', lesson: 'battery' },
  course: { icon: '🎓', title: 'Course complete', text: 'You worked through every lesson, from mission to first flight.', lesson: null },
};
export const achieved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export function milestone(ctx, id, text) {
  const M = MILESTONES[id], got = achieved(); if (!M || got[id]) return false;
  got[id] = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(got)); } catch { /* storage full */ }
  document.querySelector('#milestone')?.remove();
  const el = h('div', { id: 'milestone', class: 'glass', role: 'status' },
    h('span', { class: 'mi-ic' }, M.icon),
    h('div', {}, h('b', {}, M.title), h('div', {}, text || M.text),
      M.lesson ? h('button', { class: 'linkbtn', onclick: () => { el.remove(); ctx.goLessonById(M.lesson); } }, 'Related lesson →') : null),
    h('button', { class: 'x', 'aria-label': 'Dismiss', onclick: () => el.remove() }, '✕'));
  document.querySelector('#viewport').append(el);
  setTimeout(() => el.remove(), 9000);
  return true;
}

// Watches flight state for the in-flight milestones.
export class FlightMilestones {
  constructor() { this.reset(); }
  reset() { this.airT = 0; }
  update(ctx, f, dt) {
    const alt = f.pos[1] + f.footY;
    this.airT = f.armed && !f.crashed && alt > 1 ? this.airT + dt : 0;
    if (this.airT > 3) milestone(ctx, 'hover');
    const tFail = (f.failT || []).filter((t) => t != null);
    if (tFail.length && this.airT > 0 && f.t - Math.min(...tFail) > 5) milestone(ctx, 'motorout');
  }
}

export function milestoneList() {
  const got = achieved(), ids = Object.keys(MILESTONES).filter((k) => got[k]);
  if (!ids.length) return null;
  return h('div', { class: 'ml-list' }, h('h5', {}, 'Your milestones'),
    ...ids.map((k) => h('div', { class: 'ml-item' }, h('span', {}, MILESTONES[k].icon), h('b', {}, MILESTONES[k].title), h('em', {}, new Date(got[k]).toLocaleDateString()))));
}
