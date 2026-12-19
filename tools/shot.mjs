// Headless Chrome check via the DevTools protocol (no npm deps): loads the app, collects console errors,
// optionally runs a JS snippet, and saves a screenshot.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [url, out, script = '', wait = '4000', size = '1680,1000'] = process.argv.slice(2);
const port = 9333 + Math.floor(Math.random() * 500);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ldb-chrome-'));
const chrome = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--window-size=${size}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; for (let i = 0; i < 150; i++) { try { const j = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = j.find((t) => t.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch {} await sleep(200); }
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) logs.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (d.method === 'Runtime.exceptionThrown') logs.push(`EXCEPTION: ${d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text}`);
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push(`LOG: ${d.params.entry.text} ${d.params.entry.url || ''}`); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
const [w, h] = size.split(',').map(Number);
const mobile = ['--journey','--design','--lessons','--lab'].includes(script) && Math.min(w,h)<=500;
await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
if(mobile) await send('Emulation.setTouchEmulationEnabled',{enabled:true});
await send('Page.navigate', { url }); await sleep(+wait);
const checkLayout = ['--layout','--journey','--design','--lessons','--lab'].includes(script);
if (checkLayout) {
  const check = fs.readFileSync(new URL('./check-'+script.slice(2)+'.js',import.meta.url),'utf8');
  const result = await send('Runtime.evaluate',{expression:check,awaitPromise:true,returnByValue:true});
  if (result.result?.result?.value !== 'passed') logs.push('Layout failed: '+(result.result?.exceptionDetails?.exception?.description || JSON.stringify(result)));
} else if (script) { const r = await send('Runtime.evaluate', { expression: script, awaitPromise: true, returnByValue: true }); if (r.result?.result?.value !== undefined) console.log('SCRIPT:', JSON.stringify(r.result.result.value)); if (r.result?.exceptionDetails) logs.push('SCRIPT EXC: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text)); await sleep(1500); }
const shot = await send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(logs.length ? logs.join('\n') : 'no console errors');
ws.close(); chrome.kill('SIGKILL'); try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5 }); } catch {} process.exit(checkLayout && logs.length ? 1 : 0);
