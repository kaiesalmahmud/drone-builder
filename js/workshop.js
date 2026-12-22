// Hardware checklists follow the exact configuration. Stock is shared between designs.
export function designKey(build) {
  return JSON.stringify(build, (key, value) => {
    if (key === '_stlGeometry' || key === 'mission') return undefined;
    if (value && typeof value === 'object' && !Array.isArray(value))
      return Object.fromEntries(Object.keys(value).sort().map(k => [k, value[k]]));
    return value;
  });
}

export function shortages(kit, stock, copies = 1) {
  const required = new Map();
  for (const item of kit) {
    if (item.optional) continue;
    const count = ['Tools', 'To fly it'].includes(item.group) ? 1 : copies;
    const qty = item.qty * count + (required.get(item.key)?.qty || 0);
    required.set(item.key, { ...item, qty });
  }
  return [...required.values()].map(i => ({ ...i, qty: i.qty - (stock[i.key] || 0) })).filter(i => i.qty > 0);
}

export function readSaved(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export const stock = readSaved('ldb.have.v2', readSaved('ldb.have.v1', {}));
export function setStock(key, value) {
  stock[key] = Math.max(0, Math.floor(Number(value) || 0));
  localStorage.setItem('ldb.have.v2', JSON.stringify(stock));
}

export function wiringRounds(links) {
  const seen = new Set();
  const kore=links.some(l=>l.toPort==='PWR');
  return links.filter(l => {
    // Every numbered Kore output has a physical location to practice.
    if(kore && /^sig\d+$/.test(l.id))return true;
    const id = l.id.replace(/\d+$/, '');
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  }).map((link, i) => {
    // Compare nearby alternatives, including plugs that fit a different bus.
    const near={
      here4:links.some(l=>l.to.startsWith('GPS1'))?['CAN1','TELEM1']:['CAN2','GPS1'],cubeid:[link.to==='CAN2'?'CAN1':'CAN2','GPS1'],
      rx:[kore?'SBUS OUT':'MAIN 1','TELEM1'],sik:['TELEM2','CAN1'],
      sig1:['MAIN 2',kore?'Navigation lights':'RCIN (SBUS)'],
      pm07fmu:[(links.some(l=>l.to==='Pixhawk POWER1')?'Pixhawk':'Cube')+' POWER2','TELEM1'],batt:['ESC 1','MAIN 1'],
      escP1:['MAIN 1','CAN1'],ph1:['MAIN 1','ESC 1'],
      ubec:['MAIN 1','TELEM1'],ubecout:['CAN1','ESC 1']
    };
    if(kore && link.motor)near[link.id]=[link.to==='MAIN 1'?'MAIN 2':'MAIN 1','Navigation lights'];
    const others = links.filter(l=>l.kind!==link.kind).map(l=>l.to);
    const choices = [...new Set([...(near[link.id]||[]),...others])].filter(t=>t!==link.to).slice(0,2);
    choices.splice((i + 1) % (choices.length + 1), 0, link.to);
    return { link, choices };
  });
}
