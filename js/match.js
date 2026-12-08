// Stato partita = event log append-only. Tutto il resto è derivato (derive) in modo puro.

export const SKILLS = {
  bat: { name: 'Battuta', grades: ['ACE', '+', '-', 'ERR'] },
  ric: { name: 'Ricezione', grades: ['++', '+', '-', 'SLASH', 'ERR'] },
  pal: { name: 'Palleggio', grades: ['++', '+', '-', '--', 'ERR'] },
  att: { name: 'Attacco', grades: ['++', '+', '-', '--', 'ERR'] },
  muro: { name: 'Muro', grades: ['++', '+', '-', 'ERR'] },
  dif: { name: 'Difesa', grades: ['++', '+', '-', 'ERR', 'SLASH'] },
};
export const SKILL_ORDER = ['bat', 'ric', 'pal', 'att', 'muro', 'dif'];

// Voti che chiudono il rally: assegnano il punto in automatico (disattivabile).
export const AUTO_POINT = {
  bat: { ACE: 'us', ERR: 'them' },
  ric: { ERR: 'them' },
  att: { '++': 'us', '--': 'them', ERR: 'them' },
  muro: { '++': 'us', ERR: 'them' },
  dif: { ERR: 'them' },
  pal: {},
};

const FRONT = new Set([2, 3, 4]);
// Segnaposto in campo per "qui gioca il libero": i liberi (anche due) restano sempre selezionabili a parte.
export const LIBERO = '@lib';
export function zoneFor(role, pos) {
  if (!pos) return null;
  const front = FRONT.has(pos);
  switch (role) {
    case 'P': case 'O': return front ? 2 : 1;
    case 'C': return front ? 3 : 5;
    case 'L': return front ? 4 : 6;
    case 'LIB': return 5;
    default: return pos;
  }
}

let seqBase = 0;
const nextId = (m) => (m.events.length ? m.events[m.events.length - 1].id + 1 : ++seqBase);

export function newMatch(meta, players, { lineup, liberos = [], serve = 'us' }) {
  return {
    v: 1,
    id: `m-${Date.now().toString(36)}`,
    meta: { ...meta },
    players: { ...players },
    events: [{ id: 1, type: 'setStart', lineup: [...lineup], liberos: [...liberos], serve, at: Date.now() }],
  };
}

// opts.autoPoint (default true): un tocco con voto "chiude rally" aggiunge anche il punto.
export function addEvent(match, ev, opts = {}) {
  const autoPoint = opts.autoPoint ?? match.meta.autoPoint ?? true;
  const d = derive(match);
  if (ev.type === 'point' && d.setOver) return match;
  if (ev.type === 'setStart' && !d.setOver) return match;
  const id = nextId(match);
  const events = [...match.events, { ...ev, id, at: Date.now() }];
  if (ev.type === 'touch' && autoPoint && !d.setOver) {
    const side = AUTO_POINT[ev.skill]?.[ev.grade];
    if (side) events.push({ type: 'point', side, ref: id, id: id + 1, at: Date.now() });
  }
  return { ...match, events };
}

function withoutIds(match, ids) {
  return { ...match, events: match.events.filter((e) => !ids.has(e.id) && !ids.has(e.ref)) };
}

export function undo(match) {
  if (match.events.length <= 1) return match;
  let last = match.events[match.events.length - 1];
  if (last.ref) last = match.events.find((e) => e.id === last.ref) || last;
  return withoutIds(match, new Set([last.id]));
}

export function removeLastTouch(match, pid, skill, grade) {
  for (let i = match.events.length - 1; i >= 0; i--) {
    const e = match.events[i];
    if (e.type === 'touch' && e.pid === pid && e.skill === skill && e.grade === grade) {
      return withoutIds(match, new Set([e.id]));
    }
  }
  return match;
}

const rotate = (court) => [...court.slice(1), court[0]];

export function derive(match) {
  const P = match.players;
  const role = (pid) => P[pid]?.role;
  const st = {
    sets: [], setNo: 0, score: { us: 0, them: 0 }, serving: 'us', court: [], onCourt: [],
    liberos: [], activeLibero: null, liberoTargets: [], autoLibero: true,
    setOver: false, finished: false, setsWon: { us: 0, them: 0 }, subsInSet: 0,
    touches: [], rallies: [], rally: 0, lastEvent: null,
  };
  let rallyServe = null;

  const placeLibero = () => {
    st.onCourt = [...st.court];
    if (!st.autoLibero || !st.liberos.length) return;
    st.court.forEach((pid, i) => {
      const pos = i + 1;
      if (!st.liberoTargets.includes(pid) || FRONT.has(pos)) return;
      if (pos === 1 && st.serving === 'us') return; // il centrale batte
      st.onCourt[i] = LIBERO;
    });
  };
  const target = () => (st.setNo === 5 ? 15 : 25);

  for (const e of match.events) {
    st.lastEvent = e;
    switch (e.type) {
      case 'setStart': {
        st.setNo += 1;
        st.score = { us: 0, them: 0 };
        st.court = [...e.lineup];
        st.liberos = [...(e.liberos || [])];
        st.activeLibero = st.liberos[0] || null;
        st.liberoTargets = st.court.filter((pid) => role(pid) === 'C');
        st.serving = e.serve;
        st.setOver = false;
        st.subsInSet = 0;
        st.sets.push({ us: 0, them: 0, winner: null });
        break;
      }
      case 'point': {
        if (st.setOver) break;
        st.rally += 1;
        st.rallies.push({ key: `${st.setNo}-${st.rally}`, set: st.setNo, serve: st.serving, winner: e.side, rotationSetter: st.court.findIndex((pid) => role(pid) === 'P') + 1, auto: !!e.ref });
        st.score = { ...st.score, [e.side]: st.score[e.side] + 1 };
        if (e.side === 'us' && st.serving === 'them') st.court = rotate(st.court);
        st.serving = e.side;
        const cur = st.sets[st.sets.length - 1];
        cur.us = st.score.us; cur.them = st.score.them;
        const { us, them } = st.score;
        if (Math.max(us, them) >= target() && Math.abs(us - them) >= 2) {
          st.setOver = true;
          cur.winner = us > them ? 'us' : 'them';
          st.setsWon[cur.winner] += 1;
          if (st.setsWon[cur.winner] >= 3) st.finished = true;
        }
        break;
      }
      case 'sub': {
        const i = st.court.indexOf(e.out);
        if (i < 0) break;
        st.court[i] = e.in;
        st.liberoTargets = st.liberoTargets.map((pid) => (pid === e.out ? e.in : pid));
        st.subsInSet += 1;
        break;
      }
      case 'libero': st.activeLibero = e.pid; if (!st.liberos.includes(e.pid)) st.liberos.push(e.pid); break;
      case 'liberoAuto': st.autoLibero = e.on; break;
      case 'rotate': st.court = e.dir > 0 ? rotate(st.court) : [st.court[5], ...st.court.slice(0, 5)]; break;
      case 'serve': st.serving = e.side; break;
      case 'liberoTargets': st.liberoTargets = [...e.pids]; break;
      case 'touch': {
        placeLibero();
        const isLib = role(e.pid) === 'LIB';
        const idx = st.onCourt.indexOf(isLib ? LIBERO : e.pid);
        const pos = idx >= 0 ? idx + 1 : null;
        st.touches.push({ ...e, set: st.setNo, rally: st.rally + 1, pos, zone: e.skill === 'bat' ? 1 : isLib ? 5 : zoneFor(role(e.pid), pos), serving: st.serving });
        break;
      }
      default: break;
    }
    placeLibero();
  }
  return st;
}
