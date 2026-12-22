// The workbench's chart engine as a course component.
import { html, useRef, useEffect } from './ui.js';
import { LineChart } from '../js/ui/charts.js';

export function Plot({ alt, height = 210, ...opts }) {
  const canvas = useRef(), chart = useRef();
  useEffect(() => { chart.current = new LineChart(canvas.current); return () => chart.current.ro.disconnect(); }, []);
  useEffect(() => { chart.current.set({ point: null, markers: [], ...opts }); });
  return html`<div class="plot"><canvas ref=${canvas} style=${{ height: height + 'px' }} role="img" aria-label=${alt}></canvas></div>`;
}
