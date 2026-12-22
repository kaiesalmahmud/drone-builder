// Share-link and build-file sanitiser: round trips, hostile input, optional fields, imported meshes.
// Run: node tests/share.test.js  (prints "FAIL ..." lines on failure, exit code 1)
import { PRESETS, defaultBuild } from '../js/data/components.js';
import { sanitizeBuild, encodeBuild, decodeBuild } from '../js/share.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log(`FAIL ${msg}`); } else console.log(`ok   ${msg}`); };
const same = (a, b) => JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort());
const canon = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v)));

for (const k of Object.keys(PRESETS)) {
  const b = defaultBuild(k);
  ok(JSON.stringify(canon(sanitizeBuild(structuredClone(b)))) === JSON.stringify(canon(b)), `preset ${k} survives the sanitiser unchanged`);
  if (typeof CompressionStream !== 'undefined') {
    const back = await decodeBuild(await encodeBuild(b));
    ok(JSON.stringify(canon(back)) === JSON.stringify(canon(b)), `preset ${k} share-link round trip`);
  }
}

const evil = { ...defaultBuild('quad'), name: '<img src=x onerror=alert(1)>Drone', motorId: 'NOPE', payload: { mass_g: '<b>1</b>', offset: [1, 2, 3, 4], size: [1e99, 2, 3] }, __proto__: { polluted: true } };
const s = sanitizeBuild(evil);
ok(!/[<>]/.test(s.name), 'angle brackets stripped from the name');
ok(s.motorId === defaultBuild('quad').motorId, 'unknown motor id replaced');
ok(typeof s.payload.mass_g === 'number', 'non-numeric payload mass replaced');
ok(s.payload.offset.length === 3 && s.payload.size[0] <= 1e6, 'arrays trimmed and numbers clamped');
ok(!('polluted' in s) || s.polluted === undefined, 'no prototype pollution');

const withOpt = defaultBuild('quad'); withOpt.battery.mass_g_override = 1234; withOpt.env.windDir = 90; withOpt.mission.purpose = 'camera';
const so = sanitizeBuild(structuredClone(withOpt));
ok(so.battery.mass_g_override === 1234, 'measured battery mass kept');
ok(so.env.windDir === 90, 'wind direction kept');
ok(so.mission.purpose === 'camera', 'purpose kept');

const mesh = { ...defaultBuild('quad'), printed: [{ uid: 'a1', template: 'stl', name: 'm.stl', stlPositions: [0, 0, 0, 1, 0, 0, 0, 1, 0], material: 'petg', params: {} }] };
ok(!sanitizeBuild(structuredClone(mesh)).printed[0].stlPositions, 'share links never carry mesh data');
ok(sanitizeBuild(structuredClone(mesh), { keepSTL: true }).printed[0].stlPositions?.length === 9, 'build files keep valid mesh data');
mesh.printed[0].stlPositions = [0, 0, 'x', 1, 0, 0, 0, 1, 0];
ok(!sanitizeBuild(structuredClone(mesh), { keepSTL: true }).printed[0].stlPositions, 'invalid mesh data dropped');

{
  const base = defaultBuild('quad'), raw = JSON.parse(JSON.stringify(base));
  Object.assign(raw, { motorId: 'toString', escId: 'constructor', hexPattern: 'x', bladeScrew: 7 });
  Object.assign(raw.battery, { chem: 'valueOf', cells: 1e9, packs: 0, capacity: -5 }); raw.customFrame.layout = 'nope'; raw.customFrame.wheelbase = 0;
  const c = sanitizeBuild(raw);
  ok(c.motorId === base.motorId && c.escId === base.escId && c.battery.chem === base.battery.chem, 'built-in object names are not accepted as part ids');
  ok(c.hexPattern === base.hexPattern && c.bladeScrew === base.bladeScrew && c.customFrame.layout === base.customFrame.layout, 'unknown list values replaced');
  ok(c.battery.cells === 14 && c.battery.packs === 1 && c.battery.capacity === 100 && c.customFrame.wheelbase === 100, 'battery and frame numbers held to a workable range');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
