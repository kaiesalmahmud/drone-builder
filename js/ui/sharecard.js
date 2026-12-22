// A 1200×630 PNG "share card" drawn on the client: the 3D render, the verdict and four key numbers.
// It is the right size for chat apps and social previews; the share link carries the actual design.
const W = 1200, H = 630;

function wrap(g, text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(/\s+/); let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (g.measureText(test).width > maxW && line) {
      if (++n === maxLines) { g.fillText(`${line}…`, x, y); return y + lh; }
      g.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  g.fillText(line, x, y); return y + lh;
}

// canvas: the WebGL canvas (preserveDrawingBuffer); info: { name, purpose, verdict: {lvl, title, sub}, tiles: [[label, value, unit]], site }
export function drawShareCard(canvas, info) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  // render, cropped to cover a 640×630 area
  const sw = canvas.width, sh = canvas.height, aw = 640, ah = H, s = Math.max(aw / sw, ah / sh), cw = aw / s, ch = ah / s;
  g.drawImage(canvas, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, aw, ah);
  g.fillStyle = '#ffffff'; g.fillRect(640, 0, W - 640, H); g.fillStyle = '#d5dee4'; g.fillRect(640, 0, 1, H);
  const X = 690, MW = W - X - 40, font = 'Barlow, "Segoe UI", system-ui, sans-serif';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#c9430a'; g.font = `600 20px ${font}`; g.fillText('Drone Builder', X, 70);
  g.fillStyle = '#14212e'; g.font = `700 40px ${font}`; let y = wrap(g, info.name || 'Untitled drone', X, 122, MW, 46, 2);
  g.fillStyle = '#475766'; g.font = `400 20px ${font}`; y = wrap(g, info.purpose, X, y + 2, MW, 26, 1);
  // verdict pill
  const col = { pass: '#1d7a4c', warn: '#8f5a00', fail: '#c22f2f' }[info.verdict.lvl], icon = { pass: '✓', warn: '!', fail: '✗' }[info.verdict.lvl];
  y += 14; g.fillStyle = `${col}14`; g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.roundRect(X, y, MW, 64, 6); g.fill(); g.stroke();
  g.fillStyle = col; g.font = `700 26px ${font}`; g.fillText(`${icon}  ${info.verdict.title}`, X + 18, y + 30);
  g.fillStyle = '#475766'; g.font = `400 17px ${font}`; wrap(g, info.verdict.sub, X + 18, y + 53, MW - 36, 20, 1);
  // 2×2 number tiles
  y += 84; const tw = (MW - 14) / 2, th = 96;
  info.tiles.slice(0, 4).forEach(([label, value, unit], i) => {
    const tx = X + (i % 2) * (tw + 14), ty = y + Math.floor(i / 2) * (th + 14);
    g.strokeStyle = '#d5dee4'; g.beginPath(); g.roundRect(tx, ty, tw, th, 6); g.stroke();
    g.fillStyle = '#475766'; g.font = `500 17px ${font}`; g.fillText(label, tx + 16, ty + 30);
    g.fillStyle = '#14212e'; g.font = `700 38px ${font}`; g.fillText(value, tx + 16, ty + 76);
    const vw = g.measureText(value).width; g.fillStyle = '#475766'; g.font = `500 18px ${font}`; g.fillText(unit, tx + 22 + vw, ty + 76);
  });
  g.fillStyle = '#64737f'; g.font = `400 15px ${font}`;
  g.fillText(`Simulated estimate from real part data${info.site ? ` · ${info.site}` : ''}`, X, H - 30);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
