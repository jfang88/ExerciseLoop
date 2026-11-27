// Animated stick-figure demos for every move.
//
// Each move is a handful of keyframe poses that loop. A pose is described with
// a hip position, absolute segment angles for the torso, head and arms, and
// target positions for the feet (and optionally the hands). Legs are solved
// with two-bone IK so feet stay planted; everything else is plain forward
// kinematics, so limb lengths never change while interpolating.
//
// Angles are in degrees in screen space: 0 = pointing down, 90 = pointing
// right (the way a side-view figure faces), 180 = up, -90 = left.
// Coordinates: hip starts at (0, 0) and the floor is at y = 45.
//
// Optional per-move fields: `reps` (reps per animation loop, for syncing to a
// rep count), `wall` (x of a wall), `chair` ({ x1, x2, seat, back }), `floor`
// (the figure lies or kneels on the floor), `knees`/`elbows` (bend directions).

export const LEN = Object.freeze({ thigh: 23, shin: 22, torso: 30, upper: 16, fore: 15, neck: 4, head: 7.5 });
export const GROUND = 45;
export const VIEWBOX = Object.freeze({ x: -62, y: -72, w: 124, h: 124 });

const G = GROUND;
const rad = (d) => (d * Math.PI) / 180;
const dir = (d) => [Math.sin(rad(d)), Math.cos(rad(d))];
const angOf = (dx, dy) => (Math.atan2(dx, dy) * 180) / Math.PI;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const lerp = (a, b, f) => a + (b - a) * f;
const lerp2 = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
/** Interpolate angles along the shortest way round. */
const lerpAng = (a, b, f) => a + ((((b - a) % 360) + 540) % 360 - 180) * f;

/** Two-bone IK. Returns [joint, end]; `bend` says which way the joint points. */
export function ik(a, c, l1, l2, bend) {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const raw = Math.hypot(dx, dy) || 1e-6;
  const d = Math.min(l1 + l2 - 1e-6, Math.max(Math.abs(l1 - l2) + 1e-6, raw));
  const ux = dx / raw;
  const uy = dy / raw;
  const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const rot = (s) => [ux * Math.cos(s * A) - uy * Math.sin(s * A), ux * Math.sin(s * A) + uy * Math.cos(s * A)];
  const r1 = rot(1);
  const r2 = rot(-1);
  const pick = r1[0] * bend[0] + r1[1] * bend[1] >= r2[0] * bend[0] + r2[1] * bend[1] ? r1 : r2;
  const joint = add(a, mul(pick, l1));
  const ex = c[0] - joint[0];
  const ey = c[1] - joint[1];
  const el = Math.hypot(ex, ey) || 1e-6;
  return [joint, add(joint, [(l2 * ex) / el, (l2 * ey) / el])];
}

// ---------- move definitions ----------

const sym = (u, f) => [[-u, -f], [u, f]];
const symF = (x, y = G) => [[-x, y], [x, y]];
const M = (i) => ({ mirrorOf: i });

const SIDE_BASE = { hip: [0, 0], torso: 180, arms: [[2, 6], [-2, 4]], feet: [[-2, G], [2, G]], sh: [0, 0] };
const FRONT_BASE = { hip: [0, 0], torso: 180, arms: sym(10, 4), feet: symF(7), sh: [0, 0] };

const HANDS_BEHIND_HEAD_SIDE = [[150, -100], [150, -100]];
const HANDS_BEHIND_HEAD_FRONT = sym(115, -120);
const HANDS_ON_HIPS_FRONT = sym(40, -41);
const CLASPED_FRONT = sym(30, -120);
const SQUAT = { hip: [-12, 20], torso: 145, head: 165, arms: [[88, 88], [92, 92]], feet: [[-1, G], [1, G]] };
const STAND_ARMS = { arms: [[0, 5], [0, 5]] };

const DEFS = {
  // Cardio
  'jumping-jacks': { view: 'front', period: 1.1, frames: [
    { arms: sym(14, 8), feet: symF(6) },
    { hip: [0, -5], arms: sym(95, 100), feet: symF(13, 41) },
    { hip: [0, 3], arms: sym(155, 168), feet: symF(20) },
    { hip: [0, -5], arms: sym(95, 100), feet: symF(13, 41) },
  ] },
  'step-jacks': { reps: 2, view: 'front', period: 2, frames: [
    { arms: sym(14, 8), feet: symF(6) },
    { hip: [3, 3], arms: sym(155, 168), feet: [[-6, G], [22, G]] },
    { arms: sym(14, 8), feet: symF(6) },
    M(1),
  ] },
  'high-knees': { reps: 2, view: 'side', period: 0.75, frames: [
    { hip: [0, -2], torso: 176, arms: [[35, 150], [-40, 60]], feet: [[0, 43], [15, 21]] },
    { hip: [0, 0], torso: 177, arms: [[0, 90], [0, 90]], feet: [[0, G], [1, G]] },
    M(0),
    { hip: [0, 0], torso: 177, arms: [[0, 90], [0, 90]], feet: [[1, G], [0, G]] },
  ] },
  march: { reps: 2, view: 'side', period: 1.7, frames: [
    { arms: [[25, 110], [-25, 20]], feet: [[0, G], [13, 26]] },
    { arms: [[0, 6], [0, 6]], feet: [[-1, G], [1, G]] },
    M(0),
    { arms: [[0, 6], [0, 6]], feet: [[1, G], [-1, G]] },
  ] },
  'butt-kicks': { reps: 2, view: 'side', period: 0.75, frames: [
    { hip: [0, -2], arms: [[30, 140], [-30, 70]], feet: [[1, 43], [-8, 2]] },
    { hip: [0, 0], arms: [[0, 90], [0, 90]], feet: [[0, G], [1, G]] },
    M(0),
    { hip: [0, 0], arms: [[0, 90], [0, 90]], feet: [[1, G], [0, G]] },
  ] },
  'hamstring-curls': { reps: 2, view: 'side', period: 1.8, frames: [
    { arms: [[80, 85], [84, 88]], feet: [[-1, G], [1, G]] },
    { arms: [[-20, 80], [-20, 80]], feet: [[0, G], [-8, 4]] },
    { arms: [[80, 85], [84, 88]], feet: [[-1, G], [1, G]] },
    M(1),
  ] },
  skaters: { reps: 2, view: 'front', period: 1.6, frames: [
    { hip: [13, 8], torso: 168, arms: [[50, 70], [65, 45]], feet: [[5, 39], [16, G]] },
    { hip: [0, -2], arms: sym(20, 10), feet: symF(8, 40) },
    M(0),
    { hip: [0, -2], arms: sym(20, 10), feet: symF(8, 40) },
  ] },
  'skater-steps': { reps: 2, view: 'front', period: 2, frames: [
    { hip: [9, 6], torso: 172, arms: [[40, 60], [55, 40]], feet: [[0, G], [14, G]] },
    { hip: [0, 2], arms: sym(15, 8), feet: symF(7) },
    M(0),
    { hip: [0, 2], arms: sym(15, 8), feet: symF(7) },
  ] },
  'shadow-boxing': { reps: 2, view: 'side', period: 1.2, base: { hip: [0, 2], torso: 178, feet: [[-7, G], [7, G]] }, frames: [
    { arms: [[25, 165], [30, 160]] },
    { hip: [1, 1], arms: [[25, 165], [92, 90]] },
    { arms: [[25, 165], [30, 160]] },
    { hip: [1, 1], torso: 175, arms: [[92, 90], [30, 160]] },
  ] },
  'arm-jacks': { view: 'front', period: 1, frames: [
    { arms: sym(14, 8), feet: symF(6) },
    { arms: sym(155, 168), feet: symF(6) },
  ] },
  'fast-feet': { reps: 2, view: 'front', period: 0.36, base: { hip: [0, 9], arms: sym(30, -15) }, frames: [
    { feet: [[-10, 41], [10, G]] },
    { feet: [[-10, G], [10, 41]] },
  ] },

  // Legs
  squats: { view: 'side', period: 2.4, frames: [STAND_ARMS, SQUAT] },
  'jump-squats': { view: 'side', period: 1.6, frames: [
    { ...SQUAT, arms: [[-35, -25], [-30, -20]] },
    { hip: [0, -8], arms: [[172, 178], [168, 175]], feet: [[-1, 38], [1, 38]] },
    STAND_ARMS,
  ] },
  'squat-calf-raise': { view: 'side', period: 3, frames: [
    STAND_ARMS,
    SQUAT,
    STAND_ARMS,
    { hip: [0, -6], arms: [[172, 176], [168, 174]], feet: [[-1, 39], [1, 39]] },
  ] },
  'squat-pulses': { view: 'side', period: 0.9, frames: [
    SQUAT,
    { ...SQUAT, hip: [-11, 15], torso: 150 },
  ] },
  'wall-sit': { view: 'side', period: 3.2, wall: -20.5, frames: [
    { hip: [-16, 23], arms: [[85, 88], [90, 92]], feet: [[5, G], [7, G]] },
    { hip: [-16, 23.6], arms: [[83, 86], [88, 90]], feet: [[5, G], [7, G]] },
  ] },
  'reverse-lunges': { reps: 2, view: 'side', period: 2.6, frames: [
    STAND_ARMS,
    { hip: [-2, 16], arms: [[10, 20], [-5, 10]], feet: [[7, G], [-26, G]] },
    STAND_ARMS,
    M(1),
  ] },
  'side-lunges': { reps: 2, view: 'front', period: 2.6, base: { arms: CLASPED_FRONT }, frames: [
    { feet: symF(9) },
    { hip: [11, 15], torso: 176, feet: [[-16, G], [22, G]] },
    { feet: symF(9) },
    M(1),
  ] },
  'curtsy-lunges': { reps: 2, view: 'front', period: 2.8, base: { arms: CLASPED_FRONT }, frames: [
    { feet: symF(7) },
    { hip: [-4, 12], feet: [[-6, G], [-18, 42]] },
    { feet: symF(7) },
    M(1),
  ] },
  'calf-raises': { view: 'side', period: 1.8, frames: [
    STAND_ARMS,
    { ...STAND_ARMS, hip: [0, -6], feet: [[-1, 39], [1, 39]] },
  ] },
  'good-mornings': { view: 'side', period: 2.8, rel: true, base: { arms: HANDS_BEHIND_HEAD_SIDE }, frames: [
    { feet: [[-1, G], [1, G]] },
    { hip: [-7, 2], torso: 98, head: 105, feet: [[-1, G], [1, G]] },
  ] },
  'side-leg-raise': { view: 'front', period: 1.8, base: { arms: HANDS_ON_HIPS_FRONT }, frames: [
    { feet: symF(6) },
    { hip: [-3, 0], torso: 186, feet: [[-7, G], [31, 32]] },
  ] },
  'glute-kickbacks': { view: 'side', period: 1.8, base: { arms: [[-30, 45], [-30, 45]] }, frames: [
    { feet: [[-1, G], [1, G]] },
    { torso: 170, feet: [[0, G], [-27, 31]] },
  ] },

  // Core
  'knee-to-elbow': { reps: 2, view: 'side', period: 1.8, frames: [
    { arms: HANDS_BEHIND_HEAD_SIDE, feet: [[-1, G], [1, G]] },
    { hip: [0, 0], torso: 145, head: 150, arms: [[125, -130], [60, -153]], feet: [[0, G], [11, 7]] },
    { arms: HANDS_BEHIND_HEAD_SIDE, feet: [[-1, G], [1, G]] },
    M(1),
  ] },
  'side-crunch': { view: 'front', period: 1.8, base: { arms: HANDS_BEHIND_HEAD_FRONT }, frames: [
    { feet: symF(7) },
    { hip: [-2, 0], torso: 162, arms: [[-125, 120], [75, -150]], feet: [[-8, G], [24, 22]] },
  ] },
  'torso-twists': { reps: 2, view: 'front', period: 1.6, base: { feet: symF(9) }, frames: [
    { arms: [[95, 95], [60, 110]] },
    M(0),
  ] },
  'wood-chops': { view: 'front', period: 1.8, base: { feet: symF(10) }, frames: [
    { torso: 172, arms: [[135, 150], [155, 165]] },
    { hip: [0, 7], torso: 194, arms: [[-30, -20], [-45, -35]] },
  ] },
  'standing-side-bend': { reps: 2, view: 'front', period: 2.8, frames: [
    { torso: 198, arms: [[-8, -4], [200, 210]] },
    { arms: sym(10, 4) },
    M(0),
    { arms: sym(10, 4) },
  ] },
  'standing-bird-dog': { view: 'side', period: 2.4, frames: [
    { hip: [-2, 0], torso: 115, head: 110, arms: [[20, 15], [118, 115]], feet: [[-31, 27], [0, G]] },
    { hip: [0, 0], torso: 150, head: 150, arms: [[20, 15], [40, 170]], feet: [[12, 11], [0, G]] },
  ] },
  'core-brace': { view: 'side', period: 3, frames: [
    { arms: [[90, 90], [88, 88]], feet: [[-4, G], [4, G]] },
    { hip: [0, 0.8], arms: [[91, 91], [89, 89]], feet: [[-4, G], [4, G]] },
  ] },

  // Upper body
  'wall-push-ups': { view: 'side', period: 2.2, wall: 44.5, base: { hands: [[42, -22.5], [42, -22.5]], feet: [[-14, G], [-12, G]] }, frames: [
    { hip: [2, 3], torso: 160 },
    { hip: [5, 5], torso: 154 },
  ] },
  'wall-push-up-rotation': { view: 'side', period: 3.4, wall: 44.5, base: { feet: [[-14, G], [-12, G]] }, frames: [
    { hip: [2, 3], torso: 160, hands: [[42, -22.5], [42, -22.5]] },
    { hip: [5, 5], torso: 154, hands: [[42, -22.5], [42, -22.5]] },
    { hip: [2, 3], torso: 160, hands: [[42, -22.5], [42, -22.5]] },
    { hip: [2, 3], torso: 158, hands: [[42, -22.5], null], arms: [[0, 0], [172, 178]] },
  ] },
  'arm-circles': { view: 'front', period: 0.7, ease: 'linear', base: { feet: symF(8) }, frames: [
    { arms: sym(82, 82) },
    { arms: sym(90, 96) },
    { arms: sym(98, 98) },
    { arms: sym(90, 84) },
  ] },
  'overhead-punches': { reps: 2, view: 'front', period: 0.9, base: { hip: [0, 1], feet: symF(9) }, frames: [
    { arms: [[-32, -172], [176, 178]] },
    { arms: [[-176, -178], [32, 172]] },
  ] },
  'triceps-pulses': { view: 'side', period: 0.6, base: { hip: [-3, 1], torso: 162, feet: [[-1, G], [1, G]] }, frames: [
    { arms: [[-48, -50], [-52, -54]] },
    { arms: [[-62, -64], [-66, -68]] },
  ] },
  'arm-raises': { reps: 2, view: 'side', period: 1.1, frames: [
    { arms: [[0, 3], [90, 90]] },
    { arms: [[90, 90], [0, 3]] },
  ] },
  'shoulder-press': { view: 'front', period: 1.4, frames: [
    { arms: sym(55, 175) },
    { arms: sym(162, 174) },
  ] },

  // Stretches
  'quad-stretch': { view: 'side', period: 4, elbows: [[0, 1], [-1, 0]], base: { arms: [[85, 88], [0, 0]] }, frames: [
    { hip: [0, 3], hands: [null, [-8, 4]], feet: [[0, G], [-9, 8]] },
    { hip: [0, 3.5], hands: [null, [-8.5, 2.5]], feet: [[0, G], [-9.5, 6.5]] },
  ] },
  'hamstring-stretch': { view: 'side', period: 4, toes: [null, 'up'], base: { feet: [[-6, G], [19, 43]] }, frames: [
    { hip: [-7, 7], torso: 128, head: 120, arms: [[40, 40], [44, 44]] },
    { hip: [-8, 8], torso: 120, head: 112, arms: [[36, 36], [40, 40]] },
  ] },
  'calf-stretch': { view: 'side', period: 4, frames: [
    { hip: [0, 6], torso: 160, arms: [[28, 18], [32, 22]], feet: [[-22, G], [12, G]] },
    { hip: [1.5, 7], torso: 157, arms: [[26, 16], [30, 20]], feet: [[-22, G], [12, G]] },
  ] },
  'side-stretch': { view: 'front', period: 4, frames: [
    { torso: 196, arms: [[-40, 41], [205, 214]] },
    { torso: 202, arms: [[-40, 41], [210, 220]] },
  ] },
  'chest-opener': { view: 'side', period: 4, frames: [
    { torso: 182, head: 186, arms: [[-28, -35], [-32, -38]] },
    { torso: 184, head: 192, arms: [[-48, -55], [-52, -58]] },
  ] },
  'shoulder-stretch': { view: 'front', period: 4, frames: [
    { arms: [[0, 0], [-84, -86]], hands: [[-9, -23], null] },
    { arms: [[0, 0], [-88, -90]], hands: [[-10, -24.5], null] },
  ] },
  'shoulder-rolls': { view: 'front', period: 2.4, base: { arms: sym(8, 3) }, frames: [
    { sh: [0, 0] },
    { sh: [0, -6], arms: sym(5, 1) },
    { sh: [0, -2], arms: sym(10, 5) },
  ] },
  'neck-release': { view: 'front', period: 4.5, frames: [
    { head: 147 },
    { head: 140 },
  ] },
  'forward-fold': { view: 'side', period: 4.5, elbows: [[1, 0], [1, 0]], base: { feet: [[-1, G], [1, G]] }, frames: [
    { hip: [-9, 2], torso: 62, head: 50, hands: [[16, 38], [18, 39]] },
    { hip: [-10, 3], torso: 54, head: 42, hands: [[14, 41], [16, 42]] },
  ] },
  'deep-breathing': { view: 'front', period: 9, frames: [
    { arms: sym(14, 8) },
    { arms: sym(160, 172) },
  ] },

  // Floor and chair moves (Original 7)
  'push-ups': { view: 'side', period: 2, floor: true, elbows: [[-1, -0.5], [-1, -0.5]], frames: [
    { hip: [-8.4, 25.6], torso: 115.5, hands: [[17, 44.5], [17, 44.5]], feet: [[-52, 44.5], [-52, 44.5]] },
    { hip: [-5.2, 36.9], torso: 98.4, hands: [[17, 44.5], [17, 44.5]], feet: [[-52, 43.9], [-52, 43.9]] },
  ] },
  'push-up-rotation': { view: 'side', period: 3.6, floor: true, elbows: [[-1, -0.5], [-1, -0.5]], frames: [
    { hip: [-8.4, 25.6], torso: 115.5, hands: [[17, 44.5], [17, 44.5]], feet: [[-52, 44.5], [-52, 44.5]] },
    { hip: [-5.2, 36.9], torso: 98.4, hands: [[17, 44.5], [17, 44.5]], feet: [[-52, 43.9], [-52, 43.9]] },
    { hip: [-8.4, 25.6], torso: 115.5, hands: [[17, 44.5], [17, 44.5]], feet: [[-52, 44.5], [-52, 44.5]] },
    { hip: [-8.4, 26], torso: 116.5, hands: [[17, 44.5], null], arms: [[0, 0], [176, 180]], feet: [[-52, 44.5], [-52, 44.5]] },
  ] },
  crunches: { view: 'side', period: 2, floor: true, knees: [[0, -1], [0, -1]], base: { feet: [[15, G], [17, G]] }, frames: [
    { hip: [-2, 41.3], torso: -90, arms: [[-140, -30], [-140, -30]] },
    { hip: [-2, 41.3], torso: -125, arms: [[-175, -65], [-175, -65]] },
  ] },
  plank: { view: 'side', period: 3, floor: true, base: { hands: [[29, 44], [29, 44]], feet: [[-58, 44], [-58, 44]] }, frames: [
    { hip: [-11.9, 34.4], torso: 101.7 },
    { hip: [-11.9, 33.6], torso: 102.4 },
  ] },
  'side-plank': { view: 'side', period: 3, floor: true, base: { feet: [[-58, 44], [-58, 44]] }, frames: [
    { hip: [-11.9, 33.4], torso: 103, hands: [[29, 44], null], arms: [[0, 0], [176, 180]] },
    { hip: [-11.9, 31.8], torso: 104.5, hands: [[29, 44], null], arms: [[0, 0], [178, 182]] },
  ] },
  'step-ups': { view: 'side', period: 3, chair: { x1: 10, x2: 32, seat: 30, back: 'right' }, frames: [
    { hip: [-6, 0], feet: [[-7, G], [-5, G]], arms: [[0, 5], [0, 5]] },
    { hip: [2, 1], torso: 172, feet: [[-5, G], [16, 30]], arms: [[-20, 40], [30, 100]] },
    { hip: [17, -15], feet: [[15, 30], [18, 30]], arms: [[0, 5], [0, 5]] },
    { hip: [2, 1], torso: 172, feet: [[-5, G], [16, 30]], arms: [[30, 100], [-20, 40]] },
  ] },
  'triceps-dips': { view: 'side', period: 2.2, elbows: [[-1, 0], [-1, 0]], chair: { x1: -34, x2: -10, seat: 30, back: 'left' }, base: { hands: [[-11, 29], [-11, 29]], feet: [[20, G], [22, G]] }, frames: [
    { hip: [-9, 26] },
    { hip: [-9, 37] },
  ] },
  lunges: { reps: 2, view: 'side', period: 2.8, frames: [
    STAND_ARMS,
    { hip: [6, 15], arms: [[0, 5], [0, 5]], feet: [[-12, G], [24, G]] },
    STAND_ARMS,
    M(1),
  ] },
};

const FALLBACK = { view: 'side', period: 3, frames: [
  { arms: [[2, 6], [-2, 4]] },
  { hip: [0, 0.6], arms: [[3, 7], [-1, 5]] },
] };

// ---------- building and solving poses ----------

function shoulders(view, p) {
  const t = dir(p.torso);
  const perp = [-t[1], t[0]];
  const c = add(add(p.hip, mul(t, LEN.torso - 3)), p.sh);
  const w = view === 'front' ? 7 : 0;
  return [add(c, mul(perp, -w)), add(c, mul(perp, w))];
}

function bends(def) {
  const front = def.view === 'front';
  return {
    knees: def.knees || (front ? [[-1, 0], [1, 0]] : [[1, 0], [1, 0]]),
    elbows: def.elbows || (front ? [[-1, 0], [1, 0]] : [[0, 1], [0, 1]]),
  };
}

/** Fill in shoulder/elbow angles for arms that are driven by hand targets. */
function fillArmAngles(def, p) {
  const sh = shoulders(def.view, p);
  const { elbows } = bends(def);
  p.arms = p.arms.map((arm, i) => {
    if (!arm.target) return arm;
    const [elbow, hand] = ik(sh[i], arm.target, LEN.upper, LEN.fore, elbows[i]);
    return { target: arm.target, u: angOf(elbow[0] - sh[i][0], elbow[1] - sh[i][1]), f: angOf(hand[0] - elbow[0], hand[1] - elbow[1]) };
  });
  return p;
}

function resolveFrame(def, spec) {
  const base = { ...(def.view === 'front' ? FRONT_BASE : SIDE_BASE), ...(def.base || {}) };
  const s = { ...base, ...spec };
  const torso = s.torso;
  const head = spec.head ?? def.base?.head ?? torso;
  const offset = def.rel ? torso - 180 : 0;
  const hands = spec.hands !== undefined ? spec.hands : base.hands;
  const arms = [0, 1].map((i) => {
    const target = hands?.[i];
    const [u, f] = s.arms[i];
    return target ? { target: [...target] } : { target: null, u: u + offset, f: f + offset };
  });
  return fillArmAngles(def, { hip: [...s.hip], torso, head, sh: [...s.sh], feet: s.feet.map((f) => [...f]), arms });
}

function mirrorFrame(def, p) {
  if (def.view === 'side') {
    return fillArmAngles(def, { ...p, arms: [p.arms[1], p.arms[0]], feet: [p.feet[1], p.feet[0]] });
  }
  const flipArm = (a) => (a.target ? { target: [-a.target[0], a.target[1]] } : { target: null, u: -a.u, f: -a.f });
  return fillArmAngles(def, {
    hip: [-p.hip[0], p.hip[1]],
    torso: -p.torso,
    head: -p.head,
    sh: [-p.sh[0], p.sh[1]],
    arms: [flipArm(p.arms[1]), flipArm(p.arms[0])],
    feet: [[-p.feet[1][0], p.feet[1][1]], [-p.feet[0][0], p.feet[0][1]]],
  });
}

function build(def) {
  const frames = [];
  for (const spec of def.frames) {
    frames.push(spec.mirrorOf != null ? mirrorFrame(def, frames[spec.mirrorOf]) : resolveFrame(def, spec));
  }
  return { ...def, ...bends(def), frames };
}

export const MOVES = Object.freeze(Object.fromEntries(Object.entries(DEFS).map(([id, def]) => [id, build(def)])));
const FALLBACK_MOVE = build(FALLBACK);

export function getMove(id) {
  return MOVES[id] || FALLBACK_MOVE;
}

function blend(a, b, f) {
  return {
    hip: lerp2(a.hip, b.hip, f),
    torso: lerpAng(a.torso, b.torso, f),
    head: lerpAng(a.head, b.head, f),
    sh: lerp2(a.sh, b.sh, f),
    feet: [lerp2(a.feet[0], b.feet[0], f), lerp2(a.feet[1], b.feet[1], f)],
    arms: [0, 1].map((i) => {
      const x = a.arms[i];
      const y = b.arms[i];
      if (x.target && y.target) return { target: lerp2(x.target, y.target, f) };
      return { target: null, u: lerpAng(x.u, y.u, f), f: lerpAng(x.f, y.f, f) };
    }),
  };
}

/** Pose at a point in the loop (phase 0..1). */
export function poseAt(move, phase) {
  const n = move.frames.length;
  const x = ((((phase % 1) + 1) % 1) * n);
  const i = Math.floor(x) % n;
  let f = x - Math.floor(x);
  if (move.ease !== 'linear') f = (1 - Math.cos(Math.PI * f)) / 2;
  return blend(move.frames[i], move.frames[(i + 1) % n], f);
}

/** Joint positions for a pose. */
export function skeleton(move, p) {
  const front = move.view === 'front';
  const t = dir(p.torso);
  const neck = add(p.hip, mul(t, LEN.torso));
  const head = add(neck, mul(dir(p.head), LEN.neck + LEN.head));
  const sh = shoulders(move.view, p);
  const hw = front ? 4 : 0;
  const hips = [add(p.hip, [-hw, 0]), add(p.hip, [hw, 0])];

  const arms = [0, 1].map((i) => {
    const a = p.arms[i];
    if (a.target) {
      const [elbow, hand] = ik(sh[i], a.target, LEN.upper, LEN.fore, move.elbows[i]);
      return [sh[i], elbow, hand];
    }
    const elbow = add(sh[i], mul(dir(a.u), LEN.upper));
    return [sh[i], elbow, add(elbow, mul(dir(a.f), LEN.fore))];
  });

  const legs = [0, 1].map((i) => {
    const [knee, ankle] = ik(hips[i], p.feet[i], LEN.thigh, LEN.shin, move.knees[i]);
    let toe;
    if (move.toes?.[i] === 'up') toe = add(ankle, [3.5, -4.5]);
    else if (front) toe = add(ankle, [i === 0 ? -3.5 : 3.5, 0]);
    else if (ankle[1] >= GROUND - 7) toe = [ankle[0] + 5.5, GROUND];
    else {
      const sx = (ankle[0] - knee[0]) / LEN.shin;
      const sy = (ankle[1] - knee[1]) / LEN.shin;
      toe = add(ankle, [5.5 * sy, -5.5 * sx]);
    }
    return [hips[i], knee, ankle, toe];
  });

  return { hip: p.hip, hips, neck, head, shoulders: sh, arms, legs };
}

export function skeletonAt(id, phase) {
  const move = getMove(id);
  return skeleton(move, poseAt(move, phase));
}

// ---------- rendering ----------

const NS = 'http://www.w3.org/2000/svg';
const pts = (list) => list.map((q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).join(' ');
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const active = new Set();
let raf = 0;
let last = 0;

function tick(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  for (const fig of active) {
    if (!fig.svg.isConnected) {
      if (++fig.detached > 3) active.delete(fig);
      continue;
    }
    fig.detached = 0;
    if (fig.playing && !reducedMotion?.matches) {
      fig.t += dt;
      fig.dirty = true;
    }
    if (fig.dirty) fig.draw();
  }
  if (active.size) raf = requestAnimationFrame(tick);
  else {
    raf = 0;
    last = 0;
  }
}

function ensureLoop() {
  if (!raf && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick);
}

/**
 * Put an animated figure for `id` inside `container` (its contents are replaced).
 * Returns a small controller: set(id), play(), pause().
 */
export function attachFigure(container, id, { playing = true } = {}) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = `
    <line class="fig-wall" y1="${VIEWBOX.y + 4}" y2="${GROUND + 3.5}"/>
    <path class="fig-prop"/>
    <line class="fig-ground" x1="-54" x2="54" y1="${GROUND + 3.5}" y2="${GROUND + 3.5}"/>
    <g class="fig-far"><polyline class="fig-limb"/><polyline class="fig-limb"/></g>
    <path class="fig-torso"/>
    <polyline class="fig-limb"/>
    <circle class="fig-head" r="${LEN.head}"/>
    <polyline class="fig-limb"/>`;
  const [wall, prop, , far, torso, nearLeg, head, nearArm] = svg.children;
  const [farLeg, farArm] = far.children;
  container.replaceChildren(svg);

  const fig = {
    svg,
    t: 0,
    playing,
    dirty: true,
    detached: 0,
    move: null,
    set(newId) {
      if (newId === this.id && this.move) return;
      this.id = newId;
      this.move = getMove(newId);
      this.t = 0;
      this.period = null;
      this.dirty = true;
      svg.setAttribute('class', `fig fig-${this.move.view}`);
      const c = this.move.chair;
      if (c) {
        const foot = GROUND + 3.5;
        const xb = c.back === 'left' ? c.x1 : c.x2;
        prop.setAttribute('d', `M${c.x1} ${c.seat}L${c.x2} ${c.seat}M${c.x1 + 1.5} ${c.seat}L${c.x1 + 1.5} ${foot}M${c.x2 - 1.5} ${c.seat}L${c.x2 - 1.5} ${foot}M${xb} ${c.seat}L${xb} ${c.seat - 17}`);
        prop.style.display = '';
      } else prop.style.display = 'none';
      if (this.move.wall != null) {
        wall.setAttribute('x1', this.move.wall);
        wall.setAttribute('x2', this.move.wall);
        wall.style.display = '';
      } else wall.style.display = 'none';
      ensureLoop();
    },
    play() {
      this.playing = true;
      ensureLoop();
    },
    pause() {
      this.playing = false;
    },
    /** Lock the animation to a rep count: one rep every `tempo` seconds. */
    syncReps(elapsed, tempo) {
      this.period = tempo * (this.move.reps || 1);
      this.t = elapsed;
      this.dirty = true;
    },
    draw() {
      this.dirty = false;
      const m = this.move;
      const phase = reducedMotion?.matches ? 1 / m.frames.length : this.t / (this.period || m.period);
      const s = skeleton(m, poseAt(m, phase));
      farLeg.setAttribute('points', pts(s.legs[0]));
      farArm.setAttribute('points', pts(s.arms[0]));
      nearLeg.setAttribute('points', pts(s.legs[1]));
      nearArm.setAttribute('points', pts(s.arms[1]));
      const P = (q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`;
      torso.setAttribute('d', m.view === 'front'
        ? `M${P(s.hips[0])}L${P(s.hips[1])}M${P(s.hip)}L${P(s.neck)}M${P(s.shoulders[0])}L${P(s.shoulders[1])}`
        : `M${P(s.hip)}L${P(s.neck)}`);
      head.setAttribute('cx', s.head[0].toFixed(2));
      head.setAttribute('cy', s.head[1].toFixed(2));
    },
  };
  fig.set(id);
  fig.draw();
  active.add(fig);
  ensureLoop();
  return fig;
}

/** Attach figures to every `[data-fig]` placeholder inside `root`. */
export function hydrateFigures(root) {
  root.querySelectorAll('[data-fig]').forEach((el) => {
    if (!el.firstElementChild) attachFigure(el, el.dataset.fig);
  });
}
