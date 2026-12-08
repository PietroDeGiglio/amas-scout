import { h, avatar, toast, swap } from '../ui.js';
import { ROLE_NAMES } from '../roster.js';
import { getDraft, saveDraft, clearDraft, saveCurrent } from '../store.js';
import { newMatch } from '../match.js';
import { lineupEditor, lineupReady } from './lineup.js';

const STEPS = ['Partita', 'Convocati', 'Sestetto'];
const today = () => new Date().toISOString().slice(0, 10);

export function setupView(app) {
  const d = getDraft() || {
    step: 0,
    meta: { opponent: '', date: today(), home: true, league: 'Prima Divisione', autoPoint: true },
    called: [], filter: '1D', lineup: [null, null, null, null, null, null], liberos: [], serve: 'us',
  };
  const save = () => saveDraft(d);
  const root = h('main', { class: 'page setup' });

  const step0 = () => h('section', { class: 'form' },
    field('Avversario', h('input', { value: d.meta.opponent, placeholder: 'es. Terlizzi', autocomplete: 'off',
      oninput: (e) => { d.meta.opponent = e.target.value; save(); renderFoot(); } })),
    field('Data', h('input', { type: 'date', value: d.meta.date, oninput: (e) => { d.meta.date = e.target.value; save(); } })),
    field('Dove', h('div', { class: 'seg' }, [[true, 'In casa'], [false, 'In trasferta']].map(([v, l]) =>
      h('button', { class: d.meta.home === v ? 'on' : '', onclick: () => { d.meta.home = v; save(); render(); } }, l)))),
    field('Campionato', h('div', { class: 'seg' }, ['Prima Divisione', 'Under 19', 'Amichevole'].map((l) =>
      h('button', { class: d.meta.league === l ? 'on' : '', onclick: () => { d.meta.league = l; save(); render(); } }, l)))),
    h('label', { class: 'switch' },
      h('input', { type: 'checkbox', checked: d.meta.autoPoint, onchange: (e) => { d.meta.autoPoint = e.target.checked; save(); } }),
      h('span', {}, 'Punto automatico'),
      h('small', {}, 'Ace, attacco ++, muro ++ ed errori diretti aggiornano anche il punteggio.')),
  );

  const step1 = () => {
    const list = app.roster.filter((p) => d.filter === 'all' || p.teams.includes(d.filter));
    return h('section', {},
      h('div', { class: 'seg' }, [['1D', 'Prima Divisione'], ['U19', 'Under 19'], ['all', 'Tutti']].map(([v, l]) =>
        h('button', { class: d.filter === v ? 'on' : '', onclick: () => { d.filter = v; save(); render(); } }, l))),
      h('p', { class: 'muted count' }, `${d.called.length} convocati${d.called.length > 14 ? ' (in Prima Divisione il massimo è 14)' : ''}`),
      h('div', { class: 'roster-grid' }, list.map((p) => {
        const on = d.called.includes(p.id);
        return h('button', { class: `pcard ${on ? 'on' : ''}`, 'aria-pressed': on, onclick: () => {
          d.called = on ? d.called.filter((x) => x !== p.id) : [...d.called, p.id];
          d.lineup = d.lineup.map((x) => (d.called.includes(x) ? x : null));
          d.liberos = d.liberos.filter((x) => d.called.includes(x));
          save(); render();
        } }, avatar(p, 'lg'), h('b', { class: 'num' }, p.number), h('span', { class: 'nm' }, p.last),
        h('small', {}, ROLE_NAMES[p.role]), p.teams.length > 1 ? h('i', { class: 'tag' }, '1D+U19') : p.teams[0] === 'U19' ? h('i', { class: 'tag u19' }, 'U19') : null);
      })),
    );
  };

  const step2 = () => {
    const players = app.roster.filter((p) => d.called.includes(p.id));
    return h('section', {}, lineupEditor(players, d, () => { save(); renderFoot(); }));
  };

  const canNext = () => (d.step === 0 ? d.meta.opponent.trim().length > 0
    : d.step === 1 ? d.called.length >= 6 : lineupReady(d));

  const foot = h('footer', { class: 'wizard-foot' });
  function renderFoot() {
    const hint = d.step === 0 && !canNext() ? 'Scrivi il nome dell\'avversario.'
      : d.step === 1 && !canNext() ? 'Seleziona almeno 6 giocatori.'
      : d.step === 2 && !canNext() ? 'Metti un giocatore in ognuno dei 6 posti.' : '';
    swap(foot, 
      d.step > 0 ? h('button', { class: 'btn ghost', onclick: () => { d.step--; save(); render(); } }, 'Indietro')
        : h('a', { class: 'btn ghost', href: '#/' }, 'Annulla'),
      h('span', { class: 'hint' }, hint),
      h('button', { class: 'btn blue', disabled: !canNext(), onclick: next }, d.step === 2 ? 'Inizia la partita' : 'Avanti'),
    );
  }

  function next() {
    if (!canNext()) return;
    if (d.step < 2) { d.step++; save(); render(); return; }
    const players = Object.fromEntries(app.roster.filter((p) => d.called.includes(p.id)).map((p) => [p.id, { ...p }]));
    const m = newMatch({ ...d.meta, opponent: d.meta.opponent.trim() }, players, { lineup: d.lineup, liberos: d.liberos, serve: d.serve });
    if (!saveCurrent(m)) { toast('Spazio del browser pieno: impossibile salvare'); return; }
    clearDraft();
    app.match = m;
    location.hash = '#/live';
  }

  function render() {
    swap(root, 
      h('header', { class: 'top' },
        h('a', { class: 'back', href: '#/', 'aria-label': 'Torna alla home' }, '‹'),
        h('h1', {}, 'Nuova partita'),
        h('ol', { class: 'steps' }, STEPS.map((s, i) => h('li', { class: i === d.step ? 'on' : i < d.step ? 'done' : '' }, s)))),
      [step0, step1, step2][d.step](),
      foot,
    );
    renderFoot();
  }
  render();
  return root;
}

function field(label, control) {
  const tag = control.tagName === 'INPUT' ? 'label' : 'div';
  return h(tag, { class: 'field', role: tag === 'div' ? 'group' : null, 'aria-label': tag === 'div' ? label : null }, h('span', {}, label), control);
}
