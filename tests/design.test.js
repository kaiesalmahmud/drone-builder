import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild, ADAPTERS, MOTORS, PROPS } from '../js/data/components.js';
import { targetsFor } from '../js/data/purposes.js';
import { pickerOptions, incompat } from '../js/compat.js';
import { suggestBuilds } from '../js/learn/engine.js';
import { fullAnalysis } from '../js/pipeline.js';

setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json',import.meta.url))));
const base=defaultBuild('small');
for(const [kind,catalog] of [['motor',MOTORS],['prop',PROPS],['adapter',ADAPTERS]]){
  const current=base[kind+'Id'];
  const args=[kind,Object.values(catalog),base,current,x=>x.id,true];
  const simple=pickerOptions(...args,true).opts;
  const advanced=pickerOptions(...args,false).opts;
  assert.ok(simple.some(o=>o.disabled));
  for(const o of simple) assert.equal(o.disabled,o.value!==current && incompat(kind,o.value,base).length>0);
  assert.ok(advanced.every(o=>!o.disabled));
}
const broken=defaultBuild('quad');
assert.equal(pickerOptions('adapter',Object.values(ADAPTERS),broken,broken.adapterId,x=>x.id,false,true).opts.find(x=>x.value===broken.adapterId).disabled,false);

for(const [purpose,maxSize_mm] of [['general',600],['agile',1000],['mapping',1000]]){
  const mission={...base.mission,purpose,maxSize_mm};
  const r=await suggestBuilds(mission,base);
  assert.ok(r.picks.length,purpose+' should have results');
  for(const {c} of r.picks){
    assert.equal(c.b.mission.purpose,purpose);
    const goal=targetsFor(c.b);
    assert.ok(c.m.tw>=goal.tw[0] && c.m.hover*100<=goal.hover[0]);
    const {checks,a}=fullAnalysis(c.b);
    assert.ok(a.r.frame.wheelbase<=maxSize_mm);
    assert.ok(checks.filter(x=>['tw','hover'].includes(x.id)).every(x=>x.level==='pass'));
  }
}
assert.equal(base.mission.purpose,'general');
console.log('Picker compatibility and purpose-specific recommendations passed');
