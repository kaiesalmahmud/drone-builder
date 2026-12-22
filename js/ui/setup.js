import { deviceLab } from './deviceLab.js';
import { openRadioLab } from './radioLab.js';
import { h } from './panels.js';
import { arduParams } from '../export.js';

// Explain both ends before a learner has to guess. Labels come from wiringPlan.
export function describePort(label) {
  const motor = label.match(/\d+/)?.[0];
  if (/^MAIN \d/.test(label)) return 'A header is a row of exposed pins. MAIN '+motor+' sends a speed command to the assigned controller.';
  if (/^Battery /.test(label)) return 'The main energy source. The number before S counts cells in series.';
  if (/^ESC .*signal/.test(label)) return 'Thin lead that tells speed controller '+motor+' how fast to run its motor.';
  if (/^ESC /.test(label)) return 'Electronic speed controller '+motor+' converts battery power into pulses for one motor.';
  if (/^Motor /.test(label)) return 'Turns a propeller. '+(label.includes('CCW') ? 'CCW means counterclockwise.' : 'CW means clockwise.');
  if (/^CAN/.test(label)) return 'A 4-pin socket for digital data. CAN '+motor+' connects devices such as navigation sensors and ID modules.';
  if (/^RC ?IN/.test(label)) return 'Radio control input. SBUS carries several stick and switch commands on one signal.';
  if (/^T(LM|ELEM)/.test(label)) return 'Telemetry port for exchanging flight data with a ground computer.';
  if (/ESC pads/.test(label)) return 'Metal solder points that send battery power to speed controllers.';
  if (/battery pads/.test(label)) return 'Solder points at full battery voltage.';
  if (/^Payload/.test(label)) return 'Extra equipment such as a camera. Check its required voltage.';
  return ({
    'GPS1':'Serial navigation input. Here4 uses CAN in this design.',
    'SBUS OUT':'Kore sends signals out here. Receiver commands must go in.',
    'Navigation lights':'Lighting power only. Never connect an ESC signal here.',
    'Cube POWER2':'Backup power input. This plan uses the primary monitor.',
    'Kore MAIN PWR pads': 'Main battery input on the Kore board. Pads are flat metal spots for soldering the power wires.',
    'PM07 XT60 input': 'XT60 is the battery plug. The PM07 is a separate board that distributes battery power.',
    'PM07 FMU power out': 'The PM07 power board sends regulated power and battery readings to the flight controller.',
    'PM02 XT60 input': 'XT60 is the battery plug. The PM02 power module measures the battery and passes its power on.',
    'PM02 power cable': 'Six thin wires that power the flight controller and report the battery level.',
    'Distribution board outputs': 'Outputs at full battery voltage, one pair for each speed controller.',
    'Pixhawk POWER1': 'Primary power and battery sensor input on the flight controller.',
    'Pixhawk POWER2': 'Backup power input. This plan uses the primary monitor.',
    'M9N GPS': 'Satellite navigation sensor and compass on one cable.',
    'GPS1 · SERIAL3': 'Serial socket for a GPS with a compass and safety switch.',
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

function parameters(ctx,plan) {
  const values = {};
  arduParams(ctx.analysis, values);
  const rows = [
    ['FRAME_CLASS', ctx.analysis.r.layout.name+' · motor layout family'],
    ['FRAME_TYPE', 'Motor arrangement within that family'],
    ['SERVO1_FUNCTION', 'Which motor MAIN 1 controls'],
    ['MOT_PWM_TYPE', 'Signal format sent to the speed controllers'],
    ...plan.params.filter(([k])=>/^(CAN_|GPS1_TYPE|BATT_MONITOR|BATT_VOLT_PIN|BATT_CURR_PIN)/.test(k)).map(([k,v,why])=>{
      values[k]=v;
      return [k,why];
    }),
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
    tile.replaceChildren(h('small',{},side?'Side view, the arrow is the nose':'Rear view, the arrow is the top'),
      icon,h('strong',{},(i+1)+' / 6 · '+faces[i]),
      h('p',{},'Hold still in each pose. On real hardware follow the order on your screen.'),
      button(i===5?'Replay poses':'Next pose',()=>{i=(i+1)%6; draw();}));
  }
  draw();
  return tile;
}

export function setupPractice({ctx,guide,pane,note,button,close,show,progress,save},focus) {
  const stage = guide.stages.find(s=>s.id==='setup');
  const steps = stage.steps;
  const goals={
    'sw-firmware':['Connect the controller','Mission Planner is the computer app. ArduCopter is the software that runs on the drone.'],
    'sw-params':['Explore settings','A parameter is a saved setting. Pick one to see what it controls.'],
    'sw-accel':['Find level','Try the six poses that teach the drone which way is down.'],
    'sw-compass':['Check heading','The compass tells the drone which way it faces. Keep it clear of magnetic interference.'],
    'sw-bind':['Pair the radio','Binding pairs a handheld transmitter with the receiver on your drone.'],
    'sw-radio':['Calibrate sticks','Move the virtual sticks and watch the channel bars. Calibration records their full range.'],
    'sw-modes':['Assign a switch','Try the virtual radio to see how one switch can select three flight modes.'],
    'sw-esc':['Check motor controls','Each speed controller translates commands into motor speed. Calibration depends on the model.'],
    'sw-failsafe':['Plan for signal loss','A failsafe tells the drone how to respond if a signal disappears or power runs low.']
  };
  const chooser = h('select',{'aria-label':'Choose a setup step'}, ...steps.map((s,i)=>h('option',{value:s.id},(i+1)+' / '+steps.length+' · '+goals[s.id][0])));
  function open(id) {
    const index = Math.max(0,steps.findIndex(s=>s.id===id)), step = steps[index];
    progress.setup = chooser.value = step.id;
    save();
    ctx.highlight(step.slots.length ? step.slots : ['cube']);
    const radio=button('Virtual radio',()=>openRadioLab(()=>{
      progress.radioDone=true;save();radio.textContent='✓ Virtual radio';
    }),'rc-launch');
    if(progress.radioDone)radio.textContent='✓ Virtual radio';
    const devices=button((progress.devicesDone?'✓ ':'')+'Device checks',()=>{
      const back=()=>open(step.id);
      pane.replaceChildren(button('← Back to setup',back),deviceLab(guide.plan,button,back,slots=>ctx.highlight(slots),()=>{
        progress.devicesDone=true;save();
      }));
      pane.scrollTop=0;
    },'device-launch');
    pane.replaceChildren(h('small',{},'Simulation, no hardware needed'),
      h('h1',{},'Mission Planner & radio'),
      h('div',{class:'setup-tools'},radio,devices),
      chooser,note(goals[step.id][1]));
    if (guide.blocked.length) pane.append(note('Preview only. Resolve the design issues before using settings on hardware.'));
    if (step.params) pane.append(parameters(ctx,guide.plan),
      note('Match the parameter names to your installed firmware. Review each proposed value before changing anything.'),
      h('a',{class:'ws-doc',href:'https://ardupilot.org/copter/docs/parameters.html',target:'_blank',rel:'noopener'},'ArduCopter parameter reference'));
    if (step.id==='sw-accel') pane.append(poses(button));
    if (step.id==='sw-bind') pane.append(h('div',{class:'ws-path'},'Handheld transmitter → wireless link → receiver → flight controller'),
      note('Calibration comes after pairing.'));
    pane.append(h('details',{class:'setup-guide'},h('summary',{},'Real hardware instructions'),
      h('strong',{},step.title),note('Remove propellers and keep the flight battery disconnected.'),
      h('ol',{},...step.do.map(html=>h('li',{html}))),
      ...step.src.map(([title,href])=>h('a',{class:'ws-doc',href,target:'_blank',rel:'noopener'},title+''))));
    if (index) pane.append(button('← Back',()=>open(steps[index-1].id)));
    pane.append(index+1<steps.length ? button('Next setup step',()=>open(steps[index+1].id),'primary')
      : button('Review bench checks',()=>close(()=>ctx.goAssemble('bench-smoke')),'primary'),
      button('Open this step in Build guide',()=>close(()=>ctx.goAssemble(step.id))));
    if (index===steps.length-1) pane.append(button('Try an experiment',()=>show('Experiment')));
    pane.scrollTop = 0;
    ctx.stage.invalidate();
  }
  chooser.onchange = ()=>open(chooser.value);
  open(steps.some(s=>s.id===focus)?focus:progress.setup);
}
