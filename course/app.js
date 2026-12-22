// The course page: home, lessons, build plan and glossary behind simple hash addresses.
import { html, render, useState, useEffect, store, useStore, useDesign, Btn, fmt } from './ui.js';
import { siteMenu } from '../js/ui/header.js';
import { loadTables } from './data.js';
import { CHAPTERS, LESSONS } from './chapters.js';
import { LessonContext } from './frame.js';
import { Drone3D } from './view3d.js';
import { Plan } from './plan.js';
import { WORDS } from './words.js';

const route = () => location.hash.replace(/^#\/?/, '');
const next = (done) => LESSONS.find((l) => !done.includes(l.id));

function Top({ at }) {
  const { done } = useStore(), n = LESSONS.filter((l) => done.includes(l.id)).length;
  const link = (to, name, on) => html`<a href=${to} aria-current=${on ? 'page' : null}>${name}</a>`;
  return html`<header class="site"><a class="brand" href="#/"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 8l16 16M24 8L8 24" /><circle cx="7" cy="7" r="5" /><circle cx="25" cy="7" r="5" /><circle cx="7" cy="25" r="5" /><circle cx="25" cy="25" r="5" /></svg><span>Drone Builder</span></a>
    <nav class="site-nav" aria-label="Main">${link('#/', 'Learn', !['plan', 'words'].includes(at))}${link('workbench.html#design', 'Design')}${link('workbench.html#analyze', 'Analyze')}${link('workbench.html#guide', 'Build')}${link('workbench.html#fly', 'Fly')}</nav>
    <button type="button" class="site-menu" aria-expanded="false" aria-controls="siteSide" aria-label="Build plan, glossary and progress"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg></button>
    <div class="site-side" id="siteSide">${link('#/plan', 'My build plan', at === 'plan')}${link('#/words', 'Glossary', at === 'words')}<span class="prog" title="Lessons finished">${n} of ${LESSONS.length} lessons<i><b style=${{ width: n / LESSONS.length * 100 + '%' }}></b></i></span></div></header>`;
}

// An example or a shared link opened in the workbench replaces the drone here too. Say so, and offer the learner's own back.
function Aside() {
  const { build } = useStore(), mine = store.aside(); if (!mine) return null;
  return html`<div class="aside-bar noprint" role="status"><span>You opened <b>${build.name || 'another design'}</b>, so the lessons use it now. Your own drone is kept.</span>
    ${mine.fits ? html`<button type="button" onClick=${store.takeBack}>Back to my drone</button>` : html`<a href="workbench.html#design">Get it back in Design</a>`}<button type="button" onClick=${store.keepThis}>Keep this one</button></div>`;
}

function Home() {
  const { done, last } = useStore(), { build, m } = useDesign(), up = next(done), begun = done.length > 0;
  const resume = LESSONS.find((l) => l.id === last && !done.includes(last)) || up;
  return html`<div class="home">
    <section class="hero"><div class="hero-t"><h1 tabindex="-1">Build a drone. Understand every part of it.</h1>
      <p>Start from zero. Learn why it flies, choose the parts, wire it, test it and take off in a simulator. Then use the same plan to build the real one.</p>
      <div class="row">${resume ? html`<a class="btn go big" href=${'#/' + resume.id}>${begun ? 'Continue: ' + resume.title : 'Start the first lesson'}</a>` : html`<a class="btn go big" href="#/plan">Open your build plan</a>`}</div>
      <p class="soft">${begun ? `${LESSONS.filter((l) => done.includes(l.id)).length} of ${LESSONS.length} lessons finished.` : `${LESSONS.length} short lessons. No account. Nothing to install.`}</p></div>
      <div class="hero-3d"><${Drone3D} build=${build} spin=${0.3} turntable=${true} pad=${0.92} alt="The drone you will design" /><p class="stage-tip">${begun ? 'Your drone' : 'The starter drone'}: ${m.kg.toFixed(1)} kg, about ${fmt.min(m.minutes)} minutes in the air</p></div></section>
    <ol class="route">${CHAPTERS.map((c, i) => {
      const all = c.lessons.every((l) => done.includes(l.id)), here = up && c.lessons.some((l) => l.id === up.id);
      return html`<li key=${c.id} class=${(all ? 'done' : '') + (here ? ' here' : '')}><span class="route-n" aria-hidden="true">${here ? html`<svg viewBox="0 0 32 32"><path d="M8 8l16 16M24 8L8 24" /><circle cx="7" cy="7" r="5" /><circle cx="25" cy="7" r="5" /><circle cx="7" cy="25" r="5" /><circle cx="25" cy="25" r="5" /></svg>` : all ? '✓' : i + 1}</span>
        <div><h2>${c.title}</h2><p>${c.line}</p><ul>${c.lessons.map((l) => html`<li key=${l.id}><a href=${'#/' + l.id} class=${done.includes(l.id) ? 'done' : ''}>${l.title}${done.includes(l.id) && html`<span class="sr">, finished</span>`}</a></li>`)}</ul></div></li>`;
    })}</ol>
    <section class="tools"><h2>One drone, from first idea to first flight</h2><p>The lessons and the tools share your design. Change it in one place and it changes everywhere.</p>
      <ul>${TOOLS.map(([to, name, line]) => html`<li key=${to}><a href=${'workbench.html#' + to}><b>${name}</b><span>${line}</span></a></li>`)}</ul></section>
    <section class="more"><div><h2>Before you buy anything</h2><p>This course teaches with estimates from published test data. Follow the makers’ manuals and your local drone rules when you build.</p>${begun && html`<${Reset} />`}</div></section>
  </div>`;
}
const TOOLS = [['design', 'Design', 'Choose from the full parts catalogue and see each number change.'], ['analyze', 'Analyze', 'Plot thrust, current, efficiency and battery life for your design.'], ['guide', 'Build', 'Follow assembly, wiring and bench tests step by step.'], ['fly', 'Fly', 'Test the design in a flight simulator with live telemetry.']];
function Reset() {
  const [ask, setAsk] = useState(false);
  return ask ? html`<div class="row"><${Btn} onClick=${() => { store.reset(); setAsk(false); }}>Yes, erase my progress and design</${Btn}><${Btn} onClick=${() => setAsk(false)}>Keep it</${Btn}></div>` : html`<${Btn} onClick=${() => setAsk(true)}>Start over</${Btn}>`;
}

const Foot = () => html`<footer class="site-foot"><a href="#/plan">My build plan</a><a href="#/words">Glossary</a><a href="workbench.html#topics">In-depth topics</a><a href="workbench.html#design">Design</a></footer>`;

function Finish() {
  const { done } = useStore(), { build, a, m } = useDesign(), left = LESSONS.filter((l) => !done.includes(l.id));
  return html`<div class="page finish"><div class="finish-3d"><${Drone3D} build=${build} spin=${0.4} turntable=${true} alt="Your drone" /></div>
    <h1 tabindex="-1">${left.length ? 'Nearly there' : 'You know how to build a drone'}</h1>
    ${left.length ? html`<p>You skipped ${left.length === 1 ? 'one lesson' : left.length + ' lessons'}. Come back to ${left.length === 1 ? 'it' : 'them'} any time.</p><ul class="left">${left.map((l) => html`<li><a href=${'#/' + l.id}>${l.title}</a></li>`)}</ul>`
    : html`<p>You designed a ${m.kg.toFixed(1)} kg drone on the ${a.r.frame.name}, wired it, tested it and flew it. The next step is a real one.</p>`}
    <div class="row"><a class="btn go" href="#/plan">Open your build plan</a><a class="btn" href="workbench.html#fly">Fly it in the simulator</a></div></div>`;
}

const Words = () => html`<div class="page words"><h1 tabindex="-1">Glossary</h1><dl>${WORDS.map(([w, d, id]) => html`<div><dt>${w}</dt><dd>${d}${id && html` <a href=${'#/' + id}>See the lesson</a>`}</dd></div>`)}</dl></div>`;

function Lesson({ lesson }) {
  const { done } = useStore(), i = LESSONS.indexOf(lesson), ctx = {
    lesson, chapter: lesson.chapter, number: lesson.number, done: done.includes(lesson.id), prev: LESSONS[i - 1], next: LESSONS[i + 1],
    finish: () => { const d = store.get().done; if (!d.includes(lesson.id)) store.set({ done: [...d, lesson.id] }); },
  };
  useEffect(() => { store.set({ last: lesson.id }); }, [lesson.id]);
  return html`<${LessonContext.Provider} value=${ctx}><${lesson.Body} key=${lesson.id} /></${LessonContext.Provider}>`;
}

function App() {
  const [at, setAt] = useState(route()), [first, setFirst] = useState(true);
  useEffect(() => { const f = () => { if (location.hash === '#main' || leave()) return; setFirst(false); setAt(route()); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const lesson = LESSONS.find((l) => l.id === at), page = lesson ? 'lesson' : Object.hasOwn(PAGES, at) ? at : '';
  useEffect(() => {
    document.title = (lesson ? lesson.title + ' · ' : { plan: 'Your build plan · ', words: 'Glossary · ', finish: 'Finished · ' }[page] || '') + 'Drone Builder';
    if (!first) { scrollTo(0, 0); document.querySelector('main h1')?.focus({ preventScroll: true }); }
  }, [at]);
  const Page = PAGES[page];
  return html`<${Top} at=${page} /><${Aside} /><main id="main" tabindex="-1">${lesson ? html`<${Lesson} key=${lesson.id} lesson=${lesson} />` : html`<${Page} key=${page} />`}</main>${!lesson && html`<${Foot} />`}`;
}
const PAGES = { '': Home, plan: Plan, words: Words, finish: Finish };

// Links from before the course lived here pointed at designs (#b=...) and examples (#quad). Send them to the workbench.
function leave() {
  const h = location.hash.slice(1);
  if (!h || h.startsWith('/') || h === 'main') return false;
  location.replace('workbench.html' + location.hash); return true;
}

if (!leave()) {
  siteMenu();
  const root = document.getElementById('app');
  try {
    loadTables(await (await fetch('js/data/kde_tables.json')).json());
    root.replaceChildren(); render(html`<${App} />`, root);
  } catch (e) {
    console.error(e); root.textContent = 'The course could not load. Check your connection and reload the page.';
  }
}
