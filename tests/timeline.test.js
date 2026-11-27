import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlan, formatTime, normalizeRoutine, routineSeconds } from '../src/timeline.js';
import { PRESETS } from '../src/presets.js';
import { EXERCISES, EXERCISE_LIST, lowImpactId, spokenName } from '../src/exercises.js';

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

test('Nitric Oxide Dump counts 10 reps of four standing moves, three rounds', () => {
  const plan = createPlan(byId('no-dump'), { prep: 0 });
  const work = plan.segments.filter((s) => s.kind === 'work');
  assert.equal(work.length, 12);
  assert.deepEqual(work.slice(0, 4).map((s) => s.exercise.id), ['squats', 'arm-raises', 'arm-jacks', 'shoulder-press']);
  assert.ok(work.every((s) => s.reps === 10 && s.exercise.impact === 'low' && !s.exercise.place));
  // duration = reps x seconds-per-rep: 15 + 10 + 10 + 12 = 47s a round
  assert.deepEqual(work.slice(0, 4).map((s) => s.duration), [15, 10, 10, 12]);
  assert.equal(plan.total, 3 * 47 + 2 * 5);
});

test('rep pace scales counted moves but not timed ones', () => {
  const r = { work: 30, rest: 0, rounds: 1, items: [{ id: 'squats', reps: 10 }, { id: 'march' }] };
  const at = (pace) => createPlan({ ...r, pace }, { prep: 0 }).segments.map((s) => s.duration);
  assert.deepEqual(at('steady'), [15, 30]);
  assert.deepEqual(at('slow'), [19.5, 30]);
  assert.deepEqual(at('fast'), [11.3, 30]);
  assert.equal(createPlan({ ...r, pace: 'bogus' }, { prep: 0 }).routine.pace, 'steady');
});

test('reps survive normalisation and are clamped', () => {
  const n = normalizeRoutine({ items: [{ id: 'squats', reps: 500 }, { id: 'march', reps: '' }, { id: 'calf-raises', reps: 0 }] });
  assert.deepEqual(n.items, [{ id: 'squats', reps: 100 }, { id: 'march' }, { id: 'calf-raises', reps: 1 }]);
});

test('Original 7 is the 2013 circuit: 12 moves, 30s on, 10s transitions', () => {
  const plan = createPlan(byId('original-7'), { prep: 0 });
  const ids = plan.segments.filter((s) => s.kind === 'work').map((s) => s.exercise.id);
  assert.deepEqual(ids, ['jumping-jacks', 'wall-sit', 'push-ups', 'crunches', 'step-ups', 'squats', 'triceps-dips', 'plank', 'high-knees', 'lunges', 'push-up-rotation', 'side-plank']);
  assert.equal(plan.total, 12 * 30 + 11 * 10);
  assert.ok(plan.segments.some((s) => s.exercise.place === 'floor'));
  assert.ok(plan.segments.some((s) => s.exercise.place === 'chair'));
});

test('only the Original 7 uses floor or chair moves', () => {
  for (const p of PRESETS) {
    const off = p.items.filter((it) => EXERCISES[it.id].place);
    if (p.id === 'original-7') assert.ok(off.length > 0);
    else assert.deepEqual(off, [], `${p.id} should be all standing`);
  }
});

test('Warm-Up 2 is two minutes and both warm-ups are flagged', () => {
  assert.equal(routineSeconds(byId('warm-up-2')), 120);
  assert.deepEqual(PRESETS.filter((p) => p.warmup).map((p) => p.id), ['warm-up-2', 'warm-up-3']);
});

test('every move has a short spoken name: two words at most', () => {
  for (const ex of EXERCISE_LIST) {
    const words = spokenName(ex).trim().split(/\s+/);
    assert.ok(words.length >= 1 && words.length <= 2, `${ex.id} is spoken as "${spokenName(ex)}"`);
  }
  assert.equal(spokenName(EXERCISES['arm-raises']), 'Arm raises');
  assert.equal(spokenName(EXERCISES['squats']), 'Squats');
});

test('formatTime', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65), '1:05');
  assert.equal(formatTime(3725), '1:02:05');
  assert.equal(formatTime(Infinity), '∞');
});
