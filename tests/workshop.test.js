// Exercise the actual activity handlers with the bundled Three model and a minimal DOM.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PerspectiveCamera } from 'three';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild } from '../js/data/components.js';
import { fullAnalysis, metricsOf } from '../js/pipeline.js';
import { buildDroneModel } from '../js/geometry/droneModel.js';
import { designKey, shortages, wiringRounds } from '../js/workshop.js';
import { openWorkshop } from '../js/ui/workshop.js';
import { suggestBuilds } from '../js/learn/engine.js';
import { renderAssemble, currentGuide, asmProgress } from '../js/ui/assemble.js';

setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json',import.meta.url))));
const b = defaultBuild('small'), res = fullAnalysis(b);
const noController = defaultBuild('small'); noController.avionics.cube = 0;
assert.ok(metricsOf(fullAnalysis(noController)).fails.some(c=>c.id==='controller'));
assert.notEqual(designKey(b),designKey({...b, motorId:'other'}));
assert.equal(designKey(b),designKey({...b, mission:{}}));
const kit = [{key:'motor',qty:4},{key:'tool',qty:1,group:'Tools'},{key:'spare',qty:1,optional:true}];
assert.deepEqual(shortages(kit,{motor:5,tool:1},2),[{key:'motor',qty:3}]);
assert.equal(shortages(kit,{motor:4,tool:1}).length,0);

const data = new Map();
globalThis.localStorage = { getItem:k => data.get(k), setItem:(k,v) => data.set(k,v) };
globalThis.matchMedia = () => ({matches:true});
globalThis.requestAnimationFrame = fn => fn(performance.now());
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
class Element {
  constructor(tag) { this.tag = tag; this.nodeType = 1; this.children = []; this.style = {}; this.classList = {add:c=>this.className=c}; }
  setAttribute(k,v) { this[k] = String(v); }
  addEventListener(k,v,capture) { if(!capture) this['on'+k] = v; }
  append(...children) {
    for (const c of children) {
      if (c instanceof Element) {
        c.remove(); c.parent = this;
        if (this.tag === 'select' && !this.children.length) this.value = c.value;
      }
      this.children.push(c);
    }
  }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c=>c!==this); this.parent = null; }
  get childNodes() { return this.children; }
  get isConnected() { return !!this.parent; }
  get textContent() { return this.children.map(c => c.textContent ?? c).join(''); }
  set textContent(t) { this.children = [t]; }
  replaceChildren(...children) { this.children = []; this.append(...children); }
  all() { return [this,...this.children.flatMap(x => x instanceof Element ? x.all() : [])]; }
  querySelector(sel) { return this.all().find(x => x.className === sel.slice(1)); }
  scrollIntoView() {}
  showModal() {}
  close() { this.onclose(); }
  getContext() { return new Proxy({}, {get:()=>()=>({addColorStop(){}})}); }
}
const body = new Element('body'), home = new Element('div'), canvas = new Element('canvas');
globalThis.document = {body,createElement:t=>new Element(t),createTextNode:s=>s,querySelector:s=>body.querySelector(s)};
const model = buildDroneModel(res.a,res.printed.meshes);
const stage = { renderer:{domElement:canvas}, container:home, camera:new PerspectiveCamera(), setBottomInset(){}, resize(){}, frameObject(){}, invalidate(){} };
let trial;
const ctx = { previewModel:r=>{ trial = buildDroneModel(r.a,r.printed.meshes); return ()=>{ trial = null; }; }, stage, getModel:()=>model, state:{build:b, explode:0,toggles:{}}, metrics:metricsOf(res), analysis:res.a, checks:res.checks, printed:res.printed, highlight(){},rerenderLeft(){} };
const click = label => {
  const el = body.all().find(e=>e.tag === 'button' && e.textContent === label);
  assert.ok(el,'Missing button '+label);
  assert.equal(el.disabled,undefined);
  el.onclick();
};
openWorkshop(ctx);
assert.equal(canvas.parent.className,'ws-view');
const chooser = body.all().find(x=>x['aria-label']==='Choose a drone part');
chooser.value = 'frame'; chooser.onchange();
assert.equal(body.querySelector('.ws-focus').textContent, chooser.children.find(x=>x.value==='frame').textContent);
click('Build');
assert.ok(model.parts.every(x=>!x.visible));
for(let i=0; i<64 && body.querySelector('.ws-target'); i++) {
  ctx.workshopFrame();
  body.querySelector('.ws-target').onclick();
}
assert.ok(model.parts.every(x=>x.visible));
assert.match(body.textContent,/Drone assembled/);
click('Wire');
const rounds = wiringRounds(res.wiring.links);
for(const [index,{link,choices}] of rounds.entries()) {
  assert.ok(choices.includes(link.to));
  if (!index) {
    click('◎  '+choices.find(t=>t!==link.to));
    assert.match(body.textContent,/Try again/);
    click('Show me');
  } else click('◎  '+link.to);
  assert.match(body.textContent,/Matched/);
  click(index === rounds.length - 1 ? 'Finish wiring ✓' : 'Next connection →');
}
assert.match(body.textContent,/Wiring wizard/);
click('Experiment'); click('Show me');
assert.match(body.textContent,/Estimated hover/);
assert.ok(trial);
click('Discard preview'); assert.equal(trial,null);
const experiment = body.all().find(x=>x['aria-label']==='Choose experiment');
for (const key of ['motor','prop','frame','camera','balance','wind','sensor']) {
  experiment.value = key; experiment.onchange(); click('Show me');
  assert.match(body.textContent,/Estimated hover/);
}
click('My parts');
assert.match(body.textContent,/item types missing/);
click('Challenges'); click('Restore the controller'); click('Restore matching blades');
assert.match(body.textContent,/Crowded blades solved/);
click('Close ✕');
assert.equal(canvas.parent,home);
assert.deepEqual(asmProgress.done,{});
renderAssemble(ctx).flatMap(x=>x.all()).find(x=>x.className==='as-tick').onclick();
assert.equal(Object.keys(asmProgress.done).length,1);
const old = b.battery.capacity;
b.battery.capacity += 500;
currentGuide(ctx); assert.deepEqual(asmProgress.done,{});
b.battery.capacity = old;
currentGuide(ctx); assert.equal(Object.keys(asmProgress.done).length,1);
const blocked = fullAnalysis(defaultBuild('heavyBad'));
ctx.state.build = blocked.a.build; ctx.analysis = blocked.a; ctx.checks = blocked.checks; ctx.printed = blocked.printed;
assert.ok(currentGuide(ctx).blocked.length);
assert.ok(renderAssemble(ctx).flatMap(x=>x.all()).some(x=>x.className === 'as-tick' && x.disabled !== undefined));
const r = await suggestBuilds({...b.mission,maxSize_mm:1000},b,()=>{},()=>true);
assert.ok(r.pool.length>60);
assert.ok(r.pool.every(c=>!c.m.fails.length));
const cheapest = Math.min(...r.pool.filter(c=>c.m.endurance>=20).map(c=>c.m.cost));
assert.ok(r.picks.some(p=>p.c.m.cost===cheapest));
console.log('Workshop, hardware progress, inventory and recommendation checks passed');
