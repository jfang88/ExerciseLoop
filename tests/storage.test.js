import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage stand-in for Node.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const store = await import('../src/storage.js');

beforeEach(() => {
  mem.clear();
  store._resetCache();
});

test('settings have defaults and persist', () => {
  assert.equal(store.getSettings().voice, true);
  store.setSettings({ voice: false, prep: 5 });
  store._resetCache();
  assert.equal(store.getSettings().voice, false);
  assert.equal(store.getSettings().prep, 5);
});

test('routines save, update and delete', () => {
  const r = store.saveRoutine({ name: 'Mine', work: 30, rest: 5, rounds: 1, roundRest: 0, items: [{ id: 'squats' }] });
  assert.ok(r.id);
  store.saveRoutine({ ...r, name: 'Renamed' });
  store._resetCache();
  assert.equal(store.listRoutines().length, 1);
  assert.equal(store.getRoutine(r.id).name, 'Renamed');
  store.deleteRoutine(r.id);
  assert.equal(store.listRoutines().length, 0);
});

test('history is newest first and round-trips through export/import', () => {
  store.addHistory({ name: 'A', totalSeconds: 60 });
  store.addHistory({ name: 'B', totalSeconds: 120 });
  assert.deepEqual(store.getHistory().map((h) => h.name), ['B', 'A']);
  const backup = store.exportData();
  store.resetAll();
  assert.equal(store.getHistory().length, 0);
  store.importData(backup);
  assert.equal(store.getHistory().length, 2);
});

test('corrupt storage falls back to defaults', () => {
  mem.set('exerciseloop:v1', '{not json');
  store._resetCache();
  assert.equal(store.getSettings().beeps, true);
  assert.deepEqual(store.getHistory(), []);
});
