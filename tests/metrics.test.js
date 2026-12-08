import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tally, pct, zoneRates, rallySummary } from '../js/metrics.js';

const many = (pid, skill, counts) => Object.entries(counts).flatMap(([grade, n]) =>
  Array.from({ length: n }, () => ({ pid, skill, grade, set: 1, zone: 1 })));
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} != ${b}`);

test('ricezione Tambone (SGR): 6/4/4/1/0', () => {
  const c = tally(many('T', 'ric', { '++': 6, '+': 4, '-': 4, SLASH: 1 })).T.ric;
  assert.equal(c.tot, 15);
  const p = pct('ric', c);
  close(p.perf, 0.4); close(p.pos, 10 / 15); close(p.eff, 0.6);
});

test('attacco De Palma: 17/24/11/5/1 → eff 19%', () => {
  const c = tally(many('D', 'att', { '++': 17, '+': 24, '-': 11, '--': 5, ERR: 1 })).D.att;
  close(pct('att', c).eff, 11 / 58); close(pct('att', c).kill, 17 / 58);
});

test('palleggio Spizzico: 33/56/32/0/1 → eff 26.2%, pos 73%', () => {
  const c = tally(many('S', 'pal', { '++': 33, '+': 56, '-': 32, ERR: 1 })).S.pal;
  close(pct('pal', c).eff, 32 / 122); close(pct('pal', c).pos, 89 / 122);
});

test('difesa Serviddio 2/2/2/2/2 → eff 0; De Palma 3/1/0/3 → 14.3%', () => {
  close(pct('dif', tally(many('M', 'dif', { '++': 2, '+': 2, '-': 2, ERR: 2, SLASH: 2 })).M.dif).eff, 0);
  close(pct('dif', tally(many('D', 'dif', { '++': 3, '+': 1, ERR: 3 })).D.dif).eff, 1 / 7);
});

test('battuta e muro', () => {
  const b = pct('bat', tally(many('X', 'bat', { ACE: 1, '+': 8, '-': 5, ERR: 2 })).X.bat);
  close(b.ace, 1 / 16); close(b.pos, 9 / 16); close(b.eff, 7 / 16);
  const m = pct('muro', tally(many('X', 'muro', { '++': 2, '+': 5, '-': 2, ERR: 6 })).X.muro);
  close(m.kill, 2 / 15); close(m.eff, 1 / 15);
});

test('pct senza palloni = null', () => {
  assert.equal(pct('att', { tot: 0 }), null);
});

test('heatmap pesata: 5 errori su 10 > 5 errori su 30', () => {
  const t = [
    ...many('A', 'att', { ERR: 5, '+': 25 }).map((e) => ({ ...e, zone: 4 })),
    ...many('B', 'att', { ERR: 5, '++': 5 }).map((e) => ({ ...e, zone: 2 })),
  ];
  const r = zoneRates(t, 'att', ['ERR', '--']);
  assert.equal(r[4].n, 30); assert.equal(r[4].x, 5);
  assert.ok(r[2].smoothed > r[4].smoothed);
  assert.equal(r[3].n, 0);
  // zona con pochi palloni tirata verso la media
  const t2 = [...t, { pid: 'C', skill: 'att', grade: 'ERR', zone: 3 }];
  const r2 = zoneRates(t2, 'att', ['ERR', '--']);
  assert.ok(r2[3].smoothed < 0.5 && r2[3].rate === 1);
});

test('rallySummary: side-out e break-point', () => {
  const rallies = [
    { serve: 'them', winner: 'us' }, { serve: 'us', winner: 'us' }, { serve: 'us', winner: 'them' }, { serve: 'them', winner: 'them' },
  ];
  const s = rallySummary(rallies, []);
  close(s.sideOut, 0.5); close(s.breakPoint, 0.5);
});

test('rallySummary attribuisce i punti al fondamentale del rally', async () => {
  const { newMatch, addEvent, derive } = await import('../js/match.js');
  const pl = { A: { id: 'A', role: 'O' }, B: { id: 'B', role: 'P' }, C: { id: 'C', role: 'C' }, D: { id: 'D', role: 'L' }, E: { id: 'E', role: 'L' }, F: { id: 'F', role: 'C' } };
  let m = newMatch({}, pl, { lineup: ['B', 'D', 'C', 'A', 'E', 'F'], serve: 'us' });
  m = addEvent(m, { type: 'touch', pid: 'A', skill: 'att', grade: '++' });
  m = addEvent(m, { type: 'point', side: 'us' });
  m = addEvent(m, { type: 'touch', pid: 'B', skill: 'bat', grade: 'ERR' });
  const d = derive(m);
  const s = rallySummary(d.rallies, d.touches);
  assert.deepEqual(s.sources.us, { att: 1, muro: 0, bat: 0, oppErr: 1 });
  assert.equal(s.sources.them.ourErr, 1);
});
