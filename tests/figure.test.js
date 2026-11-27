import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, LEN, GROUND, VIEWBOX, getMove, poseAt, skeleton, ik } from '../src/figure.js';
import { EXERCISE_LIST } from '../src/exercises.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const PHASES = Array.from({ length: 41 }, (_, i) => i / 40);

test('every exercise has an animation', () => {
  for (const ex of EXERCISE_LIST) assert.ok(MOVES[ex.id], `no animation for ${ex.id}`);
});

test('ik keeps bone lengths and bends the requested way', () => {
  const [knee, foot] = ik([0, 0], [0, 30], 23, 22, [1, 0]);
  assert.ok(Math.abs(dist([0, 0], knee) - 23) < 1e-6);
  assert.ok(Math.abs(dist(knee, foot) - 22) < 1e-6);
  assert.ok(knee[0] > 0, 'knee should point forward');
  const [, far] = ik([0, 0], [0, 100], 23, 22, [1, 0]);
  assert.ok(Math.abs(far[1] - 45) < 1e-3, 'out-of-reach targets give a straight limb');
});

test('limbs never stretch while animating', () => {
  for (const [id, move] of Object.entries(MOVES)) {
    for (const ph of PHASES) {
      const s = skeleton(move, poseAt(move, ph));
      const at = `${id} @${ph}`;
      assert.ok(Math.abs(dist(s.hip, s.neck) - LEN.torso) < 1e-6, at);
      for (const [h, k, a] of s.legs) {
        assert.ok(Math.abs(dist(h, k) - LEN.thigh) < 1e-6, `${at} thigh`);
        assert.ok(Math.abs(dist(k, a) - LEN.shin) < 1e-6, `${at} shin`);
      }
      for (const [sh, el, hand] of s.arms) {
        assert.ok(Math.abs(dist(sh, el) - LEN.upper) < 1e-6, `${at} upper arm`);
        assert.ok(Math.abs(dist(el, hand) - LEN.fore) < 1e-6, `${at} forearm`);
      }
    }
  }
});

test('figures stay inside the frame', () => {
  const pad = 3;
  const inside = ([x, y]) => x >= VIEWBOX.x + pad && x <= VIEWBOX.x + VIEWBOX.w - pad && y >= VIEWBOX.y + pad && y <= VIEWBOX.y + VIEWBOX.h - pad;
  for (const [id, move] of Object.entries(MOVES)) {
    for (const ph of PHASES) {
      const s = skeleton(move, poseAt(move, ph));
      const points = [s.neck, ...s.arms.flat(), ...s.legs.flat(), [s.head[0], s.head[1] - LEN.head], [s.head[0], s.head[1] + LEN.head]];
      for (const p of points) {
        assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), `${id} @${ph} has a non-finite point`);
        assert.ok(inside(p), `${id} @${ph} leaves the frame at ${p.map((v) => v.toFixed(1))}`);
      }
      // Standing moves keep the head well clear of the floor; floor moves may rest on it.
      assert.ok(s.head[1] + LEN.head <= GROUND + (move.floor ? 4.5 : 1), `${id} @${ph} head goes through the floor`);
    }
  }
});

test('feet meant to be on the floor actually reach it', () => {
  for (const [id, move] of Object.entries(MOVES)) {
    move.frames.forEach((frame, i) => {
      const s = skeleton(move, frame);
      frame.feet.forEach((target, leg) => {
        if (target[1] < GROUND - 0.01) return; // lifted on purpose
        const ankle = s.legs[leg][2];
        assert.ok(dist(ankle, target) < 1.2, `${id} frame ${i} leg ${leg}: foot floats at y=${ankle[1].toFixed(1)}`);
      });
    });
  }
});

test('hands placed on a target reach it', () => {
  for (const [id, move] of Object.entries(MOVES)) {
    move.frames.forEach((frame, i) => {
      const s = skeleton(move, frame);
      frame.arms.forEach((arm, a) => {
        if (!arm.target) return;
        assert.ok(dist(s.arms[a][2], arm.target) < 1.5, `${id} frame ${i} arm ${a} misses its target`);
      });
    });
  }
});

test('unknown ids fall back to a standing figure', () => {
  const m = getMove('nope');
  assert.ok(m.frames.length >= 1);
});
