// The lessons and the workbench point at each other. Every address on either side has to exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LESSON_NAMES, TOOL_FOR, LESSON_FOR_PART, LESSON_FOR_CHECK, LESSON_FOR_CHART } from '../js/links.js';
import { LESSON_COUNT } from '../js/config.js';
import { GUIDE, LESSONS as TOPICS, GLOSSARY, GLOSS_MATCH } from '../js/learn/content.js';

// The lesson files need a browser, so read their ids and titles from the source.
const lessons = Object.fromEntries(['fly', 'parts', 'choose', 'build', 'connect', 'test', 'field'].flatMap((f) =>
  [...readFileSync(new URL(`../course/lessons/${f}.js`, import.meta.url), 'utf8').matchAll(/\{ id: '([a-z-]+)', title: '([^']+)', Body/g)].map((m) => [m[1], m[2]])));
const source = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');

test('the lesson count in the header is the real one', () => assert.equal(Object.keys(lessons).length, LESSON_COUNT));

test('links from the workbench name real lessons by their titles', () => {
  for (const [id, name] of Object.entries(LESSON_NAMES)) assert.equal(lessons[id], name, id);
  for (const map of [LESSON_FOR_PART, LESSON_FOR_CHECK, LESSON_FOR_CHART]) for (const [k, id] of Object.entries(map)) assert.ok(LESSON_NAMES[id], `${k} → ${id}`);
  for (const slot of Object.keys(LESSON_FOR_PART)) assert.ok(GUIDE[slot], slot);
  const checks = source('physics/checks.js');
  for (const id of Object.keys(LESSON_FOR_CHECK)) assert.ok(checks.includes(`id: '${id}'`), id);
});

test('every lesson leads to a workbench view that exists', () => {
  assert.deepEqual(Object.keys(TOOL_FOR).sort(), Object.keys(lessons).sort());
  const charts = [...source('ui/drawer.js').matchAll(/\{ id: '(\w+)', label/g)].map((m) => m[1]), tabs = [...source('ui/panels.js').matchAll(/\{ id: '(\w+)', label: '[^']+'/g)].map((m) => m[1]);
  const views = { analyze: charts, design: tabs, practice: ['Motion', 'Discover', 'Build', 'Wire', 'Setup', 'Experiment', 'Challenges'], guide: [], fly: [], wiring: [] };
  for (const [id, [to]] of Object.entries(TOOL_FOR)) { const [view, sub] = to.split('/'); assert.ok(views[view] && (!sub || views[view].includes(sub)), `${id} → ${to}`); }
  for (const id of Object.keys(LESSON_FOR_CHART)) assert.ok(charts.includes(id), id);
});

test('glossary: every matched term has a short definition, and every topic uses one', () => {
  for (const [key] of GLOSS_MATCH) assert.ok(GLOSSARY[key], key);
  for (const [term, text] of Object.values(GLOSSARY)) assert.ok(term && text.length <= 220, term);
  const plain = (html) => html.replace(/<code>.*?<\/code>/g, ' ').replace(/<[^>]+>/g, ' ');
  for (const t of TOPICS) assert.ok(GLOSS_MATCH.some(([, re]) => re.test(plain(t.body))), t.id);
});
