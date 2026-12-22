// Runs every test suite, then checks the generated site files. Node only, no dependencies.
//   node tools/test.mjs        (or: npm test)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Some modules import bare names. The browser resolves them with the importmap; Node needs these files.
const linkDir = path.join(root, 'node_modules');
const linkTo = (name, target) => {
  const link = path.join(linkDir, name);
  try { fs.lstatSync(link); return; } catch { /* not there yet */ }
  fs.mkdirSync(path.dirname(link), { recursive: true });
  if (process.platform === 'win32') fs.symlinkSync(path.join(root, target), link, 'junction');
  else fs.symlinkSync(path.relative(path.dirname(link), path.join(root, target)), link, 'dir');
};
linkTo('three', 'vendor/three');
const shim = (name, exports) => {
  const dir = path.join(linkDir, name);
  if (fs.existsSync(path.join(dir, 'package.json'))) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, type: 'module', exports: Object.fromEntries(Object.keys(exports).map((k) => [k, `./${path.basename(exports[k])}`])) }));
  for (const f of Object.values(exports)) fs.copyFileSync(path.join(root, f), path.join(dir, path.basename(f)));
};
shim('preact', { '.': 'vendor/preact/preact.js', './hooks': 'vendor/preact/hooks.js' });
shim('htm', { '.': 'vendor/preact/htm.js' });

const runs = fs.readdirSync(path.join(root, 'tests')).filter((f) => f.endsWith('.test.js')).sort()
  .map((f) => ['tests/' + f]);
runs.push(['tools/site.mjs', '--check']);
const failed = [];
for (const args of runs) {
  console.log(`\n=== ${args.join(' ')}`);
  const r = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) failed.push(args[0]);
}
console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\nAll ${runs.length} passed.`);
process.exit(failed.length ? 1 : 0);
