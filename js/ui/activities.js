import { h } from './panels.js';
import { fullAnalysis, metricsOf } from '../pipeline.js';
import { COMPARE_SLOTS, suggestBuilds } from '../learn/engine.js';
import { kitList } from '../assemble.js';
import { shortages, stock, setStock } from '../workshop.js';
import { milestoneList } from '../milestones.js';
import { defaultBuild, PRESETS, MOTORS, ESCS, PROPS, ADAPTERS, FRAMES, PDBS } from '../data/components.js';
import { bomRows } from '../export.js';

const copy = b => ({ ...structuredClone({ ...b, printed: [] }), printed: b.printed });
const money = n => '$'+Math.round(n).toLocaleString();
const option = (label,value) => h('option', { value }, label);
const heading = (step,title) => [h('small', {}, step), h('h1', {}, title)];
const metric = (label,a,b,unit,precision=1) => {
  const max = Math.max(a,b,0.01);
  const row = (x,cls) => h('div', { class: 'ws-bar '+cls },
    h('i', { style: 'width:'+100*x/max+'%' }), h('span', {}, x.toFixed(precision)+unit));
  return h('div', { class: 'ws-row' }, h('strong', {}, label),
    h('span', { class: 'ws-delta' }, (b>a?'+':'')+(b-a).toFixed(precision)+unit),
    row(a,'old'), row(b,'new'));
};

export function experiments({preview,ctx,pane,button,note,close,reward,show,practice}) {
  const base = ctx.state.build, before = ctx.metrics;
  const choices = {
    capacity: ['Battery size','A bigger pack stores more energy but adds weight. Watch for the point where extra capacity stops helping.'],
    motor: ['Motor','Motor speed and torque affect how efficiently the propeller spins. Check that the motor and propeller match.'],
    prop: ['Propeller','Bigger blades move more air but need clearance and can demand more current.'],
    frame: ['Frame and motor count','More arms can spread the load. They also add motors, controllers and weight.'],
    camera: ['Add a camera','A heavier drone needs more lift to stay in the air, so its battery usually drains faster.'],
    balance: ['Move a camera sideways','An off-centre load makes some motors work harder. Compare the busiest motor with the centred case.'],
    sensor: ['Remove GPS','Removing a sensor saves weight but takes away satellite positioning.'],
    altitude: ['Elevation','Air gets thinner at higher elevations. Watch the change in available lift and hover throttle.'],
    wind: ['Change the wind','Hover estimates assume still air. Test steering in the simulator to feel the effect of wind.']
  };
  const experiment = h('select', { 'aria-label':'Choose experiment' },
    ...Object.entries(choices).map(([k,[l]]) => option(l,k)));
  const area = h('div');
  if (practice) experiment.value='camera';
  pane.append(...(practice ? [] : heading('05  /  EXPERIMENT','What changes?')), experiment, area);
  let clearGoal=()=>{};
  if(!practice){
    const goals=h('div',{class:'ws-pills goal-picks'});
    const explanation=note('');
    const priorities=[['Fly longer','endurance',1],['More lift','tw',1],['Less weight','auw',-1]];
    for(const [text,metric,sign] of priorities)goals.append(button(text,e=>{
      for(const b of goals.children)b.classList.toggle('on',b===e.currentTarget);
      const picks=[];
      for(const k of ['capacity','prop','motor','frame']){
        const slot=COMPARE_SLOTS[k];
        for(const v of slot.options(base)){
          if(v.key===slot.current(base))continue;
          try {
            const b=copy(base);v.apply(b);
            if(k==='capacity')b.battery.mass_g_override=null;
            const m=metricsOf(fullAnalysis(b));
            if(!m.fails.length && Number.isFinite(m[metric]))picks.push({m,k,v});
          } catch { continue; }
        }
      }
      picks.sort((a,b)=>sign*(b.m[metric]-a.m[metric]));
      const best=picks[0];
      if(!best||(!before.fails.length && (best.m[metric]-before[metric])*sign<=0)){
        clearGoal();
        setup();
        explanation.textContent='No better single swap passed all checks. Try another goal or change the part below.';
        return;
      }
      experiment.value=best.k;
      explanation.textContent='Best passing swap tested · '+best.v.label;
      setup(best.v.key);
    }));
    pane.insertBefore(h('div',{},h('h3',{},'What matters most?'),goals,explanation),experiment);
    clearGoal=()=>{explanation.textContent='';for(const b of goals.children)b.classList.remove('on');};
  }
  experiment.onchange=()=>{clearGoal();setup();};
  function setup(recommended) {
    preview();
    const k = experiment.value, slot = COMPARE_SLOTS[k];
    const balance = k === 'balance';
    const start = copy(base);
    if (balance) { start.payload.mass_g ||= 500; start.payload.offset[0] = 0; }
    const a = balance ? metricsOf(fullAnalysis(start)) : before;
    const variants = slot ? slot.options(base).filter(o => o.key !== slot.current(base)) :
      k === 'altitude' ? [0,1000,2000,3000].filter(n=>n!==base.env.alt_m).map(n=>({label:n+' m above sea level',apply:b=>{b.env.alt_m=n;}})) :
      k === 'sensor' ? [{ label: base.avionics.here4 ? 'Remove GPS' : 'Add GPS', apply: b => { b.avionics.here4 = +!b.avionics.here4; } }] :
      (k === 'wind' ? [0,3,6,9] : balance ? [50,100,200] : [100,250,500,1000,2000]).map(n => ({
        label: k === 'wind' ? n+' m/s' : balance ? n+' mm right' : '+'+n+' g',
        apply: b => { if (k === 'wind') b.env.wind_ms = n; else if (balance) b.payload.offset[0] = n; else b.payload.mass_g += n; }
      }));
    const results = h('div', { 'aria-live':'polite', class:'ws-result' });
    const select = h('select', { 'aria-label':'Change to', onchange: () => { preview(); results.replaceChildren(); clearGoal(); } }, ...variants.map((v,i) => option(v.label,i)));
    const predict = h('div', { class:'ws-pills' }, ...['Longer','Shorter','About the same','Show me'].map(label => button(label, () => run(label))));
    const from = slot?.options(base).find(o => o.key === slot.current(base))?.label;
    area.replaceChildren(note(practice && !from && !balance ? 'Pick a change to try on the practice drone.' : from ? 'Current choice · '+from+'  →  Try another option below.' : balance ? 'Start with a centred '+start.payload.mass_g+' g payload.' : 'Change one thing on your current drone.'), select,
      note(k === 'wind' ? 'How will the still-air estimate change?' : 'How long will it hover compared with before?'), predict, results);
    if(typeof recommended==='string'||typeof recommended==='number'){
      select.value=variants.findIndex(v=>v.key===recommended);
      run('Show me');
    }
    function run(guess) {
      const b = copy(start);
      let m;
      try {
        variants[select.value].apply(b);
        if (k === 'capacity') b.battery.mass_g_override = null;
        const res = fullAnalysis(b); m = metricsOf(res); preview(res);
      } catch { results.replaceChildren(note('No model for this combination. Try another part.')); return; }
      const air = x => x.tw < 1 || x.hover >= 1 ? 0 : x.endurance;
      const diff = air(m)-air(a);
      const answer = Math.abs(diff)<0.1 ? 'About the same' : diff > 0 ? 'Longer' : 'Shorter';
      const more = (...rows)=>practice?[h('details',{},h('summary',{},'See all estimates and checks'),...rows)]:rows;
      results.replaceChildren(h('h2', {}, (answer === guess ? '✓ You got it! ' : '')+answer+' · '+variants[select.value].label),
        note(choices[k][1]),
        ...(k==='capacity' && start.battery.mass_g_override!=null ? [note('This pack uses estimated weight. Keeping it clears your measured battery weight.')] : []),
        h('small', {}, 'GREY · BEFORE     /     MINT · AFTER'),
        metric('Estimated hover',air(a),air(m),' min'), metric('Weight',a.auw,m.auw,' kg',2),
        ...more(metric('Peak hover throttle',a.hover*100,m.hover*100,'%',0),
        metric('Lift vs weight',a.tw,m.tw,'×',2), metric('Estimated cost',a.cost,m.cost,' USD',0),
        metric('Balance offset',a.cg,m.cg,' mm'),
        ...(k==='frame' ? [h('div',{class:'ws-row'},h('b',{},'What if one motor stops?'),
          note('Full control in the model · '+a.survivable+' of '+a.n+' failures before, '+m.survivable+' of '+m.n+' after.'),
          note('Each test removes a different motor. Extra arms alone cannot guarantee a safe landing.'))] : []),
        ...m.fails.map(c => h('p',{class:'ws-error'},'✕ '+c.title)), ...m.warns.map(c => note('△ '+c.title))),
        ...(practice ? [button('Try another prediction',setup)] : [note('Preview only. Discard to return to your original.'),
        button(k === 'wind' ? 'Apply and fly →' : 'Keep this change', () => close(() => {
          ctx.applyBuild(b, choices[k][0]); ctx.goMode(k === 'wind' ? 'fly' : 'build');
        }), 'primary'), button('Discard preview',()=>experiment.onchange()), button('Explore my parts →', () => show('My parts'))]));
      practice?.(answer);
      if(practice && m.fails.length) results.prepend(note('⚠ This combination failed '+m.fails.length+' design checks.'));
      results.scrollIntoView({block:'start'});
      if (guess === answer) reward('Prediction pro');
    }
  }
  setup();
}

function stockScore(res,copies) {
  const kit = kitList(res.a, res.printed, Object.fromEntries(res.checks.map(c => [c.id,c])));
  const missing = shortages(kit,stock,copies);
  const rows = bomRows(res.a,res.printed);
  let estimate = 0, unknown = 0;
  for (const i of missing) {
    const row = rows.find(r => i.name === r.item || i.name.endsWith(': '+r.item) || i.name.replace('Battery: ','Battery ') === r.item);
    const unit = row?.unit ?? (i.name.startsWith('Battery:') ? res.a.r.pack.Wh * 0.8 / res.a.r.pack.P : null);
    if (unit == null) unknown++; else estimate += unit*i.qty;
  }
  return { estimate, unknown, missing };
}

export function inventory({ctx,pane,guide,button,note,close,alive}) {
  let copies = 1, revision = 0;
  const summary = h('div',{class:'ws-row'}), matches = h('div',{ 'aria-live':'polite' });
  const counts = new Map();
  const items = [...new Map(guide.kit.map(i => [i.key,i])).values()];
  // Reuse kit keys for common accessories, then add the rest of the parts catalog.
  const extra = new Map();
  function add(name) {
    const key = ('Drone parts:'+name).toLowerCase();
    extra.set(key, {key,name});
  }
  for (const id of Object.keys(PRESETS)) {
    const result = fullAnalysis(defaultBuild(id));
    for (const i of kitList(result.a,result.printed)) extra.set(i.key,i);
  }
  for (const f of Object.values(FRAMES)) if (f.id !== 'custom') add('Frame: '+f.name);
  for (const m of Object.values(MOTORS)) add('Motor: '+m.id);
  for (const e of Object.values(ESCS)) add('Speed controller (ESC): '+e.id);
  for (const p of Object.values(PROPS)) add('Propeller blades: '+p.id+' blade set (CW/CCW)');
  for (const a of Object.values(ADAPTERS)) add('Prop adapter: '+a.id);
  for (const p of Object.values(PDBS)) add((p.id === 'kore' ? 'Carrier board: ' : 'Power module: ')+p.name);
  for (const cells of [3,4,6,8,10,12]) for (const capacity of COMPARE_SLOTS.capacity.options())
    add('Battery: '+cells+'S '+capacity.key+' mAh LiPo');
  for (const i of items) extra.delete(i.key);
  for (const i of extra.values()) items.push({...i,group:'Other catalog items',extra:true});
  const list = h('div');
  const search = button('Find builds for my shelf', find, 'primary');
  const owned = h('input',{type:'checkbox',onchange: refresh});
  pane.append(...heading('06  /  MY PARTS','What can I build?'), note('Enter quantities you own. Your shelf is shared across designs on this device.'),
    h('select', { 'aria-label':'Drone quantity', onchange: e => { copies = +e.target.value; refresh(); } }, option('One drone',1),option('Two identical drones · shared tools and ground gear',2)),
    summary, h('label',{},owned,' Only show builds I can make now'),search,matches,list,
    button('Shopping list & hardware guide →', () => close(() => ctx.goAssemble('prep-kit'))));
  for (const group of new Set(items.map(i => i.group))) {
    const section = h('details',{open: group === 'Drone parts'},h('summary',{},group));
    if (group === 'Other catalog items') section.append(h('input',{type:'search',placeholder:'Find a part…','aria-label':'Search other parts', oninput:e=>{
      for (const row of section.querySelectorAll('label')) row.hidden = !row.textContent.toLowerCase().includes(e.target.value.toLowerCase());
    }}));
    for (const i of items.filter(x => x.group === group)) {
      const count = h('small'); counts.set(i,count);
      const input = h('input',{type:'number',min:0,step:1,value:stock[i.key]||0,'aria-label':'Owned '+i.name,
        onchange: () => { setStock(i.key,input.value); input.value = stock[i.key]; refresh(); }});
      section.append(h('label',{class:'ws-stock'},input,h('span',{},i.name,h('br'),count)));
    }
    list.append(section);
  }
  function refresh() {
    revision++; search.disabled = false;
    matches.replaceChildren();
    const missing = shortages(guide.kit,stock,copies);
    summary.textContent = missing.length ? missing.length+' item types missing for this design' : '✓ Required items accounted for';
    for (const [i,el] of counts) {
      const need = missing.find(x => x.key === i.key);
      el.textContent = i.extra ? 'Available for other designs' : i.optional ? 'Optional' : need ? 'Need '+need.qty+' more' : '✓ Enough';
    }
  }
  refresh();
  async function find() {
    const id = ++revision, valid = () => alive() && revision === id;
    search.disabled = true;
    const bar = h('progress',{max:1,value:0});
    matches.replaceChildren(note('Checking catalog designs…'),bar);
    const b = ctx.state.build;
    try {
      const r = await suggestBuilds({ ...b.mission, payload_g:b.payload.mass_g },b,f => {bar.value=f;}, res => stockScore(res,copies));
      if (!valid()) return;
      const current = fullAnalysis(b);
      if (!ctx.metrics.fails.length && current.wiring) r.pool.unshift({b,m:ctx.metrics,stock:stockScore(current,copies)});
      for (const id of Object.keys(PRESETS)) {
        const preset = defaultBuild(id);
        preset.payload = copy(b).payload;
        const res = fullAnalysis(preset), m = metricsOf(res);
        if (!m.fails.length && res.wiring && preset.frameId !== b.frameId)
          r.pool.push({b:preset,m,stock:stockScore(res,copies)});
      }
      const sorted = r.pool.filter(x => !owned.checked || !x.stock.missing.length)
        .sort((a,b) => a.stock.unknown-b.stock.unknown || a.stock.estimate-b.stock.estimate || a.stock.missing.length-b.stock.missing.length || b.m.endurance-a.m.endurance);
      matches.replaceChildren(note(sorted.length ? 'Current design, examples and catalog matches ranked by fewer unpriced items, then estimated purchases. Check your flight goal separately.' : 'No matching design found. Try including missing items.'));
      for (const x of sorted.slice(0,3)) {
        matches.append(h('div',{class:'ws-row'},h('strong',{},x.b === b ? 'Current design' : x.b.frameId+' · '+x.b.motorId),
          note(x.m.endurance.toFixed(1)+' min · '+money(x.stock.estimate)+' in priced purchases · '+x.stock.unknown+' unpriced items'),
          h('details',{},h('summary',{},x.stock.missing.length ? 'What’s missing?' : '✓ On my shelf'),...x.stock.missing.map(i => note(i.qty+' × '+i.name))),
          x.b !== b ? button('Use design', () => close(() => { ctx.applyBuild(x.b,'Shelf match'); ctx.goMode('build'); })) : null));
      }
      matches.scrollIntoView({block:'start'});
    } catch (e) { if (valid()) matches.replaceChildren(note('Search failed. '+e.message)); }
    finally { if (valid()) search.disabled = false; }
  }
}

export function challenges({alive,preview,ctx,pane,button,note,close,progress,reward,show}) {
  pane.append(...heading('07  /  CHALLENGES','Fix this drone'), note('Diagnose a practice quad. Your own design stays unchanged.'));
  const badges = h('div',{class:'ws-awards'});
  const cases = [
    ['Missing controller', b => { b.avionics.cube = 0; }, 'Flight controller', (_,x) => x.avionics.cube ? 'present' : 'missing', 'Restore the controller', 'Add a GPS mast', b => { b.avionics.cube = 1; }, 'The flight controller coordinates the speed controllers. GPS alone cannot balance a drone.'],
    ['Overloaded', b => { b.payload.mass_g = 20000; }, 'Lift vs weight', m => m.tw.toFixed(2)+'×', 'Remove the heavy load', 'Add another camera', b => { b.payload.mass_g = 0; }, 'Less weight leaves more lift for climbing.'],
    ['Out of balance', b => { b.payload.mass_g = 1000; b.payload.offset[0] = 400; }, 'Balance offset', m => m.cg.toFixed(1)+' mm', 'Centre the load', 'Move it farther out', b => { b.payload.offset[0] = 0; }, 'Moving the load inward spreads work more evenly.'],
    ['Crowded blades', b => { b.propId = 'KDE-CF215-DP'; }, 'Failed checks', m => m.fails.length, 'Restore matching blades', 'Use bigger blades', b => { b.propId = defaultBuild('small').propId; }, 'Blades need clearance on the arms and a matching motor.']
  ];
  const awards = ['Drone explorer','Part detective','Apprentice builder','Wiring wizard','Fault detective','Prediction pro',...cases.map(c=>c[0]+' solved')];
  function refreshBadges() {
    badges.replaceChildren(...awards.map(label=>{
      const got = progress.badges.includes(label);
      return h('span',{class:got?'earned':''},h('b',{},got?'★':'☆'),label,got?' · earned':'');
    }));
  }
  refreshBadges();
  cases.forEach(([title,breakIt,label,value,right,wrong,fix,why],i) => {
    const b = defaultBuild('small'); breakIt(b);
    const broken = fullAnalysis(copy(b));
    if (!i) preview(broken);
    let display = broken;
    const m = metricsOf(broken), result = h('div',{role:'status'});
    const actions = [button(right, () => {
      fix(b); const res = fullAnalysis(b); display = res; preview(res); const after = metricsOf(res);
      result.replaceChildren(h('strong',{},label+'   '+value(m,broken.a.build)+' → '+value(after,b)),note(why));
      reward(title+' solved'); refreshBadges(); result.scrollIntoView({block:'nearest'});
    }), button(wrong, () => { result.replaceChildren(note('Try again. '+why)); result.scrollIntoView({block:'nearest'}); })];
    if (i%2 === 0) actions.reverse();
    pane.append(h('details',{open:i===0,ontoggle:e=>{ if(alive() && e.target.open) preview(display); }},h('summary',{},title),note(label+' · '+value(m,broken.a.build)),
      ...m.fails.slice(0,2).map(c=>note(c.title)),...actions,result));
  });
  pane.append(h('h2',{},'Your badges'),badges, milestoneList() || '',
    button('Practice assembly',()=>show('Build')),button('Flight missions',()=>close(()=>ctx.openMissions())),button('Fly my drone →',()=>close(()=>ctx.goMode('fly')),'primary'));
}
