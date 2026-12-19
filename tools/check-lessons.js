// Run with tools/shot.mjs --lessons in a fresh profile.
(async()=>{
  const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const pause=async(ms=160)=>{
    await new Promise(r=>setTimeout(r,ms));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
  };
  const panel=q('#leftBody');
  let n=0;
  const check=(ok,msg)=>{if(!ok)throw Error('Lesson '+n+' '+msg);};
  const tap=s=>{
    const el=typeof s==='string'?q(s):s;
    check(el && !el.disabled,'missing '+s);
    el.scrollIntoView({block:'center',behavior:'instant'});
    const b=el.getBoundingClientRect();
    const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    check(b.width && el.contains(hit),'covered '+el.textContent+' by '+hit?.className+' at '+[b.x,b.y,b.width,b.height]);
    el.click();
  };
  for(let i=0;i<100&&!window.__ldb;i++)await pause(100);
  const {ctx,state}=window.__ldb;
  const before=ctx.snapshotBuild();
  const stored=localStorage.getItem('ldb.build.v1');
  const answers=[1,1,0,2,1,0,2,0,2,0,1,2,0];
  const samples={4:'KDE-CF155-DP',5:'KDE4215XF-465',6:22000,7:'KDE-UAS95HVC',10:0,11:'PPNNPN'};
  tap('.wl-close');tap('[data-mode=learn]');await pause(650);
  for(n=1;n<=13;n++){
    check(+q('.course-head select').value===n-1,'wrong chapter');
    check(panel.scrollWidth<=panel.clientWidth+2,'panel overflow');
    check(panel.scrollTop<4,'scroll carried over');
    for(const b of all('.example-tabs button')){
      tap(b);
      check(b.getAttribute('aria-pressed')==='true' && q('.example-note').textContent.length>10,'example');
      for(const t of all('.example-image text')){
        const r=t.getBBox();
        check(r.x>=0 && r.x+r.width<=276,'cropped diagram '+t.textContent);
      }
    }
    const snapshot=ctx.snapshotBuild();
    tap('.lesson-motion');await pause(200);
    check(q('.motion-layer')?.width>0,'no 3D activity');
    tap('.workshop header>button');await pause(200);
    check(ctx.snapshotBuild()===snapshot && +q('.course-head select').value===n-1,'3D return');
    if(n in samples){
      tap('.puzzle summary');await pause(300);
      const c=q('.puzzle select,.puzzle input');
      check(c && !q('.pz-status.ok'),'sample start');
      const gauge=q('.sample-balance');
      const beforeX=gauge?.style.getPropertyValue('--marker');
      c.value=samples[n];
      c.dispatchEvent(new Event(c.matches('select')?'change':'input'));
      if(gauge)check(gauge.classList.contains('balanced')&&beforeX!==gauge.style.getPropertyValue('--marker'),'balance dot stuck');
      check(q('.pz-status.ok'),'sample failed '+q('.pz-status')?.textContent);
      check(ctx.snapshotBuild()===before && localStorage.getItem('ldb.build.v1')===stored,'overwrote design');
      check(panel.scrollWidth<=panel.clientWidth+2,'sample overflow');
    }
    if(n===9){tap('.wiring-link');await pause(350);tap('#wsClose');await pause(300);}
    const correct=answers[n-1];
    tap(all('.quiz-o button')[(correct+1)%3]);
    check(q('.quiz-o .wrong'),'no retry');
    tap(all('.quiz-o button')[correct]);
    check(q('.quiz-o .right'),'answer not accepted');
    if(n===9)for(const [i,d] of all('.quiz details').entries()){
      tap(d.querySelector('summary'));tap(d.querySelectorAll('button')[i]);
      check(d.querySelector('.right'),'extra question');
    }
    tap('.lesson > details.l-fold summary');
    check(panel.scrollWidth<=panel.clientWidth+2,'notes overflow');
    tap('.lesson-nav .primary');await pause(230);
  }
  check(state.mode==='assemble','build guide');
  check(Object.keys(JSON.parse(localStorage.getItem('ldb.learn.v1')).done).length===13,'progress');
  check(ctx.snapshotBuild()===before,'design changed');
  return 'passed';
})()
