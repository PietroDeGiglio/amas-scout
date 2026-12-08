// Recap di un set per il mister: numeri chiave e poche indicazioni concrete per il set dopo.
import { derive, AUTO_POINT } from './match.js';

const ratio = (a, b) => (b ? a / b : null);
const pc = (v) => `${Math.round(v * 100)}%`;

export function setRecap(match, setNo) {
  const d = derive(match);
  const P = match.players;
  const name = (id) => P[id]?.last || '?';
  const s = d.sets[setNo - 1] || { us: 0, them: 0, winner: null };
  const touches = d.touches.filter((t) => t.set === setNo);
  const rallies = d.rallies.filter((r) => r.set === setNo);

  // origine dei punti, rally per rally
  const cause = new Map();
  for (const t of touches) {
    const side = AUTO_POINT[t.skill]?.[t.grade];
    if (side) cause.set(t.rally, { side, skill: t.skill });
  }
  const ours = { att: 0, muro: 0, bat: 0, oppErr: 0 };
  const theirs = { ourErr: 0, earned: 0 };
  const errBySkill = { bat: 0, ric: 0, att: 0, muro: 0, dif: 0 };
  rallies.forEach((r, i) => {
    const rallyNo = +r.key.split('-')[1];
    const c = cause.get(rallyNo);
    if (r.winner === 'us') c?.side === 'us' ? (ours[c.skill] += 1) : (ours.oppErr += 1);
    else if (c?.side === 'them') { theirs.ourErr += 1; errBySkill[c.skill] = (errBySkill[c.skill] || 0) + 1; }
    else theirs.earned += 1;
  });

  const recv = rallies.filter((r) => r.serve === 'them');
  const serv = rallies.filter((r) => r.serve === 'us');
  const sideOut = { won: recv.filter((r) => r.winner === 'us').length, n: recv.length };
  const breakPoint = { won: serv.filter((r) => r.winner === 'us').length, n: serv.length };

  const per = (skill) => {
    const m = {};
    for (const t of touches) if (t.skill === skill) {
      const c = (m[t.pid] ??= { pid: t.pid, name: name(t.pid), n: 0 });
      c.n += 1; c[t.grade] = (c[t.grade] || 0) + 1;
    }
    return Object.values(m);
  };
  const attackers = per('att').map((c) => ({
    ...c, kill: c['++'] || 0, bad: (c['--'] || 0) + (c.ERR || 0),
    eff: ratio((c['++'] || 0) - (c['--'] || 0) - (c.ERR || 0), c.n),
  })).sort((a, b) => b.kill - a.kill || b.eff - a.eff);
  const receivers = per('ric').map((c) => ({
    ...c, good: (c['++'] || 0) + (c['+'] || 0), bad: (c.ERR || 0) + (c.SLASH || 0),
    pos: ratio((c['++'] || 0) + (c['+'] || 0), c.n),
  })).sort((a, b) => b.n - a.n);
  const servers = per('bat').map((c) => ({ ...c, ace: c.ACE || 0, err: c.ERR || 0 })).sort((a, b) => b.err - a.err);
  const serveErr = servers.reduce((a, c) => a + c.err, 0);
  const serveN = servers.reduce((a, c) => a + c.n, 0);

  const rot = {};
  for (const r of recv) { const k = r.rotationSetter || 0; rot[k] ??= { p: k, won: 0, n: 0 }; rot[k].n += 1; if (r.winner === 'us') rot[k].won += 1; }
  const rotations = Object.values(rot).filter((r) => r.p).sort((a, b) => a.p - b.p);

  // ---------- indicazioni ----------
  const bad = [], good = [];
  const theirTotal = theirs.ourErr + theirs.earned;
  if (theirs.ourErr >= 5 && theirs.ourErr / theirTotal >= 0.4) {
    const top = Object.entries(errBySkill).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${n} in ${SKILL_WORD[k]}`).join(', ');
    bad.push({ w: theirs.ourErr / theirTotal + 0.3, text: `${theirs.ourErr} dei ${theirTotal} punti loro sono errori nostri (${top}).` });
  }
  if (serveErr >= 3) {
    const worst = servers.filter((c) => c.err >= 2).map((c) => `${c.name} ${c.err}`).join(', ');
    bad.push({ w: serveErr / Math.max(serveN, 1) + 0.1, text: `${serveErr} errori in battuta su ${serveN}${worst ? ` (${worst})` : ''}. Battuta più sicura.` });
  }
  const weakRecv = receivers.filter((c) => c.n >= 4 && c.pos < 0.4).sort((a, b) => a.pos - b.pos)[0];
  if (weakRecv) bad.push({ w: 0.9 - weakRecv.pos, text: `${weakRecv.name} soffre in ricezione: ${weakRecv.good} buone su ${weakRecv.n}. Probabilmente lo cercano in battuta: allargare la ricezione o coprirlo.` });
  const worstRot = rotations.filter((r) => r.n >= 3 && r.won / r.n < 0.5).sort((a, b) => a.won / a.n - b.won / b.n)[0];
  if (worstRot) bad.push({ w: 0.8 - worstRot.won / worstRot.n, text: `Con il palleggiatore in P${worstRot.p} facciamo side-out solo ${worstRot.won} volte su ${worstRot.n}: è la rotazione da preparare.` });
  const coldAtt = attackers.filter((c) => c.n >= 4 && c.eff < 0).sort((a, b) => a.eff - b.eff)[0];
  if (coldAtt) bad.push({ w: 0.5 - coldAtt.eff, text: `${coldAtt.name} in attacco: ${coldAtt.bad} tra errori e murate su ${coldAtt.n}, solo ${coldAtt.kill} ${coldAtt.kill === 1 ? 'punto' : 'punti'}.` });

  const hot = attackers.filter((c) => c.n >= 4 && c.kill / c.n >= 0.45).sort((a, b) => b.kill / b.n - a.kill / a.n)[0];
  if (hot) good.push({ w: hot.kill / hot.n, text: `${hot.name} è il più efficace in attacco: ${hot.kill} punti su ${hot.n}. Continuare a servirlo.` });
  if (sideOut.n >= 5 && sideOut.won / sideOut.n >= 0.6) good.push({ w: sideOut.won / sideOut.n, text: `Side-out al ${pc(sideOut.won / sideOut.n)}: in ricezione-attacco giriamo bene.` });
  if (ours.bat + ours.muro >= 4) good.push({ w: 0.5, text: `${ours.bat} ace e ${ours.muro} muri punto: la fase break funziona.` });

  const notes = [
    ...bad.sort((a, b) => b.w - a.w).slice(0, 3).map((n) => ({ tone: 'bad', text: n.text })),
    ...good.sort((a, b) => b.w - a.w).slice(0, 2).map((n) => ({ tone: 'good', text: n.text })),
  ];

  return { set: setNo, us: s.us, them: s.them, winner: s.winner, sideOut, breakPoint, ours, theirs, errBySkill,
    attackers, receivers, serveErr, serveN, rotations, notes };
}

const SKILL_WORD = { bat: 'battuta', ric: 'ricezione', att: 'attacco', muro: 'muro', dif: 'difesa' };
