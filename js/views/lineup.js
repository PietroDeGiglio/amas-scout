import { h, sheet, avatar, swap } from '../ui.js';
import { ROLE_NAMES, subOrder } from '../roster.js';

// Posizioni sul campo (rete in alto): prima linea 4 3 2, seconda 5 6 1
export const GRID = [4, 3, 2, 5, 6, 1];
// ruolo atteso per posizione in una rotazione standard P1 (solo per ordinare i suggerimenti)
const EXPECT = { 1: 'P', 2: 'L', 3: 'C', 4: 'O', 5: 'L', 6: 'C' };

/**
 * Editor sestetto + liberi.
 * state: { lineup: [pid|null x6] (pos1..6), liberos: [pid], serve: 'us'|'them' }
 */
export function lineupEditor(players, state, onChange, { showServe = true } = {}) {
  const root = h('div', { class: 'lineup-editor' });
  const P = (id) => players.find((p) => p.id === id);

  function pick(pos) {
    const used = new Set(state.lineup.filter(Boolean));
    const cur = state.lineup[pos - 1];
    const options = subOrder(EXPECT[pos], players.filter((p) => p.role !== 'LIB' && (!used.has(p.id) || p.id === cur)));
    const s = sheet(h('div', {},
      h('h3', {}, `Posto ${pos}`),
      h('div', { class: 'pick-list' }, options.map((p) => h('button', {
        class: `pick ${p.id === cur ? 'sel' : ''}`,
        onclick: () => { state.lineup[pos - 1] = p.id === cur ? null : p.id; s.close(); render(); onChange(state); },
      }, h('span', { class: 'ph' }, avatar(p, 'sm'), h('b', { class: 'jersey' }, p.number)), h('span', { class: 'pk-txt' }, h('b', {}, `${p.first} ${p.last}`), h('small', {}, ROLE_NAMES[p.role]))))),
    ));
  }

  function toggleLibero(id) {
    const i = state.liberos.indexOf(id);
    if (i >= 0) state.liberos.splice(i, 1);
    else if (state.liberos.length < 2) state.liberos.push(id);
    render(); onChange(state);
  }

  function render() {
    swap(root, 
      h('div', { class: 'court mini' },
        h('div', { class: 'net' }),
        h('div', { class: 'court-grid' }, GRID.map((pos) => {
          const p = P(state.lineup[pos - 1]);
          return h('button', { class: `slot ${p ? 'filled' : ''}`, onclick: () => pick(pos) },
            h('span', { class: 'pos' }, pos),
            p ? [h('span', { class: 'ph' }, avatar(p, 'md'), h('b', { class: 'jersey' }, p.number)), h('span', { class: 'nm' }, p.last)]
              : h('span', { class: 'plus' }, '+'));
        }))),
      h('h4', { class: 'sub-h' }, 'Liberi'),
      h('div', { class: 'lib-pick' },
        players.filter((p) => p.role === 'LIB').map((p) => h('button', {
          class: `chip ${state.liberos.includes(p.id) ? 'on' : ''}`, onclick: () => toggleLibero(p.id),
        }, avatar(p, 'xs'), `${p.number} ${p.last}`, state.liberos[0] === p.id && state.liberos.length > 1 ? h('em', {}, ' (parte lui)') : null)),
        players.every((p) => p.role !== 'LIB') ? h('p', { class: 'muted' }, 'Nessun libero tra i convocati.') : null),
      showServe ? [h('h4', { class: 'sub-h' }, 'Chi batte per primo?'),
        h('div', { class: 'seg' },
          ['us', 'them'].map((v) => h('button', { class: state.serve === v ? 'on' : '', onclick: () => { state.serve = v; render(); onChange(state); } },
            v === 'us' ? 'Battiamo noi' : 'Batte l\'avversario')))] : null,
    );
  }
  render();
  return root;
}

export const lineupReady = (s) => s.lineup.filter(Boolean).length === 6 && !!s.serve;
