import {h} from './panels.js';

// Test one route at a time on the selected wiring plan. No hardware commands.
export function faultBoard({links,button,pane,say,highlight,back,reward}){
  const cases=[
    ['rx','Radio','Move the virtual stick. Watch for a channel response.','Receiver','No channel input','Stick detected'],
    ['here4','GPS','Check for a message from the navigation sensor.','GPS','No position data','Position data received'],
    ['sig1','Motor','Send a command to motor 1. Which motor responds?','ESC 1','Motor 2 responded','Motor 1 responded'],
    ['batt','Power','Find the missing supply to the power board.','Battery','Board offline','Board powered'],
    ['batt','Voltage','The sample controller expects 4S. Which pack matches?','Pack','Voltage mismatch · blocked','Voltage matches']
  ].filter(([id])=>links.some(l=>l.id===id));
  let index=0;
  const solved=new Set();
  function render(){
    const [id,title,prompt,label,fail,pass]=cases[index];
    const link=links.find(l=>l.id===id);
    const correct=title==='Voltage'?'4S':link.to;
    const wrong=title==='Voltage'?'6S':id==='sig1'?'MAIN 2':'Unplugged';
    let selected=wrong;
    const status=h('div',{class:'diagnostic',role:'status'});
    const strip=h('div',{class:'ws-pills'});
    const action=button('Run test',run,'primary run-test');
    const next=button('Next fault →',()=>{index=(index+1)%cases.length;render();});
    next.hidden=true;
    const choices=[correct,wrong];
    if(index%2)choices.reverse();
    for(const v of choices)strip.append(button(v,e=>{
      selected=v;
      for(const b of strip.children)b.classList.toggle('on',b===e.currentTarget);
      next.hidden=true;status.replaceChildren('Ready to test');say('Run the test to see the result');
    },v===selected?'on':''));
    const stick=h('input',{type:'range',min:0,max:100,value:72,'aria-label':'Virtual stick',oninput:run});
    function run(){
      const ok=selected===correct;
      status.classList.toggle('ok',ok);
      status.replaceChildren(ok?'✓ '+pass:'✕ '+fail);
      if(id==='rx')status.append(h('progress',{value:ok?+stick.value:0,max:100,'aria-label':'Received channel'}));
      else if(id==='sig1')status.append(h('div',{class:'test-motors'},...[1,2].map(n=>h('span',{class:n===(ok?1:2)?'spinning':''},'✣ '+n))));
      else status.append(h('b',{},ok?'● ONLINE':'○ OFFLINE'));
      say(ok?'✓ Test passed':'Check the highlighted route');
      next.hidden=!ok;
      if(ok){solved.add(title);if(solved.size===cases.length)reward('Fault detective');}
    }
    pane.replaceChildren(h('small',{},'SIMULATED FAULTS · '+(index+1)+' / '+cases.length),
      h('h2',{},title+' test'),h('div',{class:'ws-pills'},...cases.map((c,i)=>button((solved.has(c[1])?'✓ ':'')+c[1],()=>{index=i;render();},i===index?'on':''))),
      h('p',{},prompt),h('strong',{},label+' →'),strip,...(id==='rx'?[stick]:[]),status,action,next,button('Back to wiring',back));
    highlight([link.slot,id==='batt'?'pdb':'cube']);
    pane.scrollTop=0;run();
  }
  render();
}
