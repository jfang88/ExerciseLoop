import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Fake speech engine: records what is spoken and lets the test decide when
// the current utterance has finished.
const spoken = [];
const synth = {
  speaking: false,
  pending: false,
  speak(u) {
    spoken.push(u.text);
    this.speaking = true;
  },
  cancel() {
    this.speaking = false;
  },
};
globalThis.speechSynthesis = synth;
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
  }
};

const { say, sayCount, flushCounts, hush } = await import('../src/coach.js');
const finish = () => {
  synth.speaking = false;
};

beforeEach(() => {
  hush();
  spoken.length = 0;
  finish();
});

test('a count due while the coach is talking waits instead of being skipped', () => {
  say('10 squats');
  sayCount(1); // rep 1 done while still announcing
  assert.deepEqual(spoken, ['10 squats']);
  flushCounts(); // still talking: keep waiting
  assert.deepEqual(spoken, ['10 squats']);
  finish();
  flushCounts();
  assert.deepEqual(spoken, ['10 squats', '1']);
});

test('several waiting counts are spoken together so the count catches up', () => {
  say('10 alternating arm raises');
  sayCount(1);
  sayCount(2);
  finish();
  flushCounts();
  assert.deepEqual(spoken, ['10 alternating arm raises', '1, 2']);
  finish();
  sayCount(3);
  assert.deepEqual(spoken.at(-1), '3', 'a count with nobody talking is spoken right away');
});

test('every number from 1 to 9 is spoken, whatever the timing', () => {
  say('10 squats');
  for (let n = 1; n <= 9; n++) {
    sayCount(n);
    if (n % 3 === 0) finish(); // the coach finishes now and then
    flushCounts();
  }
  finish();
  flushCounts();
  const said = spoken.slice(1).join(', ').split(', ').map(Number);
  assert.deepEqual(said, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('counts left over from a move you have moved past are dropped', () => {
  say('10 squats');
  sayCount(9);
  say('10 overhead press'); // next move starts before 9 could be said
  finish();
  flushCounts();
  assert.deepEqual(spoken, ['10 squats', '10 overhead press']);
});

test('pausing clears waiting counts', () => {
  say('10 squats');
  sayCount(4);
  hush();
  flushCounts();
  assert.deepEqual(spoken, ['10 squats']);
});
