// Minimal SVG line chart (no dependencies).
import { h } from './util.js';

export function lineChart(labels, series, unit = '') {
  const W = 520, H = 220, L = 40, R = 12, T = 14, B = 30;
  const all = series.flatMap(s => s.values).filter(v => v != null);
  const max = Math.max(1, ...all) * 1.1;
  const n = labels.length;
  const x = i => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = v => T + (H - T - B) * (1 - v / max);
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  const add = (tag, attrs, text) => {
    const e = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    svg.append(e);
    return e;
  };
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const v = (max / ticks) * i, yy = y(v);
    add('line', { x1: L, x2: W - R, y1: yy, y2: yy, class: 'axis' });
    add('text', { x: L - 6, y: yy + 4, 'text-anchor': 'end' }, Math.round(v));
  }
  const every = Math.max(1, Math.ceil(n / 8));
  labels.forEach((lb, i) => { if (i % every === 0 || i === n - 1) add('text', { x: x(i), y: H - 8, 'text-anchor': 'middle' }, lb); });
  if (unit) add('text', { x: 4, y: 12 }, unit);
  for (const s of series) {
    let d = '';
    s.values.forEach((v, i) => { if (v == null) return; d += (d && s.values[i - 1] != null ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); });
    if (d) add('path', { d, fill: 'none', style: `stroke:${s.color}`, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    s.values.forEach((v, i) => { if (v != null) add('circle', { cx: x(i), cy: y(v), r: 3.5, style: `fill:${s.color}` }); });
  }
  const legend = h('div', { class: 'legend' }, series.map(s => h('span', {}, h('i', { style: { background: s.color } }), s.name)));
  return h('div', {}, svg, legend);
}
