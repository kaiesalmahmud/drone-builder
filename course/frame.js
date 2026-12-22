// The page around every lesson: the demonstration on one side, the words and controls on the other.
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { html } from './ui.js';

export const LessonContext = createContext(null);
export const useLesson = () => useContext(LessonContext);

export function Split({ stage, children, flat }) {
  const { lesson, chapter, done, prev, next, number } = useLesson();
  return html`<div class="lesson">
    <section class=${'stage' + (flat ? ' flat' : '')} aria-label="Demonstration">${stage}</section>
    <section class="panel">
      <p class="where">Chapter ${number}: ${chapter.title}</p>
      <h1 tabindex="-1">${lesson.title}</h1>
      ${children}
      ${done && html`<div class="learned"><b>What you learned</b><p>${lesson.learned}</p></div>`}
      ${lesson.real && html`<details class="real"><summary>On a real drone</summary>
        <ul>${lesson.real.map((x) => html`<li>${x}</li>`)}</ul>
        ${lesson.src && html`<p class="src">Read more: ${lesson.src.map(([label, url], i) => html`${i > 0 && ', '}<a href=${url} target="_blank" rel="noopener">${label}</a>`)}</p>`}
      </details>`}
      <nav class="steps" aria-label="Lesson">
        ${prev ? html`<a class="btn" href=${'#/' + prev.id}>Back</a>` : html`<a class="btn" href="#/">Back</a>`}
        <a class=${'btn' + (done ? ' go' : '')} href=${next ? '#/' + next.id : '#/finish'}>${done ? (next ? `Next: ${next.title}` : 'Finish') : 'Skip for now'}</a>
      </nav>
    </section>
  </div>`;
}
