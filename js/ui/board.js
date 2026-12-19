import {h} from './panels.js';
import {CARRIERS,WIRING_SOURCES as sources} from '../wiring.js';

const hints={
  CAN1:['Sensor messages','Here4 sends position and compass data. No messages? Check the selected CAN bus and device list.','here4'],
  CAN2:['Second sensor bus','A matching plug still needs a configured bus. Follow the port assigned in your plan.','cubeid'],
  GPS1:['Serial navigation','This port speaks serial. The Here4 in this exercise uses DroneCAN.','cube'],
  TELEM1:['Telemetry','The radio relays flight data to a computer. Without it, the wireless link is missing.','sik'],
  TELEM2:['Second serial link','A serial device needs matching protocol and speed settings on this port.','cube'],
  RCIN:['Stick commands','The receiver sends pilot commands here. No input means the radio bars stay still.','rx'],
  POWER1:['Power and readings','The separate PM07 sends regulated power and battery readings to the Cube.','pdb'],
  POWER2:['Backup power','An additional compatible power source can provide redundancy.','cube'],
  PWR:['Battery input','Kore distributes power and measures the battery. There is no reverse polarity protection.','battery'],
  AUX:['Extra outputs','Accessories may need their own regulated supply. Check the rail voltage.','cube'],
  MAIN:['Motor commands','A numbered output controls an ESC. Actual motor position depends on the assigned function.','esc'],
  ADSB:['Aircraft messages','The built-in receiver uses internal Serial 5. No external telemetry socket is needed.','cube'],
  SBUS:['Output only','Kore SBUS is an output. Use PPM for receiver input.','cube']
};
export const manual=(label,url)=>h('a',{class:'ws-doc',href:url,target:'_blank',rel:'noopener'},label+' ↗');

// Abstract connector silhouettes convey family only. Never present pin order.
export function plug(label,kind){
  const type=/^CAN|Here4|CubeID/.test(label)?'bus':/POWER[12]|FMU|TELEM|TLM|SiK/.test(label)?'data':
    /XT60|^Battery/.test(label)&&kind!=='pads'?'xt':/pads/.test(label)||kind==='pads'?'pads':
    kind==='phase'?'phase':/MAIN |RCIN|signal|SBUS/.test(label)?'servo':'pair';
  return h('span',{class:'plug '+type,'aria-hidden':'true'},...Array.from({length:({bus:4,data:6,phase:3,servo:3})[type]||2},()=>h('b')));
}

export function exploreBoard({draggable,plan,pane,button,highlight,say,back}){
  let carrier=plan.carrier;
  function draw(key){
    const kore=carrier.id==='kore', current=carrier.id===plan.carrier.id;
    const face=h('div',{class:'pcb '+carrier.id});
    const info=h('div',{class:'port-detail',role:'status'});
    const zoom=button('Zoom +',()=>{
      const on=face.classList.toggle('zoom');
      zoom.textContent=on?'Fit':'Zoom +';
      zoom.setAttribute('aria-pressed',String(on));
    });
    const tabs=h('div',{class:'ws-pills'},...[CARRIERS.std,CARRIERS.kore].map(c=>button(
      (c.id==='std'?'ADS-B':'Kore')+(c.id===plan.carrier.id?' · yours':''),()=>{carrier=c;draw('RCIN');},c.id===carrier.id?'on':'')),zoom);
    const ports=[...carrier.ports,{id:'MAIN',label:'MAIN 1–8',conn:carrier.main.conn},
      kore?{id:'SBUS',label:'SBUS',conn:'Output'}:{id:'ADSB',label:'ADS-B',conn:'Internal Serial 5'}];
    const keys=new Map();
    const leads=plan.links.filter(l=>['here4','cubeid','sik','rx','pm07fmu','batt'].includes(l.id) && ports.some(p=>p.id===l.toPort));
    const picker=h('select',{'aria-label':'Practice a cable on this board'},h('option',{value:''},'Explore ports'),
      ...leads.map(l=>h('option',{value:l.id},l.from)));
    let active;
    const matched=new Set();
    function practice(link){
      picker.value=link?.id||'';
      picker.onchange();
      picker.scrollIntoView({block:'start'});
      if(link)lead.focus({preventScroll:true});
    }
    const lead=button('',()=>say('Tap a matching port on the board'),'ws-part pcb-lead');
    lead.hidden=true;
    draggable(lead,()=>[...keys.values()]);
    picker.onchange=()=>{
      active=leads.find(l=>l.id===picker.value);
      lead.hidden=!active;
      picker.nextElementSibling.hidden=!!active;
      face.classList.remove('mismatch');
      info.classList.remove('mismatch');
      if(!active){select(ports[0]);return;}
      for(const b of keys.values())b.setAttribute('aria-pressed','false');
      lead.replaceChildren(plug(active.from,active.toPort==='PWR'?'pads':active.kind),active.from);
      info.replaceChildren('Match the cable to the port assigned in your plan.');
      highlight(['cube',active.slot]);
      say('Drag the cable or tap its port');
    };
    function select(p){
      for(const [id,b] of keys)b.setAttribute('aria-pressed',String(id===p.id));
      face.classList.toggle('mismatch',!!active && active.toPort!==p.id);
      info.classList.toggle('mismatch',!!active && active.toPort!==p.id);
      if(active){
        const ok=active.toPort===p.id;
        const same=active.toPort.replace(/\d+$/,'')===p.id.replace(/\d+$/,'');
        const message=ok?'✓ '+active.from+' → '+active.to:same?'Fits this family · check the assigned port':'Try again · '+(p.note||hints[p.id]?.[1]||'Check the connector type.');
        say(ok?message:same?message:'Different function · try another port');
        if(ok)matched.add(active.id);
        const remaining=leads.find(l=>!matched.has(l.id));
        const action=ok?button(remaining?'Next cable →':'Finish practice ✓',()=>remaining?practice(remaining):back(),'primary pcb-next'):
          button('Show the port',()=>{
            const target=keys.get(active.toPort);
            target.scrollIntoView({block:'nearest',inline:'nearest'});
            target.focus({preventScroll:true});
            say('Tap '+active.to+' to connect');
          });
        info.replaceChildren(h('strong',{},message),h('div',{},action,
          h('small',{},matched.size+' / '+leads.length+' matched')),
          ...(ok?[h('details',{},h('summary',{},'Why this port?'),h('p',{},active.detail),manual('Check the manual',active.src||carrier.src))]:[]));
        action.scrollIntoView({block:'nearest'});
        return;
      }
      const link=current && plan.links.find(l=>l.toPort===p.id || (p.id==='MAIN' && l.id==='sig1'));
      const [name,job,slot]=hints[p.id]||['Accessory supply','Check voltage and current limits before choosing a load.','pdb'];
      const device=link?.slot||slot;
      highlight(current && link?['cube',device]:['cube']);
      say(current && link?link.from+' → '+link.to:current?'Carrier on your drone':'Board preview · design unchanged');
      info.replaceChildren(h('strong',{},name+' · '+(p.ref||p.label)),
        h('div',{},p.conn),h('p',{},p.note||job),
        ...(link?[h('b',{},link.from+' → '+link.to)]:[]),
        manual('Board manual',p.id==='ADSB'?sources.adsb:carrier.src),
        ...(p.id==='CAN1'?[manual('Here4 manual',sources.here4)]:[]));
      if(face.isConnected)info.firstElementChild.scrollIntoView({block:'nearest'});
    }
    for(const [i,p] of ports.entries()){
      if(i===5)face.append(h('div',{class:'chip'},'CUBE ORANGE+'));
      const b=button(p.id==='RCIN'&&kore?'PPM':p.id==='PWR'?'MAIN PWR':p.id==='ADSB'?'ADS-B':p.label.split(' · ')[0],()=>select(p),'port');
      b.setAttribute('data-port',p.id);
      keys.set(p.id,b);face.append(b);
    }
    pane.replaceChildren(button('← Back to wiring',back),tabs,
      h('div',{class:'power-flow'},kore?'Battery → Kore → Cube':'Battery → PM07 → Cube'),
      ...(current?[h('div',{class:'board-picker'},picker,button('Try a cable',()=>practice(leads.find(l=>!matched.has(l.id))||leads[0]),'try-lead')),lead]:[]),
      h('div',{class:'pcb-scroll'},face),info,
      h('small',{},'Functional map only. Use the manual for physical locations and pin order.'),
      h('p',{},kore?'Kore measures the battery on board. MAIN outputs sit at the corners.':'This design uses a separate power monitor. The ADS-B receiver is built into the carrier.'),
      button('Return to wiring →',back,'primary'));
    select(ports.find(p=>p.id===key)||ports[0]);pane.scrollTop=0;
  }
  draw('RCIN');
}
