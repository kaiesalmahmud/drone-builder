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
  if(/^escP\d+$/.test(id))return {key:'ESC',action:'Tap any pair of corner power pads',hint:'One power pair feeds each speed controller. This step groups all ESC power leads.'};
  if(/^ph\d+$/.test(id))return {action:'ESC → motor',hint:'Off board · Three leads go directly from each speed controller to its motor.'};
  if(id==='ruko')return {action:'Standalone beacon',hint:'Off board · This beacon has its own battery.'};
  if(id==='ubecout' && link.to.startsWith('Payload'))return {action:'Regulator → payload',hint:'Off board · The payload connects directly to the regulator.'};
  if(id==='ubec')return {key:'PWR',action:'Tap MAIN PWR',hint:'The regulator takes battery power from the same supply as the ESCs.'};
  const key=link.toPort;
  if(key?.startsWith('MAIN')){
    const output=Number(key.slice(4));
    const corner=koreCorners.find(c=>c.outputs.includes(output));
    if(corner)return {key,action:'Tap MAIN '+output+' for '+link.from.replace(' signal',''),
      hint:corner.name+' · '+(corner.outputs[0]===output?'Top':'Middle')+' row on the side header. The bottom row powers lights.'};
  }
  const hint={
    PWR:'Battery input · Look for two large flat pads below the orange Cube.',
    CAN1:'Four-pin socket · Left of the USB port, just above the Cube.',
    CAN2:'Four-pin socket · Second row, left side.',
    TELEM1:'Six-pin socket · Right end of the front row.',
    RCIN:'Receiver input · Below SBUS on the right. SBUS is an output here.',
    AUX:'Accessory rail · Right of the Cube, above SBUS.',
    J19:'Payload power · Five-pin socket above the Cube, on the right.'
  }[key];
  if(hint)return {key,action:'Tap '+ports[key][0]+' for '+({
    batt:'the battery',rx:'the receiver',here4:'Here4',cubeid:'CubeID',sik:'the radio',ubecout:'accessories',payload:'the payload'
  }[id]||link.from),hint};
  return {action:link.to,hint:'Use the diagram to check this connection.'};
}

export function koreMap({link,completed,onConnect}){
  const target=link && koreTarget(link);
  const attached=new Map();
  for(const l of completed){
    const k=koreTarget(l).key;
    if(!k)continue;
    const name=l.motor?l.to+' → '+l.from.replace(' signal',''):
      k==='ESC'?'ESC power leads':l.id==='ubec'?'Regulator':l.id==='payload'||l.id==='ubecout'?l.to:l.from;
    attached.set(k,[...(attached.get(k)||[]),name]);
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
      onclick:()=>{
        if(active && !matched){onConnect();return;}
        const devices=keys.flatMap(key=>attached.get(key)||[]);
        const detail=devices.length?(numbers?'':label+' · ')+devices.join(' · '):label+' · '+job;
        message.textContent=detail+(target && !matched?' · '+target.action:'');
      }},numbers?[numbers[0],' / ',numbers[1]]:label);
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
    message.textContent=!target?'Connected ports · Tap a label to inspect it':ok?'✓ '+result:target.action;
  }
  root.append(message);
  return {root,update,target};
}
