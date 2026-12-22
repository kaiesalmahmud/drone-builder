import {h} from './panels.js';

// Test one route at a time on the selected wiring plan. No hardware commands.
export function faultBoard({carrier,links,cells,button,pane,say,highlight,back,reward}){
  const cases=[
    ['rx','Radio','Which input receives stick commands? Pick one, then move the stick or run the test.','Receiver','No channel input','Stick detected'],
    ['here4','GPS','Check for a message from the navigation sensor.','GPS','No position data','Position data received'],
    ['sig1','Motor','Which output controls motor 1 in this plan?','ESC 1','Motor 2 responded','Motor 1 responded'],
    ['batt','Power','Find the missing supply to the power board.','Battery','Board offline','Board powered'],
    ['batt','Voltage','Your design uses '+cells+' cells in series. Which pack matches?','Pack','Voltage mismatch · blocked','Matches this design'],
    ['here4','Compass','Heading shifts when power cables are near the compass. What should you investigate first?','Check','Interference remains','Interference reduced','Sensor placement','Map zoom','Keep the compass away from high-current wiring.'],
    ['batt','Monitor','Voltage disagrees with a reference meter. Which sensor should you check in this build?','Monitor','Reading still differs','Correct sensor selected',carrier==='kore'?'Kore onboard':carrier==='pix6c'?'PM02 power module':'PM07 power board',carrier==='kore'?'PM07 power board':'Kore onboard','Verify the monitor type and calibration against an independent reading.'],
    ...(carrier==='std'?[['batt','ADS-B','No traffic messages in the simulator. Where is the built-in receiver connected?','Inspect','No internal link','Receiver link found','Internal Serial 5','TELEM1','Check receiver configuration and message routing. A quiet sky alone does not prove a fault.']]:[])
  ].filter(([id])=>links.some(l=>l.id===id));
  let index=0;
  const solved=new Set();
  function render(){
    const [id,title,prompt,label,fail,pass,answer,decoy,reason]=cases[index];
    const link=links.find(l=>l.id===id);
    const voltage=title==='Voltage';
    const correct=answer||(voltage?cells+'S':link.to);
    const alternatives={rx:['sik','here4','sig1'],here4:['sik','rx','sig1'],sig1:['sig2'],batt:['pm07fmu','ubec','escP1']};
    const wrong=answer?[decoy]:voltage?[3,4,6,8,10,12].filter(n=>n!==Number(cells)).sort((a,b)=>Math.abs(a-cells)-Math.abs(b-cells)).slice(0,2).map(n=>n+'S')
      :alternatives[id].map(key=>links.find(l=>l.id===key)?.to).filter(Boolean).slice(0,2);
    const choices=wrong.slice();
    choices.splice(Math.floor(Math.random()*(choices.length+1)),0,correct);
    let selected;
    const status=h('div',{class:'diagnostic',role:'status'});
    const strip=h('div',{class:'ws-pills'});
    const action=button('Run test',()=>run(true),'primary run-test');
    const next=button('Next fault',()=>{
      index=cases.findIndex(c=>!solved.has(c[1]));
      render();
    },'primary');
    next.hidden=true;
    action.disabled=true;
    for(const v of choices)strip.append(button(v,e=>{
      selected=v;
      for(const b of strip.children){b.classList.toggle('on',b===e.currentTarget);b.setAttribute('aria-pressed',String(b===e.currentTarget));}
      action.disabled=false;stick.disabled=false;status.classList.remove('ok');
      action.hidden=false;next.hidden=true;status.replaceChildren();say('Run the test to see the result');
      action.scrollIntoView({block:'nearest'});
    }));
    const stick=h('input',{type:'range',min:0,max:100,disabled:true,value:72,'aria-label':'Virtual stick',oninput:()=>run(false)});
    function run(reveal){
      const ok=selected===correct;
      status.classList.toggle('ok',ok);
      status.replaceChildren(ok?'✓ '+pass:'✕ '+fail);
      if(id==='rx')status.append(h('progress',{value:ok?+stick.value:0,max:100,'aria-label':'Received channel'}));
      else if(id==='sig1')status.append(h('div',{class:'test-motors'},...[1,2].map(n=>h('span',{class:n===(ok?1:2)?'spinning':''},''+n))));
      else if(reason)status.append(h('p',{},reason));
      else if(!voltage)status.append(h('b',{},ok?'Online':'Offline'));
      say(ok?'✓ Test passed':voltage?'S counts cells in series':reason?'Review the clue and try again':({rx:'Look for a receiver input',sig1:'Check the motor assignment',here4:'Find the CAN bus in the plan',batt:'Find the main battery input'})[id]);
      next.hidden=!ok;
      action.hidden=ok;
      if(ok){
        const fresh=!solved.has(title);
        solved.add(title);
        const list=pane.querySelector('.fault-list');
        if(list?.firstElementChild){
          list.firstElementChild.textContent='Choose a fault · '+solved.size+' solved';
          list.lastElementChild.children[index].textContent='✓ '+title;
        }
        if(solved.size===cases.length){
          next.hidden=true;
          status.append(h('b',{},'★ All faults solved'));
          if(fresh)reward('Fault detective');
        }
      }
      if(reveal)(next.hidden?status:next).scrollIntoView({block:'nearest'});
    }
    pane.replaceChildren(h('small',{},'Simulated faults · '+(index+1)+' / '+cases.length),
      h('h2',{},title+' test'),h('details',{class:'fault-list'},h('summary',{},'Choose a fault · '+solved.size+' solved'),h('div',{class:'ws-pills'},...cases.map((c,i)=>button((solved.has(c[1])?'✓ ':'')+c[1],()=>{index=i;render();},i===index?'on':'')))),
      h('p',{},prompt),h('strong',{},label+''),strip,...(id==='rx'?[stick]:[]),status,action,next,button('Back to wiring',back));
    highlight(title==='ADS-B'?['cube']:[link.slot,id==='batt'?'pdb':'cube']);
    pane.scrollTop=0;say(voltage?'S counts cells in series':'Choose an answer, then run the test');
  }
  render();
}
