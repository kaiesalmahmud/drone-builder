// System block diagram (power + signal flow) for the anatomy lesson. Blocks carry data-slot so hovering
// highlights the part in 3D and shows its role.
import { GUIDE } from './content.js';

export function systemDiagram(a) {
  const n = a?.rotors?.length ?? 4;
  const B = (id, x, y, w, title, sub) => `<g class="blk" data-slot="${id}" transform="translate(${x},${y})"><rect width="${w}" height="46" rx="9"/><text x="${w / 2}" y="20" class="t">${title}</text><text x="${w / 2}" y="36" class="s">${sub}</text></g>`;
  const P = (d, cls, mid = '') => `<path d="${d}" class="${cls}" marker-end="url(#${cls === 'sig' ? 'ah-s' : 'ah-p'})"/>${mid}`;
  const L = (x, y, t, cls) => `<text x="${x}" y="${y}" class="lbl ${cls}">${t}</text>`;
  const r = a?.r;
  return `<svg viewBox="0 0 980 262" class="sysdiag" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="ah-p" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#c9430a"/></marker>
<marker id="ah-s" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1d5fb8"/></marker></defs>
${B('rx', 20, 10, 150, 'RC receiver', 'pilot commands')}
${B('here4', 200, 10, 150, 'GNSS + compass', 'position, heading')}
${B('sik', 380, 10, 150, 'Telemetry radio', '↔ ground station')}
${B('cubeid', 560, 10, 150, 'Remote ID', 'legal broadcast')}
${B('cube', 250, 100, 230, 'Flight controller', 'IMUs · baro · autopilot')}
${B('ubec', 640, 100, 140, 'BEC', '5–12 V rail')}
${B('payload', 810, 100, 150, 'Payload', 'camera / sensor')}
${B('battery', 20, 190, 150, `Battery${r ? ` ${r.pack.S}S` : ''}`, r ? `${r.pack.Wh.toFixed(0)} Wh` : 'energy')}
${B('pdb', 210, 190, 160, 'Power module', 'split + V/I sense')}
${B('esc', 430, 190, 150, `ESC × ${n}`, r ? `${r.esc.iCont} A each` : 'drive motors')}
${B('motor', 630, 190, 150, `Motor × ${n}`, r ? `${r.motor.kv} Kv` : 'torque')}
${B('prop', 820, 190, 140, `Prop × ${n}`, r ? `${r.prop.d}"` : 'thrust')}
${P('M95 56 V78 H300 V98', 'sig')}${P('M275 56 V98', 'sig')}${P('M455 56 V78 H400 V98', 'sig')}${P('M635 56 V78 H440 V98', 'sig')}
${P('M365 146 V165 H505 V188', 'sig')}${L(440, 160, 'throttle ×' + n, 'sig')}
${P('M170 213 H208', 'pw')}${P('M370 213 H428', 'pw')}${P('M580 213 H628', 'pw')}${P('M780 213 H818', 'pw')}
${P('M290 190 V148', 'pw')}${L(206, 172, 'power + V/I', 'pw')}
${P('M330 190 V172 H600 V123 H638', 'pw')}${P('M780 123 H808', 'pw')}
${L(20, 256, '━ power', 'pw')}${L(110, 256, '━ signal', 'sig')}${L(220, 256, 'Hover a block to see its role and where it sits on the drone.', 'hint')}
</svg>`;
}
export const slotRole = (slot) => GUIDE[slot] ? `<b>${GUIDE[slot].name}</b><div class="n">${GUIDE[slot].role}</div>` : '';
