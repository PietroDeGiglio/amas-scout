import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, addEvent, undo, removeLastTouch, derive, zoneFor, AUTO_POINT, LIBERO } from '../js/match.js';

// Giocatori di prova: P palleggio, O opposto, C1/C2 centrali, L1/L2 laterali, LB1/LB2 liberi, C3 centrale panchina
const players = {
  P: { id: 'P', role: 'P' }, O: { id: 'O', role: 'O' }, C1: { id: 'C1', role: 'C' }, C2: { id: 'C2', role: 'C' },
  L1: { id: 'L1', role: 'L' }, L2: { id: 'L2', role: 'L' }, LB1: { id: 'LB1', role: 'LIB' }, LB2: { id: 'LB2', role: 'LIB' },
  C3: { id: 'C3', role: 'C' },
};
// pos1..pos6: P in 1, L1 in 2, C1 in 3, O in 4, L2 in 5, C2 in 6
const lineup = ['P', 'L1', 'C1', 'O', 'L2', 'C2'];
const start = (serve = 'us', liberos = ['LB1']) =>
  newMatch({ opponent: 'Test' }, players, { lineup, liberos, serve });
const pts = (m, seq) => [...seq].reduce((acc, c) => addEvent(acc, { type: 'point', side: c === 'u' ? 'us' : 'them' }), m);

test('zoneFor: ruolo + linea', () => {
  assert.equal(zoneFor('P', 2), 2); assert.equal(zoneFor('P', 6), 1);
  assert.equal(zoneFor('O', 4), 2); assert.equal(zoneFor('O', 5), 1);
  assert.equal(zoneFor('C', 3), 3); assert.equal(zoneFor('C', 1), 5);
  assert.equal(zoneFor('L', 2), 4); assert.equal(zoneFor('L', 6), 6);
  assert.equal(zoneFor('LIB', 6), 5);
});

test('break non ruota, side-out ruota in senso orario', () => {
  let m = pts(start('us'), 'uu');
  assert.deepEqual(derive(m).court, lineup);
  m = pts(m, 't'); // perdiamo battuta
  assert.equal(derive(m).serving, 'them');
  m = pts(m, 'u'); // side-out
  const d = derive(m);
  assert.equal(d.serving, 'us');
  assert.deepEqual(d.court, ['L1', 'C1', 'O', 'L2', 'C2', 'P']);
  assert.deepEqual(d.score, { us: 3, them: 1 });
});

test('libero entra per il centrale in seconda linea', () => {
  const d = derive(start('us'));
  // C2 è in 6 → libero
  assert.equal(d.onCourt[5], LIBERO);
  assert.equal(d.onCourt[2], 'C1');
});

test('centrale in 1 batte se serviamo noi, libero entra quando perdiamo la battuta', () => {
  // ricezione, poi side-out porta C2 da 6 a ... ruotiamo finché C2 è in 1
  let m = start('them');
  m = pts(m, 'u'); // side-out: C2 da 6 → 5
  m = pts(m, 'tu'); // C2 → 4 (avanti)
  let d = derive(m);
  assert.equal(d.court[3], 'C2'); assert.equal(d.onCourt[3], 'C2');
  // ora C1: era in 3 → 2 → 1. Dopo 2 side-out C1 è in 1 e serviamo noi
  assert.equal(d.court[0], 'C1'); assert.equal(d.serving, 'us');
  assert.equal(d.onCourt[0], 'C1');
  m = pts(m, 't');
  d = derive(m);
  assert.equal(d.onCourt[0], LIBERO);
});

test('fine set a 25 con 2 di scarto, 5° set a 15', () => {
  let m = pts(start('us'), 'u'.repeat(24) + 't'.repeat(24));
  assert.equal(derive(m).setOver, false);
  m = pts(m, 'u'); assert.equal(derive(m).setOver, false); // 25-24
  m = pts(m, 'u'); assert.equal(derive(m).setOver, true);  // 26-24
  assert.deepEqual(derive(m).sets[0], { us: 26, them: 24, winner: 'us' });
  m = pts(m, 'u'); // ignorato a set chiuso
  assert.deepEqual(derive(m).score, { us: 26, them: 24 });
});

test('quinto set a 15 e partita finita a 3 set', () => {
  let m = start('us');
  for (let s = 0; s < 4; s++) {
    m = pts(m, (s % 2 ? 't' : 'u').repeat(25));
    m = addEvent(m, { type: 'setStart', lineup, liberos: ['LB1'], serve: 'us' });
  }
  m = pts(m, 'u'.repeat(15));
  const d = derive(m);
  assert.equal(d.setOver, true); assert.equal(d.finished, true);
  assert.deepEqual(d.setsWon, { us: 3, them: 2 });
});

test('touch annotato con set, posizione e zona', () => {
  let m = start('us');
  m = addEvent(m, { type: 'touch', pid: 'O', skill: 'att', grade: '++' }, { autoPoint: false });
  m = addEvent(m, { type: 'touch', pid: 'LB1', skill: 'dif', grade: '+' }, { autoPoint: false });
  const t = derive(m).touches;
  assert.deepEqual([t[0].pos, t[0].zone, t[0].set], [4, 2, 1]);
  assert.deepEqual([t[1].pos, t[1].zone], [6, 5]);
  assert.equal(t[1].pid, 'LB1');
});

test('auto-punto da attacco ++ e da errore, rimosso col meno', () => {
  let m = start('us');
  m = addEvent(m, { type: 'touch', pid: 'O', skill: 'att', grade: '++' });
  assert.deepEqual(derive(m).score, { us: 1, them: 0 });
  m = addEvent(m, { type: 'touch', pid: 'P', skill: 'bat', grade: 'ERR' });
  assert.deepEqual(derive(m).score, { us: 1, them: 1 });
  m = removeLastTouch(m, 'O', 'att', '++');
  assert.deepEqual(derive(m).score, { us: 0, them: 1 });
  assert.equal(derive(m).touches.length, 1);
  assert.equal(AUTO_POINT.att['++'], 'us');
});

test('meno su contatore a zero non fa nulla', () => {
  const m = start('us');
  const m2 = removeLastTouch(m, 'O', 'att', '++');
  assert.deepEqual(m2.events, m.events);
});

test('undo toglie l\'ultimo evento (e il suo auto-punto)', () => {
  let m = start('us');
  m = addEvent(m, { type: 'touch', pid: 'O', skill: 'att', grade: '++' });
  m = undo(m);
  assert.deepEqual(derive(m).score, { us: 0, them: 0 });
  assert.equal(derive(m).touches.length, 0);
});

test('sostituzione del centrale mentre è sostituito dal libero', () => {
  let m = start('us'); // C2 in 6, libero al suo posto
  m = addEvent(m, { type: 'sub', out: 'C2', in: 'C3' });
  const d = derive(m);
  assert.equal(d.court[5], 'C3');
  assert.equal(d.onCourt[5], LIBERO);
  assert.equal(d.subsInSet, 1);
});

test('doppio libero: entrambi sempre registrabili, zona 5', () => {
  let m = start('them', ['LB1', 'LB2']);
  m = addEvent(m, { type: 'touch', pid: 'LB1', skill: 'ric', grade: '++' }, { autoPoint: false });
  m = addEvent(m, { type: 'touch', pid: 'LB2', skill: 'dif', grade: '+' }, { autoPoint: false });
  const t = derive(m).touches;
  assert.deepEqual(t.map((x) => [x.pid, x.zone, x.pos]), [['LB1', 5, 6], ['LB2', 5, 6]]);
  assert.deepEqual(derive(m).liberos, ['LB1', 'LB2']);
});

test('libero disattivabile', () => {
  let m = start('us');
  m = addEvent(m, { type: 'liberoAuto', on: false });
  assert.equal(derive(m).onCourt[5], 'C2');
});

test('replay da JSON identico (refresh)', () => {
  let m = pts(start('them', ['LB1', 'LB2']), 'utuuttu');
  m = addEvent(m, { type: 'touch', pid: 'L1', skill: 'ric', grade: '+' });
  m = addEvent(m, { type: 'sub', out: 'C1', in: 'C3' });
  const r = JSON.parse(JSON.stringify(m));
  assert.deepEqual(derive(r), derive(m));
});

test('correzione manuale rotazione e battuta', () => {
  let m = addEvent(start('us'), { type: 'rotate', dir: 1 });
  assert.deepEqual(derive(m).court, ['L1', 'C1', 'O', 'L2', 'C2', 'P']);
  m = addEvent(m, { type: 'rotate', dir: -1 });
  assert.deepEqual(derive(m).court, lineup);
  m = addEvent(m, { type: 'serve', side: 'them' });
  assert.equal(derive(m).serving, 'them');
});
