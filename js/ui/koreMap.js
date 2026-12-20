import {h} from './panels.js';
import {drawCarrier} from './hardware.js';

// Kore v1.3.1, viewed from above with MAIN PWR at the bottom.
// https://docs.spektreworks.com/carrier_board_v1_3_1/
// MAIN numbers are physical outputs. Never infer the corner from motor position.
export const koreCorners=[
  {outputs:[3,5],name:'Upper left',header:[32,88,61],pads:[50,36,53]},
  {outputs:[1,6],name:'Upper right',header:[320,35,54],pads:[326,87,62]},
  {outputs:[2,8],name:'Lower left',header:[91,347,58],pads:[32,309,54]},
  {outputs:[4,7],name:'Lower right',header:[329,300,52],pads:[293,372,58]}
];
const ports={
  J1:['J1','Battery voltage for a payload'], J14:['J14','5.3 V payload power'],
  GPS1:['GPS1','Serial GPS'], TELEM1:['TLM1','Telemetry radio'], TELEM2:['TLM2','Second serial link'],
  CAN1:['CAN1','DroneCAN data'], CAN2:['CAN2','DroneCAN data'], J19:['J19','Payload power'],
  AUX:['AUX','Accessory rail'], SBUS:['SBUS','Signal output'], RCIN:['PPM','Radio receiver input'],
  PWR:['MAIN PWR','Battery input']
};

export function koreTarget(link){
  const id=link.id;
  if(/^escP\d+$/.test(id))return {key:'ESC',name:'Speed controllers (ESCs)',action:'Tap any gold ESC pad pair',hint:'Each ESC needs power. One tap connects the whole set in this exercise.'};
  if(/^ph\d+$/.test(id))return {name:'Motor leads',action:'Off the board · Choose Connect',hint:'Three wires run directly from each speed controller to its motor.'};
  if(id==='ruko')return {name:'Remote ID beacon',action:'No cable needed · Choose Confirm',hint:'This beacon runs on its own battery.'};
  if(id==='ubecout' && link.to.startsWith('Payload'))return {name:'Payload power',action:'Off the board · Choose Connect',hint:'The payload connects directly to the voltage regulator.'};
  if(id==='ubec')return {key:'PWR',name:'Voltage regulator (UBEC)',action:'Tap MAIN PWR again',hint:'The regulator shares the battery supply and lowers the voltage for accessories.'};
  const key=link.toPort;
  if(key?.startsWith('MAIN')){
    const output=Number(key.slice(4));
    const corner=koreCorners.find(c=>c.outputs.includes(output));
    if(corner)return {key,corner,output,name:'Speed controller '+link.motor.n,
      action:'Tap MAIN '+output+' · '+corner.name,
      hint:'Side view · '+(corner.outputs[0]===output?'Top':'Middle')+' row for the speed signal.'};
  }
  const hint={
    PWR:'Find the two flat metal pads below the orange Cube.',
    CAN1:'Look just above the Cube, left of the USB port.',
    CAN2:'Find the left socket in the second row from the top.',
    TELEM1:'Look at the right end of the top row.',
    RCIN:'Look below SBUS on the right. PPM receives stick commands.',
    AUX:'Look above SBUS, to the right of the Cube.',
    J19:'Find the five-pin socket above the Cube on the right.'
  }[key];
  const name=({batt:link.from,rx:'Radio receiver',here4:'GPS & compass (Here4)',cubeid:'Remote ID (CubeID)',
    sik:'Telemetry radio',ubecout:'Accessory power',payload:'Payload power'})[id]||link.from;
  if(hint)return {key,action:'Tap '+ports[key][0],name,hint};
  return {name,action:link.to,hint:'Use the diagram to check this connection.'};
}

// The board is seen from above, but the three rows are visible from the side.
export function koreGuide(target,glyph,slot){
  const {corner,output}=target;
  const illustration=corner?h('div',{class:'header-side','aria-label':'Side view of the corner pins'},
    ...[...corner.outputs,null].map(n=>h('div',{class:n===output?'selected-row':''},
      h('i',{'aria-hidden':'true'}),n?'MAIN '+n:'Lights'))):glyph(slot);
  return h('div',{class:'location-tip'},illustration,
    h('div',{},h('strong',{},target.name),h('span',{},target.hint)));
}

export function koreMap({link,completed,onConnect}){
  const target=link && koreTarget(link);
  const attached=new Map();
  function device(l){
    const k=koreTarget(l).key;
    return l.motor?l.to+' → '+l.from.replace(' signal',''):
      k==='ESC'?'ESC power leads':l.id==='ubec'?'Regulator':l.id==='payload'||l.id==='ubecout'?l.to:l.from;
  }
  for(const l of completed){
    const k=koreTarget(l).key;
    if(k)attached.set(k,[...(attached.get(k)||[]),device(l)]);
  }
  const face=h('div',{class:'pcb kore-map'});
  const art=drawCarrier(face,true);
  const message=h('div',{class:'map-message',role:'status'});
  const buttons=[];
  let matched=false;
  function add(keys,label,job,point){
    const active=keys.includes(target?.key);
    const numbers=keys.length>1?keys.map(k=>h('span',{},k.slice(4))):null;
    const b=h('button',{class:'port','data-location':keys.join(' '),'aria-label':label+' · '+job,
      onclick:event=>{
        const other=numbers?.findIndex(n=>event?.target===n);
        if(active && !matched && other>=0 && keys[other]!==target.key){
          message.replaceChildren(h('span',{},'Same corner, different row.'),h('strong',{},target.action));
          return;
        }
        if(active && !matched){onConnect();return;}
        const devices=keys.flatMap(key=>attached.get(key)||[]);
        if(active && matched)devices.push(device(link));
        const detail=devices.length?(numbers?'':label+' · ')+devices.join(' · '):label+' · '+job;
        message.replaceChildren(h('span',{},detail),target && !matched? h('strong',{},target.action):'');
      }},numbers?h('span',{class:'output-pair'},...numbers):label);
    art.place(b,keys[0],point);
    buttons.push({b,keys,active,numbers});
  }
  for(const [key,[label,job]] of Object.entries(ports))add([key],label,job);
  for(const {outputs,header,pads} of koreCorners){
    add(outputs.map(n=>'MAIN'+n),outputs.join(' / '),'MAIN outputs '+outputs.join(' and '),header);
    add(['ESC'],'ESC','Power pads',pads);
  }
  const root=h('div',{class:'map-area'},face);
  function update(ok){
    matched=ok;
    for(const {b,keys,active,numbers} of buttons){
      const connected=k=>attached.has(k) || (k===target?.key && ok);
      const filled=keys.every(connected);
      numbers?.forEach((number,i)=>{
        number.classList.toggle('used-output',connected(keys[i]));
        number.classList.toggle('next-output',keys[i]===target?.key && !ok);
      });
      b.classList.toggle('partial',!filled && keys.some(connected));
      b.classList.toggle('mapped',filled);
      b.classList.toggle('wanted',active && !ok);
      b.setAttribute('aria-current',active&&!ok?'step':'false');
    }
    const result=link && (/^escP/.test(link.id)?'All ESC power leads':/^ph/.test(link.id)?'All motor phase leads':
      link.motor?link.to+' → '+link.from:link.from+' → '+link.to);
    message.textContent=!target?'Tap any port to see what’s connected':ok?'✓ '+result:target.action;
  }
  root.append(message);
  return {root,update,target};
}
