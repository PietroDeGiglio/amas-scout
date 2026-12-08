import { zoneRates } from './metrics.js';

// Metà campo vista da dietro la nostra linea di fondo: rete in alto.
// Prima linea (3 m): 4 3 2 · Seconda linea (6 m): 5 6 1
const CELLS = { 4: [0, 0, 3, 3], 3: [3, 0, 3, 3], 2: [6, 0, 3, 3], 5: [0, 3, 3, 6], 6: [3, 3, 3, 6], 1: [6, 3, 3, 6] };
const TONES = { bad: [190, 24, 32], good: [22, 52, 150] };

export function heatmapSVG(touches, def, { k = 5 } = {}) {
  const r = zoneRates(touches, def.skill, def.grades, k);
  const vals = Object.values(r).map((v) => v.smoothed).filter((v) => v != null);
  const max = Math.max(...vals, 0.0001);
  const [cr, cg, cb] = TONES[def.tone];
  const S = 30; // px per metro
  let cells = '';
  for (const [zone, [x, y, w, hgt]] of Object.entries(CELLS)) {
    const v = r[zone];
    const X = x * S, Y = y * S, W = w * S, H = hgt * S;
    if (!v.n) {
      cells += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="url(#hatch)"/>`
        + `<text x="${X + W / 2}" y="${Y + H / 2 + 5}" class="hm-empty">–</text>`;
      continue;
    }
    // intensità = tasso stabilizzato relativo alla zona peggiore/migliore, attenuato dalla fiducia
    const a = 0.08 + 0.9 * (v.smoothed / max) * (0.45 + 0.55 * v.confidence);
    const dark = a > 0.45;
    cells += `<rect x="${X}" y="${Y}" width="${W}" height="${H}" fill="rgba(${cr},${cg},${cb},${a.toFixed(3)})"/>`
      + `<text x="${X + W / 2}" y="${Y + H / 2 - 2}" class="hm-pct ${dark ? 'on-dark' : ''}">${Math.round(v.rate * 100)}%</text>`
      + `<text x="${X + W / 2}" y="${Y + H / 2 + 16}" class="hm-n ${dark ? 'on-dark' : ''}">${v.x}/${v.n}</text>`
      + `<text x="${X + 8}" y="${Y + 16}" class="hm-zone ${dark ? 'on-dark' : ''}">${zone}</text>`;
  }
  const lines = `<rect x="0" y="0" width="${9 * S}" height="${9 * S}" class="hm-lines"/>`
    + `<line x1="0" y1="${3 * S}" x2="${9 * S}" y2="${3 * S}" class="hm-lines"/>`
    + `<line x1="${-6}" y1="0" x2="${9 * S + 6}" y2="0" class="hm-net"/>`;
  return `<svg viewBox="-8 -8 ${9 * S + 16} ${9 * S + 16}" class="heatmap" role="img" aria-label="${def.label}">
    <defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(10,26,63,.10)" stroke-width="3"/></pattern></defs>
    <rect x="0" y="0" width="${9 * S}" height="${9 * S}" fill="#F3F6FC"/>${cells}${lines}</svg>`;
}
