// Shared PBR materials and procedural textures (no external image assets).
import * as THREE from 'three';

function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// 2x2 twill carbon weave
function carbonTexture() {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, s, s);
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const horiz = ((i + Math.floor(j / 2)) % 2) === 0;
      const grd = horiz ? g.createLinearGradient(i * w, 0, i * w, w) : g.createLinearGradient(0, j * w, w, j * w);
      grd.addColorStop(0, '#141619'); grd.addColorStop(0.5, '#2a2e33'); grd.addColorStop(1, '#141619');
      g.fillStyle = grd;
      g.save(); g.translate(i * w, j * w);
      if (horiz) g.fillRect(0, w * 0.06, w, w * 0.88); else g.fillRect(w * 0.06, 0, w * 0.88, w);
      g.restore();
    }
  }, 1);
}

let cache = null;
export function mats() {
  if (cache) return cache;
  const carbonMap = carbonTexture();
  const carbon = new THREE.MeshPhysicalMaterial({ color: 0xc1c8d5, map: carbonMap, roughness: 0.44, metalness: 0.15, clearcoat: 0.35, clearcoatRoughness: 0.18 });
  const carbonTube = carbon.clone(); carbonTube.map = carbonMap.clone(); carbonTube.map.repeat.set(1, 14); carbonTube.map.needsUpdate = true;
  cache = {
    carbon, carbonTube,
    red: new THREE.MeshStandardMaterial({color:0xd83127, roughness:.52}),
    socket: new THREE.MeshStandardMaterial({color:0xf7ecd0, roughness:.6}),
    propBlade: new THREE.MeshPhysicalMaterial({ color: 0x15171a, roughness: 0.38, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.DoubleSide }),
    propTip: new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }),
    aluDark: new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.35, metalness: 0.85 }),
    aluRed: new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.3, metalness: 0.8 }),
    aluBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3, metalness: 0.8 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.25, metalness: 1.0 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.35, metalness: 1.0 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.3, metalness: 1.0 }),
    blackPlastic: new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.6, metalness: 0.0 }),
    greyPlastic: new THREE.MeshStandardMaterial({ color: 0x55585e, roughness: 0.55 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.45, metalness: 0.05 }),
    pcbBlue: new THREE.MeshStandardMaterial({ color: 0x1f4fa0, roughness: 0.5 }),
    pcbGreen: new THREE.MeshStandardMaterial({ color: 0x1d6b3a, roughness: 0.5 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.95 }),
    shrink: new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.7 }),
    payload: new THREE.MeshStandardMaterial({ color: 0x384658, roughness: 0.55 }),
    led: new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x22ff88, emissiveIntensity: 2 }),
    ledRed: new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff2244, emissiveIntensity: 2 }),
    ghost: new THREE.MeshBasicMaterial({ color: 0x8296a4, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }),
  };
  return cache;
}

export function labelTexture(lines, { w = 512, h = 256, bg = '#16181c', fg = '#e8e8e8', accent = '#ffb020' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = accent; g.fillRect(0, 0, w, h * 0.12);
  g.fillStyle = fg; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = `${i === 0 ? 'bold ' : ''}${i === 0 ? h * 0.2 : h * 0.13}px Inter, system-ui, sans-serif`; g.fillText(l, w * 0.06, h * (0.32 + i * 0.22)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
