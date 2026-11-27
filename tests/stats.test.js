import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentStreak, dailyTotals, summarize, warmupStatus } from '../src/stats.js';

const day = 864e5;
const noon = new Date(2026, 10, 27, 12, 0, 0).getTime();

test('streak counts consecutive days back from today', () => {
  const h = [0, 1, 2, 4].map((d) => ({ at: noon - d * day, totalSeconds: 420 }));
  assert.equal(currentStreak(h, noon), 3);
});

test('streak survives until you train today', () => {
  const h = [1, 2].map((d) => ({ at: noon - d * day, totalSeconds: 420 }));
  assert.equal(currentStreak(h, noon), 2);
  assert.equal(currentStreak([{ at: noon - 3 * day }], noon), 0);
});

test('summary totals the last 7 days', () => {
  const h = [0, 3, 6, 7, 20].map((d) => ({ at: noon - d * day, totalSeconds: 600 }));
  const s = summarize(h, noon);
  assert.equal(s.weekSessions, 3);
  assert.equal(s.weekMinutes, 30);
  assert.equal(s.allSessions, 5);
  assert.equal(s.allMinutes, 50);
});

test('daily totals are oldest first and include empty days', () => {
  const h = [{ at: noon, totalSeconds: 100 }, { at: noon - 3600e3, totalSeconds: 50 }, { at: noon - 2 * day, totalSeconds: 30 }];
  const d = dailyTotals(h, 3, noon);
  assert.deepEqual(d.map((x) => x.seconds), [30, 0, 150]);
});

test('warm-up status: cold with no history, warm right after a workout, cold again after the gap', () => {
  assert.deepEqual(warmupStatus([], 2, noon), { warm: false, last: null, minutesAgo: null });
  const h = [{ at: noon - 30 * 60e3 }, { at: noon - day }];
  assert.equal(warmupStatus(h, 2, noon).warm, true);
  assert.equal(warmupStatus(h, 2, noon).minutesAgo, 30);
  assert.equal(warmupStatus(h, 2, noon + 2 * 3600e3).warm, false);
  assert.equal(warmupStatus(h, 6, noon + 2 * 3600e3).warm, true);
});
