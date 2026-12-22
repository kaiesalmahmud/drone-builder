// The site header is the same on both pages. The workbench writes its markup in workbench.html and fills in
// the course progress here; the lessons draw theirs in course/app.js.
import { LESSON_COUNT } from '../config.js';

export function courseProgress() {
  const el = document.querySelector('.site .prog'); if (!el) return;
  let done = [];
  try { done = JSON.parse(localStorage.getItem('ldb.course.v1'))?.done || []; } catch { /* storage is off */ }
  const n = Math.min(LESSON_COUNT, Array.isArray(done) ? done.length : 0), bar = document.createElement('b');
  bar.style.width = `${n / LESSON_COUNT * 100}%`;
  const track = document.createElement('i'); track.append(bar);
  el.replaceChildren(`${n} of ${LESSON_COUNT} lessons`, track);
}
