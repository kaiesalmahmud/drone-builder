// Exercise the actual activity handlers with the bundled Three model and a minimal DOM.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { setTables } from '../js/physics/propulsion.js';
import { newPart } from '../js/geometry/printed.js';
import { PRESETS, defaultBuild } from '../js/data/components.js';
import { fullAnalysis, metricsOf } from '../js/pipeline.js';
import { buildDroneModel } from '../js/geometry/droneModel.js';
import { koreTarget } from '../js/ui/koreMap.js';
import { portCue } from '../js/ui/hardware.js';
import { describeConnection } from '../js/ui/connection.js';
import { designKey, shortages, wiringRounds } from '../js/workshop.js';
import { describePort } from '../js/ui/setup.js';
import { openWorkshop } from '../js/ui/workshop.js';
import { faultBoard } from '../js/ui/faults.js';
import { h } from '../js/ui/panels.js';
import { suggestBuilds, COMPARE_SLOTS } from '../js/learn/engine.js';
import { renderAssemble, currentGuide, asmProgress } from '../js/ui/assemble.js';

setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json',import.meta.url))));
const b = defaultBuild('small'), res = fullAnalysis(b);
const onlyID=defaultBuild('small');
onlyID.avionics.here4=0;
onlyID.avionics.cubeid=1;
const idPlan=fullAnalysis(onlyID).wiring;
assert.equal(idPlan.links.find(l=>l.id==='cubeid').to,'CAN1');
assert.doesNotMatch(idPlan.steps.join(' '),/Here4|CAN2/);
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
  constructor(tag) { this.tag = tag; this.nodeType = 1; this.children = []; this.style = {setProperty:(k,v)=>this.style[k]=v};
    this.classList = {
      add:(...cs)=>this.className=[this.className,...cs].filter(Boolean).join(' '),
      remove:(...cs)=>this.className=(this.className||'').split(' ').filter(c=>!cs.includes(c)).join(' '),
      toggle:(c,on)=>on?this.classList.add(c):this.classList.remove(c)
    }; }
  setAttribute(k,v) { this[k] = String(v); }
  addEventListener(k,v,capture) { if(!capture) this['on'+k] = v; }
  prepend(...children){this.replaceChildren(...children,...this.children);}
  insertBefore(el,before){this.children.splice(this.children.indexOf(before),0,el);el.parent=this;}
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
// Every frame uses the same mounts for the workbench and mass calculations.
for (const key of [...Object.keys(PRESETS),'custom']) {
  const design=defaultBuild(key==='custom'?'small':key);
  assert.equal(design.pdb,'kore');
  if(key==='custom') design.frameId='custom';
  design.payload.mass_g=300;
  const {a,wiring}=fullAnalysis(design);
  const drone=buildDroneModel(a);
  // The battery deck doubles as the upper frame plate. No intermediate shelf.
  const plates=drone.parts.filter(p=>p.geometry?.type==='ExtrudeGeometry').sort((p,q)=>p.position.y-q.position.y);
  assert.equal(plates.length,2,key);
  const [base,lid]=plates;
  const floor=base.position.y+a.r.frame.plateThk/1000;
  for(const link of wiring.links){
    const d=describeConnection(link,wiring);
    assert.match(d.question,/\?$/);
    const location=koreTarget(link);
    if(link.kind==='phase' || link.kind==='none' || link.id==='ubecout')assert.ok(!location.key);
    else assert.ok(location.key,link.id+' missing on Kore');
    if(link.id==='ubecout') assert.equal(d.right.name,'Payload');
    const reverse=link.id.startsWith('sig');
    assert.equal(d.left.terminal,reverse?link.to:link.from);
    if(link.kind==='none'){assert.equal(d.right,null);continue;}
    assert.equal(d.right.terminal,reverse?link.from:link.to);
    if(link.kind==='can'||link.kind==='serial')assert.equal(d.arrow,'↔');
    if(reverse)assert.equal(d.channel,'PWM');
    assert.ok(d.description && d.title && d.channel);
  }
  assert.equal(base.position.y,a.r.mounts.base);
  assert.ok(Math.abs(lid.position.y+a.r.frame.plateThk/1000-a.r.mounts.deck)<1e-8);
  for(const part of [...drone.escs,drone.anchorObjs.cube.parent,drone.anchorObjs.pdb.parent]){
    const box=new Box3().setFromObject(part);
    assert.ok(box.min.y>=floor-1e-6 && box.max.y<=lid.position.y, key+' electronics must fit between plates');
  }
  const battery=a.items.find(i=>i.group==='battery');
  const load=a.items.find(i=>i.group==='payload');
  assert.ok(battery.pos[1]-a.r.batteryBox[1]/2>=a.r.mounts.deck,key);
  assert.ok(load.pos[1]<0 && load.pos[1]>drone.footY,key);
  assert.equal(drone.anchors.battery[1],battery.pos[1]);
  assert.deepEqual(drone.anchors.payload,load.pos);
  assert.equal(new Set(drone.escs.map(e=>e.position.toArray().join())).size,a.rotors.length,key);
  for(const [i,e] of drone.escs.entries()){
    assert.deepEqual(e.position.toArray(),a.items.find(v=>v.name==='ESC '+a.rotors[i].n).pos);
    assert.ok(Math.hypot(e.position.x,e.position.z)<a.r.frame.hubDia/2000);
  }
  drone.setExplode(.6);
  const height=slot=>drone.anchorObjs[slot].getWorldPosition(new Vector3()).y;
  assert.ok(height('battery')>height('cube') && height('payload')<load.pos[1]);
}
const printedBuild=defaultBuild('hex');
printedBuild.printed=['batteryTray','payloadPlate'].map(k=>newPart(k));
const printedStack=fullAnalysis(printedBuild);
assert.ok(printedStack.printed.meshes[0].position.y>0);
assert.ok(printedStack.printed.meshes[1].position.y<0);

const model = buildDroneModel(res.a,res.printed.meshes);
const marker = () => model.anchorObjs.prop.getWorldPosition(new Vector3());
const startPosition = marker();
model.rotors[0].mesh.rotation.y += 1.7;
assert.ok(marker().distanceTo(startPosition)<1e-8);
model.setExplode(0.8);
assert.ok(marker().distanceTo(startPosition)>0.05);
model.setExplode(0);
for (const key of ['small','octo','hex','heavy','quad','heavyBad']) {
  const build=defaultBuild(key), {links}=fullAnalysis(build).wiring;
  const signals=links.filter(l=>l.motor);
  assert.deepEqual(wiringRounds(links).filter(r=>r.link.motor).map(r=>r.link.to),signals.map(l=>l.to));
  const corners=['Upper right','Lower left','Upper left','Lower right','Upper left','Upper right','Lower right','Lower left'];
  for(const l of signals){
    const n=Number(l.toPort.slice(4));
    assert.equal(koreTarget(l).corner.name,corners[n-1],l.to);
    assert.ok(koreTarget(l).action.includes(corners[n-1]),l.to);
    assert.equal(koreTarget(l).output,n);
    assert.equal(koreTarget(l).hint.includes('Top row'),n<=4);
  }
  const pane=h('div'), cells=build.battery.cells;
  const receiver=links.find(l=>l.id==='rx');
  if(receiver && build.pdb==='kore')assert.match(receiver.to,/PPM/);
  if(build.avionics.here4)assert.match(links.find(l=>l.id==='here4').detail,/no built-in safety switch/);
  for(const {link,choices} of wiringRounds(links)){
    assert.equal(new Set(choices).size,choices.length);
    for(const label of choices)assert.ok(describePort(label),label);
    if(link.id==='here4')assert.ok(choices.includes('CAN2'));
  }
  const button=(text,onclick,cls)=>h('button',{class:cls,onclick},text);
  const press=text=>{
    const el=pane.all().find(e=>e.tag==='button' && e.textContent===text);
    assert.ok(el,key+' missing '+text);
    el.onclick({currentTarget:el});
  };
  faultBoard({links,cells,pane,button,highlight(){},say(){},back(){},reward(){}});
  press('Voltage');
  press(cells+'S');
  press('Run test');
  assert.match(pane.textContent,/Matches this design/);
  for (const link of links) {
    for (const port of [link.from,link.to]) assert.ok(describePort(port),port);
  }
}
const stage = { renderer:{domElement:canvas}, container:home, camera:new PerspectiveCamera(), controls:{target:new Vector3()}, setBottomInset(){}, resize(){}, frameObject(){}, invalidate(){} };
let trial;
const ctx = { previewModel:r=>{ trial = buildDroneModel(r.a,r.printed.meshes); return ()=>{ trial = null; }; }, stage, getModel:()=>model, state:{build:b, explode:0,toggles:{}}, metrics:metricsOf(res), analysis:res.a, checks:res.checks, printed:res.printed, highlight(){},rerenderLeft(){} };
const click = label => {
  const el = body.all().find(e=>e.tag === 'button' && (e.textContent === label || e['data-choice'] === label));
  assert.ok(el,'Missing button '+label);
  assert.ok(!el.disabled,'Disabled button '+label);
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
for(const pdb of ['kore','pm07']){
  const plan=fullAnalysis({...defaultBuild('small'),pdb}).wiring;
  const cue=t=>portCue(t,plan.carrier);
  assert.equal(cue('CAN1').pins,4);
  assert.equal(cue('GPS1').pins,8);
  assert.equal(cue('TELEM2').pins,6);
  assert.equal(cue('MAIN 1').shape,'servo');
  assert.equal(cue(plan.links.find(l=>l.id==='batt').to).shape,pdb==='kore'?'pads':'xt');
  assert.equal(plan.links.some(l=>l.id==='pm07fmu'),pdb==='pm07');
  for(const {choices} of wiringRounds(plan.links)){
    for(const label of choices)assert.ok(cue(label)?.type && cue(label)?.role,label);
  }
}
const rounds = wiringRounds(res.wiring.links);
for(const [index,{link,choices}] of rounds.entries()) {
  assert.ok(choices.includes(link.to));
  if (!index) {
    click('Diagram');
    click(choices.find(t=>t!==link.to));
    assert.match(body.textContent,/No connection/);
    click('Show on board');
    assert.ok(body.all().some(e=>e['aria-current']==='step'));
    click('Diagram');
    click(link.to);
    click('Undo');
    click(link.to);
  } else click(link.to);
  assert.match(body.textContent,/Matched/);
  click(index === rounds.length - 1 ? 'Finish wiring ✓' : 'Next connection →');
}
assert.match(body.textContent,/Wiring wizard/);
click('Set up Mission Planner →');
click('Next setup step →');
assert.match(body.textContent,/FRAME_CLASS = [0-9]/);
const param = body.all().find(x=>x['aria-label']==='Explore a parameter');
for (const option of param.children) {
  param.value = option.value; param.onchange();
  assert.doesNotMatch(body.textContent,/undefined/);
}
click('Next setup step →');
for(let i=0;i<5;i++) click('Next pose →');
assert.match(body.textContent,/Upside down/);
click('Next setup step →');
click('Next setup step →');
assert.match(body.textContent,/Handheld transmitter/);
click('Next setup step →');
click('🎮 Virtual radio');
const lab = body.querySelector('.rc-lab');
const field = name => lab.all().find(e=>e['aria-label']===name);
const labClick = name=>{
  const b=lab.all().find(e=>e.tag==='button' && e.textContent===name);
  assert.ok(b && !b.disabled, name); b.onclick();
};
labClick('Calibrate Radio');
assert.ok(lab.querySelector('.rc-go').disabled);
const pads = lab.all().filter(e=>e.className==='rc-pad');
for(const pad of pads) {
  for (const key of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']) {
    pad.onkeydown({key,preventDefault(){}});
    if(pad===pads[1] && key==='ArrowUp')assert.equal(field('Pitch pulse width').textContent,'1000');
    pad.onkeyup({key});
  }
}
labClick('C');labClick('AUX ↓');labClick('Done');labClick('OK');
for(const [i,slot] of [1,4,6].entries()){
  labClick('ABC'[i]);
  const picker=field('Flight mode slot '+slot);
  assert.equal(picker.disabled,false);
  picker.value=['Stabilize','AltHold','Loiter'][i];picker.onchange();
}
labClick('Save modes');labClick('B');labClick('A');labClick('Finish');
assert.match(lab.textContent,/Six channels calibrated/);
labClick('Restart');
const layout=field('Stick layout');
layout.value='1';layout.onchange();labClick('Calibrate Radio');
pads[1].onkeydown({key:'ArrowUp',preventDefault(){}});
assert.equal(field('Throttle pulse width').textContent,'2000');
const dragPad=pads[1];
dragPad.setPointerCapture=()=>{};
dragPad.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
dragPad.onpointerdown({pointerId:1,button:0,clientX:100,clientY:100});
assert.equal(field('Roll pulse width').textContent,'2000');
dragPad.onpointermove({pointerId:1,clientX:0,clientY:75});
assert.equal(field('Roll pulse width').textContent,'1000');
dragPad.onpointerup({pointerId:1});
assert.equal(field('Roll pulse width').textContent,'1500');
assert.equal(field('Throttle pulse width').textContent,'1171');
const bank=lab.querySelector('.rc-bank');
const buttons=bank.children.slice(1);
buttons[0].setPointerCapture=()=>{};
buttons[1].getBoundingClientRect=()=>({left:40,right:80});
bank.onpointerdown({button:0,pointerId:2,target:buttons[0]});
bank.onpointermove({pointerId:2,clientX:100});
assert.equal(field('Mode pulse width').textContent,'2000');
bank.onpointerup();
lab.close();
for(let i=0;i<3;i++) click('Next setup step →');
assert.match(body.textContent,/Review bench checks/);
assert.deepEqual(asmProgress.done,{});
click('Experiment');
const options=COMPARE_SLOTS.motor.options;
let attempted=false;
try {
  COMPARE_SLOTS.motor.options=(...args)=>[{key:'invalid',apply(){attempted=true;throw Error('unavailable model');}},...options(...args)];
  const goal=body.all().find(el=>el.textContent==='Fly longer');
  goal.onclick({currentTarget:goal});
  assert.ok(attempted);
  const {endurance,fails}=ctx.metrics;
  try {
    Object.assign(ctx.metrics,{endurance:Infinity,fails:[]});
    goal.onclick({currentTarget:goal});
    assert.match(body.textContent,/No better single swap/);
    assert.doesNotMatch(goal.className,/\bon\b/);
  } finally { Object.assign(ctx.metrics,{endurance,fails}); }
} finally { COMPARE_SLOTS.motor.options=options; }
const experiment=body.all().find(x=>x['aria-label']==='Choose experiment');
b.battery.mass_g_override=493;
experiment.value='capacity';experiment.onchange();
click('Show me');
assert.match(body.textContent,/estimated weight/);
assert.equal(b.battery.mass_g_override,493);
delete b.battery.mass_g_override;
assert.match(body.textContent,/Estimated hover/);
assert.ok(trial);
click('Discard preview'); assert.equal(trial,null);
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
