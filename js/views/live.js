import { h, sheet, avatar, buzz, toast, ask, swap } from '../ui.js';
import { ROLE_NAMES, subOrder } from '../roster.js';
import { saveCurrent } from '../store.js';
import { addEvent, undo, removeLastTouch, derive, SKILLS, SKILL_ORDER, zoneFor } from '../match.js';
import { LEGEND, gradeLabel, gradeTone } from '../legend.js';
import { GRID, lineupEditor, lineupReady } from './lineup.js';

export function liveView(app) {
  if (!app.match) { location.hash = '#/'; return h('div'); }
  const root = h('main', { class: 'page live' });
  let openSheet = null; // { pid, skill, refresh, close }
  let lastSkill = 'att';

  const P = (id) => app.match.players[id];
  function commit(m, msg) {
    app.match = m;
    if (!saveCurrent(m)) toast('Attenzione: salvataggio non riuscito');
    render();
    openSheet?.refresh();
    if (msg) toast(msg);
  }

  // ---------- tabellone ----------
  function scoreboard(d) {
    const setPills = d.sets.filter((s) => s.winner).map((s) => h('span', { class: `setpill ${s.winner}` }, `${s.us}–${s.them}`));
    return h('header', { class: 'board' },
      h('a', { class: 'board-logo', href: '#/', 'aria-label': 'Home' }, h('img', { src: 'assets/logo.jpg', alt: 'AMAS' })),
      h('div', { class: 'board-team us' },
        h('span', { class: 'tname' }, 'AMAS'),
        h('span', { class: 'sets' }, d.setsWon.us),
        d.serving === 'us' ? h('span', { class: 'serve-dot', title: 'Batte AMAS' }) : null),
      h('div', { class: 'board-score' },
        h('span', { class: 'big us' }, d.score.us), h('span', { class: 'sep' }, ':'), h('span', { class: 'big them' }, d.score.them),
        h('span', { class: 'setno' }, `Set ${d.setNo}`)),
      h('div', { class: 'board-team them' },
        d.serving === 'them' ? h('span', { class: 'serve-dot', title: 'Batte l\'avversario' }) : null,
        h('span', { class: 'sets' }, d.setsWon.them),
        h('span', { class: 'tname' }, app.match.meta.opponent)),
      h('div', { class: 'setpills' }, setPills),
    );
  }

  // ---------- campo ----------
  function court(d) {
    return h('section', { class: 'court live-court', 'aria-label': 'Campo' },
      h('div', { class: 'net' }, h('span', {}, 'rete')),
      h('div', { class: 'court-grid' }, GRID.map((pos) => {
        const pid = d.onCourt[pos - 1];
        const p = P(pid);
        if (!p) return h('div', { class: 'slot' });
        const isLib = p.role === 'LIB';
        const serving = pos === 1 && d.serving === 'us' && !d.setOver;
        const n = d.touches.filter((t) => t.pid === pid && t.set === d.setNo).length;
        return h('button', {
          class: `slot player ${isLib ? 'is-lib' : ''} ${serving ? 'serving' : ''}`,
          onclick: () => openPlayer(pid),
          'aria-label': `${p.first} ${p.last}, posto ${pos}`,
        },
          h('span', { class: 'pos' }, pos),
          avatar(p, 'lg'),
          h('b', { class: 'num' }, p.number),
          h('span', { class: 'nm' }, p.last),
          h('span', { class: 'zone' }, `zona ${zoneFor(p.role, pos)}`),
          n ? h('span', { class: 'tcount' }, n) : null,
          serving ? h('span', { class: 'ball', 'aria-hidden': 'true' }) : null);
      })),
    );
  }

  // ---------- liberi sempre a portata ----------
  function liberoRail(d) {
    if (!d.liberos.length) return null;
    return h('aside', { class: 'lib-rail', 'aria-label': 'Liberi' },
      d.liberos.map((id) => {
        const p = P(id);
        const inCourt = d.onCourt.includes(id);
        const active = d.activeLibero === id;
        return h('button', { class: `libcard ${active ? 'active' : ''} ${inCourt ? 'in' : ''}`, onclick: () => openPlayer(id) },
          avatar(p, 'md'), h('b', { class: 'num' }, p.number), h('span', { class: 'nm' }, p.last),
          h('small', {}, inCourt ? 'in campo' : active ? 'pronto' : 'in panchina'));
      }),
      h('button', { class: `chip tiny ${d.autoLibero ? 'on' : ''}`, onclick: () => commit(addEvent(app.match, { type: 'liberoAuto', on: !d.autoLibero }), d.autoLibero ? 'Libero automatico spento' : 'Libero automatico acceso') },
        d.autoLibero ? 'Libero auto: sì' : 'Libero auto: no'));
  }

  // ---------- pannello giocatore ----------
  function defaultSkill(pid, d) {
    const pos = d.onCourt.indexOf(pid) + 1;
    const rallyTouches = d.touches.filter((t) => t.set === d.setNo && t.rally === d.rally + 1);
    if (!rallyTouches.length && d.serving === 'us' && pos === 1) return 'bat';
    if (!rallyTouches.length && d.serving === 'them') return 'ric';
    return lastSkill === 'bat' || lastSkill === 'ric' ? 'att' : lastSkill;
  }

  function openPlayer(pid) {
    const d0 = derive(app.match);
    let skill = defaultSkill(pid, d0);
    let mode = 'scout';
    const body = h('div', { class: 'psheet' });
    const s = sheet(body, { className: 'player-sheet', onClose: () => { openSheet = null; } });
    openSheet = { pid, refresh: draw, close: s.close };

    function draw() {
      const d = derive(app.match);
      const p = P(pid);
      const pos = d.onCourt.indexOf(pid) + 1;
      const counts = {};
      for (const t of d.touches) if (t.pid === pid && t.skill === skill) counts[t.grade] = (counts[t.grade] || 0) + 1;
      const head = h('div', { class: 'ps-head' },
        avatar(p, 'lg'),
        h('div', {}, h('h3', {}, h('b', { class: 'num' }, p.number), ` ${p.first} ${p.last}`),
          h('p', { class: 'muted' }, ROLE_NAMES[p.role], pos ? `, posto ${pos} (zona ${zoneFor(p.role, pos)})` : ', fuori dal campo')),
        h('button', { class: 'x', onclick: s.close, 'aria-label': 'Chiudi' }, '×'));

      if (mode === 'sub') { swap(body, head, subPanel(pid, d, s)); return; }

      swap(body, head,
        h('div', { class: 'skills', role: 'tablist' }, SKILL_ORDER.map((k) => h('button', {
          role: 'tab', 'aria-selected': k === skill, class: k === skill ? 'on' : '',
          onclick: () => { skill = k; draw(); },
        }, SKILLS[k].name))),
        h('div', { class: `grades n${SKILLS[skill].grades.length}` }, SKILLS[skill].grades.map((g) => {
          const n = counts[g] || 0;
          const add = () => {
            buzz(); lastSkill = skill;
            commit(addEvent(app.match, { type: 'touch', pid, skill, grade: g }));
            const tile = body.querySelector(`[data-g="${CSS.escape(g)}"]`);
            tile?.classList.add('flash');
          };
          return h('div', { class: `grade tone-${gradeTone(g)}`, 'data-g': g },
            h('button', { class: 'grade-main', onclick: add, 'aria-label': `${SKILLS[skill].name} ${g}: aggiungi` },
              h('span', { class: 'g' }, gradeLabel(g)),
              h('span', { class: 'legend' }, LEGEND[skill][g]),
              h('span', { class: 'cnt' }, n)),
            h('div', { class: 'grade-ctl' },
              h('button', { class: 'minus', disabled: !n, 'aria-label': 'Togli uno', onclick: () => { buzz(6); commit(removeLastTouch(app.match, pid, skill, g)); } }, '−'),
              h('button', { class: 'plus', 'aria-label': 'Aggiungi uno', onclick: add }, '+')));
        })),
        h('div', { class: 'ps-foot' },
          p.role === 'LIB' && d.liberos.length > 1 && d.activeLibero !== pid
            ? h('button', { class: 'btn ghost', onclick: () => { commit(addEvent(app.match, { type: 'libero', pid }), `Entra ${p.last}`); } }, 'Fai entrare questo libero')
            : null,
          p.role !== 'LIB' && pos ? h('button', { class: 'btn ghost', onclick: () => { mode = 'sub'; draw(); } }, 'Sostituisci') : null,
          h('button', { class: 'btn blue', onclick: s.close }, 'Fatto')),
      );
    }
    draw();
  }

  function subPanel(pid, d, s) {
    const out = P(pid);
    const onCourt = new Set([...d.court, ...d.liberos]);
    const bench = subOrder(out.role, Object.values(app.match.players).filter((p) => !onCourt.has(p.id) && p.role !== 'LIB'));
    return h('div', { class: 'subs' },
      h('h4', {}, `Chi entra al posto di ${out.last}?`, h('small', { class: 'muted' }, ` sostituzioni nel set: ${d.subsInSet}/6`)),
      bench.length ? h('div', { class: 'pick-grid' }, bench.map((p) => h('button', {
        class: `pick ${p.role === out.role ? 'same' : ''}`,
        onclick: () => { s.close(); commit(addEvent(app.match, { type: 'sub', out: pid, in: p.id }), `Entra ${p.last}, esce ${out.last}`); },
      }, avatar(p, 'sm'), h('b', {}, p.number), h('span', {}, p.last), h('small', {}, ROLE_NAMES[p.role]))))
        : h('p', { class: 'muted' }, 'Nessun giocatore in panchina.'),
      d.subsInSet >= 6 ? h('p', { class: 'warn' }, 'Avete già fatto 6 sostituzioni in questo set.') : null);
  }

  // ---------- fine set ----------
  function setOverBanner(d) {
    if (!d.setOver) return null;
    const last = d.sets[d.sets.length - 1];
    if (d.finished) {
      return h('div', { class: 'banner done' },
        h('h2', {}, d.setsWon.us > d.setsWon.them ? `Vittoria ${d.setsWon.us}–${d.setsWon.them}` : `Sconfitta ${d.setsWon.us}–${d.setsWon.them}`),
        h('a', { class: 'btn red', href: '#/report' }, 'Vedi il report'));
    }
    return h('div', { class: 'banner' },
      h('h2', {}, `Set ${d.setNo} ${last.winner === 'us' ? 'vinto' : 'perso'} ${last.us}–${last.them}`),
      h('button', { class: 'btn blue', onclick: () => startNextSet(d) }, `Inizia il set ${d.setNo + 1}`));
  }

  function startNextSet(d) {
    const starts = app.match.events.filter((e) => e.type === 'setStart');
    const lastStart = starts[starts.length - 1];
    const st = { lineup: [...lastStart.lineup], liberos: [...d.liberos], serve: lastStart.serve === 'us' ? 'them' : 'us' };
    const players = Object.values(app.match.players);
    const go = h('button', { class: 'btn blue wide', onclick: () => {
      if (!lineupReady(st)) return toast('Completa il sestetto');
      s.close(); commit(addEvent(app.match, { type: 'setStart', ...st }), `Set ${d.setNo + 1}`);
    } }, `Inizia il set ${d.setNo + 1}`);
    const s = sheet(h('div', {}, h('h3', {}, `Sestetto del set ${d.setNo + 1}`),
      lineupEditor(players, st, () => {}), go), { className: 'tall' });
  }

  // ---------- menu ----------
  function menu() {
    const d = derive(app.match);
    const s = sheet(h('div', { class: 'menu' },
      h('h3', {}, 'Partita'),
      h('a', { class: 'btn ghost wide', href: '#/report', onclick: () => s.close() }, 'Report in tempo reale'),
      h('h4', { class: 'sub-h' }, 'Correggi'),
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn ghost', onclick: () => { s.close(); commit(addEvent(app.match, { type: 'rotate', dir: -1 }), 'Rotazione indietro'); } }, 'Ruota indietro'),
        h('button', { class: 'btn ghost', onclick: () => { s.close(); commit(addEvent(app.match, { type: 'rotate', dir: 1 }), 'Rotazione avanti'); } }, 'Ruota avanti')),
      h('button', { class: 'btn ghost wide', onclick: () => { s.close(); commit(addEvent(app.match, { type: 'serve', side: d.serving === 'us' ? 'them' : 'us' }), 'Battuta cambiata'); } },
        d.serving === 'us' ? 'In realtà batte l\'avversario' : 'In realtà battiamo noi'),
      h('h4', { class: 'sub-h' }, 'Chiudi'),
      h('button', { class: 'btn red wide', onclick: async () => {
        s.close();
        if (await ask('Terminare la partita adesso?', 'Termina', { danger: true, detail: 'I dati restano salvati e vai al report.' })) {
          app.match = { ...app.match, meta: { ...app.match.meta, endedEarly: !d.finished } };
          saveCurrent(app.match);
          location.hash = '#/report';
        }
      } }, 'Termina partita')));
  }

  // ---------- ultima azione ----------
  function ticker(d) {
    const ev = [...app.match.events].reverse().find((e) => e.type !== 'point' || !e.ref);
    let txt = 'Tocca un giocatore per registrare un\'azione';
    if (ev?.type === 'touch') txt = `${P(ev.pid)?.last}: ${SKILLS[ev.skill].name.toLowerCase()} ${gradeLabel(ev.grade)}`;
    else if (ev?.type === 'point') txt = ev.side === 'us' ? 'Punto AMAS' : 'Punto avversario';
    else if (ev?.type === 'sub') txt = `Entra ${P(ev.in)?.last}, esce ${P(ev.out)?.last}`;
    else if (ev?.type === 'setStart') txt = `Inizio set ${d.setNo}`;
    return h('div', { class: 'ticker' },
      h('span', { class: 'last' }, txt),
      h('button', { class: 'btn ghost sm', disabled: app.match.events.length <= 1, onclick: () => { buzz(6); commit(undo(app.match), 'Annullato'); } }, 'Annulla'),
      h('button', { class: 'btn ghost sm', onclick: menu, 'aria-label': 'Menu partita' }, 'Menu'));
  }

  function render() {
    const d = derive(app.match);
    swap(root, 
      scoreboard(d),
      h('div', { class: 'arena' }, court(d), liberoRail(d)),
      h('div', { class: 'side' },
      setOverBanner(d),
      h('div', { class: 'points' },
        h('button', { class: 'pt us', disabled: d.setOver, onclick: () => { buzz(20); commit(addEvent(app.match, { type: 'point', side: 'us' })); } }, 'Punto AMAS'),
        h('button', { class: 'pt them', disabled: d.setOver, onclick: () => { buzz(20); commit(addEvent(app.match, { type: 'point', side: 'them' })); } }, `Punto ${app.match.meta.opponent}`)),
      ticker(d)),
    );
  }
  render();
  return root;
}
