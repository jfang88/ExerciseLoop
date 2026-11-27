import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WorkoutEngine } from '../src/engine.js';
import { createPlan } from '../src/timeline.js';

function clock() {
  let t = 1000;
  return { now: () => t, advance: (s) => (t += s * 1000) };
}

const routine = {
  work: 10, rest: 5, rounds: 2, roundRest: 8,
  items: [{ id: 'squats' }, { id: 'side-leg-raise' }],
};

function setup(r = routine, opts = { prep: 3 }) {
  const c = clock();
  const plan = createPlan(r, opts);
  const engine = new WorkoutEngine(plan, { now: c.now });
  const events = [];
  engine.on('segment', (s) => events.push(['segment', s.kind, s.exercise.id]));
  engine.on('halfway', (s) => events.push(['halfway', s.exercise.id]));
  engine.on('end', (sum) => events.push(['end', sum]));
  return { c, plan, engine, events };
}

test('runs through every segment and finishes on time', () => {
  const { c, plan, engine, events } = setup();
  engine.start();
  for (let i = 0; i < plan.total * 10 + 5; i++) {
    c.advance(0.1);
    engine.tick();
  }
  assert.equal(engine.status, 'finished');
  const kinds = events.filter((e) => e[0] === 'segment').map((e) => e[1]);
  assert.deepEqual(kinds, ['prep', 'work', 'rest', 'work', 'round-rest', 'work', 'rest', 'work']);
  const end = events.find((e) => e[0] === 'end')[1];
  assert.equal(end.completed, true);
  assert.equal(end.workSeconds, 40);
  assert.equal(end.totalSeconds, plan.total);
  assert.equal(end.moves, 4);
  assert.equal(end.rounds, 2);
});

test('catches up after a long gap (background tab) without drifting', () => {
  const { c, engine } = setup();
  engine.start();
  c.advance(3 + 10 + 5 + 4); // prep, squats, rest, 4s into side-leg-raise
  engine.tick();
  assert.equal(engine.segment.exercise.id, 'side-leg-raise');
  assert.equal(engine.segment.kind, 'work');
  assert.ok(Math.abs(engine.remaining() - 6) < 1e-9);
});

test('pause freezes time and resume continues', () => {
  const { c, engine } = setup();
  engine.start();
  c.advance(1);
  engine.tick();
  engine.pause();
  c.advance(60);
  engine.tick();
  assert.equal(engine.status, 'paused');
  assert.ok(Math.abs(engine.remaining() - 2) < 1e-9);
  engine.resume();
  c.advance(2);
  engine.tick();
  assert.equal(engine.segment.kind, 'work');
});

test('halfway fires once for one-sided moves', () => {
  const { c, engine, events } = setup();
  engine.start();
  c.advance(3 + 10 + 5 + 5);
  engine.tick();
  c.advance(1);
  engine.tick();
  const half = events.filter((e) => e[0] === 'halfway');
  assert.deepEqual(half, [['halfway', 'side-leg-raise']]);
});

test('next skips and prev goes back', () => {
  const { c, engine } = setup();
  engine.start();
  engine.next(); // skip prep
  assert.equal(engine.segment.kind, 'work');
  assert.equal(engine.segment.exercise.id, 'squats');
  c.advance(5);
  engine.tick();
  engine.prev(); // > 3s in: restart current
  assert.equal(engine.segment.exercise.id, 'squats');
  assert.ok(Math.abs(engine.remaining() - 10) < 1e-9);
  engine.prev(); // < 3s in: go back to prep
  assert.equal(engine.segment.kind, 'prep');
});

test('stop reports a partial summary with work done so far', () => {
  const { c, engine, events } = setup();
  engine.start();
  c.advance(3 + 7);
  engine.tick();
  engine.stop();
  const end = events.find((e) => e[0] === 'end')[1];
  assert.equal(engine.status, 'stopped');
  assert.equal(end.completed, false);
  assert.equal(end.workSeconds, 7);
  assert.equal(end.moves, 1); // more than half of the move was done
  assert.equal(events.filter((e) => e[0] === 'end').length, 1);
});

test('skipping past the last segment finishes the workout', () => {
  const { engine } = setup({ work: 10, rest: 0, rounds: 1, items: [{ id: 'squats' }] }, { prep: 0 });
  engine.start();
  engine.next();
  assert.equal(engine.status, 'finished');
});

test('endless workouts keep going until stopped', () => {
  const { c, engine, events } = setup({ ...routine, rounds: 0 });
  engine.start();
  c.advance(60 * 60); // an hour
  engine.tick();
  assert.equal(engine.status, 'running');
  assert.ok(engine.segment.round > 10);
  engine.stop();
  const end = events.find((e) => e[0] === 'end')[1];
  assert.ok(end.workSeconds > 30 * 60);
  assert.ok(end.rounds > 10);
});

test('second events count down whole seconds', () => {
  const { c, engine } = setup({ work: 5, rest: 0, rounds: 1, items: [{ id: 'squats' }] }, { prep: 0 });
  const seconds = [];
  engine.on('second', (s) => seconds.push(s));
  engine.start();
  for (let i = 0; i < 60; i++) {
    c.advance(0.1);
    engine.tick();
  }
  assert.deepEqual(seconds, [5, 4, 3, 2, 1]);
});
