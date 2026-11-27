import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlan, formatTime, normalizeRoutine, routineSeconds } from '../src/timeline.js';
import { PRESETS } from '../src/presets.js';
import { EXERCISES, lowImpactId } from '../src/exercises.js';

const byId = (id) => PRESETS.find((p) => p.id === id);

test('every preset references real exercises', () => {
  for (const p of PRESETS) {
    for (const it of p.items) assert.ok(EXERCISES[it.id], `${p.id} uses unknown exercise ${it.id}`);
  }
});

test('every low-impact swap points at a real low-impact move', () => {
  for (const ex of Object.values(EXERCISES)) {
    if (ex.impact !== 'high') continue;
    assert.ok(ex.easier, `${ex.id} is high impact but has no easier swap`);
    assert.equal(EXERCISES[ex.easier]?.impact, 'low', `${ex.id} swap ${ex.easier} must be low impact`);
  }
});

test('Standing 7 is 12 moves, 30s on, 5s rest: just under 7 minutes', () => {
  const plan = createPlan(byId('standing-7'), { prep: 0 });
  const work = plan.segments.filter((s) => s.kind === 'work');
  const rest = plan.segments.filter((s) => s.kind === 'rest');
  assert.equal(work.length, 12);
  assert.equal(rest.length, 11);
  assert.equal(plan.total, 12 * 30 + 11 * 5);
  assert.equal(formatTime(plan.total), '6:55');
});

test('prep segment is added at the front', () => {
  const plan = createPlan(byId('standing-7'), { prep: 10 });
  assert.equal(plan.segments[0].kind, 'prep');
  assert.equal(plan.segments[0].duration, 10);
  assert.equal(plan.segments[0].exercise.id, 'jumping-jacks');
  assert.equal(plan.total, 415 + 10);
});

test('rest 0 goes straight into the next move', () => {
  const plan = createPlan(byId('no-stop-10'), { prep: 0 });
  assert.ok(plan.segments.every((s) => s.kind === 'work'));
  assert.equal(plan.segments.length, 15);
  assert.equal(plan.total, 600);
});

test('round rest sits between rounds but not after the last round', () => {
  const plan = createPlan(byId('ladder-7'), { prep: 0 });
  const kinds = plan.segments.map((s) => s.kind);
  assert.equal(kinds.filter((k) => k === 'round-rest').length, 1);
  assert.equal(kinds.at(-1), 'work');
  const rr = plan.segments.find((s) => s.kind === 'round-rest');
  assert.equal(rr.round, 1);
  assert.equal(rr.nextRound, 2);
  // 2 rounds x (20+30+40+40+30+20 work + 5 x 5 rest) + 20 round rest
  assert.equal(plan.total, 2 * (180 + 25) + 20);
});

test('per-move durations override the routine default', () => {
  const plan = createPlan({ work: 30, rest: 0, rounds: 1, items: [{ id: 'squats', work: 45 }, { id: 'march' }] }, { prep: 0 });
  assert.deepEqual(plan.segments.map((s) => s.duration), [45, 30]);
});

test('last segment has nothing up next; others point at the following move', () => {
  const plan = createPlan(byId('tabata-4'), { prep: 0 });
  assert.equal(plan.segments.at(-1).upNext, null);
  const firstWork = plan.segments[0];
  assert.equal(firstWork.upNext.id, 'jump-squats');
  const rest = plan.segments[1];
  assert.equal(rest.kind, 'rest');
  assert.equal(rest.exercise.id, 'jump-squats');
});

test('endless plans loop forever and number rounds', () => {
  const r = byId('endless');
  const plan = createPlan(r, { prep: 5 });
  assert.equal(plan.endless, true);
  assert.equal(plan.total, Infinity);
  assert.equal(plan.segmentAt(0).kind, 'prep');
  // per round: 6 work + 5 rest + 1 round-rest = 12 segments
  const s = plan.segmentAt(1 + 12 * 3);
  assert.equal(s.kind, 'work');
  assert.equal(s.round, 4);
  assert.equal(s.move, 1);
  assert.equal(plan.segmentAt(12).kind, 'round-rest');
  assert.equal(plan.roundSeconds, 6 * 40 + 5 * 10 + 20);
  assert.equal(routineSeconds(r), Infinity);
});

test('low-impact mode swaps jumping moves and keeps timing', () => {
  const r = byId('standing-7');
  const plain = createPlan(r, { prep: 0 });
  const quiet = createPlan(r, { prep: 0, lowImpact: true });
  assert.equal(quiet.total, plain.total);
  const works = quiet.segments.filter((s) => s.kind === 'work');
  assert.ok(works.every((s) => s.exercise.impact === 'low'));
  const jj = works.find((s) => s.swappedFrom?.id === 'jumping-jacks');
  assert.equal(jj.exercise.id, lowImpactId('jumping-jacks'));
});

test('normalizeRoutine clamps bad values', () => {
  const r = normalizeRoutine({ name: '  ', work: 1, rest: -4, rounds: 999, roundRest: 'x', items: [{ id: 'squats', work: 9999 }, null, {}] });
  assert.equal(r.name, 'Untitled routine');
  assert.equal(r.work, 5);
  assert.equal(r.rest, 0);
  assert.equal(r.rounds, 50);
  assert.equal(r.roundRest, 0);
  assert.deepEqual(r.items, [{ id: 'squats', work: 600 }]);
});

test('empty routines are rejected', () => {
  assert.throws(() => createPlan({ items: [] }), /no moves/);
});

test('Nitric Oxide Dump is four standing moves, three quick rounds', () => {
  const plan = createPlan(byId('no-dump'), { prep: 0 });
  const work = plan.segments.filter((s) => s.kind === 'work');
  assert.equal(work.length, 12);
  assert.deepEqual(work.slice(0, 4).map((s) => s.exercise.id), ['squats', 'arm-raises', 'arm-jacks', 'shoulder-press']);
  assert.ok(work.every((s) => s.exercise.impact === 'low'));
  assert.equal(plan.total, 3 * 60 + 2 * 5);
});

test('formatTime', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(3725), '1:02:05');
  assert.equal(formatTime(Infinity), '∞');
});
