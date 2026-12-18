import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setTables } from '../js/physics/propulsion.js';
import { defaultBuild } from '../js/data/components.js';
import { fullAnalysis } from '../js/pipeline.js';
import { forceAt, loadJourney, saveJourney, stops, path, resumeStep } from '../js/learn/journey.js';
import { practiceRounds, faults } from '../js/learn/practice.js';

setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json',import.meta.url))));
const {a}=fullAnalysis(defaultBuild('small'));
const steps=new Set(stops.map(s=>s[0]));
assert.equal(steps.size,14);
assert.ok(path.every(id=>steps.has(id)));
assert.equal(resumeStep({current:'lift',done:[]}), 'frame');
assert.equal(resumeStep({current:'wire',done:['frame','install']}),'wire');
assert.equal(resumeStep({current:'repair',done:['frame','install']}),'wire');
assert.equal(resumeStep({current:'fly',done:path}),undefined);
const ratios=Array.from({length:101},(_,i)=>forceAt(a,i).ratio);
assert.ok(ratios.every(Number.isFinite));
assert.ok(ratios.some(r=>Math.abs(r-1)<.05));
assert.equal(faults.length,20);
const rounds=practiceRounds(a);
for(const key of Object.keys(rounds))assert.ok(steps.has(key));
for(const row of [...Object.values(rounds).flat(),...faults]){
  assert.equal(row.length,6);
  assert.ok(row.every(s=>s && !s.includes('undefined')));
  assert.notEqual(row[3],row[4]);
}
let value='invalid';
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:()=>value,setItem:(key,v)=>{value=v;}
}});
const state=loadJourney();
assert.equal(state.current,'lift');
state.current='wire';
state.done=['lift','lift','missing'];
assert.ok(saveJourney(state));
assert.deepEqual(loadJourney().done,['lift']);
assert.equal(loadJourney().current,'wire');
console.log('Journey activities, lift target and saved progress passed');
