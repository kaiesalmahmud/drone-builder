import { h } from './panels.js';
import { GUIDE } from '../learn/content.js';
import { PARTS } from '../learn/basics.js';
import { currentGuide } from './assemble.js';
import { wiringRounds, readSaved, designKey } from '../workshop.js';
import { experiments, inventory, challenges } from './activities.js';

import { setupPractice, describePort } from './setup.js';

const tabs = ['Discover', 'Build', 'Wire', 'Setup', 'Experiment', 'My parts', 'Challenges'];
const button = (label, onclick, cls = '') => h('button', { class: cls, onclick }, label);
const note = text => h('p', {}, text);
const facts = {
  frame: ['Centre plates and arms', 'Motors, landing gear and electronics', 'Without a rigid base the motors cannot hold their positions.'],
  motor: ['At the end of an arm', 'Speed controller and propeller', 'A missing motor leaves an uneven lifting force.'],
  esc: ['Near each motor', 'Power board, flight controller and motor', 'The motor loses speed control.'],
  pdb: ['Centre stack', 'Battery and speed controllers', 'Motor power has no distribution path.'],
  cube: ['Centre stack', 'Receiver, sensors and speed controllers', 'Nobody coordinates the motors to balance the drone.'],
  battery: ['Strapped to the body', 'Power board', 'There is no stored energy for flight.'],
  prop: ['On the motor shaft', 'Motor and adapter', 'A spinning shaft alone produces almost no lift.'],
  rx: ['On the body', 'Flight controller', 'The pilot loses the radio command path.'],
  gpsmast: ['Above the frame', 'Navigation sensor and frame', 'The sensor sits closer to electrical interference.'],
  sik: ['On the frame', 'Flight controller and ground radio', 'The laptop loses this wireless data link.'],
  cubeid: ['On the frame', 'Flight controller data port', 'This module cannot broadcast identification.'],
  ruko: ['On the frame', 'Its own battery and antenna', 'This beacon cannot broadcast identification.'],
  ubec: ['Near the power board', 'Battery supply and compatible accessories', 'Accessories may need another regulated power supply.'],
  rail: ['Under the frame', 'Frame and payload mount', 'The payload needs another secure mount.'],
  payload: ['On its mount', 'Frame or payload rail', 'The drone flies lighter but cannot carry out the same task.'],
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
  const { stage } = ctx, model = ctx.getModel(), canvas = stage.renderer.domElement;
  const home = stage.container, inset = stage.inset, oldClick = stage.clickCb, oldHover = stage.hoverCb;
  const printedOnly = ctx.state.toggles.printedOnly;
  ctx.state.toggles.printedOnly = false;
  const previous = ctx.state.highlight ? [...ctx.state.highlight] : null;
  const key = 'ldb.practice.' + designKey(ctx.state.build);
  const progress = readSaved(key, { seen: [], fitted: 0, wired: 0, badges: [] });
  const save = () => localStorage.setItem(key, JSON.stringify(progress));
  const guide = currentGuide(ctx), rounds = wiringRounds(guide.plan.links);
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
  const dialog = h('dialog', { class: 'workshop', 'aria-label': 'Practice workshop', onkeydown: e => e.stopPropagation() },
    h('header', {}, h('b', {}, '✦ Workshop'), nav, button('Close ✕', () => dialog.close())),
    h('div',{class:'ws-stage'},controls,view,notice), pane);
  document.body.append(dialog);
  dialog.showModal();
  stage.container = view;
  oldHover?.(null);
  stage.hoverCb = null;
  view.append(canvas);
  stage.setBottomInset(0);
  let removeTrial, route, focusTag, focusAnchor;
  const resize = () => { stage.resize(); stage.frameObject(removeTrial?.group || model.group, 0.84); };
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  function preview(res) {
    removeTrial?.(); removeTrial = null;
    if (res && ctx.previewModel) removeTrial = ctx.previewModel(res);
    model.group.visible = !removeTrial;
    if (!removeTrial) stage.frameObject(model.group);
    stage.invalidate();
  }
  const reset = () => {
    if (removeTrial) preview();
    focusTag?.remove(); focusTag = focusAnchor = null;
    route?.line.remove(); route = null;
    target?.remove(); target = place = null;
    for (const part of model.parts) part.visible = true;
    ctx.highlight(null);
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
    stage.container = home;
    home.append(canvas);
    stage.clickCb = oldClick; stage.hoverCb = oldHover;
    stage.setBottomInset(inset || 0);
    model.setExplode(ctx.state.explode * Math.max(0.6, ctx.analysis.r.frame.wheelbase / 1000));
    ctx.state.toggles.printedOnly = printedOnly;
    ctx.highlight(previous);
    stage.resize(); stage.frameObject(model.group);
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
    pane.append(h('small', {}, '01  /  DISCOVER'), h('h1', {}, 'Meet your drone'),
      note('Tap a part on the drone or choose one here.'), chooser,
      button(split ? 'Bring parts together' : 'Spread parts apart', () => { split = !split; show(active); }),
      card, next('Start assembling', 'Build'));
    pick(selected, false);
    if (split) animateSpread(0.52);
  }

  // One live target follows the exact model position as the learner orbits.
  ctx.workshopFrame = () => {
    if (focusTag && focusAnchor) {
      const p = focusAnchor.getWorldPosition(focusAnchor.position.clone()).project(stage.camera);
      const x = (1+p.x)*view.clientWidth/2, y = (1-p.y)*view.clientHeight/2;
      const edge = focusTag.offsetWidth/2+6;
      focusTag.hidden = Math.abs(p.x)>1 || Math.abs(p.y)>1;
      focusTag.style.left = Math.max(edge,Math.min(view.clientWidth-edge,x))+'px';
      focusTag.style.top = Math.min(view.clientHeight-8,Math.max(44,y))+'px';
    }
    if (route) {
      const points = route.ends.map(obj => obj.getWorldPosition(obj.position.clone()).project(stage.camera));
      const [a,b] = points.map(p => [(1+p.x)*view.clientWidth/2, (1-p.y)*view.clientHeight/2]);
      const dx = b[0]-a[0], dy = b[1]-a[1];
      Object.assign(route.line.style, { left: a[0]+'px', top: a[1]+'px', width: Math.hypot(dx,dy)+'px', transform: 'rotate('+Math.atan2(dy,dx)+'rad)' });
    }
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
      const fraction = Math.min(1, (t-start)/260);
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
    tile.onpointermove = e => {
      if (!start || !e.isPrimary || (!dragged && Math.hypot(e.clientX-start[0],e.clientY-start[1]) < 7)) return;
      dragged = true;
      if (!ghost) { ghost = h('div',{class:'ws-drag'},tile.firstChild?.nodeType === 3 ? tile.firstChild.textContent : tile.textContent); dialog.append(ghost); }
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
    tile.onpointercancel = () => { ghost?.remove(); ghost = start = null; };
    tile.addEventListener('click', e => { if (dragged && e.detail) { e.stopImmediatePropagation(); dragged=false; } }, true);
  }
  function assemble() {
    const i = progress.fitted, part = pieces[i];
    pieces.forEach((p,j) => p.objects.forEach(o => { o.visible = j < i; }));
    pane.append(h('small', {}, '02  /  PRACTICE ONLY'), h('h1', {}, part ? 'Fit ' + name(part.slot).toLowerCase() : 'Drone assembled!'), meter(i,pieces.length));
    function advance(n) {
      progress.fitted = n; save(); show(active);
      if (n === pieces.length) reward('Apprentice builder');
      else if (n > i) {
        say('✓ ' + name(part.slot) + ' fitted');
        if (!reduced()) snap(part.objects);
      }
    }
    if (part) {
      const {slot, number} = part;
      const fit = () => advance(i+1);
      const label = name(slot) + (number ? ' · '+number+' of '+groups.get(slot).length : '');
      const tile = button('＋  '+label, fit, 'ws-part');
      tile.replaceChildren(glyph(slot),label);
      place = part.objects[0];
      target = button('＋', fit, 'ws-target');
      target.setAttribute('aria-label','Fit '+label);
      draggable(tile, () => [target]);
      view.append(target);
      pane.append(note('Drag the part onto the glowing + or tap either one to snap it into place.'), tile,
        note(PARTS.find(x => x[0] === slot)?.[2] || GUIDE[slot]?.role || 'Fit the accessory to your model.'));
      if (facts[slot]) pane.append(note('📍 '+facts[slot][0]+' · Connects to '+facts[slot][1]));
      if (number > 1) pane.append(button('Fit remaining '+name(slot).toLowerCase(), () => advance(i+groups.get(slot).length-number+1)));
      pane.append(button('💡 Hint', () => say(facts[slot]?.[0] || 'Look for the + on the model.')));
      pane.append(h('h3', {}, 'Parts tray'), ...slots.map(s => {
        const all = pieces.filter(x => x.slot === s);
        return h('div', { class: 'ws-count' }, name(s), h('b', {}, pieces.slice(0,i).filter(x => x.slot === s).length+' / '+all.length));
      }));
    } else pane.append(note('The virtual parts are in place. Next, learn how they communicate.'), next('Practice wiring','Wire'));
    if (i) pane.append(button('↶ Undo', () => advance(i-1)), button('Start over', () => advance(0)));
  }

  function wire() {
    const i = progress.wired, round = rounds[i];
    pane.append(h('small', {}, '03  /  CONNECTION PRACTICE'), h('h1', {}, 'Follow the wire'), meter(i, rounds.length));
    if (!round) {
      pane.append(note('You matched each connection type on this design. Repeated motor connections are shown once.'), next('Set up Mission Planner','Setup'), next('Try an experiment','Experiment'),
        button('Play again', () => { progress.wired = 0; save(); show(active); }),
        button('Open real build guide', () => close(() => ctx.goAssemble())));
      return;
    }
    const { link, choices } = round;
    const power = ['power','phase'].includes(link.kind);
    const pair = link.id === 'pm07fmu' ? ['pdb','cube'] : link.id === 'ubecout' ? ['ubec', groups.has('payload') ? 'payload' : 'cube'] :
      link.kind === 'phase' ? ['esc','motor'] : link.id === 'batt' ? ['battery','pdb'] :
      power ? ['pdb',link.slot] : link.kind === 'signal' && link.slot === 'esc' ? ['cube','esc'] : [link.slot,'cube'];
    ctx.highlight(pair);
    const ends = pair.map(k => model.anchorObjs[k] || groups.get(k)?.[0]);
    if (link.kind !== 'none' && ends.every(Boolean)) {
      const line = h('div', { class: 'ws-lead '+(power ? 'power' : ''), 'aria-hidden':'true' });
      route = { ends, line };
      view.append(line);
      animateSpread(0.75);
      say('Animated path · rotate to see the highlighted parts');
    }
    const strip = h('div', { class: 'ws-path '+(power ? 'power' : '') }, link.kind === 'none' ? 'Standalone device · no cable' : power ? '⚡ Energy   ·   Battery → Board → ESC → Motor' : '〰 Signals   ·   Sensors and radio ↔ Controller → ESC');
    const response = h('div', { role: 'status', class:'ws-result' });
    const reveal = () => response.scrollIntoView({block:'nearest'});
    const start = button('◉  '+link.from, () => say('Choose the matching socket below.'), 'ws-part');
    start.setAttribute('aria-label',link.from+' — '+describePort(link.from));
    start.append(h('span', {class:'ws-meaning'}, describePort(link.from)));
    const sockets = h('div', { class: 'ws-sockets' });
    const options = new Map();
    function choose(t) {
      if (t !== link.to) {
        say('Try again · '+t+' is a different connection.');
        options.get(t).classList.add('wrong');
        response.replaceChildren(note(t+' — '+describePort(t)+' Look for a match for this lead. '+describePort(link.from)), button('Show me', () => choose(link.to)));
        reveal();
        return;
      }
      say('✓ '+link.from+' → '+link.to);
      for (const b of options.values()) b.disabled = true;
      options.get(link.to).classList.add('on');
      response.replaceChildren(h('b', {}, '✓ Matched · '+link.conn), note(link.detail), button(progress.wired + 1 === rounds.length ? 'Finish wiring ✓' : 'Next connection →', () => {
        progress.wired++; save(); show(active); if (progress.wired === rounds.length) reward('Wiring wizard');
      }, 'primary'));
      reveal();
    }
    for (const t of choices) {
      const b = button('◎  '+t, () => choose(t));
      b.append(h('span', {class:'ws-meaning'}, describePort(t)));
      options.set(t,b);
      sockets.append(b);
    }
    draggable(start, () => [...sockets.children]);
    pane.append(strip, note('Drag the highlighted lead to a socket, or tap its match.'), start, sockets, response,
      h('details', {}, h('summary', {}, 'Connector clue'), note(link.conn+' · '+link.wire)),
      note('Practice diagram only. See the wiring sheet for the full design.'));
  }
  show(initial);
  resize();
}
