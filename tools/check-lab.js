(async()=>{
 const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const wait=async(ms=180)=>{await new Promise(r=>setTimeout(r,ms));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));};
 const check=(c,m)=>{if(!c)throw Error(m)};
 const tap=s=>{const e=typeof s==='string'?q(s):s;check(e&&!e.disabled,'Missing '+s);e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);check(e.contains(hit),'Covered '+e.textContent+' by '+hit?.className);e.click()};
 const tab=t=>tap(all('.workshop nav button').find(b=>b.textContent===t));
 for(let i=0;i<50&&!window.__ldb;i++)await wait();
 const ctx=window.__ldb.ctx;
 {const p=q('#preset');p.value='small';p.onchange?p.onchange():p.dispatchEvent(new Event('change'));}await wait(800);
 tap('#btnWorkshop');await wait();
 const starter=JSON.parse(ctx.snapshotBuild());
 check(starter.pdb==='kore','new design should use Kore');
 tab('Wire');
 check(q('[data-choice="Kore MAIN PWR pads"] .ws-meaning')?.textContent.includes('Solder pads'),'Kore battery pads');
 check(q('[data-choice="MAIN 1"] .plug.servo') && q('[data-choice="MAIN 1"] .ws-meaning').textContent.includes('3-pin'),'motor port cue');
 const first=q('.kore-map .wanted');
 check(first?.dataset.location==='PWR','missing battery location');
 const ports=all('.kore-map .port');
 for(const [i,port] of ports.entries()){
   const r=port.getBoundingClientRect();
   for(const other of ports.slice(i+1)){
     const s=other.getBoundingClientRect();
     check(r.bottom<=s.top+.2 || s.bottom<=r.top+.2 || r.right<=s.left+.2 || s.right<=r.left+.2,'Kore port overlap '+port.textContent+' and '+other.textContent);
   }
 }
 tap('[data-location="CAN1"]');
 check(!q('.connection-question.connected') && q('.map-message').textContent.includes('CAN1'),'inspection advanced question');
 tap('.map-toggle');check(q('.map-area').hidden,'diagram toggle');
 tap('[data-choice="MAIN 1"]');
 tap('.show-location');
 check(q('.wanted') && !q('.ws-result').offsetHeight,'hint should leave the connection to the learner');
 tap('.connection-toggle');
 check(q('.connection-node .plug.pads'),'missing reference pads');
 const reference=q('.connection-view select');
 reference.selectedIndex=[...reference.options].findIndex(o=>o.textContent.includes('Here4'));
 reference.onchange();
 check(q('.wire-reference').textContent.includes('Navigation data') && !q('.connection-question').offsetHeight,'mixed reference and exercise');
 tap('.connection-toggle');
 for(let i=0;i<13;i++){
   const target=q('.kore-map .wanted')||q('.map-answer');
   check(target && !q('.map-area').hidden,'missing target '+i);
   const bounds=q('.map-answer').getBoundingClientRect();
   check(bounds.bottom<=q('.ws-pane').getBoundingClientRect().bottom+1,'connect below fold '+i);
   if(i>=2 && i<=5)check(q('.selected-row').textContent==='MAIN '+(i-1),'side view mismatch');
   if(q('.wanted')){
     tap('.map-answer');
     check(q('.wanted')&&!q('.connection-question.connected'),'hint bypassed board');
     check(q('.port-closeup') && q('.wanted').getBoundingClientRect().height>=40,'port not enlarged');
     if(i===0){
       tap('.map-answer');
       check(!q('.port-closeup'),'full board failed');
       tap('.map-answer');
     }
   }
   tap(target);
   if(i>=2 && i<=5){
     check(q('.wanted')&&q('.motor-rows'),'corner bypassed row selection');
     tap('.motor-rows button:nth-of-type(2)');
     check(q('.wanted')&&!q('.connection-question.connected'),'wrong row advanced the exercise');
     tap('[data-output="'+(i-1)+'"]');
   }
   check(q('.connection-question.connected')&&!q('.wanted'),'port tap failed '+i);
   if(i===0){
     tap('[data-location="PWR"]');
     check(q('.map-message').textContent.includes('Battery 4S'),'current match missing on inspection');
     tap('.workshop header>button');await wait();tap('#btnWorkshop');tab('Wire');
     check(q('.connection-question.connected') && q('.wire-heading progress').value===1,'lost match after closing');
     tap(all('.ws-result button').find(b=>b.textContent==='Undo'));
     tab('Setup');tab('Wire');
     check(q('.wanted') && !q('.mapped'),'stale port after undo');
     tap('.wanted');
   }
   tap('.ws-result .primary');
 }
 check(!q('.ws-sockets') && q('.kore-map .mapped') && q('.wire-heading').textContent.includes('complete'),'Kore completion');
 tap('[data-location="CAN1"]');
 check(q('.map-message').textContent.includes('Here4'),'completed board lost Here4');
 tap('.workshop header>button');
 ctx.applyBuild({...starter,pdb:'pm07'},'ADS-B with separate power board');
 await wait();
 tap('#btnWorkshop');tab('Motion');await wait();
 const picker=q('[aria-label="Choose 3D demonstration"]');
 const original=ctx.snapshotBuild();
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
 const exerciseReference=async count=>{
   const sheet=q('.connection-view');
   check(sheet && q('.connection-node.pending'),'missing functional diagram');
   tap('.connection-toggle');await wait(60);
   const select=q('.connection-view select');
   check(!select.hidden && [...select.options].filter(o=>/^MAIN \d+ → ESC/.test(o.textContent)).length===count,'missing motor command');
   select.selectedIndex=[...select.options].findIndex(o=>o.textContent.startsWith('MAIN 1 → ESC'));
   select.onchange();
   check(q('.connection-node .terminal').textContent==='MAIN 1' && q('.flow-line').textContent==='PWM','reversed command');
   tap('.connection-toggle');
   check(q('.connection-node.pending') && sheet.scrollWidth<=sheet.clientWidth+1,'reference changed exercise');
 };
 check(q('.connection-node.pending').textContent.includes('PM07 power board') && q('.ws-sockets .plug.xt'),'missing PM07 context');
 await exerciseReference(4);
 tap('.open-board');await wait();
 check(!q('.connection-view'),'reference leaked into board practice');
 const plain=s=>s.replace(/[←→✓]/g,'').trim();
 const named=t=>{const b=all('.ws-pane button').find(b=>plain(b.textContent)===plain(t));check(b,'Missing '+t);tap(b);};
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
 named('Return to my board');
 check(q('.board-direction').textContent.includes('1 /') && q('.board-extra')?.children.length,'missing progress or empty features');
 named('← Back to wiring');await wait();
 tap('.open-board');tap('.try-lead');
 check(q('.board-picker select').value && q('.board-picker select').value!=='here4','repeated matched cable');
 named('← Back to wiring');await wait();
 for(const b of all('.ws-sockets button')){
   tap(b);if(b.disabled)break;
 }
 check(q('.connection-question.connected'),'wire test');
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
   const sheet=q('.connection-view');
   check(sheet.scrollWidth<=sheet.clientWidth+1 && sheet.scrollHeight<=sheet.clientHeight+2,'diagram clipped at '+i);
   check(q('.wire-heading').textContent.includes('Wire '+(i+1)+' of'),'wire number');
   if(i===0)check(q('.connection-question.connected'),'lost match after fault practice');
   else for(const socket of all('.ws-sockets button')){
     tap(socket);
     if(socket.disabled)break;
   }
   check(q('.connection-question.connected'),'unmatched wire '+i);
   named(i===10?'Finish wiring ✓':'Next connection →');
 }
 named('Set up Mission Planner →');tap('.device-launch');
 named('Kore onboard sensor');check(q('.mp-sim .primary').hidden,'wrong sensor advanced');
 for(const answer of ['PM07 power board','15.8 V','CAN1','DroneCAN','Restart controller','Motor 1']){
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
 window.__ldb.setMode('learn');await wait(600);tap('.lesson-motion');await wait();
 check(q('.motion-layer'),'lesson demo');
 tab('Motion');await wait();tap('.motion-options button:nth-child(2)');await wait();
 check(original===window.__ldb.ctx.snapshotBuild(),'modified design');
 tap('.workshop header>button');await wait();
 const preset=q('#preset');preset.value='hex';preset.onchange();await wait();
 tap('#btnWorkshop');tab('Wire');await exerciseReference(6);
 for(let i=0;q('.map-answer')&&i<24;i++){
   if(i>=2 && i<8)check(q('.selected-row').textContent==='MAIN '+(i-1),'hex output missing '+i);
   tap(q('.wanted')||q('.map-answer'));
   if(q('.motor-rows'))tap('[data-output="'+q('.next-output').textContent+'"]');
   if(i===7){
     tap('[data-location~="MAIN6"]');
     check(q('.map-message').textContent.includes('ESC 6') && q('.map-message').textContent.includes('ESC 1'),'lost shared output');
   }
   tap('.ws-result .primary');
 }
 check(!q('.map-answer'),'hex wiring incomplete');
 tap('.open-board');
 tap('[data-port=MAIN1]');
 check(q('.port-detail').textContent.includes('MAIN 6 → ESC 6 signal'),'paired output missing');
 const receiver=q('[aria-label="Practice a cable on this board"]');
 receiver.value='rx';receiver.onchange();
 named('SBUS');check(q('.port-detail').textContent.includes('output'),'output mistaken for input');
 named('PPM');check(q('.port-detail').textContent.includes('✓'),'receiver input');
 tab('Setup');tap('.device-launch');named('Kore onboard sensor');
 check(q('.mp-screen.ok'),'Kore monitor');
 return 'passed';
})()
