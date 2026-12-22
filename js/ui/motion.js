import * as T from 'three';
import {h} from './panels.js';
import {fullAnalysis,metricsOf} from '../pipeline.js';
import {defaultBuild, PRESETS} from '../data/components.js';

// Short, reversible demonstrations. These poses illustrate inputs, separate from flight physics.
const topics={
  power:['Power','Follow power from the battery through the board and one speed controller (ESC) to its motor.'],
  signal:['Signals','Follow one command from the receiver through the flight controller to a speed controller (ESC).'],
  air:['Airflow','Blue streams show air moving down. Green arrows show the upward reaction.'],
  throttle:['Lift','All four motors speed up together. More lift makes the drone rise.'],
  roll:['Roll','More lift on the left tips the drone to the right.'],
  pitch:['Pitch','More lift at the back tips the nose forward.'],
  yaw:['Yaw','Opposite pairs change speed together to turn the nose.'],
  anatomy:['Parts','Pull the layers apart to see the electronics between the frame and propellers.'],
  mission:['Cargo','Compare the same frame with and without a camera. Watch the estimated weight change.'],
  frame:['Layout','Count motors and arms. An X8 stacks two motors on each arm.'],
  props:['Blades','The blue circles show the area swept by each propeller. Watch the space between tips.'],
  motors:['Speed','Compare unloaded speed at 10 volts. Rotation is slowed down to make the difference visible.'],
  battery:['Battery','Two packs add charge and mass. Compare estimated hover time for this sample.'],
  avionics:['GPS','The sensor sends position data to the controller. The mast separates it from power wiring.'],
  balance:['Balance','Slide the camera. The yellow dot is the center of gravity. Watch it move toward the load.'],
  redundancy:['Motor loss','One motor stops. Watch its lift disappear. This shows the lost force, not a predicted landing.'],
  printed:['Mount','Compare a stationary sensor mast with exaggerated vibration. The sensor moves with its mount.'],
  verify:['Hover','Follow the model through lift, hover and descent. Practice the controls in Simulator.']
};
const starts={wiring:'signal',anatomy:'anatomy'};
const groups={frame:['Quad','Hexa','X8'],battery:['One pack','Two packs'],mission:['Empty','300 g camera'],motors:['400 Kv','800 Kv'],props:['12.5″','15.5″'],printed:['Still','Vibrating'],redundancy:['All running','Stop one']};
const motions=['throttle','roll','pitch','yaw'];
const flows=['power','signal','air'];
const V=T.Vector3;
const tau=2*Math.PI;
const slots={power:['battery','pdb','esc','motor'],signal:['rx','cube','esc'],avionics:['here4','cube']};
export function motionLab({ctx,pane,view,preview,button,say,show,topic,frame,close}){
  const {stage}=ctx;
  const preset=topic?.startsWith('example:') ? topic.slice(8) : null;
  const example=ctx.ui.example?.id===topic ? ctx.ui.example.index : undefined;
  let mode=starts[topic]||topic;
  if(topic==='anatomy'&&example===1)mode='yaw';
  if(topic==='wiring'&&example!==undefined)mode=['power','signal','avionics'][example];
  if(topic==='avionics'&&example===0)mode='signal';
  if(!Object.hasOwn(topics,mode))mode=preset?'anatomy':'power';
  let trial,base,parts,ink=false,undoInk,undoMute,offset=0,choice=0,time=0,last=0,speed=1;
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const overlay=h('canvas',{class:'motion-layer','aria-hidden':'true'});
  view.append(overlay);
  const pen=overlay.getContext('2d');
  const switches=h('div',{class:'motion-options motion-topics'}),extra=h('div',{class:'motion-options'});
  const description=h('p'),readout=h('output',{class:'motion-result'});
  const picker=h('select',{'aria-label':'Choose 3D demonstration',onchange:()=>change(picker.value)},h('option',{value:'',disabled:true},'More 3D demonstrations…'),
    ...Object.entries(topics).filter(([id])=>!flows.includes(id)&&!motions.includes(id)).map(([id,[label]])=>h('option',{value:id},label)));
  const scrub=h('input',{type:'range',min:0,max:1000,value:0,'aria-label':'Animation position',oninput:()=>{pause();time=+scrub.value/1000;draw();}});
  const play=button('',()=>{playing=!playing;sync();});
  function sync(){play.textContent=playing?'Pause':'Play';stage.invalidate();}
  function pause(){playing=false;sync();}
  function step(by){pause();time=(time+1+by)%1;draw();}
  const rate=h('select',{'aria-label':'Playback speed',onchange:()=>speed=+rate.value},
    ...[.25,.5,1].map(n=>h('option',{value:n,selected:n===1},n+'×')));
  const drawing=button('Outline',()=>{ink=!ink;style();});
  pane.append(h('small',{},preset?PRESETS[preset].name:'3D DEMO · SAMPLE DRONE'),...(preset?[]:[switches,picker]),extra,readout,
    h('div',{class:'motion-options transport'},button('−5%',()=>step(-.05)),play,button('+5%',()=>step(.05)),rate),scrub,
    description,h('div',{class:'motion-options'},drawing,button('Top',()=>camera(0,1,.001)),button('Side',()=>camera(1,.06,0)),button('3/4',()=>camera(.6,.55,1))),
    preset ? button('Back to examples',()=>close(()=>ctx.openGallery()),'primary') : topic in topics || topic==='wiring' ? button('Back to lesson',()=>close(),'primary') : button('Explore the parts',()=>show('Discover'),'primary'));
  for(const [i,title] of [[0,'Step back'],[2,'Step forward']])pane.querySelector('.transport').children[i].setAttribute('aria-label',title);
  function camera(x,y,z){
    stage.camera.position.copy(stage.controls.target).add(new V(x,y,z));
    frame();stage.invalidate();
  }
  function style(){
    stage.invalidate();
    undoInk?.();undoInk=null;
    drawing.classList.toggle('on',ink);drawing.setAttribute('aria-pressed',String(ink));
    if(!ink)return;
    const originals=[],edges=[];
    const paper=new T.MeshBasicMaterial({color:0xe1ecfa}),stroke=new T.LineBasicMaterial({color:0x152940});
    trial.parts.forEach(p=>p.traverse(m=>{
      if(!m.isMesh||m.userData.isDisc)return;
      originals.push([m,m.material]);m.material=paper;
    }));
    for(const [mesh] of originals){
      const edge=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,36),stroke);
      mesh.add(edge);edges.push(edge);
    }
    undoInk=()=>{for(const [mesh,mat] of originals)mesh.material=mat;
      for(const e of edges){e.removeFromParent();e.geometry.dispose();}paper.dispose();stroke.dispose();};
  }
  function releaseStyle(){
    undoInk?.();undoInk=null;
    undoMute?.();undoMute=null;
  }
  // Translating one fixed mass shifts the center by its share of total mass.
  // Both scene coordinates and the physics model use meters.
  let balance;
  function movePayload(mm){
    const {mesh,share,origin}=balance;
    offset=mm;
    mesh.position.x=mm/1000;
    trial.cg.position.x=origin+mesh.position.x*share;
    const {x,z}=trial.cg.position;
    readout.textContent='Balance offset · '+(Math.hypot(x,z)*1000).toFixed(1)+' mm';
    stage.invalidate();
  }
  function load(){
    releaseStyle();
    const b=defaultBuild(preset || (mode==='frame'?['small','hex','octo'][choice]:mode==='props'?'quad':mode==='redundancy'?'hex':'small'));
    if(mode==='battery')b.battery.packs=1+choice;
    if(mode==='props')b.propId=choice?'KDE-CF155-DP':'KDE-CF125-DP';
    if((mode==='mission'&&choice)||mode==='balance'){b.payload.mass_g=300;b.payload.offset[0]=offset;}
    const result=fullAnalysis(b),m=metricsOf(result);
    trial=preview(result);base=trial.group.position.y;
    parts=trial.parts.map(p=>{let id;p.traverse(o=>id ||= o.userData.info?.slot);return [p,id];});
    trial.cg.visible=mode==='balance';
    if(trial.cg.visible){
      const mesh=parts.find(([,id])=>id==='payload')[0];
      const share=b.payload.mass_g/1000/m.auw;
      balance={mesh,share,origin:trial.cg.position.x-mesh.position.x*share};
    } else balance=null;
    if(slots[mode]){
      const muted=new T.MeshBasicMaterial({color:0x96b2cc,transparent:true,opacity:.38,depthWrite:false});
      const saved=[];
      undoMute=()=>{for(const [obj,mat] of saved)obj.material=mat;muted.dispose();};
      for(const [obj,id] of parts)if(!slots[mode].includes(id))obj.traverse(mesh=>{
        if(mesh.isMesh&&!mesh.userData.isDisc){saved.push([mesh,mesh.material]);mesh.material=muted;}
      });
    }
    trial.setExplode(slots[mode] ? .56 : 0);
    readout.textContent=({balance:'Balance offset · '+m.cg.toFixed(1)+' mm',battery:m.auw.toFixed(2)+' kg · '+m.endurance.toFixed(1)+' min estimated hover',mission:m.auw.toFixed(2)+' kg total',frame:m.n+' motors',motors:(choice?8000:4000)+' rpm unloaded',redundancy:(m.n-choice)+' of '+m.n+' running'})[mode]||'';
    if(preset)readout.textContent=m.n+' motors · '+m.auw.toFixed(2)+' kg · '+m.fails.length+' blocking issues';
    if(mode==='anatomy')trial.setExplode(.55);
    style();frame();draw();
  }
  function change(id,selected){
    mode=id;time=0;
    offset=id==='balance' && selected===1 ? 150 : 0;
    choice=groups[id] && selected!==undefined ? selected : Number(['redundancy','printed','mission'].includes(id));
    picker.value=motions.includes(id)||flows.includes(id)?'':id;description.textContent=topics[id][1];
    switches.replaceChildren(...[...flows,...motions].map(key=>button(topics[key][0],()=>change(key),mode===key?'on':'')));
    extra.replaceChildren();
    if(groups[id])groups[id].forEach((s,i)=>extra.append(button(s,e=>{
      choice=i;for(const el of extra.children)el.classList.toggle('on',el===e.currentTarget);load();
    },i===choice?'on':'')));
    if(id==='balance'){
      const slider=h('input',{type:'range',min:-180,max:180,step:10,value:offset,'aria-label':'Camera position'});
      const center=button('Center',()=>{slider.value='0';slider.oninput();});
      center.disabled=offset===0;
      slider.oninput=()=>{movePayload(+slider.value);center.disabled=offset===0;};
      extra.append('Camera',slider,center);
    }
    load();if(id==='balance')camera(0,.45,1);else if(motions.includes(id)||id==='redundancy')camera(0,.82,1);
    say(mode==='balance'?'Yellow dot = balance point':motions.includes(id)?'Longer arrow = more lift · blue nose points forward':'Illustration · drag to orbit');
    sync();pane.scrollTop=0;
  }
  function draw(){
    if(!trial)return;
    scrub.value=Math.round(time*1000);
    const w=view.clientWidth,H=view.clientHeight;
    if(!w||!H)return;
    const ratio=Math.min(2,devicePixelRatio);
    if(overlay.width!==Math.round(w*ratio)||overlay.height!==Math.round(H*ratio)){
      overlay.width=Math.round(w*ratio);overlay.height=Math.round(H*ratio);
    }
    pen.setTransform(ratio,0,0,ratio,0,0);pen.clearRect(0,0,w,H);
    const amt=(1-Math.cos(tau*time))/2;
    if(mode==='anatomy')trial.setExplode(amt*.58);
    if(mode==='printed')for(const [part,id] of parts)if(['gpsmast','here4'].includes(id))part.position.x=part.userData.base.x+choice*.019*Math.sin(6*tau*time);
    const root=trial.group;
    root.rotation.set(mode==='pitch'?-.28*amt:0,mode==='yaw'?-.95*amt:0,mode==='roll'?-.3*amt:0);
    root.position.y=base+(mode==='throttle' ? .15*amt : mode==='verify' ? .14*Math.min(1,2*amt):0);
    root.updateMatrixWorld(true);
    const project=v=>{v.applyMatrix4(root.matrixWorld).project(stage.camera);return [(1+v.x)*w/2,(1-v.y)*H/2];};
    const pos=o=>project(o.position.clone());
    const dot=([x,y],r,c)=>{pen.fillStyle=c;pen.beginPath();pen.arc(x,y,r,0,tau);pen.fill();};
    function line(a,b,c,thickness=2){
      pen.strokeStyle=c;pen.lineWidth=thickness;pen.beginPath();pen.moveTo(...a);pen.lineTo(...b);pen.stroke();
    }
    function path(nodes,c){
      const points=nodes.filter(Boolean).map(pos);
      points.forEach((p,i)=>{if(i)line(points[i-1],p,c+'a0',3);dot(p,4,c);});
      if(points.length<2)return;
      const f=time*(points.length-1),i=Math.min(points.length-2,Math.floor(f));
      dot(points[i].map((v,k)=>v+(points[i+1][k]-v)*(f-i)),5,'white');
    }
    const part=id=>parts.find(p=>p[1]===id)?.[0];
    // Trace the same branch as the numbered callouts.
    if(mode==='power')path([part('battery'),part('pdb'),trial.escs[0],trial.motors[0]],'#c9430a');
    if(mode==='signal')path([part('rx'),part('cube'),trial.escs[0]],'#1d5fb8');
    if(mode==='avionics')path([part('here4'),part('cube')],'#7a48b0');
    const lift=motions.includes(mode)||['redundancy','air','verify'].includes(mode);
    if(motions.includes(mode)){
      const a=project(new V(0,.045,0)),b=project(new V(0,.045,-.20));
      line(a,b,'#1d5fb8',4);dot(b,6,'#1d5fb8');
    }
    trial.rotors.forEach(({mesh,q},i)=>{
      const bias=mode==='roll'?-Math.sign(q.x):mode==='pitch'?Math.sign(q.z):mode==='yaw'?(q.spin==='CW'?-1:1):mode==='throttle'?1:0;
      const off=mode==='redundancy'&&choice&&i===0;
      const drive=mode==='motors'?1+choice:1;
      mesh.rotation.y=off?0:mesh.userData.spinDir*tau*drive*(4*time+bias*(time-Math.sin(tau*time)/tau));
      const a=pos(mesh);
      if(mode==='props'){
        pen.beginPath();
        for(let k=0;k<=48;k++){const ang=tau*k/48,r=(choice?15.5:12.5)*.0127;pen.lineTo(...project(mesh.position.clone().add(new V(Math.cos(ang)*r,0,Math.sin(ang)*r))));}
        pen.fillStyle='#1d5fb833';pen.fill();
      }
      if(off){dot(a,11,'#c22f2f');pen.fillStyle='white';pen.font='bold 16px sans-serif';pen.fillText('×',a[0]-5,a[1]+5);}
      else if(lift){
        const b=project(mesh.position.clone().add(new V(0,.11*(1+bias*amt*.75),0)));
        line(a,b,'#1d7a4c',3);const angle=Math.atan2(a[1]-b[1],a[0]-b[0]);
        for(const d of [-.5,.5])line(b,[b[0]+8*Math.cos(angle+d),b[1]+8*Math.sin(angle+d)],'#1d7a4c',3);
        if(mode==='air')for(let j=-1;j<=1;j++)for(let k=0;k<4;k++){
          const f=(time+k/4)%1;dot(project(mesh.position.clone().add(new V(j*.06,-.29*f,0))),3,'#1d5fb8');
        }
      }
    });
    // Fixed component centers keep labels stationary as blades rotate.
    const labels={
      power:[['Battery',part('battery')],['Board',part('pdb')],['ESC',trial.escs[0]],['Motor',trial.motors[0]]],
      signal:[['Receiver',part('rx')],['Controller',part('cube')],['ESC',trial.escs[0]]],
      avionics:[['GPS',part('here4')],['Controller',part('cube')]],
      anatomy:[['Motor',trial.motors[0]],['Battery',part('battery')],['Prop',trial.rotors[1].mesh],['Frame',part('frame')]],
      printed:[['GPS',part('here4')],['Mast',part('gpsmast')]]
    }[mode];
    if(labels && H>110){
      pen.font='600 12px system-ui';
      labels.forEach(([title,obj],i)=>{
        if(!obj)return;
        const a=pos(obj),width=pen.measureText(title).width+31;
        const right=i>=2,x=right?w-width-6:6,y=H*(i%2 ? .72 : .25);
        line(a,[right?x:x+width,y],'#475766aa',1.25);
        pen.fillStyle='#ffffff';pen.beginPath();pen.roundRect(x,y-12,width,24,4);pen.fill();pen.strokeStyle='#a3b1bc';pen.lineWidth=1;pen.stroke();
        pen.fillStyle='#14212e';pen.fillText((i+1)+'  '+title,x+7,y+4);
      });
    }
  }
  change(mode,example);
  return {tick(t){
    if(playing)time=(time+Math.min(80,t-last)*speed/5400)%1;
    last=t;draw();if(playing)stage.invalidate();
  },destroy(){releaseStyle();overlay.remove();}};
}
