// Original top views based on the SpektreWorks Kore v1.3.1 drawing and
// PX4 Cube top/rear diagram. Socket spacing expanded for touch. No pinouts.
import {h} from './panels.js';

const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const rect=(x,y,w,height,fill,r=2)=>`<rect x="${x}" y="${y}" width="${w}" height="${height}" rx="${r}" fill="${fill}"/>`;
const text=(x,y,str,size=9,color='#cbd2d8')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="middle" font-family="system-ui" font-weight="650">${str}</text>`;
const group=(x,y,body,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle})">${body}</g>`;
const gold='#efc064';
function socket(n){
  const w=n*6+12;
  return rect(-w/2-2,-10,w+4,23,'#080e14')+rect(-w/2,-10,w,20,'#dfcda4')+
    rect(-w/2+2,-9,w-4,16,'#fff5d9')+rect(-w/2+4,-6,w-8,11,'#392f22')+
    rect(-6,-8,12,4,'#725e42')+repeat(n,i=>rect((i-(n-1)/2)*6-1,-1,2,5,gold,0));
}
function pins(n,rows=3,pitch=6){
  const w=n*pitch, height=rows*pitch;
  return rect(-w/2-2,-height/2-2,w+4,height+4,'#090c11')+
    repeat(n,x=>repeat(rows,y=>rect((x-(n-1)/2)*pitch-1.5,(y-(rows-1)/2)*pitch-1.5,3,3,gold,.4)));
}
const cube=(x,y,w)=>group(x,y,
  rect(-w/2-3,-w/2,w+6,w+9,'#100d0e',13)+rect(-w/2,-w/2,w,w+5,'#af371c',12)+
  rect(-w/2,-w/2,w,w,'url(#orangeLid)',12)+
  '<path d="M-10 -22L0 -32L10 -22L0 -26Z" fill="white"/>'+text(0,7,'cube',24,'white')+text(0,24,'ORANGE +',8,'#fff4df'));
const pad=(x,y)=>rect(x,y,24,27,gold)+repeat(4,i=>repeat(5,j=>rect(x+4+i*5,y+3+j*5,1.8,1.8,'#976226')));
const round=(x,y)=>`<circle cx="${x}" cy="${y}" r="5" fill="#080f18" stroke="#bcb9a8" stroke-width="2"/>`;

// x,y = socket center. Width is the button hit area. Hardware is drawn
// separately so hiding practice labels never hides the sockets.
const standard={
  // the ADS-B carrier has CAN 2 on the left; CubePilot corrected the labels of the older carrier
  CAN2:[112,39,62,4],CAN1:[180,39,62,4],TELEM2:[248,39,66,6],
  TELEM1:[180,89,66,6],GPS1:[248,139,66,8],
  SBUS:[92,326,46],POWER1:[156,326,78,6],POWER2:[239,326,78,6],
  RCIN:[78,394,46],MAIN:[161,394,116],AUX:[264,394,82]
};
const korePorts={
  J1:[106,35,52,6],J14:[106,122,50,4],GPS1:[164,35,63,8],TELEM1:[262,35,54,6],
  CAN2:[106,80,50,4],TELEM2:[262,80,54,6],CAN1:[106,165,55,4],
  AUX:[271,238,56],SBUS:[271,282,56],RCIN:[271,326,56],
  PWR:[180,370,91],MAIN:[85,347,57],J19:[262,163,49,5]
};
function adsb(){
  return rect(58,14,244,348,'#070b11',21)+rect(62,16,236,340,'#30333b',18)+
    rect(71,21,218,133,'#181e28',12)+rect(66,27,6,33,'#090c12')+
    group(110,89,socket(3))+text(110,111,'ADC')+group(248,89,socket(6))+text(248,111,'GPS 2')+
    group(180,139,socket(4))+group(110,139,rect(-19,-8,38,16,'#ccd2d4')+rect(-15,-5,30,10,'#11141a'))+
    cube(180,231,136)+group(93,326,pins(2,3,7))+
    text(180,371,'Rear face  ↓',10).replace('<text','<text style="fill:#475766"')+rect(55,378,250,46,'#242931',7)+
    group(78,394,pins(1,3,7))+group(161,394,pins(8,3,10))+group(264,394,pins(6,3,10));
}
function koreBoard(){
  const power='<g transform="scale(.75)">'+pad(-29,-14)+pad(5,-14)+'</g>';
  const header=pins(3,3,7);
  const bank=repeat(4,i=>group(i*11,0,rect(0,0,7,13,'#a39a81')+rect(0,3,7,7,'#383635')));
  return '<path d="M76 10H284L351 77V94L329 116V282L351 304V321L284 392H76L9 321V304L31 282V116L9 94V77Z" fill="#222631" stroke="#777e88" stroke-width="2"/>'+
    group(50,33,power,-45)+group(32,88,header,-45)+
    group(319,37,header,45)+group(326,85,power,45)+
    group(34,308,power,45)+group(85,347,header,45)+
    group(292,368,power,-45)+group(329,301,header,-45)+
    round(77,22)+round(283,22)+round(79,380)+round(265,380)+
    group(214,35,socket(4))+
    group(164,80,socket(7))+group(214,80,socket(4))+
    [148,188,228,268].map((x,i)=>group(x,122,socket(i===3?3:4))).join('')+
    rect(143,156,30,13,'#a3abb5')+rect(146,158,24,9,'#0a0d11')+
    group(209,163,socket(6))+
    group(316,175,socket(4),90)+group(316,214,socket(4),90)+
    group(52,206,bank)+group(52,286,bank)+group(76,258,rect(-16,-16,32,32,'#0a1017',4))+
    cube(180,248,118)+group(271,238,pins(6,3,7))+group(271,282,pins(3,1,8))+group(271,326,pins(3,1,8))+
    pad(150,353)+pad(186,353)+text(139,371,'+',17)+text(221,371,'−',17)+text(180,338,'BATTERY',9);
}
export function drawCarrier(face,kore){
  const layout=kore?korePorts:standard,height=kore?406:438;
  const svg=h('div',{class:'carrier-art','aria-hidden':'true',html:
    `<svg viewBox="0 0 360 ${height}"><defs><linearGradient id="orangeLid" x2=".85" y2="1"><stop stop-color="#ff964b"/><stop offset="1" stop-color="#e74723"/></linearGradient></defs>
    ${kore?koreBoard():adsb()}
    ${Object.values(layout).map(([x,y,,pins])=>pins?group(x,y,socket(pins)):'').join('')}
    <g class="routed"></g></svg>`});
  face.append(svg);
  face.style.aspectRatio='360 / '+height;
  return {
    place(b,id,point=layout[id]){
      if(!point)return false;
      const [x,y,w]=point;
      Object.assign(b.style,{left:x/3.6+'%',top:(y+6)*100/height+'%',width:w/3.6+'%',height:42*100/height+'%'});
      face.append(b);return true;
    },
    connect(id){
      const route=svg.querySelector('.routed');
      route.replaceChildren();
      if(!layout[id])return;
      const [x,y]=layout[id],edge=x>180?355:5;
      const d=`M${edge} 0 V${Math.max(3,y-35)} Q${edge} ${y} ${edge+(x-edge)*.4} ${y} H${x}`;
      const n=layout[id][3]||(id==='PWR'?2:3);
      const color=['#8be9d0','#328571','#aceede'];
      route.innerHTML=`<path d="${d}" fill="none" stroke="#07141b" stroke-width="${n*2+3}"/>`+
        repeat(n,i=>group(0,(i-(n-1)/2)*2,`<path d="${d}" fill="none" stroke="${color[i%3]}" stroke-width="1.8"/>`))+
        group(x,y,rect(-n*3-3,-8,n*6+6,16,id==='RCIN'?'#0c0d10':'#d4e7db')+rect(-n*3,-4,n*6,8,'#437b69')+text(0,4,'✓',11,'white'));
    }
  };
}

// The printed name, physical interface and electrical function are distinct.
// Match each choice to its own hardware, including incorrect answers.
export function portCue(label,carrier){
  const port=carrier.ports.find(p=>p.label===label || p.id===label.replace(/^(Cube|Pixhawk) /,''));
  const motor=label.match(/\d+/)?.[0];
  const roles={CAN1:'Sensor data',CAN2:'Device data',TELEM1:'Radio data',TELEM2:'Second data link',
    GPS1:'Serial GPS',RCIN:'Stick commands',POWER1:'Controller power',POWER2:'Backup power'};
  if(port && roles[port.id]){
    const pins=Number(port.conn.match(/(\d+)-pin/)?.[1]);
    return {shape:pins===3?'servo':'socket',pins,type:pins===3?'3-pin header':pins+'-pin socket',role:roles[port.id]};
  }
  if(/^MAIN \d/.test(label))return {shape:'servo',type:'3-pin header',role:'Motor '+motor+' command'};
  if(/^ESC \d/.test(label))return {shape:'pair',type:'Power leads',role:'Speed controller '+motor};
  if(/^Motor /.test(label))return {shape:'phase',type:'3 phase leads',role:label.includes('CCW')?'Counterclockwise':'Clockwise'};
  if(/^Payload/.test(label))return {shape:'pair',type:'Power leads',role:'Extra equipment'};
  return ({
    'Kore MAIN PWR pads':{shape:'pads',type:'Solder pads',role:'Battery input'},
    'PM07 XT60 input':{shape:'xt',type:'XT60 plug',role:'Power board input'},
    'PM02 XT60 input':{shape:'xt',type:'XT60 plug',role:'Power module input'},
    'Navigation lights':{shape:'servo',type:'3-pin row',role:'Light power only'},
    'SBUS OUT':{shape:'servo',type:'3-pin header',role:'Output only'},
    'KDE UBEC input':{shape:'pair',type:'Power leads',role:'Voltage regulator'},
    'AUX rail / accessories':{shape:'servo',type:'Pin header',role:'Accessory power'},
    '(standalone)':{type:'No cable',role:'Own battery'}
  })[label];
}

export function cableEnd(label,kind,lead=false,cue){
  const type=cue?.shape || (kind==='pads'||/pads/.test(label)?'pads':
    /XT60|^Battery/.test(label)?'xt':/^CAN|Here4|CubeID/.test(label)?'bus':
    /POWER[12]|FMU|TELEM|TLM|SiK/.test(label)?'data':
    /^GPS1/.test(label)?'gps':kind==='phase'?'phase':/MAIN |RCIN|signal|SBUS/.test(label)?'servo':'pair');
  const n=cue?.pins || ({bus:4,data:6,gps:8,servo:3,phase:3})[type]||2;
  const dark=type==='servo',xt=type==='xt',bare=['pads','pair','phase'].includes(type);
  const wide=bare||xt,pitch=wide?13:6,w=n*pitch+7;
  const colors=wide?['#df5b4b','#606876','#bdbbad']:['#c9d0d8','#697987'];
  const strands=repeat(n,i=>{
    const x=(i-(n-1)/2)*pitch;
    const d=`M${x*.52} -27 C${x*.52} -17 ${x} -19 ${x} -6`;
    return `<path d="${d}" stroke="${colors[i%colors.length]}" stroke-width="${wide?5:2.7}" fill="none"/>`;
  });
  let end;
  if(type==='pads' && !lead)end=rect(-22,-12,44,24,'#0a1018',3)+
    repeat(2,i=>rect(i*20-18,-9,16,18,gold,2)+text(i*20-10,5,i?'−':'+',15,'#392f22'));
  else if(bare && !lead)end=repeat(n,i=>{
    const x=(i-(n-1)/2)*pitch;
    return rect(x-4,-4,8,16,colors[i],2)+rect(x-2,-11,4,9,gold,1);
  });
  else if(bare)end=repeat(n,i=>rect((i-(n-1)/2)*pitch-4,-7,8,14,gold,1));
  else if(xt)end='<path d="M-17 10V-5L-12 -10H12L17 -5V10Z" fill="#ffbd36"/>'+[-7,7].map(x=>`<circle cx="${x}" cy="0" r="4.6" fill="#67432d" stroke="#fff0a8" stroke-width="2"/>`).join('');
  else if(!lead)end=dark?'<g transform="scale(1.75)">'+pins(3,1,7)+'</g>':socket(n);
  else end=rect(-w/2,-10,w,19,dark?'#090c11':'#ede3c8')+
    rect(-6,-12,12,4,dark?'#303540':'#fff9e9')+
    repeat(n,i=>rect((i-(n-1)/2)*pitch-1.9,-4,3.8,8,dark?'#ae894e':'#383734',.6));
  return h('span',{class:'plug '+type+(lead?' harness':''),'aria-hidden':'true',html:
    `<svg viewBox="-34 ${lead?-27:-13} 68 ${lead?40:26}">${lead?strands:''}${end}</svg>`});
}
