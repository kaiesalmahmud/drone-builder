import { h } from './panels.js';

const channels = ['Roll','Pitch','Throttle','Yaw','Mode','Aux'];
const modes = ['Stabilize','AltHold','Loiter'];
const slots = [1,4,6]; // Example channel 5 values of 1000, 1500 and 2000 µs.
const clamp = x => Math.max(-1, Math.min(1,x));
const el = (tag,cls,...children) => h(tag,{class:'rc-'+cls},...children);
const btn = (label,onclick,cls='') => h('button',{class:cls,onclick},label);

export function openRadioLab(onComplete,onContinue) {
  const dialog = h('dialog',{class:'rc-lab','aria-label':'Virtual radio practice',onkeydown:e=>e.stopPropagation()});
  const state = {layout:2, phase:0, values:[0,0,-1,0,-1,-1], low:[], high:[], assignments:['','',''], verified:new Set()};
  const {values,low,high,assignments,verified} = state;
  const steps = ['Connect','Calibrate','Center','Assign','Verify','Complete'];
  const track = el('div','track'), hint = h('div',{class:'rc-hint',role:'status'});
  const action = btn('',advance,'rc-go');
  const status = el('span','status');
  const layout = h('select',{'aria-label':'Stick layout'},
    h('option',{value:2},'Mode 2 · throttle left'), h('option',{value:1},'Mode 1 · throttle right'));
  const modeIndex = () => values[4]+1;
  const axes = side => side ? [0,state.layout===2?1:2] : [3,state.layout===2?2:1];
  const bars = channels.map((name,i)=>{
    const fill = h('i'), a = h('b'), b = h('b'), reading = h('output',{'aria-label':name+' pulse width'});
    return {fill,a,b,reading, row:el('div','channel',el('span','name',(i+1)+'  '+name),el('div','meter',fill,a,b),reading)};
  });
  const modeLabel = el('strong','current'), modePanel = el('div','modes');
  const selectors = slots.map((slot,i)=>{
    const picker = h('select',{'aria-label':'Flight mode slot '+slot},h('option',{value:''},'Choose…'),
      ...modes.map(m=>h('option',{value:m},m)));
    picker.onchange = () => { assignments[i]=picker.value; update(); };
    const label = h('span',{},'Slot '+slot);
    modePanel.append(h('label',{},label,picker));
    return {picker,label};
  });
  const monitor = el('section','monitor',
    el('div','title',h('strong',{},'Mission Planner'),status),
    el('div','crumb','SETUP  /  Mandatory Hardware  /  ',modeLabel),
    ...bars.map(b=>b.row),modePanel, el('div','legend','Pulse width in microseconds · Red marks show stick limits'));
  const switches = [-1,0,1].map((v,i)=>btn(['A','B','C'][i],()=>change(4,v)));
  const bank = el('div','bank',h('span',{},'CH5'),...switches);
  // Keep the three detents keyboard clickable, and slide between them with a finger.
  let sliding;
  bank.onpointerdown = e=>{
    if(e.button!==0 || !switches.includes(e.target)) return;
    sliding=e.pointerId; e.target.setPointerCapture(sliding);
    change(4,switches.indexOf(e.target)-1);
  };
  bank.onpointermove = e=>{
    if(sliding!==e.pointerId)return;
    const mid=switches[1].getBoundingClientRect();
    change(4,e.clientX<mid.left?-1:e.clientX>mid.right?1:0);
  };
  bank.onpointerup=bank.onpointercancel=bank.onlostpointercapture=()=>{sliding=undefined;};
  for(const b of switches) b.addEventListener('click',e=>{
    if(e.detail) e.stopImmediatePropagation();
  },true);
  const aux = btn('AUX',()=>change(5,-values[5]),'rc-aux');
  const sticks = [0,1].map(side=>{
    const knob = el('i','knob'), horizontal = h('span'), vertical = h('span');
    const cue = h('span',{class:'rc-cue','aria-hidden':'true'});
    const pad = h('button',{class:'rc-pad'},cue,knob);
    let pointer;
    const move = e=>{
      if(pointer!==e.pointerId)return;
      const box=pad.getBoundingClientRect(), [x,y]=axes(side);
      change(x,clamp((e.clientX-box.left-box.width/2)/(box.width*.38)));
      change(y,clamp((box.top+box.height/2-e.clientY)/(box.height*.38)));
    };
    pad.onpointerdown = e=>{
      if(e.button!==0 || pointer!==undefined)return;
      pointer=e.pointerId; pad.setPointerCapture(pointer); move(e);
    };
    pad.onpointermove = move;
    pad.onlostpointercapture = pad.onpointercancel = pad.onpointerup = e=>{
      if(pointer!==e.pointerId)return;
      pointer=undefined;
      for(const ch of axes(side)) if(ch!==2)change(ch,0);
    };
    pad.onkeydown = e=>{
      const [x,y]=axes(side);
      const keys={ArrowUp:[y,1],ArrowDown:[y,-1],ArrowLeft:[x,-1],ArrowRight:[x,1]};
      if(keys[e.key]) { e.preventDefault(); change(...keys[e.key]); }
      if(e.key==='Home' || e.key===' ') { e.preventDefault(); change(x,0); change(y,y===2?-1:0); }
    };
    pad.onkeyup = e=>{
      const [x,y]=axes(side);
      if(['ArrowLeft','ArrowRight'].includes(e.key))change(x,0);
      if(y!==2 && ['ArrowUp','ArrowDown'].includes(e.key))change(y,0);
    };
    return {pad,cue,knob,horizontal,vertical,box:el('div','stick',vertical,pad,horizontal)};
  });
  function labelSticks(){
    sticks.forEach((stick,i)=>{
      const [x,y]=axes(i).map(ch=>channels[ch]);
      stick.horizontal.textContent='↔ '+x;
      stick.vertical.textContent='↕ '+y;
      stick.pad.setAttribute('aria-label',(i?'Right':'Left')+' stick. '+x+' horizontally, '+y+' vertically. Use arrow keys. Home resets.');
    });
  }
  const tx = el('section','tx',
    el('div','txhead',h('b',{},'VIRTUAL RADIO'),layout),
    el('div','case',
      el('div','switches',bank,aux),
      el('div','gimbals',sticks[0].box,el('div','grille','▰','▰','▰'),sticks[1].box)),
    el('div','legend','Drag or tap either stick · Throttle stays where you leave it'));
  const restart=btn('Restart',reset);
  const backLabel='Back to setup';
  const close=btn(backLabel,()=>dialog.close());
  const coach=el('div','coach',hint,action);
  dialog.append(el('div','head',h('strong',{},'Radio practice'),restart,close),track,
    el('div','desk',monitor,tx),coach,
    el('div','foot','Simulation only · No hardware connected'));
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  layout.onchange=()=>{state.layout=Number(layout.value);reset();};
  function reset(){
    state.phase=0;
    values.splice(0,6,0,0,-1,0,-1,-1);
    low.length=high.length=0;
    verified.clear(); assignments.fill('');
    selectors.forEach(({picker})=>{picker.value='';});
    labelSticks(); update();
  }
  function change(ch,value){
    values[ch]=value;
    if(state.phase===1){
      low[ch]=Math.min(low[ch],value);
      high[ch]=Math.max(high[ch],value);
    }
    if(state.phase===4 && ch===4)verified.add(modeIndex());
    update();
  }
  function missing(){
    const i=values.findIndex((_,j)=>low[j]>-.98 || high[j]<.98);
    if(i<0)return '';
    if(i===4)return 'Tap A and C on the CH5 switch.';
    if(i===5)return 'Tap AUX to record its other position.';
    const side=axes(0).includes(i)?0:1;
    const dir=axes(side)[0]===i ? ['left','right'] : ['down','up'];
    const arrow=dir[low[i]>-.98?0:1];
    sticks[side].cue.className='rc-cue '+arrow;
    sticks[side].cue.textContent=({left:'←',right:'→',up:'↑',down:'↓'})[arrow];
    return 'Move the '+(side?'right':'left')+' stick fully '+arrow+' for '+channels[i].toLowerCase()+'.';
  }
  function advance(){
    if(action.disabled)return;
    if(state.phase===5){dialog.close();onContinue?.();return;}
    state.phase++;
    if(state.phase===5 && typeof onComplete==='function')onComplete();
    if(state.phase===1){low.push(...values);high.push(...values);}
    if(state.phase===4)verified.add(modeIndex());
    update();
  }
  function update(){
    const p=state.phase, m=modeIndex();
    if(track.childNodes.length===0 || track.phase!==p){
      track.phase=p;
      track.replaceChildren(...steps.map((s,i)=>el('span',i===p?'now':i<p?'done':'later',(i<p?'✓ ':'' )+s)));
    }
    status.textContent=p?'● Connected':'○ Offline';
    status.className='rc-status'+(p?' linked':'');
    layout.disabled=p!==0;
    modeLabel.textContent=p>=3?'Flight Modes':'Radio Calibration';
    bars.forEach(({fill,a,b,reading,row},i)=>{
      const signal=v=>50+50*(i===1?-v:v);
      const percent=signal(values[i]);
      fill.style.width=(p?percent:0)+'%';
      reading.textContent=p?String(Math.round(1000+10*percent)):'—';
      row.className='rc-channel'+(p && low[i]<=-.98 && high[i]>=.98?' recorded':'');
      a.hidden=b.hidden=!p;
      if(p){a.style.left=signal(low[i])+'%';b.style.left=signal(high[i])+'%';}
    });
    sticks.forEach(({knob},side)=>{
      const [x,y]=axes(side);
      knob.style.left=(50+values[x]*38)+'%';knob.style.top=(50-values[y]*38)+'%';
    });
    switches.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===m)));
    aux.setAttribute('aria-pressed',String(values[5]>0));
    aux.textContent='AUX '+(values[5]>0?'↑':'↓');
    modePanel.hidden=p<3;
    selectors.forEach(({picker,label},i)=>{
      picker.disabled=p!==3 || m!==i;
      label.textContent=(verified.has(i)?'✓ ':'')+'ABC'[i]+' · Slot '+slots[i];
      label.className=i===m?'rc-lit':'';
    });
    for(const stick of sticks)stick.cue.textContent='';
    let message='',ready=true;
    if(!p)message='Keep Mode 2 to start. Tap Calibrate Radio.';
    if(p===1){
      const next=missing();
      ready=!next;
      message=ready?'All six channels recorded. Finish the range check.':next+' Red lines remember your limits.';
    }
    if(p===2){
      ready=values[2]===-1 && [0,1,3].every(i=>values[i]===0);
      message=ready?'Throttle is low and steering is centered. Confirm the simulated calibration.':'Release the sticks. Pull the '+(state.layout===2?'left':'right')+' stick straight down to idle.';
    }
    if(p===3){
      const next=assignments.findIndex((v,i)=>v!==modes[i]);
      ready=next<0;
      message=ready?'All three example modes match. Save them to the simulator.':m!==next?'Tap CH5 switch '+'ABC'[next]+' to highlight slot '+slots[next]+'.':'Choose '+modes[m]+' for '+ 'ABC'[m]+'. '+['Self-level the drone.','Hold altitude.','Hold position with a good position estimate.'][m];
    }
    if(p===4){
      ready=verified.size===3;
      message='Active mode: '+assignments[m]+'. '+(ready?'All positions verified.':'Select '+ 'ABC'[[0,1,2].find(i=>!verified.has(i))]+' on CH5 to check its mode.');
    }
    if(p===5)message='✓ Six channels calibrated and three modes verified in practice. Real hardware still needs its own checks.';
    if(hint.textContent!==message)hint.textContent=message;
    action.textContent=['Calibrate Radio','Done','OK','Save modes','Finish',(onContinue?'Sensors →':backLabel)][p];
    action.disabled=!ready;
  }
  reset();
}
