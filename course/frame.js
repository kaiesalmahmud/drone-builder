// The page around every lesson: the demonstration on one side, the words and controls on the other.
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { html, useDesign } from './ui.js';
import { TOOL_FOR } from '../js/links.js';
import { EQUATIONS } from './equations.js';

export const LessonContext = createContext(null);
export const useLesson = () => useContext(LessonContext);

function Equation({ id, about }) {
  const own = useDesign(), e = EQUATIONS[id], a = about || own.a; if (!e) return null;
  return html`<details class="eq"><summary>The equation</summary>
    <p class="eq-f">${e.f.map((t) => (t.sup ? html`<sup>${t.sup}</sup>` : /^[a-zA-Z]/.test(t) ? html` <var>${t}</var>` : ` ${t}`))}</p>
    ${e.of && html`<p class="eq-n">${e.of(a)}</p>`}<p class="soft">${e.say(a)}</p></details>`;
}
function Tool({ id }) {
  const [to, name, line] = TOOL_FOR[id] || []; if (!to) return null;
  return html`<a class="tool" href=${'workbench.html#' + to}><b>${name}</b><span>${line}</span></a>`;
}

export function Split({ stage, children, flat, about }) {
  const { lesson, chapter, done, prev, next, number } = useLesson();
  return html`<div class="lesson">
    <section class=${'stage' + (flat ? ' flat' : '')} aria-label="Demonstration">${stage}</section>
    <section class="panel">
      <p class="where">Chapter ${number}: ${chapter.title}</p>
      <h1 tabindex="-1">${lesson.title}</h1>
      ${children}
      ${done && html`<div class="learned"><b>What you learned</b><p>${lesson.learned}</p></div>`}
      <${Equation} id=${lesson.id} about=${about} />
      ${lesson.real && html`<details class="real"><summary>On a real drone</summary>
        <ul>${lesson.real.map((x) => html`<li>${x}</li>`)}</ul>
        ${lesson.src && html`<p class="src">Read more: ${lesson.src.map(([label, url], i) => html`${i > 0 && ', '}<a href=${url} target="_blank" rel="noopener">${label}</a>`)}</p>`}
      </details>`}
      <${Tool} id=${lesson.id} />
      <nav class="steps" aria-label="Lesson">
        ${prev ? html`<a class="btn" href=${'#/' + prev.id}>Back</a>` : html`<a class="btn" href="#/">Back</a>`}
        <a class=${'btn' + (done ? ' go' : '')} href=${next ? '#/' + next.id : '#/finish'}>${done ? (next ? `Next: ${next.title}` : 'Finish') : 'Skip for now'}</a>
      </nav>
    </section>
  </div>`;
}
