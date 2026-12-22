// Publishing hygiene: generated files are current, community JSON is valid, and the issue-form field
// ids the app prefills exist in the templates. Run: node tests/site.test.js
import fs from 'node:fs';
import { PAGES, preloadBlock, headersFile } from '../tools/site.mjs';
import { cleanChallenge } from '../js/data/missions.js';

let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

for (const page of Object.keys(PAGES)) {
  const html = read(page);
  ok(html.includes(preloadBlock(page)), `${page} preloads its start-up modules (else run: node tools/site.mjs)`);
  ok(!/https?:\/\/(?!www\.w3\.org|schema\.org|YOUR-SITE)/.test(html.replace(/<!--[\s\S]*?-->/g, '')), `${page} loads nothing from other sites`);
}
ok(fs.existsSync(new URL('../_headers', import.meta.url)) && read('_headers') === headersFile(), '_headers CSP matches the current importmap (else run: node tools/site.mjs)');

const ch = JSON.parse(read('community/challenges.json')).challenges;
ok(Array.isArray(ch) && ch.length && ch.every((c) => cleanChallenge(c)?.req.length === c.req.length), `community/challenges.json: ${ch.length} valid challenges, no dropped requirements`);
ok(new Set(ch.map((c) => c.month)).size === ch.length, 'one challenge per month');
const refs = JSON.parse(read('js/data/mission_refs.json')).missions;
ok(ch.every((c) => refs[c.id]?.n > 0), 'every challenge has reference designs (else run: node tools/mission_refs.mjs <id>)');
const gal = JSON.parse(read('community/gallery.json'));
ok(Array.isArray(gal.designs) && gal.designs.every((d) => typeof d.b === 'string' && d.b.length < 20000), 'community/gallery.json is well-formed');

// field ids prefilled by issueURL() calls must exist in the issue forms
const forms = { 'gallery.yml': read('.github/ISSUE_TEMPLATE/gallery.yml'), 'wrong-spec.yml': read('.github/ISSUE_TEMPLATE/wrong-spec.yml') };
const code = ['js/ui/gallery.js', 'js/ui/panels.js', 'js/ui/about.js'].map(read).join('\n');
// [form, field id] pairs the code prefills; both the call and the form field must exist
for (const [form, field, call] of [['gallery.yml', 'share-link', /issueURL\('gallery\.yml', \{[^\n]*'share-link':/], ['wrong-spec.yml', 'part', /issueURL\('wrong-spec\.yml', \{[^\n]*\bpart:/]]) {
  ok(call.test(code) && forms[form].includes(`id: ${field}`), `issue form ${form} has the prefilled field “${field}”`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
