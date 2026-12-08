import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, addEvent } from '../js/match.js';
import { setRecap } from '../js/recap.js';

const players = {
  P: { id: 'P', role: 'P', last: 'Pal' }, O: { id: 'O', role: 'O', last: 'Opp' }, C1: { id: 'C1', role: 'C', last: 'Cen' },
  C2: { id: 'C2', role: 'C', last: 'Due' }, L1: { id: 'L1', role: 'L', last: 'Lat' }, L2: { id: 'L2', role: 'L', last: 'Bis' },
  LB: { id: 'LB', role: 'LIB', last: 'Lib' },
};
const lineup = ['P', 'L1', 'C1', 'O', 'L2', 'C2'];
const touch = (m, pid, skill, grade) => addEvent(m, { type: 'touch', pid, skill, grade });
const point = (m, side) => addEvent(m, { type: 'point', side });

test('recap: origine dei punti, errori per fondamentale e side-out', () => {
  let m = newMatch({ opponent: 'T' }, players, { lineup, liberos: ['LB'], serve: 'them' });
  m = touch(m, 'L1', 'ric', '+'); m = touch(m, 'O', 'att', '++');   // side-out, punto in attacco
  m = touch(m, 'L1', 'bat', 'ERR');                                  // errore in battuta
  m = touch(m, 'L2', 'ric', 'ERR');                                  // ace subito
  m = point(m, 'them');                                              // punto loro "guadagnato"
  m = point(m, 'us');                                                // errore loro
  const r = setRecap(m, 1);
  assert.deepEqual([r.us, r.them], [2, 3]);
  assert.deepEqual(r.ours, { att: 1, muro: 0, bat: 0, oppErr: 1 });
  assert.deepEqual(r.theirs, { ourErr: 2, earned: 1 });
  assert.equal(r.errBySkill.bat, 1); assert.equal(r.errBySkill.ric, 1);
  assert.deepEqual(r.sideOut, { won: 2, n: 4 });
  assert.equal(r.attackers[0].pid, 'O'); assert.equal(r.attackers[0].kill, 1);
});

test('recap: indicazioni per il mister', () => {
  let m = newMatch({ opponent: 'T' }, players, { lineup, liberos: ['LB'], serve: 'us' });
  for (let i = 0; i < 4; i++) m = touch(m, 'P', 'bat', 'ERR');       // 4 errori in battuta
  for (let i = 0; i < 5; i++) { m = touch(m, 'L2', 'ric', '-'); m = point(m, 'them'); }
  for (let i = 0; i < 5; i++) m = touch(m, 'O', 'att', '++');
  const notes = setRecap(m, 1).notes.map((n) => n.text).join('\n');
  assert.match(notes, /errori in battuta/);
  assert.match(notes, /Bis soffre in ricezione/);
  assert.match(notes, /Opp è il più efficace/);
});

test('recap: set senza azioni non esplode', () => {
  const m = newMatch({ opponent: 'T' }, players, { lineup, serve: 'us' });
  const r = setRecap(m, 1);
  assert.equal(r.notes.length, 0); assert.equal(r.sideOut.n, 0);
});
