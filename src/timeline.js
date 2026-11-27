// Turns a routine into a sequence of timed segments.
//
// Segment kinds:
//   prep        "get ready" countdown before the first move
//   work        an exercise interval
//   rest        a break between moves inside a round
//   round-rest  a break between rounds
//
// Endless routines (rounds = 0) produce segments on demand, so the plan has
// no fixed length and `total` is Infinity.

import { getExercise, getTempo, lowImpactId } from './exercises.js';

export const LIMITS = Object.freeze({
  work: [5, 600],
  reps: [1, 100],
  rest: [0, 300],
  roundRest: [0, 600],
  rounds: [0, 50],
});

/** Rep speed multipliers (applied to each move's seconds-per-rep). */
export const PACES = Object.freeze({ slow: 1.3, steady: 1, fast: 0.75 });

export function clampInt(value, [min, max], fallback = min) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Normalise a routine so every field is present and within range. */
export function normalizeRoutine(r) {
  const work = clampInt(r.work, LIMITS.work, 30);
  return {
    ...r,
    name: String(r.name || 'Untitled routine').trim() || 'Untitled routine',
    work,
    rest: clampInt(r.rest, LIMITS.rest, 0),
    rounds: clampInt(r.rounds, LIMITS.rounds, 1),
    roundRest: clampInt(r.roundRest, LIMITS.roundRest, 0),
    pace: PACES[r.pace] ? r.pace : 'steady',
    items: (r.items || [])
      .filter((it) => it && it.id)
      .map((it) => {
        if (it.reps != null && it.reps !== '') return { id: it.id, reps: clampInt(it.reps, LIMITS.reps, 10) };
        return it.work == null || it.work === '' ? { id: it.id } : { id: it.id, work: clampInt(it.work, LIMITS.work, work) };
      }),
  };
}

/** Resolve routine items into exercises with concrete durations. */
export function resolveMoves(routine, { lowImpact = false } = {}) {
  const pace = PACES[routine.pace] ?? 1;
  return routine.items.map((it) => {
    const id = lowImpact ? lowImpactId(it.id) : it.id;
    const exercise = getExercise(id);
    const base = { exercise, swappedFrom: id !== it.id ? getExercise(it.id) : null };
    if (it.reps != null) {
      // Counted reps: the move lasts reps × seconds-per-rep at the chosen pace.
      const tempo = Math.round(getTempo(exercise) * pace * 100) / 100;
      return { ...base, reps: it.reps, tempo, work: Math.round(it.reps * tempo * 100) / 100 };
    }
    return { ...base, work: it.work ?? routine.work };
  });
}

/**
 * Build a plan.
 * @param {object} routineIn routine (see presets.js)
 * @param {{prep?: number, lowImpact?: boolean}} opts
 */
export function createPlan(routineIn, { prep = 10, lowImpact = false } = {}) {
  const routine = normalizeRoutine(routineIn);
  const moves = resolveMoves(routine, { lowImpact });
  if (moves.length === 0) throw new Error('Routine has no moves');

  const endless = routine.rounds === 0;
  const rounds = routine.rounds;
  const count = moves.length;

  // One round's worth of segments, ending with a round-rest (if any).
  const template = [];
  moves.forEach((mv, i) => {
    const next = moves[(i + 1) % count];
    template.push({ kind: 'work', duration: mv.work, exercise: mv.exercise, swappedFrom: mv.swappedFrom, move: i + 1, upNext: next.exercise, ...(mv.reps ? { reps: mv.reps, tempo: mv.tempo } : {}) });
    if (i < count - 1 && routine.rest > 0) {
      template.push({ kind: 'rest', duration: routine.rest, exercise: next.exercise, move: i + 2, upNext: next.exercise });
    }
  });
  if (routine.roundRest > 0) {
    template.push({ kind: 'round-rest', duration: routine.roundRest, exercise: moves[0].exercise, move: 1, upNext: moves[0].exercise });
  }

  const roundSeconds = template.reduce((s, seg) => s + seg.duration, 0);
  const prepSegs = prep > 0 ? [{ kind: 'prep', duration: prep, exercise: moves[0].exercise, move: 1, upNext: moves[0].exercise, round: 1 }] : [];
  const L = template.length;
  const base = { rounds, count, routine, moves, roundSeconds, endless };

  const fromTemplate = (j) => {
    const round = Math.floor(j / L) + 1;
    const seg = { ...template[j % L], round };
    if (seg.kind === 'round-rest') seg.nextRound = round + 1;
    return seg;
  };

  if (endless) {
    return {
      ...base,
      length: Infinity,
      total: Infinity,
      segmentAt(i) {
        if (i < 0) return null;
        if (i < prepSegs.length) return prepSegs[i];
        return fromTemplate(i - prepSegs.length);
      },
    };
  }

  const segments = [...prepSegs];
  for (let j = 0; j < rounds * L; j++) segments.push(fromTemplate(j));
  // No round-rest after the final round.
  if (segments.length && segments[segments.length - 1].kind === 'round-rest') segments.pop();
  // The final move has nothing up next.
  const last = segments[segments.length - 1];
  segments[segments.length - 1] = { ...last, upNext: null };

  return {
    ...base,
    length: segments.length,
    total: segments.reduce((s, seg) => s + seg.duration, 0),
    segments,
    segmentAt(i) {
      return segments[i] || null;
    },
  };
}

/** Estimated duration in seconds (excluding prep). Infinity when endless. */
export function routineSeconds(routine, opts = {}) {
  const plan = createPlan(routine, { ...opts, prep: 0 });
  return plan.total;
}

/** Duration of a single round in seconds (excluding prep). */
export function roundSeconds(routine, opts = {}) {
  return createPlan(routine, { ...opts, prep: 0 }).roundSeconds;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '∞';
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}
