import * as T from 'three';

// Illustrative cable centerlines in the drone's local coordinates (metres).
// Use board regions, not individual pins. Port assignments come from the plan.
const v = (x,y,z) => new T.Vector3(x,y,z);
const at = (pos,x=0,y=0,z=0) => v(...pos).add(v(x,y,z));
export function cablePath(a,link) {
  const {r,rotors,build} = a, {mounts:m,frame} = r;
  const av=m.avionics, kore=build.pdb==='kore';
  const radius=frame.hubDia/2000, y=m.deck-frame.plateThk/1000-.008;
  const board=at(m.pdb,0,.006,0);
  const port=(x,z)=>v(x,kore ? board.y+.006 : av.cube[1],z);
  const power=board.clone().add(v(0,0,kore ? .048 : .025));
  const motor=/^(escP|sig|ph)(\d+)$/.exec(link.id);
  if(motor){
    const q=rotors.find(q=>q.n===Number(motor[2]));
    if(!q)return;
    const u=v(q.x,0,q.z).normalize(), radial=at(q.escPos).setY(0).normalize();
    const tangent=v(radial.z,0,-radial.x);
    const side=q.lower?-1:1;
    const end=at(q.escPos,0,.004).addScaledVector(tangent,side*.033);
    const feed=at(q.escPos,0,.004).addScaledVector(tangent,-side*.033);
    if(motor[1]==='ph'){
      const lateral=v(-u.z,0,u.x);
      const armPoint=(d,h,offset)=>u.clone().multiplyScalar(d).setY(h).addScaledVector(lateral,side*offset);
      // Bring the three conductors around the clamp, along the tube and up to the motor.
      const len=Math.hypot(q.x,q.z), h=-q.armR-.005, rim=q.armR*1.5+.007;
      const lane=r.layout.motors.length>r.layout.arms ? .008 : 0;
      const bell=r.motor.dia/2000;
      return [end,armPoint(radius*.82,.004,rim),armPoint(radius+.009,0,rim),
        armPoint(radius+.032,h,rim),armPoint(radius*1.35,h,lane),armPoint(len-.064,h,lane),
        armPoint(len-bell,h-.01,bell+.012),armPoint(len,side*.006,bell+.014),armPoint(len,q.motorY,bell)];
    }
    const sx=Math.sign(feed.x)||1, sz=Math.sign(feed.z)||1;
    const bend=feed.clone().multiplyScalar(.79).setY(y-.006);
    if(motor[1]==='sig'){
      const pin=kore?port(sx*.04,sz*.042):port((q.n-4.5)*.009,.022);
      const loop=v(sx*.059,y,sz*.052);
      return [feed,feed.clone().multiplyScalar(.92).setY(y-.005),loop,
        ...(kore?[]:[v(sx*.054,y,.034)]),pin.clone().add(v(sx*.003,.007,.005)),pin];
    }
    const pad=board.clone().add(v(sx*(kore ? .039 : .028),0,sz*(kore ? .04 : .02)));
    return [pad,pad.clone().lerp(bend,.45).setY(y-.009).addScaledVector(tangent,-.012),bend,feed];
  }
  const toLoad=build.payload?.mass_g>0;
  switch(link.id){
    case 'batt': {
      const [w,,d]=r.batteryBox, lip=Math.max(radius+.012,d/2+.015);
      return [at(m.battery,w*.26,0,d/2),v(w*.33,m.deck+.024,lip),
        v(.026,y,lip+.007),v(.012,y,radius*.74),v(.005,y,.058),power];
    }
    case 'pm07fmu':
      return [board.clone().add(v(-.032,0,.017)),v(-.052,.003,.032),v(-.042,y-.005,.035),port(-.032,.022)];
    case 'here4': {
      const mast=av.here4[2], rear=Math.max(radius+.009,mast+.02);
      return [at(av.here4,.01,-.008),v(.009,m.deck+.03,mast),v(.014,m.deck+.012,rear),
        v(.015,y,rear),v(.057,y,.05),...(kore?[v(.055,y,-.043)]:[]),port(.02,kore?-.042:.022)];
    }
    case 'cubeid':
      return [at(av.cubeid),v(.055,y,.02),...(kore?[v(.049,y,-.036)]:[]),port(.033,kore?-.042:.022)];
    case 'sik':
      return [at(av.sik,0,.005,-.023),v(.044,y,-.057),...(kore?[v(.002,y,-.052)]:
        [v(.036,y,.014),v(.02,y,.033)]),port(-.012,kore?-.042:.022)];
    case 'rx':
      return [at(av.rx,0,.005,.016),v(-.043,y,.012),v(-.02,y,.035),port(kore ? .037 : .002,.022)];
    case 'ubec':
      return [power,v(-.022,y,.04),v(-.036,y-.004,.057),at(av.ubec,-.029)];
    case 'ubecout':
    case 'payload': {
      const src=link.id==='payload'?port(.04,.014):at(av.ubec,.029);
      if(!toLoad)return [src,v(.046,y,.049),v(.043,y,.024),port(.036,.013)];
      const p=build.payload, load=at(p.offset.map(x=>x/1000),0,p.size[1]/2000,0);
      return [src,v(.041,y,radius*.8),v(.031,0,radius+.01),
        v(.025,m.base-.018,radius),load.clone().lerp(v(.025,m.base-.018,radius),.45),load];
    }
  }
}

// Parallel strands follow a moving normal, including bends over the plate rim.
function strand(path,offset){
  if(!offset)return path;
  const normal=v(1,0,0);
  const points=path.getSpacedPoints(36).map((point,i)=>{
    const t=path.getTangentAt(i/36);
    normal.addScaledVector(t,-normal.dot(t));
    if(normal.lengthSq()<.001)normal.crossVectors(t,v(0,1,0));
    return point.addScaledVector(normal.normalize(),offset);
  });
  return new T.CatmullRomCurve3(points);
}

export function showHarness({model,a,links,link,stage,reduced}){
  const root=new T.Group(), cables=[], saved=[], materials=new Map();
  root.name='Practice wiring';
  model.group.add(root);
  const material=color=>{
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.54}));
    return materials.get(color);
  };
  const smoke=new T.MeshBasicMaterial({color:0x91adc6,transparent:true,opacity:.06,depthWrite:false});
  const fade=new T.MeshBasicMaterial({color:0x283244});
  const xray=new T.MeshBasicMaterial({color:0x9af7ff,transparent:true,opacity:.55,
    depthFunc:T.GreaterDepth,depthWrite:false});
  const active=link?.id;
  let trace,ground=false,inside=true;
  for(const l of links){
    const points=cablePath(a,l);
    if(!points)continue;
    const group=new T.Group(), path=new T.CatmullRomCurve3(points);
    const power=l.kind==='power', phase=l.kind==='phase';
    const colors=power?[0xe12216,0x181f2e]:phase?[0x536987,0x171e2b,0x536987]:
      l.kind==='signal'?[0xe58924,0xded7c5,0x353240]:[0x4da8d7];
    const radius=power ? .0027 : phase ? .002 : colors.length===1 ? .0022 : .00125;
    const lines=colors.map((color,i)=>{
      const curve=strand(path,(i-(colors.length-1)/2)*radius*2.3);
      const mesh=new T.Mesh(new T.TubeGeometry(curve,48,radius,7,false),material(color));
      group.add(mesh);
      const hidden=l.id===active ? new T.Mesh(mesh.geometry,xray) : null;
      if(hidden)group.add(hidden);
      return {curve,mesh,color,hidden};
    });
    if(l.id==='batt'){
      const plug=new T.Mesh(new T.BoxGeometry(.017,.013,.023),material(0xffbd26));
      plug.position.copy(points[1]);
      plug.quaternion.setFromUnitVectors(v(0,0,1),points[2].clone().sub(points[0]).normalize());
      group.add(plug);
    }
    group.name=l.id;
    const cable={group,lines,points,power};
    if(l.id===active)trace=cable;
    root.add(group);cables.push(cable);
  }
  const marker=(radius,color)=>{
    const dot=new T.Mesh(new T.SphereGeometry(radius,16,10),new T.MeshBasicMaterial({color,depthTest:false}));
    dot.renderOrder=10;root.add(dot);return dot;
  };
  const pulse=trace && marker(.004,0xffffff);
  const ends=trace && [marker(.006,0xffce66),marker(.006,0x66f3cf)];
  // Frame only the bay plus the active run. Do not include propeller discs.
  const focus=new T.Object3D();
  focus.geometry=new T.BufferGeometry();
  focus.boundingBox=new T.Box3();
  model.group.add(focus);
  const covers=[];
  for(const obj of model.parts){
    obj.traverse(o=>{
      if(o.name==='ESC stub'){saved.push([o,'visible',o.visible]);o.visible=false;}
      if(o.isSprite){saved.push([o.material,'visible',o.material.visible]);o.material.visible=false;}
    });
    const slot=obj.userData.info?.slot || obj.children[0]?.userData.info?.slot;
    if(slot==='prop'){saved.push([obj,'visible',obj.visible]);obj.visible=false;}
    if(['battery','gpsmast','here4','printed'].includes(slot)){
      covers.push([obj,slot]);
      obj.traverse(o=>{if(o.isMesh)saved.push([o,'material',o.material]);});
    }
    if(slot==='cube' && (active==='batt'||active==='pm07fmu') && a.build.pdb!=='kore')
      obj.traverse(o=>{if(o.isMesh)saved.push([o,'material',o.material]);});
  }
  function selectReturn(back){
    ground=back;
    if(!trace)return;
    if(trace.power)trace.lines.forEach(({mesh,color,hidden},i)=>{
      mesh.material=i===Number(ground)?material(color):fade;
      hidden.visible=i===Number(ground);
    });
    const path=trace.lines[Number(ground)].curve;
    ends[0].position.copy(path.getPoint(ground?1:0));
    ends[1].position.copy(path.getPoint(ground?0:1));
    pulse.visible=!reduced();pulse.position.copy(ends[0].position);
    stage.invalidate();
  }
  function display(open,all,wide){
    inside=open;
    xray.visible=open;
    for(const [obj,slot] of covers)
      obj.visible=!open || (slot==='battery' && !!obj.userData.info?.mass && (all||active==='batt'))
        || ((active==='here4'||all) && (slot==='gpsmast'||slot==='here4'));
    for(const [obj,key,mat] of saved)if(key==='material'){
      const slot=obj.userData.info?.slot;
      const solid=slot==='battery'?active==='batt':slot!=='cube' && active==='here4';
      obj.material=open&&!solid?smoke:mat;
    }
    const r=a.r.frame.hubDia/2000;
    focus.boundingBox.set(v(-r,-.023,-r),v(r,.04,r));
    for(const c of cables){
      c.group.visible=all || c===trace;
      if(wide || c===trace)for(const p of c.points)focus.boundingBox.expandByPoint(p);
    }
    if(!open || active==='batt')focus.boundingBox.expandByPoint(v(0,a.r.mounts.packBase+a.r.batteryBox[1],0));
    if(trace)for(const dot of [...ends,pulse]){
      dot.material.depthTest=!inside;
      dot.scale.setScalar(wide ? 3 : link.kind==='phase' ? 2 : 1);
    }
    focus.updateWorldMatrix(true,false);
    stage.invalidate();
  }
  selectReturn(false);
  return {focus,display,selectReturn,
    tick(time){
      if(!trace || !pulse.visible)return;
      const f=(time%2300)/2300;
      trace.lines[Number(ground)].curve.getPointAt(ground?1-f:f,pulse.position);
      stage.invalidate();
    },
    destroy(){
      for(const [obj] of covers)obj.visible=true;
      for(const [obj,key,value] of saved)obj[key]=value;
      root.removeFromParent();focus.removeFromParent();
      focus.geometry.dispose();
      root.traverse(o=>{if(o.isMesh && o.material!==xray)o.geometry.dispose();});
      if(trace)for(const dot of [...ends,pulse])dot.material.dispose();
      for(const mat of materials.values())mat.dispose();
      smoke.dispose();fade.dispose();xray.dispose();
    }};
}
