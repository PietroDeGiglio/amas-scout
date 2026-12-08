import { h, sheet, avatar, buzz, toast, ask, swap } from '../ui.js';
import { ROLE_NAMES, subOrder } from '../roster.js';
import { saveCurrent } from '../store.js';
import { addEvent, undo, removeLastTouch, derive, SKILLS, SKILL_ORDER, zoneFor, LIBERO } from '../match.js';
import { LEGEND, gradeLabel, gradeTone } from '../legend.js';
import { GRID, lineupEditor, lineupReady } from './lineup.js';
import { setRecap } from '../recap.js';

const ICON = {
  undo: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
  menu: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  chart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
};
const icon = (k) => h('span', { class: 'ico', html: ICON[k], 'aria-hidden': 'true' });

export function liveView(app) {
  if (!app.match) { location.hash = '#/'; return h('div'); }
  const root = h('main', { class: 'live' });
  let openSheet = null;
  let lastSkill = 'att';

  const P = (id) => app.match.players[id];
  function commit(m, msg) {
    const wasOver = derive(app.match).setOver;
    app.match = m;
    if (!saveCurrent(m)) toast('Attenzione: salvataggio non riuscito');
    render();
    const d = derive(m);
    if (!wasOver && d.setOver) { openSheet?.close(); openRecap(d.setNo); return; }
    openSheet?.refresh();
    if (msg) toast(msg);
  }

  // ---------- tabellone ----------
  function scoreboard(d) {
    const done = d.sets.filter((s) => s.winner);
    return h('header', { class: 'board glass' },
      h('a', { class: 'b-side us', href: '#/', 'aria-label': 'Home' },
        h('img', { class: 'b-logo', src: 'assets/logo.jpg', alt: 'AMAS' }),
        h('span', { class: 'b-sets' }, d.setsWon.us)),
      h('div', { class: 'b-score' },
        h('span', { class: `b-pts us ${d.serving === 'us' ? 'srv' : ''}` }, d.score.us),
        h('span', { class: 'b-mid' }, h('small', {}, `Set ${d.setNo}`)),
        h('span', { class: `b-pts them ${d.serving === 'them' ? 'srv' : ''}` }, d.score.them)),
      h('div', { class: 'b-side them' },
        h('span', { class: 'b-sets' }, d.setsWon.them),
        h('span', { class: 'b-name' }, app.match.meta.opponent)),
      done.length ? h('div', { class: 'b-sets-row' }, done.map((s, i) => h('span', { class: `setpill ${s.winner}` }, `${i + 1}° ${s.us}–${s.them}`))) : null,
    );
  }

  // ---------- campo ----------
  function court(d) {
    return h('section', { class: 'court', 'aria-label': 'Campo' },
      h('div', { class: 'net' }),
      h('div', { class: 'court-grid' }, GRID.map((pos) => {
        const pid = d.onCourt[pos - 1];
        const serving = pos === 1 && d.serving === 'us' && !d.setOver;
        if (pid === LIBERO) {
          return h('div', { class: 'slot lib-spot', 'aria-label': `Posto ${pos}: libero` },
            h('span', { class: 'pos' }, pos),
            h('span', { class: 'lib-badge' }, 'L'),
            h('span', { class: 'nm' }, 'Libero'));
        }
        const p = P(pid);
        if (!p) return h('div', { class: 'slot' });
        const n = d.touches.filter((t) => t.pid === pid && t.set === d.setNo).length;
        return h('button', {
          class: `slot player ${serving ? 'serving' : ''}`,
          onclick: () => openPlayer(pid),
          'aria-label': `${p.first} ${p.last}, posto ${pos}`,
        },
          h('span', { class: 'pos' }, pos),
          h('span', { class: 'ph' }, avatar(p, 'lg'), h('b', { class: 'jersey' }, p.number), serving ? h('span', { class: 'ball', 'aria-hidden': 'true' }) : null),
          h('span', { class: 'nm' }, p.last),
          n ? h('span', { class: 'tcount' }, n) : null);
      })),
    );
  }

  // ---------- liberi: sempre entrambi selezionabili ----------
  function liberiBar(d) {
    if (!d.liberos.length) return null;
    return h('section', { class: 'liberi', 'aria-label': 'Liberi' },
      d.liberos.map((id) => {
        const p = P(id);
        const n = d.touches.filter((t) => t.pid === id && t.set === d.setNo).length;
        return h('button', { class: 'libcard glass', onclick: () => openPlayer(id) },
          h('span', { class: 'ph' }, avatar(p, 'md'), h('b', { class: 'jersey' }, p.number)),
          h('span', { class: 'lc-txt' }, h('b', {}, p.last), h('small', {}, 'Libero')),
          n ? h('span', { class: 'tcount' }, n) : null);
      }));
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
    let skill = defaultSkill(pid, derive(app.match));
    let mode = 'scout';
    const body = h('div', { class: 'psheet' });
    const s = sheet(body, { className: 'player-sheet', onClose: () => { openSheet = null; } });
    openSheet = { pid, refresh: draw, close: s.close };

    function draw() {
      const d = derive(app.match);
      const p = P(pid);
      const isLib = p.role === 'LIB';
      const pos = isLib ? d.onCourt.indexOf(LIBERO) + 1 : d.onCourt.indexOf(pid) + 1;
      const zone = isLib ? 5 : zoneFor(p.role, pos);
      const counts = {};
      for (const t of d.touches) if (t.pid === pid && t.skill === skill) counts[t.grade] = (counts[t.grade] || 0) + 1;
      const head = h('div', { class: 'ps-head' },
        h('span', { class: 'ph' }, avatar(p, 'lg'), h('b', { class: 'jersey' }, p.number)),
        h('div', { class: 'ps-who' }, h('h3', {}, `${p.first} ${p.last}`),
          h('p', {}, ROLE_NAMES[p.role], pos || isLib ? ` · zona ${zone}` : ' · fuori dal campo')),
        h('button', { class: 'icon-btn', onclick: s.close, 'aria-label': 'Chiudi' }, '×'));

      if (mode === 'sub') { swap(body, head, subPanel(pid, d, s)); return; }

      swap(body, head,
        h('div', { class: 'skills', role: 'tablist' }, SKILL_ORDER.map((k) => h('button', {
          role: 'tab', 'aria-selected': k === skill, class: k === skill ? 'on' : '',
          onclick: () => { skill = k; draw(); },
        }, SKILLS[k].name))),
        h('div', { class: 'grades' }, SKILLS[skill].grades.map((g) => {
          const n = counts[g] || 0;
          const add = () => {
            buzz(); lastSkill = skill;
            commit(addEvent(app.match, { type: 'touch', pid, skill, grade: g }));
            body.querySelector(`[data-g="${CSS.escape(g)}"]`)?.classList.add('flash');
          };
          return h('div', { class: `grade tone-${gradeTone(g)}`, 'data-g': g },
            h('button', { class: 'grade-main', onclick: add, 'aria-label': `${SKILLS[skill].name} ${g}: aggiungi` },
              h('span', { class: 'g' }, gradeLabel(g)),
              h('span', { class: 'legend' }, LEGEND[skill][g])),
            h('div', { class: 'grade-ctl' },
              h('button', { class: 'minus', disabled: !n, 'aria-label': 'Togli uno', onclick: () => { buzz(6); commit(removeLastTouch(app.match, pid, skill, g)); } }, '−'),
              h('span', { class: 'cnt', 'aria-live': 'polite' }, n),
              h('button', { class: 'plus', 'aria-label': 'Aggiungi uno', onclick: add }, '+')));
        })),
        h('div', { class: 'ps-foot' },
          !isLib && pos ? h('button', { class: 'btn ghost', onclick: () => { mode = 'sub'; draw(); } }, 'Sostituisci') : null,
          h('button', { class: 'btn primary', onclick: s.close }, 'Fatto')),
      );
    }
    draw();
  }

  function subPanel(pid, d, s) {
    const out = P(pid);
    const onCourt = new Set([...d.court, ...d.liberos]);
    const bench = subOrder(out.role, Object.values(app.match.players).filter((p) => !onCourt.has(p.id) && p.role !== 'LIB'));
    return h('div', { class: 'subs' },
      h('p', { class: 'sub-title' }, `Chi entra al posto di ${out.last}?`, h('small', {}, `${d.subsInSet}/6 cambi nel set`)),
      bench.length ? h('div', { class: 'pick-list' }, bench.map((p) => h('button', {
        class: `pick ${p.role === out.role ? 'same' : ''}`,
        onclick: () => { s.close(); commit(addEvent(app.match, { type: 'sub', out: pid, in: p.id }), `Entra ${p.last}, esce ${out.last}`); },
      }, h('span', { class: 'ph' }, avatar(p, 'sm'), h('b', { class: 'jersey' }, p.number)), h('span', { class: 'pk-txt' }, h('b', {}, `${p.first} ${p.last}`), h('small', {}, ROLE_NAMES[p.role])))))
        : h('p', { class: 'muted' }, 'Nessun giocatore in panchina.'),
      d.subsInSet >= 6 ? h('p', { class: 'warn' }, 'Avete già fatto 6 sostituzioni in questo set.') : null);
  }

  // ---------- recap del set per il mister ----------
  function openRecap(setNo) {
    const r = setRecap(app.match, setNo);
    const opp = app.match.meta.opponent;
    const frac = (o) => (o.n ? `${Math.round((o.won / o.n) * 100)}%` : '–');
    const stat = (big, label, small, cls = '') => h('div', { class: `stat ${cls}` }, h('b', {}, big), h('span', {}, label), small ? h('small', {}, small) : null);
    const parts = (list) => list.filter(([, n]) => n).map(([l, n]) => `${n} ${l}`).join(' · ') || 'nessuno';
    const d = derive(app.match);
    const ended = !!r.winner;
    const s = sheet(h('div', { class: 'recap' },
      h('div', { class: 'rc-head' },
        h('div', {}, h('small', {}, ended ? `Set ${setNo} ${r.winner === 'us' ? 'vinto' : 'perso'}` : `Set ${setNo} in corso`),
          h('h3', {}, `Recap set ${setNo}`)),
        h('b', { class: `rc-score ${r.winner || ''}` }, `${r.us}–${r.them}`)),
      h('h4', {}, ended && !d.finished ? 'Per il prossimo set' : 'Cosa dire alla squadra'),
      r.notes.length ? h('ul', { class: 'notes' }, r.notes.map((n) => h('li', { class: n.tone }, n.text)))
        : h('p', { class: 'muted small' }, 'Ancora pochi dati per dare indicazioni. Più azioni scouti, più il recap è preciso.'),
      h('div', { class: 'stats' },
        stat(frac(r.sideOut), 'side-out', `${r.sideOut.won} su ${r.sideOut.n} in ricezione`, 'blue'),
        stat(frac(r.breakPoint), 'break-point', `${r.breakPoint.won} su ${r.breakPoint.n} in battuta`, 'blue'),
        stat(r.us, 'punti nostri', parts([['attacco', r.ours.att], ['muro', r.ours.muro], ['ace', r.ours.bat], ['errori loro', r.ours.oppErr]])),
        stat(r.theirs.ourErr, 'punti regalati', parts([['battuta', r.errBySkill.bat], ['ricezione', r.errBySkill.ric], ['attacco', r.errBySkill.att], ['muro', r.errBySkill.muro], ['difesa', r.errBySkill.dif]]), 'red')),
      r.attackers.length ? h('div', { class: 'rc-list' }, h('h4', {}, 'Attacco'),
        r.attackers.map((a) => h('div', { class: 'rc-row' }, h('span', {}, a.name),
          h('span', {}, `${a.kill} ${a.kill === 1 ? 'punto' : 'punti'} su ${a.n}`), h('b', { class: a.eff < 0 ? 'neg' : '' }, `${Math.round(a.eff * 100)}%`)))) : null,
      r.receivers.length ? h('div', { class: 'rc-list' }, h('h4', {}, 'Ricezione'),
        r.receivers.map((a) => h('div', { class: 'rc-row' }, h('span', {}, a.name),
          h('span', {}, `${a.good} buone su ${a.n}`), h('b', { class: a.pos < 0.4 ? 'neg' : '' }, `${Math.round(a.pos * 100)}%`)))) : null,
      h('p', { class: 'muted small rc-legend' }, `In attacco: efficienza (punti meno errori e murate). In ricezione: percentuale di positive. Avversario: ${opp}.`),
      h('div', { class: 'ps-foot' },
        h('a', { class: 'btn ghost', href: '#/report', onclick: () => s.close() }, 'Report completo'),
        ended && !d.finished ? h('button', { class: 'btn primary', onclick: () => { s.close(); startNextSet(derive(app.match)); } }, `Set ${setNo + 1}`)
          : h('button', { class: 'btn primary', onclick: () => s.close() }, 'Chiudi'))), { className: 'recap-sheet' });
  }

  // ---------- fine set ----------
  function setOverBanner(d) {
    if (!d.setOver) return null;
    const last = d.sets[d.sets.length - 1];
    if (d.finished) {
      return h('div', { class: 'banner done' },
        h('div', {}, h('small', {}, 'Partita finita'), h('h2', {}, `${d.setsWon.us > d.setsWon.them ? 'Vittoria' : 'Sconfitta'} ${d.setsWon.us}–${d.setsWon.them}`)),
        h('div', { class: 'banner-btns' },
          h('button', { class: 'btn light ghosty', onclick: () => openRecap(d.setNo) }, 'Recap'),
          h('a', { class: 'btn light', href: '#/report' }, 'Report')));
    }
    return h('div', { class: `banner ${last.winner}` },
      h('div', {}, h('small', {}, `Set ${d.setNo} ${last.winner === 'us' ? 'vinto' : 'perso'}`), h('h2', {}, `${last.us}–${last.them}`)),
      h('div', { class: 'banner-btns' },
        h('button', { class: 'btn light ghosty', onclick: () => openRecap(d.setNo) }, 'Recap'),
        h('button', { class: 'btn light', onclick: () => startNextSet(d) }, `Set ${d.setNo + 1}`)));
  }

  function startNextSet(d) {
    const starts = app.match.events.filter((e) => e.type === 'setStart');
    const lastStart = starts[starts.length - 1];
    const st = { lineup: [...lastStart.lineup], liberos: [...d.liberos], serve: lastStart.serve === 'us' ? 'them' : 'us' };
    const players = Object.values(app.match.players);
    const go = h('button', { class: 'btn primary wide', onclick: () => {
      if (!lineupReady(st)) return toast('Completa il sestetto');
      s.close(); commit(addEvent(app.match, { type: 'setStart', ...st }), `Set ${d.setNo + 1}`);
    } }, `Inizia il set ${d.setNo + 1}`);
    const s = sheet(h('div', {}, h('h3', { class: 'sheet-title' }, `Sestetto del set ${d.setNo + 1}`),
      lineupEditor(players, st, () => {}), go), { className: 'tall' });
  }

  // ---------- menu ----------
  function menu() {
    const d = derive(app.match);
    const s = sheet(h('div', { class: 'menu' },
      h('h3', { class: 'sheet-title' }, 'Partita'),
      h('button', { class: 'btn primary wide', onclick: () => { s.close(); openRecap(d.setNo); } }, `Recap del set ${d.setNo}`),
      h('a', { class: 'btn ghost wide', href: '#/report', onclick: () => s.close() }, icon('chart'), 'Report in tempo reale'),
      d.liberos.length ? h('label', { class: 'switch' },
        h('input', { type: 'checkbox', checked: d.autoLibero, onchange: (e) => { commit(addEvent(app.match, { type: 'liberoAuto', on: e.target.checked })); } }),
        h('span', {}, 'Libero al posto dei centrali in seconda linea'),
        h('small', {}, 'Spegnilo se in questo momento il libero non è in campo.')) : null,
      h('p', { class: 'menu-h' }, 'Correggi'),
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn ghost', onclick: () => { s.close(); commit(addEvent(app.match, { type: 'rotate', dir: -1 }), 'Rotazione indietro'); } }, 'Ruota indietro'),
        h('button', { class: 'btn ghost', onclick: () => { s.close(); commit(addEvent(app.match, { type: 'rotate', dir: 1 }), 'Rotazione avanti'); } }, 'Ruota avanti')),
      h('button', { class: 'btn ghost wide', onclick: () => { s.close(); commit(addEvent(app.match, { type: 'serve', side: d.serving === 'us' ? 'them' : 'us' }), 'Battuta cambiata'); } },
        d.serving === 'us' ? 'In realtà batte l\'avversario' : 'In realtà battiamo noi'),
      h('button', { class: 'btn danger wide', onclick: async () => {
        s.close();
        if (await ask('Terminare la partita adesso?', 'Termina', { danger: true, detail: 'I dati restano salvati e vai al report.' })) {
          app.match = { ...app.match, meta: { ...app.match.meta, endedEarly: !d.finished } };
          saveCurrent(app.match);
          location.hash = '#/report';
        }
      } }, 'Termina partita')));
  }

  function lastAction(d) {
    const ev = [...app.match.events].reverse().find((e) => e.type !== 'point' || !e.ref);
    if (ev?.type === 'touch') return `${P(ev.pid)?.last}: ${SKILLS[ev.skill].name.toLowerCase()} ${gradeLabel(ev.grade)}`;
    if (ev?.type === 'point') return ev.side === 'us' ? 'Punto AMAS' : `Punto ${app.match.meta.opponent}`;
    if (ev?.type === 'sub') return `Entra ${P(ev.in)?.last}, esce ${P(ev.out)?.last}`;
    if (ev?.type === 'setStart') return `Inizio set ${d.setNo}`;
    return 'Tocca un giocatore per registrare un\'azione';
  }

  function dock(d) {
    return h('footer', { class: 'dock' },
      h('div', { class: 'dock-bar' },
        h('button', { class: 'icon-btn', disabled: app.match.events.length <= 1, onclick: () => { buzz(6); commit(undo(app.match), 'Annullato'); }, 'aria-label': 'Annulla ultima azione' }, icon('undo')),
        h('span', { class: 'last' }, lastAction(d)),
        h('button', { class: 'icon-btn', onclick: menu, 'aria-label': 'Menu partita' }, icon('menu'))),
      h('div', { class: 'points' },
        h('button', { class: 'pt us', disabled: d.setOver, onclick: () => { buzz(20); commit(addEvent(app.match, { type: 'point', side: 'us' })); } }, h('small', {}, 'Punto'), h('span', {}, 'AMAS')),
        h('button', { class: 'pt them', disabled: d.setOver, onclick: () => { buzz(20); commit(addEvent(app.match, { type: 'point', side: 'them' })); } }, h('small', {}, 'Punto'), h('span', {}, app.match.meta.opponent))));
  }

  function render() {
    const d = derive(app.match);
    swap(root, scoreboard(d), court(d), liberiBar(d), setOverBanner(d), dock(d));
  }
  render();
  return root;
}
