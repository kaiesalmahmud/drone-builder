// About, privacy and credits: what the numbers are based on, what stays on this device, and who made
// the pieces. Also a "clear my data" control, since everything the app keeps lives in localStorage.
import { h } from './panels.js';
import { SITE, issueURL } from '../config.js';
import { MOTORS, PROPS, ESCS, FRAMES } from '../data/components.js';

export function openAbout(ctx) {
  const ov = document.querySelector('#about') || document.body.appendChild(h('div', { id: 'about', class: 'overlay' }));
  ov.innerHTML = ''; ov.classList.remove('hidden');
  const close = () => ov.classList.add('hidden');
  ov.onclick = (e) => { if (e.target === ov) close(); };
  const parts = [...Object.values(MOTORS), ...Object.values(PROPS), ...Object.values(ESCS), ...Object.values(FRAMES)].filter((p) => p.id !== 'custom');
  const sourced = parts.filter((p) => p.src).length, byConf = (c) => parts.filter((p) => p.conf === c).length;
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('ldb.'));
  const report = issueURL('wrong-spec.yml', { title: 'Wrong spec: ' });
  const sec = (t, ...kids) => h('section', {}, h('h3', {}, t), ...kids);
  ov.append(h('div', { class: 'ms-wrap ab-wrap', role: 'dialog', 'aria-label': 'About' },
    h('div', { class: 'ms-head' }, h('div', {}, h('div', { class: 'wl-kicker' }, `Drone Builder · v${SITE.version}`), h('h2', {}, 'About, privacy and credits')),
      h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '✕')),
    sec('What this is', h('p', {}, 'An educational tool for multirotor drones, built around a catalog of real parts. Learn how drones work, design one and see why each part matters, follow a step-by-step guide to build it, and practise flying it in the simulator.')),
    sec('Where the numbers come from',
      h('ul', {},
        h('li', {}, 'Motor and propeller performance comes from KDE Direct dynamometer tables, and from a T-Motor test table for the starter drone. Untested pairings use a physics model and are labelled as such.'),
        h('li', {}, `${parts.length} parts: ${byConf('H')} from manufacturer data (H), ${byConf('M')} from resellers (M), ${byConf('L')} estimated (L). ${sourced} link to their source with “source” in Design.`),
        h('li', {}, `Part data as of ${SITE.dataDate}. Prices are approximate list prices; battery prices and masses are estimated.`)),
      h('p', { class: 'ab-warn' }, 'Estimates only. Check every number on the bench before flying, run first tests with the props off, and treat printed parts as untested until you have load-tested them. The simulator teaches cause and effect; it does not reproduce every real-world effect.'),
      report ? h('p', {}, h('a', { href: report, target: '_blank', rel: 'noopener' }, 'Found a wrong number? Report it')) : null),
    sec('Privacy',
      h('p', {}, 'No accounts, cookies, analytics or third-party requests. Your builds, course progress, mission records and settings stay in this browser (local storage). A share link carries the design after the # sign, which browsers do not send to the web server.'),
      h('div', { class: 'row' }, h('button', { class: 'danger', onclick: () => {
        if (!window.confirm(`Delete everything this app has stored in this browser (${keys.length} items: your build, course progress, mission and drill records, settings)? This cannot be undone.`)) return;
        for (const k of Object.keys(localStorage)) if (k.startsWith('ldb.')) localStorage.removeItem(k);
        location.reload();
      } }, 'Clear my data'), h('span', { class: 'ab-dim' }, `${keys.length} items stored`))),
    sec('Names and credits',
      h('p', {}, 'Product names (KDE Direct, T-Motor, CubePilot, Tarot, Foxtech, Holybro, FrSky and others) identify the parts in the catalog. This project is not affiliated with or endorsed by any of them.'),
      h('p', {}, '3D rendering by ', h('a', { href: 'https://threejs.org', target: '_blank', rel: 'noopener' }, 'three.js'), ' (MIT licence, ', h('a', { href: 'vendor/three/LICENSE', target: '_blank' }, 'licence text'), '). The course uses Preact (MIT), htm (Apache 2.0) and the Barlow font (OFL). Flight-control behaviour follows ArduPilot conventions; controllability analysis follows Du et al.\'s ACAI method.'),
      SITE.repo ? h('p', {}, h('a', { href: SITE.repo, target: '_blank', rel: 'noopener' }, 'Source code and issue tracker')) : null),
    sec('Keyboard',
      h('div', { class: 'ab-keys', html: '<kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>K</kbd> command palette · <kbd>Ctrl</kbd> <kbd>Z</kbd> undo · <kbd>Esc</kbd> close<br>Fly: <kbd>Space</kbd> arm · <kbd>W</kbd><kbd>S</kbd> climb · <kbd>A</kbd><kbd>D</kbd> yaw · arrows move · <kbd>R</kbd> reset · <kbd>C</kbd> camera · <kbd>M</kbd> sound' }))));
  ov.querySelector('.x')?.focus({ preventScroll: true });
}
export const closeAbout = () => { const o = document.querySelector('#about'); if (!o || o.classList.contains('hidden')) return false; o.classList.add('hidden'); return true; };
