import { exploreBoard, plug, manual } from './board.js';
import { faultBoard } from './faults.js';
import { motionLab } from './motion.js';
import { showHarness } from '../geometry/harness.js';
import { path, loadJourney, resumeStep } from '../learn/journey.js';
import { startJourney } from './journey.js';
import { defaultBuild } from '../data/components.js';
import { fullAnalysis, metricsOf } from '../pipeline.js';
import { h } from './panels.js';
import { GUIDE } from '../learn/content.js';
import { PARTS } from '../learn/basics.js';
import { currentGuide } from './assemble.js';
import { wiringRounds, readSaved, designKey } from '../workshop.js';
import { experiments, inventory, challenges } from './activities.js';

import { setupPractice, describePort } from './setup.js';

const tabs = ['Discover','Motion', 'Build', 'Wire', 'Setup', 'Experiment', 'My parts', 'Challenges'];
const button = (label, onclick, cls = '') => h('button', { class: cls, onclick }, label);
const note = text => h('p', {}, text);
const facts = {
  frame: ['Centre plates and arms', 'Motors, landing gear and electronics', 'Without a rigid base the motors cannot hold their positions.'],
  motor: ['At the end of an arm', 'Speed controller and propeller', 'A missing motor leaves an uneven lifting force.'],
  esc: ['Around the center board, one per motor', 'Power board, flight controller and motor', 'The motor loses speed control.'],
  pdb: ['Centre stack', 'Battery and speed controllers', 'Motor power has no distribution path.'],
  cube: ['Centre stack', 'Receiver, sensors and speed controllers', 'Nobody coordinates the motors to balance the drone.'],
  battery: ['Strapped above the electronics', 'Power board', 'There is no stored energy for flight.'],
  prop: ['On the motor shaft', 'Motor and adapter', 'A spinning shaft alone produces almost no lift.'],
  rx: ['On the body', 'Flight controller', 'The pilot loses the radio command path.'],
  gpsmast: ['Above the frame', 'Navigation sensor and frame', 'The sensor sits closer to electrical interference.'],
  sik: ['On the frame', 'Flight controller and ground radio', 'The laptop loses this wireless data link.'],
  cubeid: ['On the frame', 'Flight controller data port', 'This module cannot broadcast identification.'],
  ruko: ['On the frame', 'Its own battery and antenna', 'This beacon cannot broadcast identification.'],
  ubec: ['Near the power board', 'Battery supply and compatible accessories', 'Accessories may need another regulated power supply.'],
  rail: ['Under the frame', 'Frame and payload mount', 'The payload needs another secure mount.'],
  payload: ['Below the frame, between the skids', 'Frame or payload rail', 'The drone flies lighter but cannot carry out the same task.'],
  here4: ['Above the frame', 'Flight controller', 'Satellite position is unavailable.'],
};
const alias = s => s === 'gear' ? 'frame' : s;
const name = s => PARTS.find(x => x[0] === s)?.[1] || GUIDE[s]?.name || s;
// Small part silhouettes for the tray and the component cards.
const shapes = {
  motor: '<ellipse cx="40" cy="21" rx="23" ry="9"/><path d="M17 21v18a23 9 0 0 0 46 0V21M40 19V7M24 31v10m8-8v10m16-10v10m8-12v10"/>',
  frame: '<path d="M20 9l40 38M20 47L60 9"/><rect x="30" y="18" width="20" height="20" rx="5"/><circle cx="20" cy="9" r="6"/><circle cx="20" cy="47" r="6"/><circle cx="60" cy="9" r="6"/><circle cx="60" cy="47" r="6"/>',
  prop: '<circle cx="40" cy="28" r="5"/><path d="M35 28Q4 42 4 24Q4 15 35 28M45 28Q76 14 76 32Q76 41 45 28"/>',
  battery: '<rect x="8" y="14" width="58" height="30" rx="4"/><path d="M67 23h5v12h-5M19 22v14m10-14v14m10-14v14m10-14v14"/>',
  esc: '<rect x="19" y="12" width="42" height="32" rx="5"/><path d="M4 20h15M4 36h15M61 18h15M61 28h15M61 38h15M30 19v18m10-18v18m10-18v18"/>',
  board: '<rect x="17" y="6" width="46" height="44" rx="6"/><rect x="31" y="19" width="18" height="18" rx="2"/><path d="M10 15h7m-7 13h7m-7 13h7m46-26h7m-7 13h7m-7 13h7"/>',
};
const glyph = slot => h('span', {class:'ws-glyph', 'aria-hidden':'true',
  html:'<svg viewBox="0 0 80 56" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+(shapes[slot] || shapes.board)+'</svg>'});
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function openWorkshop(ctx, initial = 'Discover', focus = 'motor') {
  if (document.querySelector('.workshop')) return;
  if (ctx.state.mode === 'fly') ctx.goMode('build');
  const guided = initial === 'Journey';
  const original = ctx.getModel(), build = guided && defaultBuild('small');
  const sample = guided && fullAnalysis(build), trial = guided && ctx.previewModel(sample);
  const { stage } = ctx, model = guided ? trial.model : original, canvas = stage.renderer.domElement;
  const home = stage.container, inset = stage.inset, oldClick = stage.clickCb, oldHover = stage.hoverCb;
  const printedOnly = ctx.state.toggles.printedOnly;
  ctx.state.toggles.printedOnly = false;
  const previous = ctx.state.highlight ? [...ctx.state.highlight] : null;
  const key = guided ? 'ldb.firstDrone.bench.v1' : 'ldb.practice.' + designKey(ctx.state.build);
  const practiceCtx = guided && {state:{build},analysis:sample.a,checks:sample.checks,printed:sample.printed,metrics:metricsOf(sample)};
  if (guided) {
    original.group.visible=false;
    stage.pickRoot=model.group;
    model.cg.visible=false;
  }
  const progress = readSaved(key, { seen: [], fitted: 0, wired: 0, badges: [] });
  const save = () => { try {localStorage.setItem(key, JSON.stringify(progress));} catch {} };
  const guide = currentGuide(practiceCtx || ctx), rounds = wiringRounds(guide.plan.links);
  const groups = new Map();
  for (const obj of model.parts) {
    let slot;
    obj.traverse(o => { slot ||= o.userData.info?.slot; });
    slot = alias(slot || 'frame');
    if (!groups.has(slot)) groups.set(slot, []);
    groups.get(slot).push(obj);
  }
  const order = ['frame', 'motor', 'esc', 'pdb', 'cube', 'gpsmast', 'here4', 'rx', 'battery', 'prop'];
  const slots = [...groups.keys()].sort((a,b) => (order.includes(a) ? order.indexOf(a) : 7.5) - (order.includes(b) ? order.indexOf(b) : 7.5));
  const pieces = slots.flatMap(slot => ['motor','esc','prop'].includes(slot)
    ? groups.get(slot).map((obj,i) => ({ slot, objects: [obj], number: i+1 }))
    : [{ slot, objects: groups.get(slot) }]);
  const view = h('div', { class: 'ws-view' }), pane = h('section', { class: 'ws-pane' });
  const nav = h('nav', { 'aria-label': 'Workshop activities' });
  const notice = h('div', { class: 'ws-notice', role: 'status' });
  const controls = h('div', { class: 'ws-controls' });
  let active, selected = alias(focus), split = true, target, place, token = 0, audio;
  const dialog = h('dialog', { class: guided ? 'workshop journey' : 'workshop', 'aria-label': guided ? 'Guided practice' : 'Practice with your design', onkeydown: e => e.stopPropagation() },
    h('header', {}, h('b', {}, guided ? 'Guided practice' : '✦ Practice'), nav, button('Close ✕', () => dialog.close())),
    h('div',{class:'ws-stage'},controls,view,notice), pane);
  document.body.append(dialog);
  dialog.showModal();
  stage.container = view;
  oldHover?.(null);
  stage.hoverCb = null;
  view.append(canvas);
  stage.setBottomInset(0);
  const cameraHome=stage.camera.position.clone().sub(stage.controls.target);
  let demo, removeTrial, route, focusTag, focusAnchor, closeup;
  const frame = () => stage.frameObject(route?.focus || removeTrial?.group || closeup || model.group, route ? 1.04 : closeup ? 1.25 : 0.87);
  const resize = () => { stage.resize(); frame(); };
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  function preview(res) {
    removeTrial?.(); removeTrial = null;
    if (res && ctx.previewModel) removeTrial = ctx.previewModel(res);
    model.group.visible = !removeTrial;
    if (!removeTrial) stage.frameObject(model.group);
    stage.invalidate();
    return removeTrial?.model;
  }
  const reset = () => {
    if (demo) {
      demo.destroy();demo=null;
      stage.camera.position.copy(stage.controls.target).add(cameraHome);
    }
    closeup = null;
    if (removeTrial) preview();
    focusTag?.remove(); focusTag = focusAnchor = null;
    if (route) {
      route.tools.remove(); route.destroy(); route=null;
      stage.camera.position.copy(stage.controls.target).add(cameraHome);
    }
    target?.remove(); target = place = null;
    for (const part of model.parts) part.visible = true;
    if (!guided) ctx.highlight(null);
    model.markers.visible = false;
  };
  const close = fn => {
    dialog.close();
    cleanup();
    fn?.();
  };
  function cleanup() {
    if (!dialog.isConnected) return;
    token++;
    observer.disconnect();
    reset();
    model.markers.visible = true;
    if (guided) {
      localStorage.removeItem('ldb.learning');
      trial();
      original.group.visible=true;
      stage.pickRoot=original.group;
    }
    stage.container = home;
    home.append(canvas);
    stage.clickCb = oldClick; stage.hoverCb = oldHover;
    stage.setBottomInset(inset || 0);
    original.setExplode(ctx.state.explode * Math.max(0.6, ctx.analysis.r.frame.wheelbase / 1000));
    ctx.state.toggles.printedOnly = printedOnly;
    ctx.highlight(previous);
    stage.camera.position.copy(stage.controls.target).add(cameraHome);
    stage.resize(); stage.frameObject(original.group);
    ctx.workshopFrame = null;
    audio?.close();
    dialog.remove();
    ctx.rerenderLeft();
  }
  dialog.onclose = cleanup;
  const say = text => { notice.textContent = text; };
  function reward(label) {
    if (!progress.badges.includes(label)) { progress.badges.push(label); save(); }
    say('★ ' + label);
    if (localStorage.getItem('ldb.practiceSound') === '1' && window.AudioContext) {
      audio ||= new AudioContext();
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = 660; gain.gain.value = 0.04;
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.15);
      osc.connect(gain).connect(audio.destination); osc.start(); osc.stop(audio.currentTime + 0.16);
    }
  }
  const sound = button('Sound', () => {
    localStorage.setItem('ldb.practiceSound', sound.textContent.endsWith('off') ? '1' : '0'); soundLabel();
  });
  const soundLabel = () => { sound.textContent = 'Sound ' + (localStorage.getItem('ldb.practiceSound') === '1' ? 'on' : 'off'); };
  soundLabel();
  controls.append(button('Recenter', resize), sound);
  if (!guided) controls.append(button('Guided practice',()=>close(()=>ctx.workshop('Journey',resumeStep(loadJourney()) || 'frame'))));
  function animateSpread(to) {
    const start = performance.now(), id = token;
    function tick(t) {
      if (id !== token) return;
      const f = reduced() ? 1 : Math.max(0, Math.min(1, (t - start) / 420));
      model.setExplode(to * (1 - (1-f) ** 3)); stage.invalidate();
      if (f < 1) requestAnimationFrame(tick); else resize();
    }
    tick(start);
  }
  function show(tab) {
    if (guided) return resumeJourney();
    const id = ++token;
    active = tab;
    reset(); say('Drag the drone to rotate · pinch or scroll to zoom');
    model.setExplode(0);
    if (tab !== 'Build' || !progress.fitted) resize();
    if (!nav.children.length) nav.append(...tabs.map(t => button(t, () => show(t))));
    for (const item of nav.children) {
      const current = item.textContent === active;
      item.className = current ? 'on' : '';
      item.setAttribute('aria-pressed', String(current));
    }
    nav.querySelector('.on').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    pane.replaceChildren(); pane.scrollTop = 0;
    stage.clickCb = null;
    const api = { preview, ctx, pane, guide, show, close, button, note, progress, reward, say, save, alive: () => token === id };
    if (tab === 'Motion') demo=motionLab({...api,view,frame,topic:initial==='Motion'?focus:null});
    if (tab === 'Discover') discover();
    if (tab === 'Build') assemble();
    if (tab === 'Wire') wire();
    if (tab === 'Setup') { setupPractice(api, focus); focus = null; }
    if (tab === 'Experiment') experiments(api);
    if (tab === 'My parts') inventory(api);
    if (tab === 'Challenges') challenges(api);
    stage.invalidate();
  }
  const next = (text, tab) => button(text + ' →', () => show(tab), 'primary');
  const meter = (n,total) => h('div', { class: 'ws-meter' }, h('progress', { value: n, max: total }), ' '+n+' / '+total);
  function discover() {
    if (!groups.has(selected)) selected = slots[0];
    const card = h('div');
    const chooser = h('select', { 'aria-label': 'Choose a drone part', onchange: () => pick(chooser.value) },
      ...slots.map(k => h('option', { value:k }, name(k))));
    function pick(s, clicked = true) {
      selected = alias(s);
      if (!groups.has(selected)) return;
      chooser.value = selected;
      pane.scrollTop = 0;
      if (clicked && !progress.seen.includes(selected)) {
        progress.seen.push(selected); save();
        if (progress.seen.length === 5) reward('Drone explorer');
      }
      ctx.highlight([selected, ...(selected === 'frame' ? ['gear'] : [])]);
      focusTag?.remove();
      focusTag = h('div',{ class:'ws-focus' },name(selected));
      focusAnchor = model.anchorObjs[selected] || groups.get(selected)[0];
      view.append(focusTag);
      const info = GUIDE[selected], fact = facts[selected];
      const role = PARTS.find(x => x[0] === selected)?.[2] || info?.role || 'This accessory is part of your design.';
      card.replaceChildren(h('h2', {}, glyph(selected), name(selected)), note(role),
        ...(fact ? ['Where it sits', 'Connects to', 'Without it'].map((title,i) => h('div', { class: 'ws-row' }, h('strong', {}, title), note(fact[i]))) : []),
        info ? button('More about this part ↗', () => close(() => ctx.openGuide(selected))) : document.createTextNode(''),
        h('h3', {}, 'Explore five parts'), meter(Math.min(5,progress.seen.length), 5),
        h('div', { class: 'ws-pills' }, ...slots.map(k => button((progress.seen.includes(k) ? '✓ ' : '') + name(k), () => pick(k), k === selected ? 'on' : ''))));
    }
    stage.clickCb = hit => pick(hit.info.slot);
    function findParts(){
      const ask=['motor','battery','prop','frame','cube'].filter(s=>groups.has(s));
      let step=0;
      const question=()=>{
        ctx.highlight(null);
        focusTag?.remove();focusTag=focusAnchor=null;
        if(step===ask.length){
          reward('Part detective');
          pane.replaceChildren(h('h1',{},'✓ You found them all'),next('Start assembling','Build'),button('Back to parts',()=>show('Discover')));
          stage.clickCb=null;return;
        }
        const goal=ask[step];
        const guess=slot=>{
          if(step>=ask.length)return;
          if(alias(slot)!==goal){say('That’s the '+name(alias(slot))+'. Try again.');return;}
          ctx.highlight([goal]);say('✓ '+name(goal));
          pane.replaceChildren(h('h2',{},'✓ '+name(goal)),note(GUIDE[goal]?.role||facts[goal][1]),button('Continue →',()=>{step++;question();},'primary'));
          stage.clickCb=null;
        };
        stage.clickCb=hit=>guess(hit.info.slot);
        say('Tap the part on the drone');
        pane.replaceChildren(meter(step,ask.length),h('h2',{},({motor:'What spins the propellers?',battery:'What stores energy?',prop:'What pushes air downward?',frame:'What holds the parts together?',cube:'What keeps the drone level?'})[goal]),note(facts[goal]?.[0]||GUIDE[goal]?.role),
          button('Show me',()=>{ctx.highlight([goal]);say('Look for the highlighted part');}),
          h('div',{class:'ws-pills'},...ask.map(s=>button(name(s),()=>guess(s)))),button('Exit game',()=>show('Discover')));
        pane.scrollTop=0;
      };
      animateSpread(.68);question();
    }
    pane.append(h('small', {}, '01  /  DISCOVER'), h('h1', {}, 'Meet your drone'),
      note('Tap a part on the drone or choose one here.'), chooser,
      button('Find the part',findParts,'find-part'),
      button(split ? 'Bring parts together' : 'Spread parts apart', () => { split = !split; show(active); }),
      card, next('Start assembling', 'Build'));
    pick(selected, false);
    if (split) animateSpread(0.52);
  }

  // One live target follows the exact model position as the learner orbits.
  ctx.workshopFrame = () => {
    if(demo) {demo.tick(performance.now());return;}
    if (focusTag && focusAnchor && !closeup) {
      const p = focusAnchor.getWorldPosition(focusAnchor.position.clone()).project(stage.camera);
      const x = (1+p.x)*view.clientWidth/2, y = (1-p.y)*view.clientHeight/2;
      const edge = focusTag.offsetWidth/2+6;
      focusTag.hidden = Math.abs(p.x)>1 || Math.abs(p.y)>1;
      focusTag.style.left = Math.max(edge,Math.min(view.clientWidth-edge,x))+'px';
      focusTag.style.top = Math.min(view.clientHeight-8,Math.max(44,y))+'px';
    }
    route?.tick(performance.now());
    if (!target || !place) return;
    const p = place.getWorldPosition(place.position.clone()).project(stage.camera);
    const edge = target.offsetWidth/2+4;
    target.style.left = Math.max(edge,Math.min(view.clientWidth-edge,(1+p.x)*view.clientWidth/2)) + 'px';
    target.style.top = Math.max(edge,Math.min(view.clientHeight-edge,(1-p.y)*view.clientHeight/2)) + 'px';
  };
  function snap(objects) {
    const id = token, start = performance.now();
    function frame(t) {
      if (id !== token) return;
      const fraction = Math.min(1, (t-start)/520);
      for (const obj of objects) obj.position.copy(obj.userData.base).addScaledVector(obj.userData.explode, (1-fraction)**2);
      stage.invalidate();
      if (fraction<1) requestAnimationFrame(frame);
    }
    frame(start);
  }
  // Pointer capture supports both touch screens and mice. Keep native click for taps and keyboard.
  function draggable(tile, destinations) {
    let start, ghost, dragged = false;
    tile.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      start = [e.clientX, e.clientY];
      dragged = false;
      tile.setPointerCapture(e.pointerId);
    };
    let over;
    tile.onpointermove = e => {
      if (!start || !e.isPrimary || (!dragged && Math.hypot(e.clientX-start[0],e.clientY-start[1]) < 7)) return;
      dragged = true;
      const hit=destinations().find(el=>el?.contains(document.elementFromPoint(e.clientX,e.clientY)));
      if(over!==hit){over?.classList.remove('drop-here');over=hit;over?.classList.add('drop-here');}
      if (!ghost) { ghost = h('div',{class:'ws-drag'},tile.childNodes[1]?.textContent || tile.textContent); dialog.append(ghost); }
      ghost.style.left = e.clientX+'px'; ghost.style.top = e.clientY+'px';
    };
    tile.onpointerup = e => {
      if (!start || !e.isPrimary) return;
      tile.onpointercancel();
      if (!dragged) return;
      const found = destinations().find(el => {
        const rect = el.getBoundingClientRect(), pad = el === target ? 16 : 2;
        return e.clientX>=rect.left-pad && e.clientX<=rect.right+pad && e.clientY>=rect.top-pad && e.clientY<=rect.bottom+pad;
      });
      if (found) found.click(); else say('Almost! Drop on the target or tap it.');
    };
    tile.onpointercancel = () => { over?.classList.remove('drop-here');over=null;ghost?.remove(); ghost = start = null; };
    tile.addEventListener('click', e => { if (dragged && e.detail) { e.stopImmediatePropagation(); dragged=false; } }, true);
  }
  function assemble(end = pieces.length, min = 0, finish) {
    const i = Math.min(progress.fitted,end), part = pieces[i];
    pieces.forEach((p,j) => p.objects.forEach(o => { o.visible = j < i; }));
    if (guided && i>=end) {
      pane.append(note('✓ Parts fitted. Rotate the model to inspect your work.'),button('↶ Undo last fit',()=>advance(i-1)));
      finish();
      return;
    }
    if(!guided) pane.append(h('small', {}, '02  /  PRACTICE ONLY'));
    if(!guided) pane.append(h('h1', {}, part ? 'Fit ' + name(part.slot).toLowerCase() : 'Drone assembled!'));
    pane.append(meter(i-min,end-min));
    function advance(n) {
      progress.fitted = n; save(); show(active);
      if (n === pieces.length) reward('Apprentice builder');
      else if (n > i) {
        if(!guided) say('✓ ' + name(part.slot) + ' fitted');
        if (!reduced()) snap(part.objects);
      }
    }
    if (part) {
      const {slot, number} = part;
      const fit = () => advance(i+1);
      if (!reduced() && (!i || slot!==pieces[i-1]?.slot)) {
        // Show the underside for underslung parts, and the top for the electronics.
        const y=['rail','payload','gear'].includes(slot)?-.48:.88;
        stage.camera.position.copy(stage.controls.target).add(cameraHome.clone().set(.55,y,1));
        frame();
      }
      const label = name(slot) + (number ? ' · '+number+' of '+groups.get(slot).length : '');
      const tile = button('＋  '+label, fit, 'ws-part');
      tile.replaceChildren(glyph(slot),guided?'Fit '+label:label);
      if(guided) say(i===0?'Tap + to place the frame':'Tap + or the part below');
      place = part.objects[0];
      target = button('＋', fit, 'ws-target');
      target.setAttribute('aria-label','Fit '+label);
      draggable(tile, () => [target]);
      view.append(target);
      if(!guided) pane.append(note('Drag the part onto the glowing + or tap either one to snap it into place.'));
      pane.append(tile,
        note(PARTS.find(x => x[0] === slot)?.[2] || GUIDE[slot]?.role || 'Fit the accessory to your model.'));
      if (facts[slot] && !guided) pane.append(note('📍 '+facts[slot][0]+' · Connects to '+facts[slot][1]));
      if (number > 1 && number<groups.get(slot).length) pane.append(button('Fit all remaining ('+(groups.get(slot).length-number+1)+')', () => advance(i+groups.get(slot).length-number+1)));
      if(guided && facts[slot]) pane.append(h('details',{},h('summary',{},'Where does it go?'),note(facts[slot][0]+' · Connects to '+facts[slot][1])));
      else pane.append(button('💡 Hint', () => say(facts[slot]?.[0] || 'Look for the + on the model.')));
      if (!guided) pane.append(h('h3', {}, 'Parts tray'), ...slots.map(s => {
        const all = pieces.filter(x => x.slot === s);
        return h('div', { class: 'ws-count' }, name(s), h('b', {}, pieces.slice(0,i).filter(x => x.slot === s).length+' / '+all.length));
      }));
    } else pane.append(note('The virtual parts are in place. Next, learn how they communicate.'), next('Practice wiring','Wire'));
    if (i>min) pane.append(button('↶ Undo', () => advance(i-1)));
    if (!guided && i>min) pane.append(button('Start over', () => advance(min)));
  }

  function inspectWiring(link) {
    route=showHarness({model,a:(practiceCtx||ctx).analysis,links:guide.plan.links,link,stage,reduced});
    let open=true, all=!link, wide=false;
    const lid=button('',()=>{open=!open;update();},'wire-lid');
    const bundle=button('',()=>{all=!all;update(true);},'wire-bundle');
    const zoom=button('',()=>{wide=!wide;update();},'wire-zoom');
    route.tools=h('div',{class:'wire-camera'},lid,...(link?[bundle]:[]),zoom);
    view.append(route.tools);
    function update(keepCamera=false){
      lid.textContent=open?'Fit top plate':'See inside';
      bundle.textContent=all?'One cable':'All cables';
      zoom.textContent=wide?'Zoom in':'Whole drone';
      route.display(open,all,wide);
      if(keepCamera)return;
      const side=!open || link?.id==='here4';
      const direction=cameraHome.clone();
      if(!wide && link?.id==='batt')direction.set(1.05,.69,.62);
      else if(!wide && link?.kind==='phase'){
        const motor=model.rotors.find(({q})=>'ph'+q.n===link.id).q;
        // Look across the arm, just below the tube, to see the three phase leads.
        direction.set(Math.cos(motor.angle),-.22,Math.sin(motor.angle));
      }
      else if(!wide && (link?.id==='payload'||link?.id==='ubecout'&&groups.has('payload')))direction.set(.8,-.35,1);
      else direction.set(.22,side ? .52 : 2.1,1);
      stage.camera.position.copy(stage.controls.target).add(direction);
      resize();
    }
    update();
  }
  function wire(finish,continueWith) {
    const i = progress.wired, round = rounds[i];
    const count=meter(i,rounds.length);
    pane.append(guided?count:h('div',{class:'wire-heading'},
      h('strong',{},round?'Wire '+(i+1)+' of '+rounds.length:'Wiring complete'),count.children[0]));
    if(!guided)pane.append(h('div',{class:'wire-tools'},button('Explore board',()=>{
      token++;reset();model.setExplode(.38);resize();
      exploreBoard({progress,save,draggable,plan:guide.plan,pane,button,highlight:ctx.highlight,say,back:()=>show('Wire')});
    },'open-board'),button('Diagnose a fault',()=>{
      token++;
      reset();
      model.setExplode(.38);resize();
      faultBoard({carrier:guide.plan.carrier.id,links:guide.plan.links,cells:ctx.state.build.battery.cells,button,pane,say,highlight:ctx.highlight,back:()=>show('Wire'),reward});
    },'open-faults')));
    if(round?.link.kind!=='none') inspectWiring(round?.link);
    if (!round && guided) { pane.append(note('✓ All connections matched. Next, tell the controller which drone it’s on.')); finish(); return; }
    if (!round) {
      say('Complete wiring · drag to look around');
      pane.append(note('You matched each cable type. Follow the repeated sets out to every motor.'), next('Set up Mission Planner','Setup'), next('Try an experiment','Experiment'),
        button('Play again', () => { progress.wired = 0; save(); show(active); }),
        button('Open real build guide', () => close(() => ctx.goAssemble())));
      return;
    }
    const { link, choices } = round;
    const power = ['power','phase'].includes(link.kind);
    const data = ['can','serial'].includes(link.kind);
    if(link.kind==='none' && !guided)ctx.highlight([link.slot]);
    const strip = h('div', { class: 'ws-path '+(power ? 'power' : '') }, link.kind === 'none' ? 'Standalone device · no cable' : power ? '⚡ Energy   ·   Battery → Board → ESC → Motor' : '〰 Signals   ·   Sensors and radio ↔ Controller → ESC');
    if(data) strip.textContent='↔ Data · '+(link.kind==='can'?'CAN bus':'Serial link')+' · messages to and from the controller';
    else if(link.kind==='signal') strip.textContent=link.slot==='esc'?'→ Commands · Controller → Speed controller':'→ Commands · Receiver → Controller';
    else if(power && link.kind!=='phase') strip.textContent='⚡ Power · follow each wire';
    if(link.kind==='phase') strip.textContent='〰 Motor drive · three phase leads';
    const response = h('div', { role: 'status', class:'ws-result' });
    const brief=label=>({
      'PM07 XT60 input':'Battery input','Kore MAIN PWR pads':'Battery input',
      'GPS1':'Serial GPS','TELEM1':'Data radio','TELEM2':'Second serial link',
      'Cube POWER2':'Backup power','Navigation lights':'Light power only',
      'RCIN · PPM':'Receiver input','SBUS OUT':'Output only','Kore corner ESC pads':'Motor power',
      'TLM1 · SERIAL1':'Data radio','Motor 1 (CW)':'Turns clockwise',
      'MAIN 1':'Speed command for motor 1','MAIN 2':'Speed command for motor 2',
      'Cube POWER1':'Power input for the flight controller','PM07 FMU power out':'Powers the flight controller',
      'PM07 ESC pads':'Power for the speed controllers','ESC 1':'Speed controller for motor 1',
      'ESC 1 signal':'Needs a speed command','Motor 1 (CCW)':'Turns counterclockwise',
      'Here4 RTK GNSS':'Navigation sensor','CAN1':'Sensor data port','CAN2':'Device data port',
      'CubeID (Remote ID)':'Shares the drone’s identity','SiK telemetry V3':'Radio link to the computer',
      'TELEM1 · SERIAL1':'Exchanges flight data','Archer R10 Pro SBUS OUT':'Sends stick commands',
      'RCIN (SBUS)':'Receives stick commands','PM07 battery pads':'Battery power on the board',
      'KDE UBEC input':'Takes battery power to lower the voltage','KDE UBEC output':'Supplies lower voltage',
      'AUX rail / accessories':'Power for extra equipment'
    })[label] || (/^Battery /.test(label)?'Power source':describePort(label));
    const shape=link.id==='batt' && link.toPort==='PWR'?'pads':link.kind;
    const standalone=link.kind==='none';
    const reveal = () => response.scrollIntoView({block:'nearest'});
    const start = button(link.from, () => say('Tap the matching choice on the right'), 'ws-part');
    start.setAttribute('aria-label',link.from+' — '+describePort(link.from));
    if(!standalone)start.append(plug(link.from,shape,true));
    start.append(h('span', {class:'ws-meaning'}, brief(link.from)));
    const sockets = h('div', { class: 'ws-sockets' });
    const options = new Map();
    const cable=h('div',{class:'patch-cable','aria-hidden':'true'});
    const board=h('div',{class:'patch-board '+(power?'energy':data?'data':'')},start,cable,sockets);
    const source=h('i');
    start.prepend(source);
    let pending=null;
    function connect(t){
      pending=t;
      for (const [label,b] of options){
        b.classList.toggle('selected',label===t);
        b.classList.remove('wrong');
        b.setAttribute('aria-pressed',String(label===t));
      }
      board.classList.remove('ready');
      const pos=choices.indexOf(t);
      const end=(pos+.5)*100/choices.length;
      const path='M0 50 C64 50 36 '+end+' 100 '+end;
      const stroke=(color,width)=>'<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" vector-effect="non-scaling-stroke"/>';
      cable.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none">'+stroke('#07111b',9)+stroke('currentColor',5)+stroke('#ffffff70',1)+'</svg>';
      board.classList.remove('broken','connected');
      board.classList.add('patched');
      if(guided || link.kind==='none')return choose(t);
      response.replaceChildren(button('▶ Test connection',()=>choose(pending),'primary test-wire'),button('Undo wire',undoWire));
      say('Wire placed · test the connection');
      reveal();
    }
    function undoWire(){
      pending=null;board.classList.remove('broken','connected','patched');
      start.disabled=false;
      for(const b of options.values()){b.disabled=false;b.classList.remove('selected','wrong','on');b.setAttribute('aria-pressed','false');}
      response.replaceChildren();board.scrollIntoView({block:'nearest'});say('Drag the lead or tap a socket');
    }
    function choose(t) {
      if (t !== link.to) {
        board.classList.add('broken');
        const alternate=(link.kind==='can' && /^CAN/.test(t)) || (link.id==='sik' && t==='TELEM2') || (link.id==='pm07fmu' && t==='Cube POWER2') || (link.motor && /^MAIN /.test(t));
        const why=alternate?'Same connector family, different assignment. This plan uses '+link.to+'.':
          t==='SBUS OUT'?'Two outputs cannot receive stick commands. Find the Kore input labelled PPM.':
          t==='GPS1'?'This GPS speaks DroneCAN. GPS1 is a serial port.':
          t==='Navigation lights'?'Lighting power can damage the signal lead. Use a MAIN output.':
          describePort(t)+' '+describePort(link.from);
        say(alternate?'Different assignment · check the plan':'No connection · try another socket');
        options.get(t).classList.add('wrong');
        response.replaceChildren(note(why), button('Show me', () => {connect(link.to);if(!guided)choose(link.to);}),button('Undo wire',undoWire));
        reveal();
        return;
      }
      board.classList.add('connected');start.disabled=true;
      say('✓ '+link.from+' → '+link.to);
      for (const b of options.values()) b.disabled = true;
      options.get(link.to).classList.add('on');
      const label=progress.wired+1===rounds.length?'Finish wiring ✓':guided?'Next wire →':'Next connection →';
      const run=()=>{
        progress.wired++; save(); show(active); if (progress.wired === rounds.length) reward('Wiring wizard');
      };
      if(guided){
        response.replaceChildren(h('b',{},'✓ '+link.from+' → '+link.to),h('details',{},h('summary',{},'Connection details'),note(link.detail)));
        if(progress.wired+1===rounds.length){
          progress.wired++;
          save();
          finish('All wires matched');
        } else continueWith(label,run);
      } else response.replaceChildren(h('b', {}, '✓ Matched · '+link.to),h('div',{},button(label,run,'primary'),button('Undo wire',undoWire)),
        h('details',{},h('summary',{},'Connection details'),note(link.conn),note(link.detail)));
      reveal();
    }
    for (const t of choices) {
      const b = button(t, () => connect(t));
      b.prepend(h('i'));
      if(t!=='(standalone)')b.append(plug(t,/^Motor /.test(t)?'phase':null));
      b.append(h('span', {class:'ws-meaning'}, brief(t)));
      options.set(t,b);
      sockets.append(b);
    }
    start.addEventListener('click',()=>{board.classList.add('ready');sockets.querySelector('button:not(:disabled)')?.focus({preventScroll:true});});
    draggable(start, () => [...sockets.children]);
    if(power && link.kind!=='phase' && route){
      const wires=h('div',{class:'ws-pills'});
      for(const [label,ground] of [['+ Supply',false],['− Ground',true]]){
        wires.append(button(label,e=>{
          route.selectReturn(ground);
          for(const b of wires.children)b.classList.toggle('on',b===e.currentTarget);
          say(ground?'Ground returns current to the source':'Supply carries current to the load');
        },ground?'':'on'));
      }
      strip.append(wires);
    }
    if(guided){
      say('Tap the matching socket or drag the lead');
      pane.append(board,response,h('details',{},h('summary',{},'Explain the ports'),
        strip,...[link.from,...choices].map(t=>note(t+' · '+describePort(t))),note(link.conn+' · '+link.wire)));
      return;
    }
    say(standalone?'Choose how this device works':'Trace the cable · tap a socket or drag the plug');
    pane.append(board,response,strip,
      ...(standalone?[]:[h('details',{},h('summary',{},'How to read the 3D view'),
        note('The gold dot marks the start. Follow the wire to the mint dot. Pale blue shows a hidden section.'),
        note('Drag to rotate. Try All cables, then Fit top plate to see how the harness fits inside. The preview follows your wiring plan, even before you choose a socket.'))]),
      h('details', {}, h('summary', {}, 'What do these labels mean?'), ...[link.from,...choices].map(t=>note(t+' · '+describePort(t))),note(link.conn+' · '+link.wire)),
      note('3D routes and colors are examples. Check connector pins in the manual.'),
      ...(link.src?[manual('Device reference',link.src)]:[]));
  }
  let resumeJourney;
  if (guided) {
    const splitAt = pieces.findIndex(p=>p.slot==='esc');
    const end = pieces.findIndex(p=>p.slot==='prop');
    const journey = startJourney({
      initial:path.includes(focus)?focus:'frame',
      ctx:practiceCtx, model, stage, nav, dialog, pane, button, note, say, groups, glyph, close, resize,
      explore(slot,alone) {
        const objects=groups.get(slot);
        if (!objects) return;
        if(closeup || alone) for (const part of model.parts) part.visible=!alone || part===objects[0];
        closeup=alone ? objects[0] : null;
        focusTag?.remove();
        focusTag=h('div',{class:alone?'j-caption':'ws-focus'},name(slot));
        focusAnchor=objects[0];
        view.append(focusTag);
        resize();
      },
      resetStep(){
        token++; reset(); stage.clickCb=null;
        model.group.rotation.set(0,0,0);
        model.group.position.y=-model.footY;
        model.setExplode(0);
        resize();
        say('Drag to rotate · pinch or scroll to zoom');
      },
      restart(key){
        if(key==='wire') progress.wired=0;
        else progress.fitted=key==='frame'?0:splitAt;
        save();
      },
      fit(first,finish,replay) {
        const min=first?0:splitAt, max=first?splitAt:end;
        if(replay || progress.fitted<min) {progress.fitted=min; save();}
        assemble(max,min,finish);
      },
      markMotor(n){
        focusAnchor=model.motors[model.rotors.findIndex(r=>r.q.n===n)];
        focusTag=h('div',{class:'ws-focus'},'Motor '+n);
        view.append(focusTag);
      },
      trace(finish,replay,continueWith){
        if(replay) {progress.wired=0;save();}
        groups.get('prop').forEach(p=>p.visible=false);
        wire(finish,continueWith);
      },
      compare:practice=>experiments({preview,ctx:practiceCtx,pane,button,note,reward,practice}),
      graduate:()=>close(()=>ctx.openGuided())
    });
    resumeJourney=journey;
    active='Journey';
    journey();
    return;
  }
  show(initial);
  resize();
}
