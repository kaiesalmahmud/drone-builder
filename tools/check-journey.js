// Browser regression for the full beginner path. Run with tools/shot.mjs --journey.
(async()=>{
  const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const check=(ok,msg)=>{if(!ok) throw Error((q('.journey nav select')?.value||'start')+' '+msg)};
  const tap=s=>{const e=typeof s==='string'?q(s):s; check(e && !e.disabled,'Missing '+s+' '+q('.rc-hint')?.textContent);e.scrollIntoView({block:'nearest',behavior:'instant'});
    const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    check(e.contains(document.elementFromPoint(x,y)),'Blocked '+e.textContent+' at '+[x,y]);
    e.click()};
  const saved=()=>JSON.parse(localStorage.getItem('ldb.firstDrone.v1'));
  for(let i=0;i<150 && !window.__ldb;i++)await new Promise(resolve=>setTimeout(resolve,100));
  const original=JSON.stringify(window.__ldb.state.build);
  check(!q('.wl-explore').open,'advanced options open');
  const stored=localStorage.getItem('ldb.build.v1');
  tap('.wl-go');
  await wait();
  check(stored===localStorage.getItem('ldb.build.v1'),'demo overwrote saved design');
  for(let i=0;i<7;i++){
    const range=q('#basics input[type=range]');
    if(range){
      const move=value=>{range.value=value;range.dispatchEvent(new Event('input'));};
      if(i===2){
        for(let n=0;n<=100 && !q('.bz-goal .ok');n++)move(n);
        check(q('.bz-goal .ok'),'no reachable hover');
        move(100);
        check(!q('.bz-goal .ok'),'stale hover message');
      } else move(range.max);
    }
    if(i===3 || i===5)tap('.bz-seg button:nth-child(2)');
    if(i===4)tap('.bz-parts button:nth-child(2)');
    tap('.bz-nav .primary');
    await wait();
  }
  tap('.bz-cta .primary');
  check(saved().current==='frame','workbench handoff');
  check(original===JSON.stringify(window.__ldb.state.build),'tour modified design');
  const geometry=async()=>{
    await wait();
    const pane=q('.journey .ws-pane'), canvas=q('.journey canvas').getBoundingClientRect();
    check(pane.clientWidth>=pane.scrollWidth-2,'pane width '+pane.scrollWidth);
    check(canvas.height>=96 && canvas.width>=200,'small view '+canvas.width+' × '+canvas.height);
    const box=pane.getBoundingClientRect();
    check(canvas.bottom<=box.top+1 || canvas.right<=box.left+1,'overlap');
    check(q('.journey footer').getBoundingClientRect().bottom<=innerHeight+1,'footer');
  };
  const next=async()=>{
    await geometry();
    check(saved().done.includes(saved().current),'unfinished');
    tap('.journey footer .primary');
  };
  await geometry();
  const visit=id=>{const s=q('.journey nav select');s.value=id;s.dispatchEvent(new Event('change'));};
  visit('lift');
  const slider=q('.j-readout input');
  slider.value=58;slider.oninput();
  check(q('.ws-notice').textContent.includes('Balanced'),'lift feedback');
  tap('.journey footer .primary');
  check(saved().current==='frame','extra displaced main path');
  tap('.journey header button');
  await wait();
  window.__ldb.showWelcome();
  tap('.wl-go');
  check(saved().current==='frame','resume');
  const solve=()=>{
    for(let n=0;n<12 && q('.j-choices');n++){
      const buttons=all('.j-choices button');
      tap(buttons[0]);
      if(!buttons[0].disabled)tap(buttons[1]);
      if(!q('.journey footer .j-continue'))break;
      tap('.journey footer .j-continue');
    }
  };
  for(let i=0;i<2;i++){
    solve();
    await geometry();
    for(let n=0;n<24 && q('.ws-target');n++){
      await wait();
      const batch=all('.ws-pane button').find(b=>b.textContent.startsWith('Fit all remaining'));
      tap(batch || (n%2?'.ws-part':'.ws-target'));
    }
    await next();
  }
  for(let i=0;i<30 && q('.ws-sockets');i++){
    await wait();
    const answer=q('.map-answer');
    check(answer && answer.getBoundingClientRect().bottom<=q('.journey footer').getBoundingClientRect().top+1,'connection below fold');
    tap(q('.kore-map .wanted') || answer);
    if(q('.motor-rows'))tap('[data-output="'+q('.next-output').textContent+'"]');
    check(q('.connection-question.connected'),'Kore guided connection '+i);
    if(!q('.journey footer .j-continue'))break;
    tap('.journey footer .j-continue');
  }
  await next();
  solve();await next();
  tap('.ws-pane .primary');tap('.rc-go');
  for(const pad of all('.rc-pad')) for(const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']){
    for(const type of ['keydown','keyup'])pad.dispatchEvent(new KeyboardEvent(type,{key}));
  }
  const modes=all('.rc-bank button');
  modes.forEach(tap);tap('.rc-aux');tap('.rc-go');tap('.rc-go');
  all('.rc-modes select').forEach((select,i)=>{tap(modes[i]);select.selectedIndex=i+1;select.onchange()});
  tap('.rc-go');modes.forEach(tap);tap('.rc-go');tap('.rc-go');
  check(saved().done.includes('radio') && saved().current==='sensors','radio handoff');
  const poses=all('.ws-pills button');
  for(const n of [0,5,4,2,1,3])tap(poses[n]);
  all('.ws-pills button').forEach(tap);
  await next();
  solve();await next();
  tap('.ws-pane .primary');
  for(const b of all('.ws-pills button')){
    check(b.classList.contains('on'),'missing flight cue');
    tap(b);
    for(let i=0;i<100 && b.classList.contains('on');i++)await new Promise(r=>setTimeout(r,100));
  }
  await next();
  check(q('.ws-pane h1').textContent.includes('landed'),'finish');
  tap('.journey header button');await wait();
  check(original===JSON.stringify(window.__ldb.state.build),'modified design');
  check(q('#canvasHost canvas') && window.__ldb.ctx.getModel().group.visible,'restore');
  tap('[data-mode=assemble]');
  await wait();
  const practice=q('.as-practice');
  if(practice.getBoundingClientRect().top>=innerHeight && !document.body.classList.contains('show-left'))tap('#btnParts');
  await wait();
  const box=practice.getBoundingClientRect();
  check(box.top>q('.as-head').getBoundingClientRect().bottom && box.height>=44,'practice button placement');
  check(Math.abs(box.width-q('.as-overview').clientWidth)<2,'practice button width');
  tap(practice);await wait();
  check(q('.workshop nav .on')?.textContent==='Build','workbench launch');
  q('.workshop').close();await wait();
  return 'passed';
})()
