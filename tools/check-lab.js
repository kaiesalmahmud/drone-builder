(async()=>{
 const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const wait=async(ms=180)=>{await new Promise(r=>setTimeout(r,ms));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));};
 const check=(c,m)=>{if(!c)throw Error(m)};
 const tap=s=>{const e=typeof s==='string'?q(s):s;check(e&&!e.disabled,'Missing '+s);e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);check(e.contains(hit),'Covered '+e.textContent+' by '+hit?.className);e.click()};
 const tab=t=>tap(all('.workshop nav button').find(b=>b.textContent===t));
 for(let i=0;i<50&&!window.__ldb;i++)await wait();
 tap('.wl-close');tap('#btnWorkshop');await wait();tab('Motion');await wait();
 const picker=q('[aria-label="Choose 3D demonstration"]');
 const original=window.__ldb.ctx.snapshotBuild();
 for(let i=0;i<7;i++){tap(all('.motion-topics button')[i]);await wait(50);}
 for(const opt of picker.options){
   if(!opt.value)continue;
   picker.value=opt.value;picker.dispatchEvent(new Event('change'));
   await wait(50);
   check(q('.motion-layer')?.width && q('.ws-pane').scrollWidth<=q('.ws-pane').clientWidth+2,'demo '+opt.value);
   const alt=q('.motion-options:nth-of-type(2) button:last-child');if(alt&&!alt.disabled)tap(alt);
 }
 tap('.transport button:nth-child(2)');tap('[aria-label="Step forward"]');
 tap(all('.motion-options button').find(b=>b.textContent==='Outline'));await wait();
 picker.value='balance';picker.dispatchEvent(new Event('change'));await wait();
 const slider=q('[aria-label="Camera position"]'),stage=window.__ldb.stage;
 const group=stage.studio.children.at(-1),initial=q('.motion-result').textContent;
 stage.camera.position.lerp(stage.controls.target,.12);
 const position=stage.camera.position.clone();
 for(let x=-160;x<=160;x+=10){slider.value=x;slider.dispatchEvent(new Event('input'));}
 check(group===stage.studio.children.at(-1)&&stage.camera.position.equals(position),'drag rebuilt model or reset camera');
 check(initial!==q('.motion-result').textContent,'balance stuck');
 tap(slider.nextElementSibling);
 check(slider.nextElementSibling.disabled && initial===q('.motion-result').textContent,'balance reset');
 tab('Discover');tap('.find-part');
 for(let i=0;i<5;i++){
   tap(all('.ws-pane .ws-pills button')[i]);
   tap('.ws-pane .primary');
 }
 check(q('.ws-pane h1').textContent.includes('found them'),'parts game');
 await wait();
 tab('Wire');await wait();
 const harness=()=>window.__ldb.ctx.getModel().group.getObjectByName('Practice wiring');
 const exerciseRoutes=async count=>{
   const scene=harness();
   check(scene?.getObjectByName('batt').visible,'no battery cable');
   const path=scene.getObjectByName('ph1');
   check(!path.visible,'not isolated');
   for(const b of all('.wire-camera button')){
     const r=b.getBoundingClientRect(),v=q('.ws-view').getBoundingClientRect();
     check(r.left>=v.left && r.right<=v.right && r.height>=32,'clipped wiring tools');
   }
   tap('.wire-bundle');await wait(60);
   check(path.visible && scene.children.filter(o=>/^ph\d+$/.test(o.name)).length===count,'missing motor cables');
   tap('.wire-lid');await wait(60);
   check(q('.wire-lid').textContent==='See inside','top plate control');
   tap('.wire-zoom');await wait(60);
   check(q('.wire-zoom').textContent==='Zoom in','whole drone');
   tap('.wire-lid');tap('.wire-zoom');tap('.wire-bundle');
   tap('.ws-path button:last-child');check(q('.ws-notice').textContent.includes('Ground'),'ground return');
 };
 await exerciseRoutes(4);
 tap('.open-board');await wait();
 check(!harness()&&!q('.wire-camera'),'harness leaked into board practice');
 const named=t=>tap(all('.ws-pane button').find(b=>b.textContent===t));
 function checkCarrier(){
   const rect=b=>b.getBoundingClientRect();
   const ports=all('.pcb .port');
   check(ports.length>=9 && q('.carrier-art svg'),'missing hardware');
   for(const [i,b] of ports.entries()){
     const r=rect(b);
     check(r.width>=30 && r.height>=30,'small port '+b.textContent);
     for(const other of ports.slice(i+1)){
       const s=rect(other);
       check(r.bottom<=s.top+.2 || s.bottom<=r.top+.2 || r.right<=s.left+.2 || s.right<=r.left+.2,'overlap '+b.textContent+' '+other.textContent);
     }
   }
 }
 checkCarrier();named('Hide labels');check(q('.pcb.blind'),'label toggle');
 const pickerLead=q('[aria-label="Practice a cable on this board"]');
 pickerLead.value='here4';pickerLead.onchange();
 named('CAN2');check(q('.port-detail').textContent.includes('Fits this family'),'alternate CAN port');
 named('Show the port');named('Zoom +');named('Fit');
 q('.board-labels').focus();
 const hint=q('.target-port');
 check(hint?.dataset.port==='CAN1' && getComputedStyle(hint).color!=='rgba(0, 0, 0, 0)','lost hidden-label hint');
 const lead=q('.pcb-lead'),target=q('[data-port=CAN1]');
 const coords=b=>{const r=b.getBoundingClientRect();return {clientX:r.x+r.width/2,clientY:r.y+r.height/2,isPrimary:true,button:0}};
 // Use the same drag handlers with synthetic coordinates. Native pointer capture requires a real active pointer.
 const capture=lead.setPointerCapture;lead.setPointerCapture=()=>{};
 lead.onpointerdown(coords(lead));lead.onpointermove(coords(target));lead.onpointerup(coords(target));
 lead.setPointerCapture=capture;
 check(q('.port-detail').textContent.includes('✓'),'Here4 drop');
 check(!q('.target-port'),'stale port hint');
 check(q('.routed path'),'cable not visible');named('Show labels');
 tap('.pcb-next');check(pickerLead.value && pickerLead.value!=='here4','did not advance to next lead');
 named('Kore');checkCarrier();named('PPM');check(q('.port-detail').textContent.includes('SBUS'),'Kore label');
 named('Zoom +');checkCarrier();named('Fit');named('CAN1');check(q('.port-detail').textContent.includes('J16'),'CAN reference');
 check(q('.board-preview')&&!q('.board-picker'),'practice available in preview');
 named('Return to my board →');
 check(q('.board-direction').textContent.includes('1 /') && q('.board-extra')?.children.length,'missing progress or empty features');
 named('← Back to wiring');await wait();
 tap('.open-board');tap('.try-lead');
 check(q('.board-picker select').value && q('.board-picker select').value!=='here4','repeated matched cable');
 named('← Back to wiring');await wait();
 for(const b of all('.ws-sockets button')){
   tap(b);tap('.test-wire');if(b.disabled)break;
 }
 check(q('.patch-board.connected'),'wire test');
 tap('.open-faults');await wait();
 for(let i=0;i<8;i++){
   check(!q('.diagnostic.ok'),'fault starts solved');
   const answers=all('.ws-pane .ws-pills')[1].querySelectorAll('button');
   const correct=[/RC ?IN/,/CAN1/,/MAIN 1/,/XT60 input|MAIN PWR/,/^4S$/,/Sensor placement/,/PM07/,/Internal Serial 5/][i];
   check(q('.run-test').disabled,'preselected answer');
   tap([...answers].find(b=>!correct.test(b.textContent)));
   tap('.run-test');check(!q('.diagnostic.ok'),'wrong answer passed');
   tap([...answers].find(b=>correct.test(b.textContent)));
   tap('.run-test');check(q('.diagnostic.ok'),'fault not cleared '+i);
   if(i<7)tap(all('.ws-pane button').find(b=>b.textContent.includes('Next fault')));
 }
 named('Back to wiring');
 for(let i=0;i<11;i++){
   check(q('.wire-heading').textContent.includes('Wire '+(i+1)+' of'),'wire number');
   for(const socket of all('.ws-sockets button')){
     tap(socket);tap('.test-wire');
     if(socket.disabled)break;
   }
   check(q('.patch-board.connected'),'unmatched wire '+i);
   named(i===10?'Finish wiring ✓':'Next connection →');
 }
 named('Set up Mission Planner →');tap('.device-launch');
 named('Kore onboard sensor');check(q('.mp-sim .primary').hidden,'wrong sensor advanced');
 for(const answer of ['PM07','15.8 V','CAN1','DroneCAN','Restart controller','Motor 1']){
   named(answer);named(answer==='Motor 1'?'Finish checks ✓':'Continue →');
 }
 check(q('.mp-sim').textContent.includes('Simulation complete'),'device checks');named('Back to setup →');
 check(q('.device-launch').textContent.includes('✓'),'device completion missing');
 for(let i=0;i<9;i++){
   const guide=q('.setup-guide');tap(guide.querySelector('summary'));
   check(guide.open && guide.querySelector('li'),'no setup instructions '+i);
   if(i<8)named('Next setup step →');
 }
 tab('Experiment');await wait();tap('.goal-picks button');await wait();
 check(q('.goal-picks .on'),'no comparison');
 tab('My parts');await wait();check(q('.ws-stock'),'no stock');
 tab('Challenges');await wait();
 for(const label of ['Part detective','Fault detective'])check(all('.ws-awards .earned').some(b=>b.textContent.includes(label)),'missing badge '+label);
 tap(all('.ws-pane button').find(b=>b.textContent==='Restore the controller'));
 tap('.workshop header>button');await wait();
 window.__ldb.ctx.openGallery();await wait();
 check(all('.gl-preview').length>=6,'gallery');
 tap('.gl-preview');await wait();
 check(q('.motion-layer'),'gallery preview');
 tap('.workshop header>button');await wait();
 tap('[data-mode=learn]');await wait(600);tap('.lesson-motion');await wait();
 check(q('.motion-layer'),'lesson demo');
 tab('Motion');await wait();tap('.motion-options button:nth-child(2)');await wait();
 check(original===window.__ldb.ctx.snapshotBuild(),'modified design');
 tap('.workshop header>button');await wait();
 const preset=q('#preset');preset.value='hex';preset.onchange();await wait();
 tap('#btnWorkshop');tab('Wire');await exerciseRoutes(6);tap('.open-board');
 const receiver=q('[aria-label="Practice a cable on this board"]');
 receiver.value='rx';receiver.onchange();
 named('SBUS');check(q('.port-detail').textContent.includes('output'),'output mistaken for input');
 named('PPM');check(q('.port-detail').textContent.includes('✓'),'receiver input');
 tab('Setup');tap('.device-launch');named('Kore onboard sensor');
 check(q('.mp-screen.ok'),'Kore monitor');
 return 'passed';
})()
