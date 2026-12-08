import { h, avatar, sheet, ask, toast, fill, swap } from '../ui.js';
import { derive } from '../match.js';
import { ROLE_NAMES } from '../roster.js';
import { getDraft, clearDraft, clearCurrent, saveRoster, getHistory, archiveLocal, deleteLocal } from '../store.js';
import { fmtDate } from './report.js';

export function homeView(app) {
  const root = h('main', { class: 'page home' });
  const cur = app.match;
  const d = cur ? derive(cur) : null;
  const draft = getDraft();
  fill(root, 
    h('section', { class: 'hero' },
      h('img', { class: 'hero-logo', src: 'assets/logo.jpg', alt: 'AMAS Volley Bari' }),
      h('h1', {}, 'Scout'),
      h('p', {}, 'Lo scout della partita, tocco dopo tocco.')),
    cur ? h('a', { class: 'resume', href: '#/live' },
      h('span', { class: 'lbl' }, 'Partita in corso'),
      h('span', { class: 'vs' }, `AMAS ${d.setsWon.us}–${d.setsWon.them} ${cur.meta.opponent}`),
      h('span', { class: 'sc' }, `Set ${d.setNo}: ${d.score.us}–${d.score.them}`),
      h('span', { class: 'go' }, 'Riprendi')) : null,
    h('nav', { class: 'home-nav' },
      h('button', { class: 'tile red', onclick: newMatch },
        h('b', {}, 'Nuova partita'), h('span', {}, draft ? 'Hai una preparazione a metà: riparti da lì' : 'Convocati, sestetto e via')),
      h('div', { class: 'tile-row' },
        h('a', { class: 'tile glass', href: '#/archivio' }, h('b', {}, 'Archivio'), h('span', {}, 'Partite e stagione')),
        h('a', { class: 'tile glass', href: '#/rosa' }, h('b', {}, 'Rosa'), h('span', {}, `${app.roster.length} giocatori`)))),
  );

  async function newMatch() {
    if (cur) {
      if (!await ask('C\'è già una partita in corso', 'Archiviala e iniziane una nuova', { detail: `AMAS – ${cur.meta.opponent}: finisce nello storico di questo dispositivo.` })) return;
      archiveLocal(cur); clearCurrent(); app.match = null;
    }
    location.hash = '#/nuova';
  }
  return root;
}

export function rosterView(app) {
  const root = h('main', { class: 'page rosa' });
  const ROLES = ['P', 'O', 'C', 'L', 'LIB'];
  function edit(p) {
    const isNew = !p;
    const x = p ? { ...p } : { id: `g-${Date.now().toString(36)}`, first: '', last: '', number: '', role: 'L', teams: ['1D'], photo: '' };
    const s = sheet(h('form', { class: 'form', onsubmit: (e) => {
      e.preventDefault();
      if (!x.last.trim() || !x.number) return toast('Servono cognome e numero');
      x.number = +x.number;
      app.roster = isNew ? [...app.roster, x] : app.roster.map((q) => (q.id === x.id ? x : q));
      saveRoster(app.roster); s.close(); render();
    } },
      h('h3', {}, isNew ? 'Nuovo giocatore' : `${x.first} ${x.last}`),
      ...[['first', 'Nome'], ['last', 'Cognome'], ['number', 'Numero']].map(([k, l]) =>
        h('label', { class: 'field' }, h('span', {}, l), h('input', { value: x[k], type: k === 'number' ? 'number' : 'text', oninput: (e) => { x[k] = e.target.value; } }))),
      h('div', { class: 'field', role: 'group' }, h('span', {}, 'Ruolo'), h('div', { class: 'seg' }, ROLES.map((r) =>
        h('button', { type: 'button', class: x.role === r ? 'on' : '', onclick: (e) => { x.role = r; e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); } }, ROLE_NAMES[r])))),
      h('div', { class: 'field', role: 'group' }, h('span', {}, 'Squadra'), h('div', { class: 'seg' }, [['1D', 'Prima Divisione'], ['U19', 'Under 19']].map(([t, l]) =>
        h('button', { type: 'button', class: x.teams.includes(t) ? 'on' : '', onclick: (e) => {
          x.teams = x.teams.includes(t) ? x.teams.filter((q) => q !== t) : [...x.teams, t];
          if (!x.teams.length) x.teams = [t];
          e.target.classList.toggle('on', x.teams.includes(t));
        } }, l)))),
      h('div', { class: 'row-btns' },
        !isNew ? h('button', { type: 'button', class: 'btn ghost', onclick: async () => {
          if (!await ask(`Togliere ${x.last} dalla rosa?`, 'Togli', { danger: true })) return;
          app.roster = app.roster.filter((q) => q.id !== x.id); saveRoster(app.roster); s.close(); render();
        } }, 'Togli dalla rosa') : null,
        h('button', { class: 'btn blue', type: 'submit' }, 'Salva'))));
  }
  function render() {
    const groups = [['1D', 'Prima Divisione'], ['U19', 'Under 19']];
    swap(root, 
      h('header', { class: 'top' }, h('a', { class: 'back', href: '#/', 'aria-label': 'Home' }, '‹'), h('h1', {}, 'Rosa'),
        h('button', { class: 'btn ghost sm', onclick: () => edit(null) }, 'Aggiungi')),
      groups.map(([t, l]) => h('section', {}, h('h2', { class: 'sub-h' }, l),
        h('div', { class: 'roster-grid' }, app.roster.filter((p) => p.teams.includes(t)).sort((a, b) => a.number - b.number).map((p) =>
          h('button', { class: 'pcard', onclick: () => edit(p) }, h('span', { class: 'ph' }, avatar(p, 'lg'), h('b', { class: 'jersey' }, p.number)),
            h('span', { class: 'nm' }, p.last), h('small', {}, ROLE_NAMES[p.role], p.alias ? ` ("${p.alias}")` : '')))))));
  }
  render();
  return root;
}

export async function archiveView(app) {
  const root = h('main', { class: 'page archive' });
  let site = [];
  try {
    const r = await fetch('data/matches/index.json', { cache: 'no-cache' });
    if (r.ok) site = await r.json();
  } catch { /* offline: resta lo storico locale */ }
  const local = getHistory();

  const row = (key, date, opp, us, them, href, extra) => h('li', {},
    h('a', { class: 'mrow', href },
      h('span', { class: 'date' }, fmtDate(date)),
      h('span', { class: 'opp' }, opp),
      h('b', { class: `res ${us > them ? 'win' : 'loss'}` }, `${us}–${them}`)), extra);

  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const m = JSON.parse(await f.text());
      if (!m.events || !m.players || !m.meta) throw new Error('formato');
      derive(m);
      archiveLocal(m); toast('Partita importata'); location.hash = `#/partita/local/${m.id}`;
    } catch { toast('Questo file non è una partita AMAS Scout'); }
  } });

  fill(root, 
    h('header', { class: 'top' }, h('a', { class: 'back', href: '#/', 'aria-label': 'Home' }, '‹'), h('h1', {}, 'Archivio')),
    (site.length + local.length) > 1 ? h('a', { class: 'tile glass wide', href: '#/stagione' }, h('b', {}, 'Stagione'), h('span', {}, 'Tabelle e mappe di tutte le partite insieme')) : null,
    h('section', {}, h('h2', { class: 'sub-h' }, 'Partite pubblicate'),
      site.length ? h('ul', { class: 'mlist' }, site.map((x) => row(x.id, x.date, x.opponent, x.us, x.them, `#/partita/site/${encodeURIComponent(x.file)}`)))
        : h('p', { class: 'muted' }, 'Nessuna partita pubblicata. A fine gara scarica il file .json dal report e mandalo a Claude.')),
    h('section', {}, h('h2', { class: 'sub-h' }, 'Su questo dispositivo'),
      local.length ? h('ul', { class: 'mlist' }, local.map((m) => {
        const d = derive(m);
        return row(m.id, m.meta.date, m.meta.opponent, d.setsWon.us, d.setsWon.them, `#/partita/local/${m.id}`,
          h('button', { class: 'x', 'aria-label': 'Elimina', onclick: async () => {
            if (await ask(`Eliminare AMAS – ${m.meta.opponent} da questo dispositivo?`, 'Elimina', { danger: true, detail: 'Se non hai scaricato il file .json, i dati si perdono.' })) { deleteLocal(m.id); location.reload(); }
          } }, '×'));
      })) : h('p', { class: 'muted' }, 'Le partite chiuse da qui compaiono in questa lista.'),
      h('button', { class: 'btn ghost', onclick: () => fileIn.click() }, 'Apri un file partita (.json)'), fileIn),
  );
  return root;
}

export async function loadAllArchived() {
  let list = [];
  try {
    const r = await fetch('data/matches/index.json', { cache: 'no-cache' });
    if (r.ok) list = await Promise.all((await r.json()).map((x) => fetch(`data/matches/${x.file}`).then((q) => q.json())));
  } catch { /* offline */ }
  const ids = new Set(list.map((m) => m.id));
  return [...list, ...getHistory().filter((m) => !ids.has(m.id))].sort((a, b) => (a.meta.date || '').localeCompare(b.meta.date || ''));
}
