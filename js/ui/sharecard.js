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
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#0e1116'); bg.addColorStop(1, '#151b26'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // render, cropped to cover a 640×630 area
  const sw = canvas.width, sh = canvas.height, aw = 640, ah = H, s = Math.max(aw / sw, ah / sh), cw = aw / s, ch = ah / s;
  g.drawImage(canvas, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, aw, ah);
  const fade = g.createLinearGradient(520, 0, 660, 0); fade.addColorStop(0, 'rgba(14,17,22,0)'); fade.addColorStop(1, 'rgba(17,21,30,1)'); g.fillStyle = fade; g.fillRect(520, 0, 140, H);
  g.fillStyle = '#121822'; g.fillRect(660, 0, W - 660, H);
  const X = 690, MW = W - X - 40, font = 'Inter, "Segoe UI", system-ui, sans-serif';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#a78bfa'; g.font = `700 18px ${font}`; g.fillText('LAB DRONE BUILDER', X, 70);
  g.fillStyle = '#eef3fa'; g.font = `700 40px ${font}`; let y = wrap(g, info.name || 'Untitled drone', X, 122, MW, 46, 2);
  g.fillStyle = '#8b97a9'; g.font = `400 20px ${font}`; y = wrap(g, info.purpose, X, y + 2, MW, 26, 1);
  // verdict pill
  const col = { pass: '#3ecf8e', warn: '#ffb020', fail: '#ff5c6c' }[info.verdict.lvl], icon = { pass: '✓', warn: '!', fail: '✗' }[info.verdict.lvl];
  y += 14; g.fillStyle = `${col}22`; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.roundRect(X, y, MW, 64, 12); g.fill(); g.stroke();
  g.fillStyle = col; g.font = `700 26px ${font}`; g.fillText(`${icon}  ${info.verdict.title}`, X + 18, y + 30);
  g.fillStyle = '#b7c2d2'; g.font = `400 17px ${font}`; wrap(g, info.verdict.sub, X + 18, y + 53, MW - 36, 20, 1);
  // 2×2 number tiles
  y += 84; const tw = (MW - 14) / 2, th = 96;
  info.tiles.slice(0, 4).forEach(([label, value, unit], i) => {
    const tx = X + (i % 2) * (tw + 14), ty = y + Math.floor(i / 2) * (th + 14);
    g.fillStyle = '#1a2130'; g.beginPath(); g.roundRect(tx, ty, tw, th, 12); g.fill();
    g.fillStyle = '#8b97a9'; g.font = `500 17px ${font}`; g.fillText(label, tx + 16, ty + 30);
    g.fillStyle = '#eef3fa'; g.font = `700 38px ${font}`; g.fillText(value, tx + 16, ty + 76);
    const vw = g.measureText(value).width; g.fillStyle = '#8b97a9'; g.font = `500 18px ${font}`; g.fillText(unit, tx + 22 + vw, ty + 76);
  });
  g.fillStyle = '#5d6879'; g.font = `400 15px ${font}`;
  g.fillText(`Simulated estimate from real part data${info.site ? ` · ${info.site}` : ''}`, X, H - 30);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}
