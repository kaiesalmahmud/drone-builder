// The "Drone basics" walkthrough teaches with live numbers from the example small quad. These checks keep
// what it says true when parts or physics change.  Run: node tests/basics.test.js
import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild } from '../js/data/components.js';
import { fullAnalysis, metricsOf } from '../js/pipeline.js';
import { GUIDE, GLOSSARY, GLOSS_MATCH, LESSONS } from '../js/learn/content.js';
import { PARTS, BASICS_STEPS } from '../js/learn/basics.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const b0 = defaultBuild('small');
const m0 = metricsOf(fullAnalysis(b0, { discharge: false }));
ok(m0.fails.length === 0, `the demo drone passes every check, so beginners never see a blocking error (fails: ${m0.fails.map((f) => f.id).join(', ') || 'none'})`);
ok(m0.tw > 1.5 && m0.hover > 0.2 && m0.hover < 0.8, `lift step: hover throttle ${(m0.hover * 100).toFixed(0)}% and spare lift ${m0.tw.toFixed(2)}× are in a teachable range`);
ok(m0.tw >= 1.8 && m0.tw <= 2.8, 'the "about twice its weight" claim holds for the demo drone');

// battery step: flight time rises, levels off, and the biggest pack is too heavy to fly
const series = [0.2, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8].map((f) => {
  const b = structuredClone(b0); b.battery.capacity = Math.round((b0.battery.capacity * f) / 500) * 500;
  const m = metricsOf(fullAnalysis(b, { discharge: false })); return { f, e: m.endurance, tw: m.tw };
});
const flyable = series.filter((p) => p.tw >= 1);
ok(flyable.every((p, i) => !i || p.e > flyable[i - 1].e), 'flight time rises with battery size while the drone can still fly');
const gain = (a, b) => series.find((p) => p.f === b).e - series.find((p) => p.f === a).e;
ok(gain(4, 5) < gain(1, 2) / 2, `it levels off: +${gain(1, 2).toFixed(1)} min from 1×→2× but only +${gain(4, 5).toFixed(1)} min from 4×→5×`);
ok(series.at(-1).tw < 1, `the largest pack (8×) is too heavy to take off (T/W ${series.at(-1).tw.toFixed(2)})`);

// parts step: every part has a plain explanation and matches a component-guide entry
ok(BASICS_STEPS === 8, 'the landing page promises 8 steps');
ok(PARTS.every(([k, n, t]) => n && t.length > 30 && GUIDE[k]), 'each part in the parts step has a name, a sentence and a guide entry');
ok(PARTS.every(([, , t]) => !/\b(ESC|PDB|BEC|GNSS|Kv|DC|PWM|CAN|UART)\b/.test(t.replace('called ESCs', ''))), 'part explanations avoid jargon');

// definitions in the course: every pattern has a short definition, and the lessons actually use them
ok(GLOSS_MATCH.every(([k]) => GLOSSARY[k]), 'every term pattern has a glossary definition');
ok(Object.values(GLOSSARY).every(([t, d]) => t && d.length <= 220), 'definitions fit in a tooltip (≤ 220 characters)');
const plain = (html) => html.replace(/<code>.*?<\/code>/g, ' ').replace(/<[^>]+>/g, ' ');
const defined = LESSONS.map((L) => GLOSS_MATCH.filter(([, re]) => re.test(plain(L.body))).length);
ok(defined.every((n) => n >= 1), `every lesson gets at least one definition (per lesson: ${defined.join(', ')})`);

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
