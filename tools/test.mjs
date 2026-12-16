// Runs every test suite, then checks the generated site files. Node only, no dependencies.
//   node tools/test.mjs        (or: npm test)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The geometry modules import 'three'. The browser resolves it with the importmap; Node needs this link.
const link = path.join(root, 'node_modules', 'three');
let linked = false;
try { fs.lstatSync(link); linked = true; } catch {}
if (!linked) {
  fs.mkdirSync(path.dirname(link), { recursive: true });
  if (process.platform === 'win32') fs.symlinkSync(path.join(root, 'vendor', 'three'), link, 'junction');
  else fs.symlinkSync(path.join('..', 'vendor', 'three'), link, 'dir');
}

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
