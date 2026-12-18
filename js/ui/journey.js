import { h } from './panels.js';
import { loadJourney, saveJourney, stops, forceAt, names, path, resumeStep } from '../learn/journey.js';
import { PARTS } from '../learn/basics.js';
import { openRadioLab } from './radioLab.js';
import { FlightSim } from '../sim/flight.js';
import { motorRows } from '../assemble.js';
import { practiceRounds, faults } from '../learn/practice.js';

// Original bench sketches. Keep the evidence visible while choosing an action.
function toolDrawing(i){
  const tools=[
    ['Scale','<rect x="78" y="6" width="84" height="34" rx="6"/><path d="M74 42h92l10 24H64z"/><rect x="104" y="49" width="32" height="11" rx="3"/>'],
    ['Hex driver','<path d="M45 36l18-29h34l18 29-18 29H63z"/><path class="issue" d="M65 36l8-13h14l8 13-8 13H73z"/><path d="M145 36h55m-55 0 12-12m-12 12 12 12"/>'],
    ['Stripped lead','<path stroke-width="24" d="M20 36h100"/><path stroke="#ffbb75" d="M120 27h95m-95 6h95m-95 6h95m-95 6h95"/><path class="issue" d="M125 27l20-20m-20 38 20 20"/>'],
    ['Solder bridge','<circle cx="82" cy="36" r="26"/><circle cx="158" cy="36" r="26"/><path d="M70 36h24M82 24v24m64-12h24"/><path class="issue" stroke-width="13" d="M105 36h30"/>'],
    ['Multimeter','<rect x="85" y="4" width="70" height="64" rx="9"/><rect x="94" y="11" width="52" height="17"/><circle cx="120" cy="46" r="12"/><path d="M109 68Q40 73 34 28V9m97 59q69 5 75-40V9"/>'],
    ['Smoke stopper','<path d="M15 36h70m70 0h70"/><rect x="85" y="10" width="70" height="52" rx="9"/><circle class="issue" cx="120" cy="36" r="13"/>'],
    ['Cell checker','<path d="M36 63h168"/><path stroke-width="26" d="M60 60V10m40 50V10m40 50V10"/><path class="issue" stroke-width="26" d="M180 60V33"/>']
  ];
  const [name,drawing]=tools[i];
  return h('div',{class:'j-tool'},h('span',{},name),h('div',{html:'<svg aria-hidden="true" viewBox="0 0 240 72" fill="none" stroke="currentColor" stroke-width="3">'+drawing+'</svg>'}));
}

export function startJourney(api) {
  const {ctx,model,stage,nav,dialog,pane,button,note,say,groups,explore,resetStep,resize}=api;
  const state=loadJourney(), a=ctx.analysis;
  state.current=api.initial;
  localStorage.setItem('ldb.learning','1');
  const extras=stops.map(s=>s[0]).filter(k=>!path.includes(k));
  const titleOf=key=>stops.find(s=>s[0]===key)[1];
  const select=h('select',{'aria-label':'Jump to a step',onchange:()=>go(select.value)});
  const count=h('strong');
  const track=h('div',{class:'j-track','aria-hidden':true});
  const foot=h('footer');
  nav.append(select,count);
  dialog.append(track,foot);
  let next, id, index, replay, generation=0;
  const saved=h('span');
  function save(){
    saved.textContent=saveJourney(state)?'Practice only':'Progress won’t save';
    const option=key=>h('option',{value:key},(state.done.includes(key)?'✓ ':'')+titleOf(key));
    count.textContent=index<0?'Extra':(index+1)+' / '+path.length;
    select.replaceChildren(h('optgroup',{label:'Build, set up and fly'},...path.map(option)),
      h('optgroup',{label:'Optional practice'},...extras.map(option)));
    select.value=id;
    track.replaceChildren(...path.map(key=>h('i',{class:key===id?'current':state.done.includes(key)?'filled':''})));
  }
  function go(key,again=false){
    state.current=key;
    if(again) delete state.rounds[key];
    if(again && ['frame','install','wire'].includes(key)) api.restart(key);
    render(again);
  }
  function continueWith(label,run){
    const action=button(label,run,'primary j-continue');
    next.replaceWith(action);
    next=action;
  }
  const onward={frame:'Electronics',install:'Wiring',wire:'Setup',planner:'Radio',radio:'Sensors',sensors:'Motor tests',bench:'First flight',fly:'Finish'};
  function finish(message){
    if(next.dataset.ready) return;
    if(!state.done.includes(id)) state.done.push(id);
    delete state.rounds[id];
    save();
    next.disabled=false;
    next.className='primary';
    next.dataset.ready='yes';
    next.textContent=index<0?'Return →':onward[id]+' →';
    say('★ '+(message || 'Step complete!'));
  }
  function advance(){
    if(index<0 && resumeStep(state)) return go(resumeStep(state));
    if(index>=0 && index<path.length-1) return go(path[index+1]);
    resetStep();
    pane.removeAttribute('data-step');
    const missing=resumeStep(state);
    if(!missing) localStorage.removeItem('ldb.learning');
    pane.replaceChildren(h('small',{},'★ FLIGHT PRACTICE'),h('h1',{class:'j-award'},'You landed!'),
      note(missing?'You can revisit any steps you skipped.':'You built, connected and flew the practice drone. Now choose parts for your own design.'),
      missing ? button('Continue · '+titleOf(missing),()=>go(missing),'primary') : button('Design your own drone →',api.graduate,'primary'),
      button('Try a repair',()=>go('repair',true)));
    pane.scrollTop=0;
    say('★ Practice flight complete');
    foot.replaceChildren(button('Fly again',()=>go('fly',true)),button('Done',()=>dialog.close()));
  }
  function render(again=false){
    ++generation;
    replay=again;
    resetStep();
    id=state.current;
    index=path.indexOf(id);
    const [,title,,why]=stops.find(s=>s[0]===id);
    save();
    const back=button('← Back',()=>go(path[index-1]));
    back.disabled=index<=0;
    next=button(index<0?'Return →':onward[id]+' →',advance,'j-skip');
    next.disabled=index>=0 && (!state.done.includes(id) || id==='fly' || again);
    foot.replaceChildren(...(index>0?[back]:[]),button('↻ Retry',()=>go(id,true)),next);
    pane.dataset.step=id;
    const phase=index<0?'Optional':index<3?'Build':index<7?'Setup':'Fly';
    pane.replaceChildren(h('small',{},phase+' · ',saved),h('h1',{},title));
    const hideProps=()=>groups.get('prop').forEach(o=>o.visible=false);
    if(['planner','radio','sensors','bench'].includes(id)) hideProps();
    switch(id){
      case 'lift': lift(); break;
      case 'parts': parts(); break;
      case 'choose': api.compare(answer=>finish('Hover time · '+answer)); break;
      case 'frame': case 'install': {
        const first=id==='frame';
        api.fit(first,finish,replay);
        const tips=practiceRounds(a)[id].map(row=>note(row[5]));
        pane.append(h('details',{},h('summary',{},'Fitting tips'),...tips));
        break;
      }
      case 'wire': api.trace(finish,replay,continueWith); break;
      case 'radio':
        say('Next · open the virtual radio');
        const launch=button('🎮 Open virtual radio',()=>openRadioLab(()=>{
          launch.textContent='Practice radio again';
          launch.className='';
          finish('Radio calibrated');
        },advance),'primary');
        pane.append(note('Follow the yellow arrows to move both sticks. Then use the switches to try three flight modes.'),launch);
        break;
      case 'sensors': sensors();break;
      case 'bench': bench(); break;
      case 'fly': hover();break;
      case 'repair': repair();break;
      default: rounds(practiceRounds(a)[id],finish);
    }
    pane.append(h('details',{},h('summary',{},'Why does this matter?'),note(why)));
    pane.scrollTop=0;
    stage.invalidate();
  }

  // Each check presents evidence, a choice and a short explanation before moving on.
  function rounds(list,complete,draw){
    const i=Math.min(list.length,Math.max(0,Number(state.rounds[id])|0));
    if(i===list.length) return complete();
    const [slot,display,prompt,right,wrong,why]=list[i];
    if(slot) explore(slot,id==='spec');
    if(id==='tools') pane.append(toolDrawing(i));
    if(id==='planner') say('Choose a setting for the practice drone');
    draw?.(i);
    const feedback=h('div',{role:'status',class:'j-feedback'});
    const choices=h('div',{class:'j-choices'});
    const choose=answer=>{
      const ok=answer===right;
      clue.remove();
      feedback.replaceChildren(h('b',{},ok?'✓ Correct':'Try the other option'),note(why));
      choices.children[answers.indexOf(answer)].classList.toggle('wrong',!ok);
      if(ok){
        if(id==='tools') pane.querySelector('.j-tool').classList.add('checked');
        for(const b of choices.children) b.disabled=true;
        choices.children[answers.indexOf(right)].classList.add('on');
        if(i+1===list.length && (complete===finish || id==='repair')) complete();
        else continueWith(i+1===list.length?'Start fitting →':'Next check →',()=>{
          state.rounds[id]=i+1; render();
        });
      }
      feedback.scrollIntoView({block:'nearest'});
    };
    const answers=(i+index+state.repairs.length)%2?[wrong,right]:[right,wrong];
    choices.append(...answers.map(label=>button(label,()=>choose(label))));
    const clue=h('details',{},h('summary',{},'Need a clue?'),note(why));
    pane.append(h('div',{class:'j-readout'},list.length>1 && h('small',{},(i+1)+' / '+list.length),h('b',{},display)),note(prompt),choices,feedback,clue);
  }

  function lift(){
    const slider=h('input',{type:'range',min:0,max:100,value:25,'aria-label':'Motor throttle'});
    const read=h('b'), bar=h('i');
    const tick=generation;
    let ratio=0;
    function update(){
      ratio=forceAt(a,+slider.value).ratio;
      const balanced=Math.abs(1-ratio)<.05;
      read.textContent=slider.value+'% throttle · '+ratio.toFixed(2)+'× weight';
      bar.style.width=Math.min(100,ratio*50)+'%';
      model.group.position.y=-model.footY+Math.min(.14,ratio*.10);
      stage.invalidate();
      if(balanced) {
        if(next.dataset.ready) say('★ Balanced! Lift matches weight');
        else finish('Balanced! Lift matches weight');
      }
      else say(ratio<1?'↓ Too little lift · slide right':'↑ Too much lift · slide left');
    }
    pane.append(note('Move the slider until the coloured bar reaches the white line. That’s enough lift to hover.'),
      h('div',{class:'j-readout'},read,h('div',{class:'j-balance'},bar),slider),
      button('− 1%',()=>{slider.stepDown();update();}),button('+ 1%',()=>{slider.stepUp();update();}),
      button('Show me',()=>{
        slider.value=Array.from({length:101},(_,i)=>i).find(i=>Math.abs(forceAt(a,i).ratio-1)<.02);
        update();
      }));
    slider.oninput=update; update();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      let last=performance.now();
      function spin(t){
        if(tick!==generation || !dialog.open) return;
        for(const {mesh} of model.rotors) mesh.rotation.y+=mesh.userData.spinDir*slider.value*.00014*Math.min(50,t-last);
        last=t;
        if(slider.value!=='0') stage.invalidate();
        requestAnimationFrame(spin);
      }
      requestAnimationFrame(spin);
    }
  }
  function parts(){
    const keys=['battery','pdb','esc','motor','prop','cube','rx','here4','frame'];
    const seen=new Set(),card=h('div'),tiles=h('div',{class:'ws-pills'});
    let alone=false;
    function pick(slot,visit=true){
      if(!keys.includes(slot)) return;
      if(visit) pane.scrollTop=0;
      if(visit) seen.add(slot);
      explore(slot,alone);
      tiles.replaceChildren(...keys.map(k=>button((seen.has(k)?'✓ ':'')+names[k],()=>pick(k),k===slot?'on':'')));
      card.replaceChildren(h('h2',{},api.glyph(slot),names[slot]),note(PARTS.find(p=>p[0]===slot)?.[2]),
        button(alone?'See it on the drone':'Inspect in 3D',()=>{alone=!alone;pick(slot);}));
      if(seen.size>=3) finish('Three parts explored');
      else say('Tap three different parts · '+seen.size+' / 3');
    }
    stage.clickCb=hit=>pick(hit.info.slot);
    pane.append(tiles,card);
    pick('battery',false);
  }
  function sensors(){
    const poses=[['Level',0,0],['Left side down',0,1],['Right side down',0,-1],['Nose down',-1,0],['Nose up',1,0],['Upside down',0,2]];
    const face=h('div',{class:'j-readout'}),choices=h('div',{class:'ws-pills'});
    let i=0;
    function prompt(){
      face.textContent=i<6?'▣  '+(i+1)+' / 6 · '+poses[i][0]:'Compass · turn through three axes';
      say(i<6?'Tap the matching pose':'Tap each turn once');
    }
    function turn(j){
      const [,x,z]=poses[j];
      model.group.rotation.set(x*Math.PI/2,0,z*Math.PI/2);
      model.group.position.y=.52;
      resize();
      if(i!==j) return say('Look for '+poses[i][0].toLowerCase());
      const matched=choices.children[order.indexOf(j)];
      matched.textContent='✓ '+poses[j][0];
      matched.disabled=true;
      i++;prompt();
      if(i===6){
        let axes=0;
        face.textContent='Compass · try all three turns';
        choices.replaceChildren(...['Roll · tilt sideways','Pitch · tip the nose','Yaw · turn left or right'].map((label,k)=>button('↻ '+label,e=>{
          model.group.rotation[['z','x','y'][k]]+=Math.PI/2;
          resize(); e.currentTarget.disabled=true;
          if(++axes===3){
            face.textContent='✓ All three turns complete';
            finish('Sensors checked');
          } else face.textContent='Compass · '+axes+' of 3 turns complete';
        })));
      }
    }
    const order=[0,4,3,5,2,1];
    choices.append(...order.map(j=>button(poses[j][0],()=>turn(j))));
    pane.append(face,choices,note('The tilt sensor needs six still poses. The compass needs movement.'));
    prompt();
  }
  function bench(){
    const rows=motorRows(a).rows.sort((a,b)=>a.test.localeCompare(b.test));
    const cases=rows.map(r=>[null,'Test '+r.test+' · '+r.place,'Which way does the highlighted motor turn?',r.spin==='CW'?'Clockwise':'Counterclockwise',r.spin==='CW'?'Counterclockwise':'Clockwise','Test '+r.test+' selects motor '+r.n+' at the '+r.place+'. Check both its location and rotation.']);
    rounds([...cases,...practiceRounds(a).bench],finish,i=>{
      if(i>=4) return;
      const row=rows[i];
      api.markMotor(row.n);
      pane.append(h('div',{class:'j-motors'},...rows.map(r=>h('b',{class:r.test===row.test?'on':''},r.test===row.test?(r.spin==='CW'?'↻':'↺'):r.test))));
      say('Top view · nose ↑ · propellers off');
    });
  }
  function hover(){
    const sim=new FlightSim(a);
    sim.arm(true);
    let step=0;
    const command=['Climb','Hold','Land'],output=h('div',{class:'j-readout'}),buttons=h('div',{class:'ws-pills'});
    const runId=generation;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function highlight(){
      Array.from(buttons.children).forEach((b,i)=>{
        b.disabled=i!==step;
        b.classList.toggle('on',i===step);
        if(i<step) b.textContent='✓ '+command[i];
      });
      if(step<3) say('Tap '+command[step]);
    }
    function run(i){
      if(i!==step)return;
      buttons.children[i].disabled=true;
      const input={thr:[1,.5,0][i],roll:0,pitch:0,yaw:0,mode:'althold'};
      const start=performance.now();
      let elapsed=0;
      say(['Climbing…','Holding height…','Landing…'][i]);
      function tick(now){
        if(runId!==generation || !dialog.open)return;
        const t=reduced?2:Math.min(2000,Math.round(now-start))/1000;
        const dt=t-elapsed;
        if(dt>0)sim.advance(dt,input);
        elapsed=t;
        const altitude=Math.max(0,sim.pos[1]+sim.footY);
        model.group.position.y=-model.footY+altitude*.035;
        if(!reduced) for(const {mesh} of model.rotors)mesh.rotation.y+=mesh.userData.spinDir*dt*10;
        stage.invalidate();
        output.textContent=altitude.toFixed(1)+' m · '+['Climbing','Hovering','Descending'][i];
        if(t<2){requestAnimationFrame(tick);return;}
        step++;
        highlight();
        if(step===3){
          const landed=!sim.crashed && altitude<.1;
          output.textContent=landed?'0.0 m · Landed':'Landing incomplete';
          if(landed)finish('Landed safely!');
          else say('Tap Retry to try again');
        } else output.textContent=altitude.toFixed(1)+' m · '+(step===1?'Ready to hover':'Ready to land');
      }
      tick(start);
    }
    output.textContent='0.0 m · Ready to climb';
    buttons.append(...command.map((label,i)=>button(['↑ ','● ','↓ '][i]+label,()=>run(i))));
    groups.get('prop').forEach(p=>p.visible=false);
    const fit=button('Fit virtual propellers →',()=>{
      groups.get('prop').forEach(p=>p.visible=true);
      stage.invalidate();
      fit.replaceWith(output,buttons);
      highlight();
    },'primary');
    say('Fit the virtual propellers first');
    pane.append(note('Follow the highlighted controls to climb, hover and land.'),fit);
  }
  function repair(){
    const i=state.repairs.length%faults.length;
    const card=faults[i];
    pane.append(h('small',{},'CASE '+(i+1)+' / '+faults.length));
    const solved=()=>{
      state.repairs.push(i);
      finish('Case solved!');
      pane.append(button('Next case →',()=>go('repair',true)));
    };
    rounds([card],solved);
  }
  return render;
}
