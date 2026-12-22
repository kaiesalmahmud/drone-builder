import {koreCorners} from './koreMap.js';
import {drawCarrier,cableEnd} from './hardware.js';
import {h} from './panels.js';
import {CARRIERS,WIRING_SOURCES as sources} from '../wiring.js';

const hints={
  CAN1:['Sensor messages','Here4 sends position and compass data. No messages? Check the selected CAN bus and device list.','here4'],
  CAN2:['Second sensor bus','A matching plug still needs a configured bus. Follow the port assigned in your plan.','cubeid'],
  GPS1:['Serial navigation','This port speaks serial. The Here4 in this exercise uses DroneCAN.','cube'],
  TELEM1:['Telemetry','The radio relays flight data to a computer. Without it, the wireless link is missing.','sik'],
  TELEM2:['Second serial link','A serial device needs matching protocol and speed settings on this port.','cube'],
  RCIN:['Stick commands','The receiver sends pilot commands here. No input means the radio bars stay still.','rx'],
  POWER1:['Power and readings','The PM07 is a separate power board. It sends power and battery readings to the Cube.','pdb'],
  POWER2:['Backup power','An additional compatible power source can provide redundancy.','cube'],
  PWR:['Battery input','Kore distributes power and measures the battery. There is no reverse polarity protection.','battery'],
  AUX:['Extra outputs','Accessories may need their own regulated supply. Check the rail voltage.','cube'],
  MAIN:['Motor commands','A numbered output controls an ESC. Actual motor position depends on the assigned function.','esc'],
  ADSB:['Aircraft messages','The built-in receiver uses internal Serial 5. No external telemetry socket is needed.','cube'],
  SBUS:['Output only','SBUS here is an output. Receiver input is PPM on Kore or RCIN on the rear of the ADS-B board.','cube']
};
export const manual=(label,url)=>h('a',{class:'ws-doc',href:url,target:'_blank',rel:'noopener'},label+'');

export const plug=cableEnd;

export function exploreBoard({progress,save,draggable,plan,pane,button,highlight,say,back}){
  // only the two Cube carriers have a board drawing
  let carrier=plan.carrier.id==='pix6c'?CARRIERS.std:plan.carrier;
  function draw(key){
    const kore=carrier.id==='kore', current=carrier.id===plan.carrier.id;
    const face=h('div',{class:'pcb '+carrier.id});
    const art=drawCarrier(face,kore);
    const reference=h('div',{class:'ws-pills board-extra'});
    const labels=button('Hide labels',()=>{
      const off=face.classList.toggle('blind');
      labels.textContent=off?'Show labels':'Hide labels';
      labels.setAttribute('aria-pressed',String(off));
    },'board-labels');
    const info=h('div',{class:'port-detail',role:'status'});
    const zoom=button('Zoom +',()=>{
      const on=face.classList.toggle('zoom');
      zoom.textContent=on?'Fit':'Zoom +';
      zoom.setAttribute('aria-pressed',String(on));
    });
    const tabs=h('div',{class:'ws-pills'},...[CARRIERS.std,CARRIERS.kore].map(c=>button(
      (c.id==='std'?'ADS-B':'Kore')+(c.id===plan.carrier.id?' · yours':''),()=>{carrier=c;draw('RCIN');},c.id===carrier.id?'on':'')),zoom);
    const main=kore?koreCorners.map(({outputs,header})=>({
      id:'MAIN'+outputs[0],label:outputs.join(' / '),point:header,outputs,
      conn:'Top row · MAIN '+outputs[0]+'  /  Middle row · MAIN '+outputs[1],
      note:'Read the rows from the side. The bottom row powers lights.'
    })):[{id:'MAIN',label:'MAIN 1–8',conn:carrier.main.conn}];
    const ports=[...carrier.ports,...main,
      {id:'SBUS',label:'SBUS',conn:'Output'},
      ...(kore?[]:[{id:'ADSB',label:'ADS-B',conn:'Internal Serial 5'}])];
    const keys=new Map();
    const leads=plan.links.filter(l=>['here4','cubeid','sik','rx','pm07fmu','batt'].includes(l.id) && ports.some(p=>p.id===l.toPort));
    const picker=h('select',{'aria-label':'Practice a cable on this board'},h('option',{value:''},'Explore ports'),
      ...leads.map(l=>h('option',{value:l.id},l.from)));
    let active;
    const saved=Array.isArray(progress.matchedCables)?progress.matchedCables:[];
    const matched=new Set(leads.filter(l=>saved.includes(l.id)).map(l=>l.id));
    const count=()=>matched.size+' / '+leads.length+' matched';
    const start=button('',()=>{
      if(matched.size===leads.length){
        matched.clear();
        progress.matchedCables=[];
        save();
      }
      practice(leads.find(l=>!matched.has(l.id)));
    },'try-lead');
    function updateStart(){
      start.textContent=!matched.size?'Try a cable':matched.size===leads.length?'Play again':'Next cable';
    }
    updateStart();
    const score=h('small',{},count());
    function practice(link){
      picker.value=link?.id||'';
      picker.onchange();
      picker.scrollIntoView({block:'start'});
      if(link)lead.focus({preventScroll:true});
    }
    const lead=button('',()=>say('Tap a matching port on the board'),'ws-part pcb-lead');
    const dock=h('div',{class:'cable-dock'},lead);
    const command=h('div',{class:'cable-command'});
    dock.append(command);
    lead.hidden=true;
    draggable(lead,()=>[...keys.values()]);
    picker.onchange=()=>{
      active=leads.find(l=>l.id===picker.value);
      command.replaceChildren();
      art.connect(null);
      lead.hidden=!active;
      start.hidden=!!active;
      score.hidden=!!active;
      for(const b of keys.values())b.classList.remove('target-port');
      face.classList.remove('mismatch');
      info.classList.remove('mismatch');
      if(!active){select(ports[0]);return;}
      for(const b of keys.values())b.setAttribute('aria-pressed','false');
      const clue=({here4:'4 contacts · CAN',cubeid:'4 contacts · CAN',rx:'3 positions · receiver',sik:'Telemetry · check cable version',pm07fmu:'6 positions · power module',batt:'Battery leads · solder pads'})[active.id];
      lead.replaceChildren(plug(active.from,active.toPort==='PWR'?'pads':active.kind,true),h('span',{},active.from,h('small',{},clue)));
      info.replaceChildren('Match the cable to the port assigned in your plan.');
      highlight(['cube',active.slot]);
      say('Drag the cable or tap its port');
    };
    function select(p){
      for(const [id,b] of keys)b.setAttribute('aria-pressed',String(id===p.id));
      face.classList.toggle('mismatch',!!active && active.toPort!==p.id);
      info.classList.toggle('mismatch',!!active && active.toPort!==p.id);
      art.connect(active?.toPort===p.id?p.id:null);
      if(active){
        const ok=active.toPort===p.id;
        const same=active.toPort.replace(/\d+$/,'')===p.id.replace(/\d+$/,'');
        const message=ok?'✓ '+active.from+' → '+active.to:same?'Fits this family · check the assigned port':'Try again · '+(p.note||hints[p.id]?.[1]||'Check the connector type.');
        say(ok?message:same?message:'Different function · try another port');
        if(ok){
          keys.get(p.id).classList.remove('target-port');
          matched.add(active.id);
          progress.matchedCables=[...matched];
          save();
          score.textContent=count();
          updateStart();
        }
        const remaining=leads.find(l=>!matched.has(l.id));
        const action=ok?button(remaining?'Next cable':'Finish practice',()=>remaining?practice(remaining):back(),'primary pcb-next'):
          button('Show the port',()=>{
            const target=keys.get(active.toPort);
            target.classList.add('target-port');
            target.scrollIntoView({block:'nearest',inline:'nearest'});
            target.focus({preventScroll:true});
            say('Tap '+active.to+' to connect');
          });
        command.replaceChildren(action,h('small',{},count()));
        info.replaceChildren(h('strong',{},message),
          ...(ok?[h('details',{},h('summary',{},'Why this port?'),h('p',{},active.detail),manual('Check the manual',active.src||carrier.src))]:[]));
        // Keep the matched socket and cable in view while offering the next lead.
        keys.get(p.id).scrollIntoView({block:'nearest',inline:'nearest'});
        return;
      }
      const links=current?plan.links.filter(l=>p.outputs?p.outputs.some(n=>l.toPort==='MAIN'+n):
        p.id==='MAIN'?!!l.motor:l.toPort===p.id && !(p.id==='AUX' && l.to.startsWith('Payload'))):[];
      const [name,job,slot]=hints[p.outputs?'MAIN':p.id]||['Accessory supply','Check voltage and current limits before choosing a load.','pdb'];
      const paths=links.map(l=>l.motor?l.to+' → '+l.from:l.from+' → '+l.to);
      highlight(links.length?['cube',links[0].slot||slot]:['cube']);
      say(current?paths[0]||name:'Board preview · design unchanged');
      info.replaceChildren(h('strong',{},name+' · '+(p.ref||p.label)),
        h('div',{},p.conn),h('p',{},p.note||job),
        ...paths.map(path=>h('div',{},h('b',{},path))),
        manual('Board manual',p.id==='ADSB'?sources.adsb:carrier.src),
        ...(p.id==='CAN1'?[manual('Here4 manual',sources.here4)]:[]));
      if(face.isConnected)info.firstElementChild.scrollIntoView({block:'nearest'});
    }
    for(const p of ports){
      const b=button(p.id==='RCIN'?(kore?'PPM':'RCIN'):p.id==='PWR'?'MAIN PWR':p.id==='ADSB'?'ADS-B':p.label.split(' · ')[0],()=>select(p),'port');
      b.setAttribute('data-port',p.id);
      keys.set(p.id,b);
      if(!art.place(b,p.id,p.point))reference.append(b);
    }
    pane.replaceChildren(h('div',{class:'board-toolbar'},button('← Back to wiring',back),labels),tabs,
      h('div',{class:'power-flow'},kore?'Battery → Kore carrier → Cube':'Battery → PM07 power board → Cube'),
      ...(current?(leads.length?[h('div',{class:'board-picker'},picker,start),dock]:[]):[
        h('div',{class:'board-preview'},h('small',{},'Preview only · Practice cables on '+(kore?'ADS-B':'Kore')+'.'),
          button('Return to my board',()=>{carrier=plan.carrier;draw('RCIN');}))]),
      h('div',{class:'board-direction'},h('span',{},'↑ Front · Rear ↓'),...(current && leads.length?[score]:[])),
      h('div',{class:'pcb-scroll'},face),info,
      h('small',{},'Top view · spacing enlarged. Wire colors are illustrative. Verify your board revision and pin order in the manual.'),
      manual('Compare with hardware',kore?'https://docs.spektreworks.com/carrier_board_v1_3_1/':'https://docs.px4.io/main/en/flight_controller/cubepilot_cube_orangeplus'),
      ...(reference.children.length?[h('details',{},h('summary',{},'Other board features'),reference)]:[]),
      h('p',{},kore?'Kore measures the battery on board. MAIN outputs sit at the corners.':'This design uses a separate power monitor. The ADS-B receiver is built into the carrier.'),
      button('Return to wiring',back,'primary'));
    select(ports.find(p=>p.id===key)||ports[0]);pane.scrollTop=0;
  }
  draw('RCIN');
}
