// Short, illustrative comparisons. Only the live design checks use measured part data.
import { h } from '../ui/panels.js';

const mint='#62e7bd', gold='#ffd072', violet='#c2abff', blue='#7abaff', ink='#131e31';
const line=(x,y,X,Y,color=blue,w=3)=>`<path d="M${x} ${y}L${X} ${Y}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const box=(x,y,w,b,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${b}" rx="5" fill="${c}"/>`;
const label=(x,y,t,c='#e4edff',s=12)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${s}" font-weight="650" text-anchor="middle">${t}</text>`;
function rotor(x,y,r,off=false) {
  const c=off?'#ff8293':mint;
  return dot(x,y,r,c+'27')+line(x-r*.7,y+r*.4,x+r*.7,y-r*.4,c,5)+dot(x,y,3,'white')+
    (off?line(x-9,y-9,x+9,y+9,c):'');
}
function overhead(arms,stack=false,lost=false) {
  let beams='', props='';
  for(let i=0;i<arms;i++){
    const a=2*Math.PI*(i+.5)/arms,x=67+44*Math.sin(a),y=54-34*Math.cos(a);
    beams+=line(67,54,x,y,'#627798',6);
    props+=rotor(x,y,arms>6?11:14,lost&&i===0);
    if(stack) props+=rotor(x,y+9,14);
  }
  return beams+box(54,39,26,30,violet)+props;
}
const route=(names,c)=>names.map((t,i)=>box(3+96*i,34,78,36,c)+label(42+96*i,56,t,ink)+
  (i<2?label(90+96*i,57,'→',c,16):'')).join('');
function side(offset=0,load=false,r=22) {
  return line(68,42,204,42,'#728aad',6)+rotor(68,36,r)+rotor(204,36,r)+box(112,26,48,29,violet)+
    line(122,54,110,91)+line(150,54,162,91)+line(98,91,174,91)+
    (load?line(136,54,136+offset,71,gold)+box(119+offset,64,34,19,gold)+dot(136+offset,74,6,ink):'');
}
const arrow=(x,len)=>line(x,87,x,87-len,mint)+line(x-5,92-len,x,87-len,mint)+line(x+5,92-len,x,87-len,mint);
const meter=(n,c)=>box(18,47,236,14,'#273b53')+box(18,47,236*n,14,c);
const cards={
  anatomy:['How does it steer?', ['Hover','Turn'], ['All four propellers lift together. The flight controller adjusts each motor to keep the drone level.','To turn in place, one pair speeds up and the other slows down. This turn is called yaw.'],
    i=>overhead(4)+(i?[[97,30,'A'],[36,78,'A'],[36,30,'B'],[97,78,'B']].map(([x,y,t])=>dot(x,y,t==='A'?13:9,t==='A'?gold:blue)+label(x,y+4,t,ink)).join(''):'')+label(199,35,i?'Turn in place':'Level hover',mint,14)+label(199,58,i?'↗ Pair A faster':'Pair A steady')+label(199,78,i?'↘ Pair B slower':'Pair B steady'),['motor','prop']],
  mission:['What changes with cargo?', ['Empty','Camera'], ['A light drone needs less lift. Pick a job before you choose parts.','A camera adds weight. The motors work harder to hover, so the same battery usually lasts less time.'],
    i=>side(0,i)+arrow(19,i?68:32)+arrow(253,i?68:32),['frame','motor','payload']],
  frame:['Count the arms and motors', ['Quad','Hexa','X8'], ['Four arms, four motors. One motor sits at each tip.','Six motors share the load. More arms leave less space between propellers on the same size frame.','An X8 stacks two motors on each of four arms. It saves space, but the lower propeller works in disturbed air.'],
    i=>overhead(i===1?6:4,i===2)+label(196,48,[4,6,4][i]+' arms',blue,16)+label(196,71,[4,6,8][i]+' motors',mint,16),['frame','gear']],
  props:['Compare propeller sizes', ['Smaller','Larger'], ['Small blades sweep less area. To hold the same weight up, they push air faster.','A larger propeller moves more air more slowly. With a suitable motor and enough space, this can reduce hover power.'],
    i=>side(0,false,i?32:15)+[68,204].map(x=>[x-9,x,x+9].map(t=>line(t,69,t,i?79:99,blue,2)).join('')).join(''),['prop']],
  motors:['What does Kv mean?', ['400 Kv','800 Kv'], ['Kv estimates revolutions per minute per volt with no propeller. At 10 volts, 400 Kv gives about 4,000 rpm.','Double the Kv at the same voltage and the unloaded speed doubles. A propeller adds resistance and slows the motor.'],
    i=>label(136,30,i?'800 × 10 V':'400 × 10 V')+meter(i?1:.5,blue)+label(136,86,i?'8,000 rpm':'4,000 rpm',blue,16),['motor']],
  battery:['Does twice the charge last twice as long?', ['One pack','Two packs'], ['Capacity tells you how much charge a battery stores. A larger pack usually weighs more.','Two identical packs in parallel double capacity at the same voltage. The extra weight costs energy every second.'],
    i=>[0,1].map(n=>box(32,16+n*42,79,32,n<=i?mint:'#233652')+box(108,24+n*42,9,16,n<=i?mint:'#233652')+label(71,37+n*42,n<=i?'5 Ah':'',ink)).join('')+label(194,46,i?'10 Ah':'5 Ah',mint,19)+label(194,67,i?'More weight':'Less weight'),['battery']],
  power:['Choose a speed controller', ['55 A','75 A'], ['An ESC controls one motor. For this example, allow 20% extra above 50 amps. That makes the target 60 A.','75 A clears the 60 A target. Check voltage and cooling too before choosing real hardware.'],
    i=>label(136,26,'Motor peak 50 A · target 60 A')+meter((i?75:55)/80,i?mint:gold)+line(195,38,195,68,'white',2)+label(136,87,i?'75 A · above target':'55 A · below target',i?mint:gold,14),['esc','pdb']],
  avionics:['Who tells the motors what to do?', ['Pilot','Sensors'], ['The receiver passes your stick movements to the flight controller. It decides how to adjust the motors.','GPS estimates position. The compass senses direction. A mast keeps the compass farther from magnetic interference in power wiring.'],
    i=>route(i?['GPS','Controller','Motors']:['Receiver','Controller','Motors'],i?violet:blue),[['rx','cube'],['here4','gpsmast','cube']]],
  wiring:['Trace a connection', ['Power','Signal','Data'], ['Battery energy passes through a power board to each motor controller (ESC).','The flight controller sends speed commands. In this example MAIN 3 controls motor 3 through its ESC.','CAN is a shared data connection. Here4 GPS and CubeID can send messages to the flight controller on it.'],
    i=>route([['Battery','Board','ESC'],['MAIN 3','ESC 3','Motor 3'],['Here4','CAN','Controller']][i],[gold,blue,violet][i]),[['battery','pdb','esc'],['cube','esc','motor'],['here4','cubeid','cube']]],
  balance:['Move the camera', ['Centered','Right'], ['The yellow dot marks the balance point, also called the center of gravity. Keep it near the middle.','Move weight right and the right motors lift harder. Moving it forward makes the front motors work harder.'],
    i=>side(i*54,true)+dot(136+i*15,41,6,'#ffdf37')+arrow(29,i?23:40)+arrow(243,i?69:40),['payload','battery']],
  redundancy:['Lose one motor', ['All six','One stops'], ['Six motors provide lift and control. Their spin directions help cancel twisting forces.','In this simulated layout, five motors can still lift the drone but may lose control of yaw. Extra motors never guarantee a safe landing.'],
    i=>overhead(6,false,i)+label(200,44,i?'5 running':'6 running',i?gold:mint,16)+label(200,66,i?'May spin ↻':'Stable heading'),['motor','prop']],
  printed:['Can a mast vibrate too much?', ['At rest','Vibrating'], ['A printed mount holds a sensor in place. Its shape and stiffness affect how easily it shakes.','A mast can shake strongly when its natural frequency matches the rotor speed. 3,600 turns per minute equals 60 per second.'],
    i=>box(54,85,164,12,blue)+[...(i?[-18,18]:[]),0].map(d=>line(136,85,136+d,25,d?'#695782':violet,6)+box(114+d,18,44,10,d?'#695782':mint)).join('')+label(212,54,i?'60 Hz':'Still',gold,14),['gpsmast','printed']],
  verify:['Ready for the next step?', ['Design','Practice','Hardware'], ['Start with the design checks. Resolve blocking issues before trying a guided hover.','Practice a hover and landing in the simulator. A prediction can’t confirm the real drone is ready.','Use the Build Guide for the physical steps. Check actual parts, wiring and calibration against the hardware instructions.'],
    i=>['Checks','Simulator','Build Guide'].map((s,j)=>dot(46+90*j,37,17,i===j?mint:'#334561')+label(46+90*j,42,j+1,i===j?ink:'white',15)+label(46+90*j,78,s)).join(''),[]]
};

export function activity(ctx,id) {
  const [prompt,names,notes,draw,parts]=cards[id];
  const current=ctx.ui.example?.id===id ? ctx.ui.example.index : 0;
  const image=h('div',{class:'example-image','aria-hidden':'true'});
  const note=h('p',{class:'example-note','aria-live':'polite'});
  const tabs=names.map((name,i)=>h('button',{onclick:()=>show(i,true)},name));
  function show(i,interactive){
    tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    image.innerHTML='<svg viewBox="0 0 276 108">'+draw(i)+'</svg>';
    note.textContent=notes[i];
    if(interactive){
      ctx.ui.example={id,index:i};
      ctx.highlight(Array.isArray(parts[0])?parts[i]:parts);
    }
  }
  show(current,false);
  return h('section',{class:'example'},h('strong',{},prompt),image,
    h('div',{class:'example-tabs',role:'group','aria-label':prompt},tabs),note);
}
