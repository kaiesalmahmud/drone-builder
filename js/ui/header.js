// The site header is the same on both pages. The workbench writes its markup in workbench.html and fills in
// the course progress here; the lessons draw theirs in course/app.js.
import { LESSON_COUNT } from '../config.js';
import { TOOL_FOR } from '../links.js';

export function courseProgress() {
  const el = document.querySelector('.site .prog'); if (!el) return;
  let done = [];
  try { done = JSON.parse(localStorage.getItem('ldb.course.v1'))?.done || []; } catch { /* storage is off */ }
  // count only lessons that exist, like the lessons page does (every lesson has an entry in TOOL_FOR)
  const n = Array.isArray(done) ? Object.keys(TOOL_FOR).filter((id) => done.includes(id)).length : 0, bar = document.createElement('b');
  bar.style.width = `${n / LESSON_COUNT * 100}%`;
  const track = document.createElement('i'); track.append(bar);
  el.replaceChildren(`${n} of ${LESSON_COUNT} lessons`, track);
}

// On a narrow screen the build plan, the glossary and the progress sit behind one button.
export function siteMenu() {
  const btn = () => document.querySelector('.site-menu'), close = () => btn()?.setAttribute('aria-expanded', 'false');
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('.site-menu');
    if (b) b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));
    else if (!e.target.closest?.('.site-side') || e.target.closest('a')) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && btn()?.getAttribute('aria-expanded') === 'true') { close(); btn().focus(); } });
}
