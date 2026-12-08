import { SKILLS, AUTO_POINT } from './match.js';

// Conta i voti: { [pid]: { [skill]: { [grade]: n, tot } } }
export function tally(touches, filter = {}) {
  const out = {};
  for (const t of touches) {
    if (filter.set && t.set !== filter.set) continue;
    if (filter.pid && t.pid !== filter.pid) continue;
    const s = ((out[t.pid] ??= {})[t.skill] ??= { tot: 0 });
    s[t.grade] = (s[t.grade] || 0) + 1;
    s.tot += 1;
  }
  return out;
}

export function sumCounts(list) {
  const out = { tot: 0 };
  for (const c of list) for (const [k, v] of Object.entries(c || {})) out[k] = (out[k] || 0) + v;
  return out;
}

// Formule identiche agli scout storici (vedi spec, sezione Metriche).
export function pct(skill, c) {
  if (!c || !c.tot) return null;
  const g = (k) => c[k] || 0;
  const T = c.tot;
  switch (skill) {
    case 'ric': return { perf: g('++') / T, pos: (g('++') + g('+')) / T, eff: (g('++') + g('+') - g('SLASH') - g('ERR')) / T };
    case 'att': return { kill: g('++') / T, eff: (g('++') - g('--') - g('ERR')) / T };
    case 'pal': return { kill: g('++') / T, pos: (g('++') + g('+')) / T, eff: (g('++') - g('--') - g('ERR')) / T };
    case 'dif': return { perf: g('++') / T, pos: (g('++') + g('+')) / T, eff: (g('++') + g('+') - g('ERR') - g('SLASH')) / T };
    case 'muro': return { kill: g('++') / T, eff: (g('++') + g('+') - g('ERR')) / T };
    case 'bat': return { ace: g('ACE') / T, pos: (g('ACE') + g('+')) / T, eff: (g('ACE') + g('+') - g('ERR')) / T };
    default: return null;
  }
}

export const PCT_COLS = {
  ric: [['perf', '% PERF'], ['pos', '% POS'], ['eff', '% EFF']],
  att: [['kill', '% KILL'], ['eff', '% EFF']],
  pal: [['kill', '% KILL'], ['pos', '% POS'], ['eff', '% EFF']],
  dif: [['perf', '% PERF'], ['pos', '% POS'], ['eff', '% EFF']],
  muro: [['kill', '% PUNTO'], ['eff', '% EFF']],
  bat: [['ace', '% ACE'], ['pos', '% POS'], ['eff', '% EFF']],
};

export const fmtPct = (v) => (v == null || Number.isNaN(v) ? '' : `${(v * 100).toFixed(1).replace('.0', '')}%`);

// Heatmap: tasso per zona stabilizzato verso la media (media bayesiana, k palloni di "fiducia").
export function zoneRates(touches, skill, grades, k = 5) {
  const z = {};
  for (let i = 1; i <= 6; i++) z[i] = { x: 0, n: 0 };
  let X = 0, N = 0;
  for (const t of touches) {
    if (t.skill !== skill || !t.zone) continue;
    z[t.zone].n += 1; N += 1;
    if (grades.includes(t.grade)) { z[t.zone].x += 1; X += 1; }
  }
  const p = N ? X / N : 0;
  for (const v of Object.values(z)) {
    v.rate = v.n ? v.x / v.n : null;
    v.smoothed = v.n ? (v.x + k * p) / (v.n + k) : null;
    v.confidence = v.n / (v.n + k);
  }
  return z;
}

export const HEATMAPS = [
  { id: 'att-pts', skill: 'att', grades: ['++'], label: 'Attacco · punti', tone: 'good' },
  { id: 'att-err', skill: 'att', grades: ['ERR', '--'], label: 'Attacco · errori e murati', tone: 'bad' },
  { id: 'dif-err', skill: 'dif', grades: ['ERR', 'SLASH'], label: 'Difesa · punti subiti', tone: 'bad' },
  { id: 'dif-pos', skill: 'dif', grades: ['++', '+'], label: 'Difesa · difese buone', tone: 'good' },
  { id: 'ric-perf', skill: 'ric', grades: ['++'], label: 'Ricezione · perfette', tone: 'good' },
  { id: 'ric-err', skill: 'ric', grades: ['ERR', 'SLASH'], label: 'Ricezione · errori e slash', tone: 'bad' },
  { id: 'muro-pts', skill: 'muro', grades: ['++'], label: 'Muro · punti', tone: 'good' },
];

// Riepilogo rally: side-out, break-point, origine dei punti.
export function rallySummary(rallies, touches) {
  const byRally = new Map();
  for (const t of touches) {
    const side = AUTO_POINT[t.skill]?.[t.grade];
    if (side) byRally.set(`${t.mid || ''}|${t.set}-${t.rally}`, { side, skill: t.skill, grade: t.grade });
  }
  const recv = rallies.filter((r) => r.serve === 'them');
  const serv = rallies.filter((r) => r.serve === 'us');
  const won = (arr) => arr.filter((r) => r.winner === 'us').length;
  const src = { us: { att: 0, muro: 0, bat: 0, oppErr: 0 }, them: { ourErr: 0, theirs: 0 } };
  rallies.forEach((r, i) => {
    const cause = r.key ? byRally.get(`${r.mid || ''}|${r.key}`) : null;
    if (r.winner === 'us') cause?.side === 'us' ? (src.us[cause.skill] += 1) : (src.us.oppErr += 1);
    else cause?.side === 'them' ? (src.them.ourErr += 1) : (src.them.theirs += 1);
  });
  const rot = {};
  for (const r of recv) {
    const k = r.rotationSetter || 0;
    rot[k] ??= { n: 0, won: 0 };
    rot[k].n += 1; if (r.winner === 'us') rot[k].won += 1;
  }
  return {
    sideOut: recv.length ? won(recv) / recv.length : null,
    breakPoint: serv.length ? won(serv) / serv.length : null,
    recvN: recv.length, servN: serv.length,
    sources: src, sideOutByRotation: rot,
  };
}

export { SKILLS };
