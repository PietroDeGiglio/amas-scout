import { h, ask, toast, swap } from '../ui.js';
import { derive, SKILLS, SKILL_ORDER } from '../match.js';
import { tally, pct, PCT_COLS, fmtPct, rallySummary, HEATMAPS } from '../metrics.js';
import { heatmapSVG } from '../heatmap.js';
import { gradeLabel } from '../legend.js';
import { setRecap } from '../recap.js';
import { exportJSON, exportXLSX } from '../export.js';
import { archiveLocal, clearCurrent } from '../store.js';

/**
 * Report di una o più partite (più partite = vista stagione).
 * opts: { title, back, current: bool }
 */
export function reportView(app, matches, opts = {}) {
  const root = h('main', { class: 'page report' });
  if (!matches.length) {
    return swap(root, h('header', { class: 'top' }, h('a', { class: 'back', href: opts.back || '#/', 'aria-label': 'Indietro' }, '‹'), h('h1', {}, opts.title || 'Report')),
      h('p', { class: 'empty' }, 'Nessuna partita in archivio. Chiudi una partita o apri un file .json dall’Archivio.'));
  }
  const many = matches.length > 1;
  const derived = matches.map((m) => ({ m, d: derive(m) }));
  const players = {};
  for (const { m } of derived) Object.assign(players, m.players);
  const state = { set: 0, pid: '', match: '' };

  function data() {
    let touches = [], rallies = [];
    for (const { m, d } of derived) {
      if (state.match && m.id !== state.match) continue;
      touches.push(...d.touches.map((t) => ({ ...t, mid: m.id })));
      rallies.push(...d.rallies.map((r) => ({ ...r, mid: m.id })));
    }
    if (state.set) { touches = touches.filter((t) => t.set === state.set); rallies = rallies.filter((r) => r.set === state.set); }
    return { touches, rallies };
  }

  function header() {
    if (many) {
      const w = derived.filter(({ d }) => d.setsWon.us > d.setsWon.them).length;
      return h('header', { class: 'rep-head' },
        h('a', { class: 'back', href: opts.back || '#/archivio', 'aria-label': 'Indietro' }, '‹'),
        h('div', {}, h('h1', {}, opts.title || 'Stagione'),
          h('p', { class: 'muted' }, `${matches.length} partite, ${w} vinte e ${matches.length - w} perse`)));
    }
    const { m, d } = derived[0];
    return h('header', { class: 'rep-head' },
      h('a', { class: 'back', href: opts.back || (opts.current ? '#/live' : '#/archivio'), 'aria-label': 'Indietro' }, '‹'),
      h('div', { class: 'rep-title' },
        h('h1', {}, h('span', {}, 'AMAS'), h('b', { class: `res ${d.setsWon.us > d.setsWon.them ? 'win' : 'loss'}` }, `${d.setsWon.us}–${d.setsWon.them}`), h('span', {}, m.meta.opponent)),
        h('p', { class: 'muted' }, [fmtDate(m.meta.date), m.meta.league, m.meta.home ? 'in casa' : 'in trasferta'].filter(Boolean).join(', ')),
        h('div', { class: 'setpills' }, d.sets.map((s) => h('span', { class: `setpill ${s.winner || 'cur'}` }, `${s.us}–${s.them}`)))));
  }

  function filters() {
    const maxSets = Math.max(...derived.map(({ d }) => d.sets.length));
    return h('div', { class: 'filters' },
      h('div', { class: 'seg' }, [0, ...Array.from({ length: maxSets }, (_, i) => i + 1)].map((s) =>
        h('button', { class: state.set === s ? 'on' : '', onclick: () => { state.set = s; render(); } }, s ? `Set ${s}` : 'Tutti i set'))),
      many ? h('select', { 'aria-label': 'Partita', onchange: (e) => { state.match = e.target.value; render(); } },
        h('option', { value: '' }, 'Tutte le partite'),
        derived.map(({ m }) => h('option', { value: m.id, selected: state.match === m.id }, `${fmtDate(m.meta.date)} ${m.meta.opponent}`))) : null);
  }

  function summary(rallies, touches) {
    const rs = rallySummary(rallies, touches);
    const tile = (n, l, cls = '') => h('div', { class: `stat ${cls}` }, h('b', {}, n), h('span', {}, l));
    const won = rs.sources.us, lost = rs.sources.them;
    const totalWon = won.att + won.muro + won.bat + won.oppErr;
    const rot = Object.entries(rs.sideOutByRotation).filter(([k]) => +k).sort((a, b) => a[0] - b[0]);
    return h('section', { class: 'card' },
      h('h2', {}, 'Come sono arrivati i punti'),
      h('div', { class: 'stats' },
        tile(fmtPct(rs.sideOut) || '–', `side-out (${rs.recvN} ricezioni)`, 'blue'),
        tile(fmtPct(rs.breakPoint) || '–', `break-point (${rs.servN} battute)`, 'blue'),
        tile(won.att, 'punti in attacco'), tile(won.muro, 'punti a muro'), tile(won.bat, 'ace'),
        tile(won.oppErr, 'errori avversari'), tile(lost.ourErr, 'punti regalati', 'red'), tile(lost.theirs, 'punti loro', 'red')),
      totalWon ? h('div', { class: 'bar', 'aria-label': 'Composizione dei punti fatti' },
        [['att', 'Attacco'], ['muro', 'Muro'], ['bat', 'Ace'], ['oppErr', 'Errori loro']].map(([k, l]) =>
          won[k] ? h('span', { class: `seg-${k}`, style: { flexGrow: won[k] }, title: `${l}: ${won[k]}` }, won[k] / totalWon > 0.08 ? `${l} ${won[k]}` : '') : null)) : null,
      rot.length ? h('div', { class: 'rot' }, h('h3', {}, 'Side-out per rotazione (posto del palleggiatore)'),
        h('div', { class: 'rot-row' }, rot.map(([k, v]) => h('div', { class: 'rot-cell' },
          h('span', { class: 'p' }, `P${k}`), h('b', {}, fmtPct(v.won / v.n)), h('small', {}, `${v.won}/${v.n}`))))) : null);
  }

  function tables(touches) {
    const counts = tally(touches);
    const list = Object.values(players).sort((a, b) => order(a) - order(b) || a.number - b.number);
    return SKILL_ORDER.map((sk) => {
      const grades = SKILLS[sk].grades, cols = PCT_COLS[sk];
      const rows = list.filter((p) => counts[p.id]?.[sk]);
      if (!rows.length) return null;
      const team = { tot: 0 };
      rows.forEach((p) => { for (const [k, v] of Object.entries(counts[p.id][sk])) team[k] = (team[k] || 0) + v; });
      const line = (label, c, extra = '') => {
        const pc = pct(sk, c);
        return h('tr', { class: extra },
          h('th', { scope: 'row' }, label),
          cols.map(([k]) => h('td', { class: `pc ${pc?.[k] < 0 ? 'neg' : ''}` }, pc?.[k] == null ? '' : `${Math.round(pc[k] * 100)}`)),
          h('td', { class: 'tot' }, c.tot),
          grades.map((g) => h('td', { class: c[g] ? 'g' : 'g z' }, c[g] || '·')));
      };
      return h('section', { class: 'card tbl' },
        h('h2', {}, SKILLS[sk].name),
        h('div', { class: 'scroll' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, ''), cols.map(([, l]) => h('th', { class: 'pc' }, l.replace('% ', ''), h('small', {}, '%'))), h('th', {}, 'Tot'), grades.map((g) => h('th', { class: 'g' }, SHORT[g] || gradeLabel(g))))),
          h('tbody', {}, rows.map((p) => line(h('span', { class: 'who' }, h('b', { class: 'num' }, p.number), ` ${p.last}`), counts[p.id][sk])),
            line('Squadra', team, 'team')))));
    });
  }

  function heatmaps(touches) {
    const ids = [...new Set(touches.map((t) => t.pid))].filter((id) => players[id]);
    const t = state.pid ? touches.filter((x) => x.pid === state.pid) : touches;
    return h('section', { class: 'card' },
      h('div', { class: 'hm-head' },
        h('h2', {}, 'Mappe per zona'),
        h('select', { 'aria-label': 'Giocatore', onchange: (e) => { state.pid = e.target.value; render(); } },
          h('option', { value: '' }, 'Tutta la squadra'),
          ids.map((id) => h('option', { value: id, selected: state.pid === id }, `${players[id].number} ${players[id].last}`)))),
      h('p', { class: 'muted small' }, 'Più scuro = succede più spesso in quella zona, rispetto ai palloni giocati lì. Le zone con pochi palloni sono attenuate. In ogni zona: percentuale ed eventi/palloni. Rete in alto.'),
      h('div', { class: 'hm-grid' }, HEATMAPS.map((def) => h('figure', { class: `hm tone-${def.tone}` },
        h('div', { html: heatmapSVG(t, def) }), h('figcaption', {}, def.label)))));
  }

  function actions() {
    if (many) return null;
    const m = matches[0];
    return h('section', { class: 'card actions' },
      h('h2', {}, 'Scarica'),
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn blue', onclick: () => exportXLSX(m) }, 'Scarica Excel'),
        h('button', { class: 'btn ghost', onclick: () => exportJSON(m) }, 'File per l\'archivio')),
      opts.current ? [
        h('p', { class: 'muted small' }, 'Il file .json mandalo a Claude: lo aggiunge all\'archivio del sito.'),
        h('div', { class: 'row-btns' },
          h('a', { class: 'btn ghost', href: '#/live' }, 'Torna alla partita'),
          h('button', { class: 'btn red', onclick: async () => {
            if (!await ask('Chiudere la partita?', 'Chiudi e salva', { detail: 'Finisce nello storico di questo dispositivo e puoi iniziarne una nuova.' })) return;
            archiveLocal(m); clearCurrent(); app.match = null; toast('Partita salvata nello storico'); location.hash = '#/archivio';
          } }, 'Chiudi partita'))] : null);
  }

  function recapCard() {
    if (many || !state.set) return null;
    const r = setRecap(matches[0], state.set);
    if (!r.notes.length) return null;
    return h('section', { class: 'card' }, h('h2', {}, `Indicazioni del set ${state.set}`),
      h('ul', { class: 'notes' }, r.notes.map((n) => h('li', { class: n.tone }, n.text))));
  }

  function render() {
    const { touches, rallies } = data();
    swap(root, header(), filters(),
      touches.length || rallies.length ? [recapCard(), summary(rallies, touches), heatmaps(touches), ...tables(touches)]
        : h('p', { class: 'empty' }, 'Ancora nessuna azione registrata.'),
      actions());
  }
  render();
  return root;
}

const SHORT = { SLASH: '/', ERR: 'Er', ACE: 'Ace' };
const ORD = { P: 0, O: 1, C: 2, L: 3, LIB: 4 };
const order = (p) => ORD[p.role] ?? 9;
export function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-');
  return `${+d}/${+m}/${y}`;
}
