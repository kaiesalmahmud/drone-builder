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
  return links.filter(l => {
    const id = l.id.replace(/\d+$/, '');
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  }).map((link, i) => {
    const others = [...new Set(links.filter(l => l.kind !== link.kind).map(l => l.to))].filter(t => t !== link.to);
    const choices = others.slice(0, 2);
    choices.splice((i + 1) % (choices.length + 1), 0, link.to);
    return { link, choices };
  });
}
