import { koreMap } from './koreMap.js';
import { portCue, cableEnd } from './hardware.js';
import { h } from './panels.js';

// A functional diagram, not a connector pinout. The exercise starts with the
// loose end of a cable, which isn't necessarily the sender of the signal.
export function describeConnection(link,plan) {
  const {id,kind,from,to}=link;
  const kore=plan.carrier.id==='kore';
  const pix=plan.carrier.id==='pix6c', gps=pix?'GPS':'Here4';
  const board=kore?'Kore carrier':pix?'PM02 power module':'PM07 power board';
  const motor=id.match(/^(escP|sig|ph)(\d+)$/);
  const family=motor?.[1] || id, n=motor?.[2];
  const controller=['board','Flight controller'];
  const esc=['esc','Speed controller'];
  const power=['board',board];
  const rows={
    batt:[['battery','Battery'],power,'Battery input',kore
      ? 'Kore holds the Cube flight controller and distributes battery power. Look for two flat metal pads marked + and −.'
      : pix ? 'The PM02 sits between the battery and the distribution board. Its yellow XT60 plug takes battery power.'
      : 'The PM07 is a separate power board. Its yellow XT60 plug takes battery power for the speed controllers.'],
    pm07fmu:[power,controller,'Controller supply',`The ${board} sends power and battery readings to the flight controller through one 6-pin cable.`],
    escP:[power,esc,'Motor supply','This pair supplies DC power. A separate signal tells the speed controller how fast to run the motor.'],
    sig:[esc,controller,'Motor command','The flight controller sends a speed command to the ESC through a header, a row of three pins.'],
    ph:[esc,['motor','Brushless motor'],'Motor drive','The ESC switches current through three motor phases to make the rotor turn.'],
    here4:[['here4','Navigation'],controller,'Navigation data',pix ? 'The controller receives position and compass data over one serial cable, together with the safety switch.' : 'The controller receives position and compass data over DroneCAN. The GPS name alone does not identify the port.'],
    cubeid:[['board','Remote ID'],controller,'Remote ID data','CubeID exchanges messages with the flight controller on the assigned CAN bus.'],
    sik:[['rx','Data radio'],controller,'Telemetry','The radio carries flight data to the ground station and commands back to the controller.'],
    rx:[['rx','Receiver'],controller,'Pilot commands','The receiver sends stick and switch positions to an input on the flight controller.'],
    ubec:[power,['board','Regulator'],'Regulator input','The UBEC converts battery voltage to a lower voltage for accessories.'],
    ubecout:[['board','Regulator'],['board',to.startsWith('Payload')?'Payload':'Accessories'],'Regulated supply','The load takes power from the UBEC output. Check the required voltage before connecting hardware.'],
    payload:[power,['board','Payload'],'Payload supply','The carrier supplies the payload through a dedicated output. Check the load against the output rating.'],
    ruko:[['rx','Remote ID'],null,'Standalone device','This beacon has its own battery and broadcasts independently.']
  };
  const [part,other,title,description]=rows[family];
  const plug={icon:part[0],name:part[1],terminal:from};
  const socket=other && {icon:other[0],name:other[1],terminal:to,answer:true};
  const reverse=family==='sig';
  const left=reverse?socket:plug, right=reverse?plug:socket;
  const channel={power:'DC power',signal:reverse?'PWM':'SBUS',phase:'3 phases',can:'DroneCAN',serial:'Serial',none:'No cable'}[kind];
  const arrow=kind==='none'?'':kind==='serial'||kind==='can'?'↔':kind==='phase'?'—':'→';
  const question={
    batt:'Which input takes battery power?',
    pm07fmu:'Where does the power module cable connect?',
    escP:'Which device takes power from these ESC pads?',
    sig:'Which output controls ESC '+n+'?',
    ph:'Which motor does ESC '+n+' drive?',
    here4:'Which port connects to the '+gps+'?',
    cubeid:'Which port does this plan assign to CubeID?',
    sik:'Which port connects to the telemetry radio?',
    rx:'Which input receives the pilot’s commands?',
    ubec:'What connects to the battery power pads?',
    ubecout:'What does the regulator power in this build?',
    payload:'What uses the dedicated carrier output?',
    ruko:'How does this beacon operate?'
  }[family];
  return {left,right,channel,title,description,kind,arrow,question};
}

export function connectionView({plan,link,glyph,completed=[],onConnect,preferDiagram=false,onView}) {
  const root=h('div',{class:'connection-view'});
  const figure=h('div',{class:'connection-figure'});
  const connections=plan.links.map(l=>describeConnection(l,plan));
  const picker=h('select',{'aria-label':'Inspect a connection'},
    ...connections.map(({left,arrow,right},i)=>h('option',{value:i},
      right?left.terminal+' '+arrow+' '+right.terminal:left.terminal+' · standalone')));
  const toolbar=h('div',{class:'connection-bar'});
  const referenceInfo=h('section',{class:'wire-reference'});
  const exercise=link && describeConnection(link,plan);
  const map=plan.carrier.id==='kore' && koreMap({link,completed,onConnect});
  let matched=false, reference=!map&&!exercise, board=!!map && (!exercise || !preferDiagram);
  function switchMode(){
    board=!board;
    if(exercise){preferDiagram=!board;onView?.(preferDiagram);}
    reference=!board && !exercise;
    render();
  }
  const switchView=h('button',{class:'map-toggle',onclick:switchMode});
  function render(){
    const entry=reference||!exercise?connections[Number(picker.value)||0]:exercise;
    const {left,right,channel,title,description,kind,arrow}=entry;
    const known=reference||matched;
    const node=part=>{
      const pending=part.answer&&!known;
      const cue=part.answer && known && portCue(part.terminal,plan.carrier);
      return h('div',{class:'connection-node'+(pending?' pending':'')},
        cue?.shape?cableEnd(part.terminal,null,false,cue):glyph(part.icon),
        h('strong',{},part.name),h('span',{class:'terminal'},pending?'?':part.terminal.replace(/^Battery /,'')),
        cue && h('small',{},cue.type));
    };
    const line=(label,dir)=>h('div',{class:'flow-line '+dir},h('span',{},label));
    const bridge=h('div',{class:'connection-bridge','aria-hidden':'true'},
      ...(kind==='power'?[line('+ Supply','forward'),line('Return','reverse')]:
        kind==='phase'?[line(channel,'phase')]:[line(channel,arrow==='↔'?'both':'forward')]));
    const label=p=>p.answer&&!known?p.name:[p.terminal,p.answer && portCue(p.terminal,plan.carrier)?.type].filter(Boolean).join(', ');
    figure.className='connection-figure '+kind;
    figure.replaceChildren(h('h2',{},title),
      h('div',{class:'connection-circuit'+(known?' resolved':''),role:'img',
        'aria-label':right?label(left)+' '+arrow+' '+label(right)+' · '+channel:label(left)+' · no cable'},
        node(left),...(right?[bridge,node(right)]:[])),
      h('p',{},description));
    if(map){
      map.root.hidden=!board;
      figure.hidden=board;
      switchView.textContent=board?(exercise?'Diagram':'Reference'):'Board';
      switchView.hidden=reference && !!exercise;
      map.update(matched);
    }
    picker.hidden=!reference;
    referenceInfo.hidden=!reference;
    if(reference && exercise){
      const selected=plan.links[Number(picker.value)||0];
      referenceInfo.replaceChildren(h('small',{},'Reference, your progress is kept'),
        h('h3',{},title),h('p',{},selected.conn),h('p',{},selected.detail),
        h('button',{class:'primary',onclick:toggleReference},'Resume wiring'));
    }
    toggle.textContent=reference?'Back to wiring':'Reference';
    heading.textContent=board?'Kore · ↑ Front':reference?'Connection reference':known?'Matched':'Connection diagram';
  }
  const heading=h('span',{});
  function toggleReference(){
    reference=!reference;
    board=!!map&&!reference&&!preferDiagram;
    render();
    onView?.(preferDiagram);
  }
  const toggle=h('button',{class:'connection-toggle',onclick:toggleReference});
  picker.onchange=render;
  if(link)picker.value=String(plan.links.indexOf(link));
  toolbar.append(heading);
  if(map)toolbar.append(switchView);
  if(link)toolbar.append(toggle);
  root.append(toolbar,picker,figure);
  if(map)root.append(map.root);
  render();
  return {root,referenceInfo,locate:()=>map?.locate(),onBoard:()=>board,showBoard(){if(map&&!board)switchMode();},question:exercise?.question,target:map?.target,update(ok){matched=ok;if(reference)board=!!map&&!preferDiagram;reference=false;render();}};
}
