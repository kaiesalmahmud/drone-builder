import { h } from './panels.js';
import { arduParams } from '../export.js';

// Explain both ends before a learner has to guess. Labels come from wiringPlan.
export function describePort(label) {
  const motor = label.match(/\d+/)?.[0];
  if (/^MAIN \d/.test(label)) return 'Speed command for motor '+motor+'. This pin carries a signal, not battery power.';
  if (/^Battery /.test(label)) return 'The main energy source. The number before S counts cells in series.';
  if (/^ESC .*signal/.test(label)) return 'Thin lead that tells speed controller '+motor+' how fast to run its motor.';
  if (/^ESC /.test(label)) return 'Electronic speed controller '+motor+' converts battery power into pulses for one motor.';
  if (/^Motor /.test(label)) return 'Turns a propeller. '+(label.includes('CCW') ? 'CCW means counterclockwise.' : 'CW means clockwise.');
  if (/^CAN/.test(label)) return 'Digital data port '+motor+' for smart devices such as navigation sensors and ID modules.';
  if (/^RC ?IN/.test(label)) return 'Radio control input. SBUS carries several stick and switch commands on one signal.';
  if (/^T(LM|ELEM)/.test(label)) return 'Telemetry port for exchanging flight data with a ground computer.';
  if (/ESC pads/.test(label)) return 'Metal solder points that send battery power to speed controllers.';
  if (/battery pads/.test(label)) return 'Solder points at full battery voltage.';
  if (/^Payload/.test(label)) return 'Extra equipment such as a camera. Check its required voltage.';
  return ({
    'Kore MAIN PWR pads': 'Main battery input on the Kore board. Pads are flat metal spots for soldering the power wires.',
    'PM07 XT60 input': 'Battery socket on the PM07 power board. XT60 is the connector shape.',
    'PM07 FMU power out': 'Regulated power and battery readings for the flight controller.',
    'Cube POWER1': 'Primary power and battery sensor input on the flight controller.',
    'Here4 RTK GNSS': 'Satellite navigation sensor that helps the drone find its position.',
    'CubeID (Remote ID)': 'Broadcasts identification and position data.',
    'Ruko R111 Remote ID': 'Self-powered identification beacon.',
    '(standalone)': 'Works independently without a cable to the drone.',
    'SiK telemetry V3': 'Radio that exchanges flight data with a laptop.',
    'Archer R10 Pro SBUS OUT': 'Receiver output carrying commands from the handheld radio.',
    'KDE UBEC input': 'Battery side of a voltage regulator that powers accessories.',
    'KDE UBEC output': 'Regulated power for devices that need a lower voltage.',
    'AUX rail / accessories': 'Shared power connection for compatible extras. Verify the rail voltage first.',
    'Kore J19 (12.2 V)': 'Accessory power output on the Kore board.',
  })[label];
}

function parameters(ctx) {
  const values = {};
  arduParams(ctx.analysis, values);
  const rows = [
    ['FRAME_CLASS', ctx.analysis.r.layout.name+' · motor layout family'],
    ['FRAME_TYPE', 'Motor arrangement within that family'],
    ['SERVO1_FUNCTION', 'Which motor MAIN 1 controls'],
    ['MOT_PWM_TYPE', 'Signal format sent to the speed controllers'],
    ['BATT_MONITOR', 'How the controller reads voltage and current'],
    ['BATT_CAPACITY', 'Total battery capacity in milliamp-hours'],
    ['BATT_LOW_VOLT', 'Suggested low voltage threshold in volts'],
    ['FS_THR_ENABLE', 'Radio loss action · '+(values.FS_THR_ENABLE === 1 ? 'return to launch' : 'land')],
  ];
  const output = h('div', {class:'ws-row', 'aria-live':'polite'});
  const picker = h('select', {'aria-label':'Explore a parameter'}, ...rows.map(([key])=>h('option',{value:key},key)));
  picker.onchange = () => {
    const [key,meaning] = rows.find(([k])=>k===picker.value);
    output.replaceChildren(h('strong', {},key+' = '+values[key]), h('p',{},meaning));
  };
  picker.onchange();
  return h('div',{},h('b',{},'Explore suggested values for this design'),picker,output);
}

function radio() {
  const bars = h('div',{class:'ws-row'});
  const layout = h('select',{'aria-label':'Radio stick layout'},
    h('option',{value:'2'},'Mode 2 · throttle on left'), h('option',{value:'1'},'Mode 1 · throttle on right'));
  layout.onchange = () => {
    const pitch = ['Pitch · tilt forward or back',2,'Pull back','Push forward'];
    const throttle = ['Throttle · change lift',3,'Low','High'];
    const axes = [['Yaw · turn the nose',4,'Left','Right'], layout.value==='2'?throttle:pitch,
      ['Roll · tilt sideways',1,'Left','Right'], layout.value==='2'?pitch:throttle];
    bars.replaceChildren();
    axes.forEach(([label,ch,low,high],i)=>{
      if (i%2===0) bars.append(h('small',{},i?'RIGHT STICK':'LEFT STICK'));
      const slider = h('input',{type:'range',min:0,max:100,value:ch===3?0:50,'aria-label':label});
      const bar = h('progress',{max:100,value:slider.value,'aria-label':'Channel '+ch+' response'});
      slider.oninput = () => { bar.value = ch===2 ? 100-Number(slider.value) : Number(slider.value); };
      bars.append(h('label',{class:'ws-axis'}, 'CH'+ch+' · '+label,slider,
        h('span',{},low,h('span',{},high)),bar));
    });
  };
  layout.onchange();
  return h('div',{},h('b',{},'Try the sticks · default channel order'),layout,
    h('p',{},'Slide a control and watch its green bar. Push pitch forward and its bar goes the opposite way, just like Mission Planner.'),bars);
}

function poses(button) {
  const faces = ['Level','Left side down','Right side down','Nose down','Nose up','Upside down'];
  const tile = h('div',{class:'ws-row','aria-live':'polite'});
  let i = 0;
  function draw() {
    const angle = [0,-90,90,90,-90,180][i];
    const side = i===3 || i===4;
    const icon = h('div',{class:'ws-pose', 'aria-hidden':'true'},
      h('div',{},h('span',{},side?'':'L'),h('b',{},side?'▶':'▴'),h('span',{},side?'':'R')));
    icon.children[0].style.transform = 'rotate('+angle+'deg)';
    tile.replaceChildren(h('small',{},side?'SIDE VIEW · ARROW IS THE NOSE':'REAR VIEW · ARROW IS THE TOP'),
      icon,h('strong',{},(i+1)+' / 6 · '+faces[i]),
      h('p',{},'Hold still in each pose. On real hardware follow the order on your screen.'),
      button(i===5?'Replay poses':'Next pose →',()=>{i=(i+1)%6; draw();}));
  }
  draw();
  return tile;
}

export function setupPractice({ctx,guide,pane,note,button,close,show,progress,save},focus) {
  const stage = guide.stages.find(s=>s.id==='setup');
  const steps = stage.steps;
  const chooser = h('select',{'aria-label':'Choose a setup step'}, ...steps.map((s,i)=>h('option',{value:s.id},(i+1)+' · '+s.title)));
  function open(id) {
    const index = Math.max(0,steps.findIndex(s=>s.id===id)), step = steps[index];
    progress.setup = chooser.value = step.id;
    save();
    ctx.highlight(step.slots.length ? step.slots : ['cube']);
    pane.replaceChildren(h('small',{},'04  /  SETUP · '+(index+1)+' OF '+steps.length),
      h('h1',{},'Mission Planner & radio'),chooser,
      note('Practice only · No hardware connection. Remove real propellers and keep the flight battery disconnected.'),
      h('h2',{},step.title));
    if (guide.blocked.length) pane.append(note('Preview only. Resolve the design issues before using settings on hardware.'));
    if (step.params) pane.append(parameters(ctx));
    if (step.id==='sw-accel') pane.append(poses(button));
    if (step.id==='sw-radio') pane.append(radio());
    if (step.id==='sw-bind') pane.append(h('div',{class:'ws-path'},'Handheld transmitter → wireless link → receiver → flight controller'),
      note('Binding teaches the receiver which radio to listen to. Calibration teaches the controller what each stick position means.'));
    pane.append(h('ol',{},...step.do.map(html=>h('li',{html}))),
      ...step.src.map(([title,href])=>h('a',{class:'ws-doc',href,target:'_blank',rel:'noopener'},title+' ↗')));
    if (index) pane.append(button('← Back',()=>open(steps[index-1].id)));
    pane.append(index+1<steps.length ? button('Next setup step →',()=>open(steps[index+1].id),'primary')
      : button('Review bench checks →',()=>close(()=>ctx.goAssemble('bench-smoke')),'primary'),
      button('Open this step in Build guide',()=>close(()=>ctx.goAssemble(step.id))));
    if (index===steps.length-1) pane.append(button('Try an experiment →',()=>show('Experiment')));
    pane.scrollTop = 0;
    ctx.stage.invalidate();
  }
  chooser.onchange = ()=>open(chooser.value);
  open(steps.some(s=>s.id===focus)?focus:progress.setup);
}
