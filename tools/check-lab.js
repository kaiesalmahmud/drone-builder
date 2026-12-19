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
 for(const opt of picker.options){
   if(!opt.value)continue;
   picker.value=opt.value;picker.dispatchEvent(new Event('change'));
   await wait(50);
   check(q('.motion-layer')?.width && q('.ws-pane').scrollWidth<=q('.ws-pane').clientWidth+2,'demo '+opt.value);
   const alt=q('.motion-options:nth-of-type(2) button:last-child');if(alt)tap(alt);
 }
 tap('.transport button:nth-child(2)');tap('[aria-label="Step forward"]');
 tap(all('.motion-options button').find(b=>b.textContent==='Outline'));await wait();
 tab('Discover');tap('.find-part');tap('.ws-pills button');await wait();
 tab('Wire');await wait();
 for(const b of all('.ws-sockets button')){
   tap(b);tap('.test-wire');if(b.disabled)break;
 }
 check(q('.patch-board.connected'),'wire test');
 tap('.open-faults');await wait();
 for(let i=0;i<5;i++){
   check(!q('.diagnostic.ok'),'fault starts solved');
   tap(all('.ws-pane .ws-pills')[1].querySelector('button:not(.on)'));
   tap('.run-test');check(q('.diagnostic.ok'),'fault not cleared '+i);
   tap(all('.ws-pane button').find(b=>b.textContent.includes('Next fault')));
 }
 tab('Experiment');await wait();tap('.goal-picks button');await wait();
 check(q('.goal-picks .on'),'no comparison');
 tab('Challenges');await wait();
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
 return 'passed';
})()
