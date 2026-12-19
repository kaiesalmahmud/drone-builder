// Run in a fresh Chrome profile with tools/shot.mjs URL out.png --layout 3500 390,844
(async () => {
  const q = s => document.querySelector(s);
  const click = s => q(s).click();
  const rect = e => e.getBoundingClientRect();
  const hit = (a,b) => a.left < b.right-1 && a.right > b.left+1 && a.top < b.bottom-1 && a.bottom > b.top+1;
  const wait = async () => {
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
    await new Promise(resolve=>requestAnimationFrame(resolve));
  };
  const errors = new Set();
  const check = (ok,msg) => { if(!ok) errors.add(msg); };
  function visible(name, elements) {
    const nodes = [...document.querySelectorAll(elements)].filter(e=>e.offsetWidth);
    for(const [i,e] of nodes.entries()) {
      const a=rect(e), label=e.id || e.className;
      check(a.left>=-1 && a.right<=innerWidth+1 && a.top>=-1 && a.bottom<=innerHeight+1,name+' clipped '+label+' '+[a.left,a.top,a.right,a.bottom]);
      for(const other of nodes.slice(i+1)) check(!hit(a,rect(other)),name+' '+label+' overlaps '+(other.id||other.className));
    }
  }
  async function studio(name) {
    await wait();
    const canvas=rect(q('#canvasHost canvas'));
    check(canvas.width>=220 && canvas.height>=120,name+' small stage');
    check(q('#topbar').scrollWidth<=innerWidth+1,name+' header overflows');
    visible(name,'#viewTools,#canvasHost canvas,body.show-left #left,body.show-right #right,body.show-drawer #drawer');
    const tags=[...document.querySelectorAll('.callout span')].map(rect);
    for(const [i,b] of tags.entries()){
      check(b.left>=canvas.left-1 && b.right<=canvas.right+1 && b.top>=canvas.top-1 && b.bottom<=canvas.bottom+1,name+' label outside stage');
      check(!tags.slice(i+1).some(a=>hit(a,b)),name+' label collision');
    }
  }
  for(let i=0;i<100 && !q('.wl-go');i++) await new Promise(resolve=>setTimeout(resolve,100));
  click('.wl-go');
  for(let i=0;i<20;i++){
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const view=rect(q('#viewport')), canvas=rect(q('#canvasHost canvas'));
    const area=rect(q('#callouts')), card=rect(q('#basics'));
    check(Math.abs(canvas.width-view.width)<1 && Math.abs(canvas.height-view.height)<1,'Basics background cropped');
    check(!hit(area,card),'Basics labels behind card');
    for(const anchor of document.querySelectorAll('#callouts circle')){
      const x=Number(anchor.getAttribute('cx')), y=Number(anchor.getAttribute('cy'));
      check(x>=0 && x<=area.width && y>=0 && y<=area.height,'Basics anchor outside available space at '+i);
    }
    if(!q('.bz-nav .primary'))break;
    click('.bz-nav .primary');
  }
  click('.bz-x');
  await wait();
  click('[data-mode=learn]');
  await studio('Learn');
  click('.callout');
  await wait();
  check(rect(q('#guideSheet')).top<innerHeight,'Hidden part guide');
  click('#guideSheet .x');
  click('[data-mode=assemble]');
  await studio('Build guide');
  click('[data-mode=build]');
  click(q('#btnGuided').offsetWidth ? '#btnGuided' : '#panelAssistant');
  await studio('Guided design');
  click('#guided .x');
  if(q('#btnResults').offsetWidth){
    click('#btnResults');
    await studio('Results');
    click('#btnResults');
  }
  click('#btnSimple');
  click('[data-mode=analyze]');
  await studio('Analyze');
  click('#btnWorkshop');
  for(const tab of document.querySelectorAll('.workshop nav button')){
    tab.click();
    await wait();
    visible(tab.textContent,'.ws-controls,.ws-notice,.ws-view canvas:not(.motion-layer),.ws-pane');
    const layer=q('.motion-layer');
    if(layer){
      const screen=rect(q('.ws-view canvas:not(.motion-layer)')), overlay=rect(layer);
      check(['left','top','width','height'].every(k=>Math.abs(screen[k]-overlay[k])<1) && getComputedStyle(layer).pointerEvents==='none','Motion overlay misaligned or blocks interaction');
    }
    check(q('.ws-pane').scrollWidth<=q('.ws-pane').clientWidth+1,tab.textContent+' overflows');
  }
  q('.workshop').close();
  await wait();
  click('#btnSimple');
  click('[data-mode=fly]');
  await wait();
  [...document.querySelectorAll('#predict button')].find(b=>b.textContent==='Skip')?.click();
  await wait();
  visible('Fly','#flightHud .tl,#flightHud .tr,.flight-tip,#demoHover,.ts-btns,.ts-zone');
  return errors.size?[...errors]:'passed';
})()
