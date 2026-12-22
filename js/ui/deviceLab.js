import {h} from './panels.js';
import {manual} from './board.js';
import {WIRING_SOURCES as docs} from '../wiring.js';

// The learner works on a simulated copy. Never export or apply trial settings.
export function deviceLab(plan,button,back,highlight,complete){
  const kore=plan.carrier.id==='kore';
  const pix=plan.carrier.id==='pix6c', gps=!pix&&plan.links.find(l=>l.id==='here4');
  const tasks=[
    ['Battery monitor','Which part reads battery voltage?',kore?'Kore onboard sensor':pix?'PM02 power module':'PM07 power board',kore?'PM07 power board':'Kore onboard sensor','The battery reading comes from the power distribution hardware.'],
    ['Check voltage','A separate meter reads 15.8 V. Which reading should you use to check the screen?','15.8 V','14.2 V','Use the independent meter reading to check the monitor.'],
    ...(gps?[
      ['Detect Here4','Choose the bus assigned in the wiring plan.',gps.to,'GPS1','Here4 sends DroneCAN messages. A GPS label alone does not identify the protocol.'],
      ['GPS type','Which driver reads those messages?','DroneCAN','Serial GPS','Match the sensor protocol. Check GPS1_TYPE (GPS_TYPE on older firmware).'],
      ['Apply changes','Settings written. The new bus driver is still inactive.','Restart controller','Move the GPS','After a restart, check that the device appears. Detection and satellite lock are separate checks.']
    ]:[]),
    ['Motor mapping','Practice only · Suppose MAIN 2 is assigned to Motor 1. Which motor responds to MAIN 2?','Motor 1','Motor 2','Your wiring plan is unchanged. MAIN identifies the output. The assigned function identifies the motor.']
  ];
  const box=h('section',{class:'mp-sim'});
  let i=0;
  function draw(){
    const done=i===tasks.length;
    if(box.isConnected)box.parentElement.scrollTop=0;
    box.replaceChildren(h('small',{},'Device checks · '+(kore?'Kore':pix?'Pixhawk 6C':'ADS-B')+' · '+Math.min(i+1,tasks.length)+' / '+tasks.length),
      h('progress',{value:i,max:tasks.length,'aria-label':'Device checks'}));
    if(done){
      complete();highlight(null);
      box.append(h('h3',{},'✓ Simulation complete'),h('p',{},'No hardware settings changed. Review your firmware version and board manual before using real equipment.'),
        button('Back to setup',back,'primary'));
      return;
    }
    const [title,question,right,wrong,why]=tasks[i];
    highlight(title==='Motor mapping'?['motor','esc']:i<2?['battery','pdb']:['here4','cube']);
    const result=h('output',{'aria-live':'polite'});
    const screen=h('div',{class:'mp-screen','aria-live':'polite'});
    function update(ok){
      const readout=({
        'Battery monitor':ok?'Monitor detected':'No reading',
        'Check voltage':ok?'15.8 V · matches meter':'14.2 V · mismatch',
        'Detect Here4':ok?gps?.to+' · Here4 found':'Waiting for device',
        'GPS type':ok?'DroneCAN · restart pending':'GPS offline',
        'Apply changes':ok?'Device online · waiting for fix':'Driver inactive',
        'Motor mapping':ok?'MAIN 2 → Motor 1':'MAIN 2 → ?'
      })[title];
      screen.replaceChildren(h('small',{},'Simulated status'),h('strong',{},readout));
      screen.classList.toggle('ok',ok);
      if(title==='Check voltage')screen.append(h('meter',{min:0,max:17,value:ok?15.8:14.2,'aria-label':'Simulated voltage'}));
      if(title==='Motor mapping')screen.append(h('div',{class:'test-motors'},...[1,2].map(n=>h('span',{class:ok&&n===1?'spinning':''},''+n))));
    }
    update(false);
    const next=button(i===tasks.length-1?'Finish checks':'Continue',()=>{i++;draw();},'primary');
    next.hidden=true;
    const options=h('div',{class:'ws-pills'});
    for(const answer of (i%2?[right,wrong]:[wrong,right])){
      options.append(button(answer,e=>{
        const ok=answer===right;
        for(const b of options.children)b.classList.toggle('on',b===e.currentTarget);
        update(ok);
        result.classList.toggle('ok',ok);
        result.textContent=(ok?'✓ ':'Try again · ')+why;
        next.hidden=!ok;
        (ok?next:result).scrollIntoView({block:'nearest'});
      }));
    }
    box.append(h('h3',{},title),screen,h('p',{},question),options,result,next,
      manual('Reference',title==='Check voltage'?'https://ardupilot.org/copter/docs/common-power-module-configuration-in-mission-planner.html':title==='Motor mapping'?docs.kore:i>=2?docs.here4:kore?docs.kore:docs.pm07));
  }
  draw();
  return box;
}
