import { derive, SKILLS, SKILL_ORDER } from './match.js';
import { tally, pct, PCT_COLS, rallySummary } from './metrics.js';
import { gradeLabel } from './legend.js';
import { download, slug } from './ui.js';

export const matchFileName = (m, ext) => `amas-${m.meta.date || 'partita'}-${slug(m.meta.opponent)}.${ext}`;

export function exportJSON(m) {
  download(matchFileName(m, 'json'), new Blob([JSON.stringify(m, null, 1)], { type: 'application/json' }));
}

const r1 = (v) => (v == null ? '' : Math.round(v * 1000) / 10);

export function exportXLSX(m) {
  const XLSX = window.XLSX;
  const d = derive(m);
  const wb = XLSX.utils.book_new();
  const players = Object.values(m.players).sort((a, b) => a.number - b.number);
  const counts = tally(d.touches);
  const rs = rallySummary(d.rallies, d.touches);

  const head = [
    ['AMAS Volley Bari', `vs ${m.meta.opponent}`], ['Data', m.meta.date], ['Campionato', m.meta.league],
    ['Risultato', `${d.setsWon.us}-${d.setsWon.them}`], [],
    ['Set', 'AMAS', m.meta.opponent], ...d.sets.map((s, i) => [i + 1, s.us, s.them]), [],
    ['Side-out %', r1(rs.sideOut)], ['Break-point %', r1(rs.breakPoint)],
    ['Punti in attacco', rs.sources.us.att], ['Punti a muro', rs.sources.us.muro], ['Ace', rs.sources.us.bat],
    ['Punti da errori avversari', rs.sources.us.oppErr], ['Errori nostri (punti regalati)', rs.sources.them.ourErr],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(head), 'Riepilogo');

  for (const sk of SKILL_ORDER) {
    const grades = SKILLS[sk].grades;
    const cols = PCT_COLS[sk];
    const rows = [['Giocatore', 'Ruolo', ...grades.map(gradeLabel), 'TOT', ...cols.map((c) => c[1])]];
    const team = { tot: 0 };
    for (const p of players) {
      const c = counts[p.id]?.[sk];
      if (!c) continue;
      for (const [k, v] of Object.entries(c)) team[k] = (team[k] || 0) + v;
      const pc = pct(sk, c);
      rows.push([`${p.last} ${p.first} (${p.number})`, p.role, ...grades.map((g) => c[g] || 0), c.tot, ...cols.map(([k]) => r1(pc?.[k]))]);
    }
    const pt = pct(sk, team);
    rows.push(['TOTALE SQUADRA', '', ...grades.map((g) => team[g] || 0), team.tot, ...cols.map(([k]) => r1(pt?.[k]))]);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 26 }, { wch: 6 }, ...rows[0].slice(2).map(() => ({ wch: 8 }))];
    XLSX.utils.book_append_sheet(wb, ws, SKILLS[sk].name);
  }

  const log = [['Set', 'Rally', 'Giocatore', 'Fondamentale', 'Voto', 'Posto', 'Zona', 'Batteva']];
  for (const t of d.touches) {
    const p = m.players[t.pid];
    log.push([t.set, t.rally, p ? `${p.last} ${p.first}` : t.pid, SKILLS[t.skill].name, gradeLabel(t.grade), t.pos || '', t.zone || '', t.serving === 'us' ? 'AMAS' : 'Avversario']);
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(log), 'Azioni');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  download(matchFileName(m, 'xlsx'), new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
