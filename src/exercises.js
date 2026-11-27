// Exercise library. Every move is done standing. Nothing goes on the floor.
//
// Fields:
//   id        stable key used by routines and history
//   name      display + spoken name
//   cat       cardio | legs | core | upper | stretch
//   impact    "high" (jumping) or "low" (one foot always on the ground)
//   sides     true when the move is done one side at a time; the player
//             calls "switch sides" halfway through the interval
//   easier    id of the low-impact swap used by Low-impact mode
//   cue       one-line form tip shown on screen

export const CATEGORIES = {
  cardio: { label: 'Cardio' },
  legs: { label: 'Legs' },
  core: { label: 'Core' },
  upper: { label: 'Upper body' },
  stretch: { label: 'Stretch' },
};

const list = [
  // Cardio
  { id: 'jumping-jacks', name: 'Jumping Jacks', cat: 'cardio', impact: 'high', easier: 'step-jacks',
    cue: 'Jump feet wide as arms sweep overhead, then back together.' },
  { id: 'step-jacks', name: 'Step Jacks', cat: 'cardio', impact: 'low',
    cue: 'Step one foot out as arms go up. Alternate sides, keep a quick rhythm.' },
  { id: 'high-knees', name: 'High Knees', cat: 'cardio', impact: 'high', easier: 'march',
    cue: 'Run on the spot, driving knees to hip height. Stay on the balls of your feet.' },
  { id: 'march', name: 'High-Knee March', cat: 'cardio', impact: 'low',
    cue: 'March with knees lifted high and arms pumping. Stand tall.' },
  { id: 'butt-kicks', name: 'Butt Kicks', cat: 'cardio', impact: 'high', easier: 'hamstring-curls',
    cue: 'Jog on the spot, flicking heels up towards your glutes.' },
  { id: 'hamstring-curls', name: 'Standing Hamstring Curls', cat: 'cardio', impact: 'low',
    cue: 'Step side to side, curling the trailing heel up behind you.' },
  { id: 'skaters', name: 'Skater Hops', cat: 'cardio', impact: 'high', easier: 'skater-steps',
    cue: 'Leap sideways onto one foot, sweep the other leg behind. Land softly.' },
  { id: 'skater-steps', name: 'Skater Steps', cat: 'cardio', impact: 'low',
    cue: 'Step wide to the side and tap the other foot behind you. Alternate.' },
  { id: 'shadow-boxing', name: 'Shadow Boxing', cat: 'cardio', impact: 'low',
    cue: 'Light on your feet, fast straight punches. Rotate through the torso.' },
  { id: 'arm-jacks', name: 'Non-Jumping Jacks', cat: 'cardio', impact: 'low',
    cue: 'Feet stay planted. Sweep both arms out and overhead like a jumping jack, then back down. Fast.' },
  { id: 'fast-feet', name: 'Fast Feet', cat: 'cardio', impact: 'high', easier: 'march',
    cue: 'Quarter-squat stance, feet patter as fast as you can.' },

  // Legs
  { id: 'squats', name: 'Bodyweight Squats', cat: 'legs', impact: 'low',
    cue: 'Feet shoulder-width, sit hips back and down, chest up, drive through heels.' },
  { id: 'jump-squats', name: 'Jump Squats', cat: 'legs', impact: 'high', easier: 'squat-calf-raise',
    cue: 'Squat down, explode up, land softly back into the squat.' },
  { id: 'squat-calf-raise', name: 'Squat to Calf Raise', cat: 'legs', impact: 'low',
    cue: 'Squat, stand up and rise onto your toes at the top.' },
  { id: 'squat-pulses', name: 'Squat Pulses', cat: 'legs', impact: 'low',
    cue: 'Hold a low squat and pulse a few centimetres up and down.' },
  { id: 'wall-sit', name: 'Wall Sit', cat: 'legs', impact: 'low',
    cue: 'Back flat against a wall, knees at 90°. Hold and breathe.' },
  { id: 'reverse-lunges', name: 'Reverse Lunges', cat: 'legs', impact: 'low',
    cue: 'Step back and lower the back knee towards the floor. Alternate legs.' },
  { id: 'side-lunges', name: 'Side Lunges', cat: 'legs', impact: 'low',
    cue: 'Step wide, sit into one hip with the other leg straight. Alternate.' },
  { id: 'curtsy-lunges', name: 'Curtsy Lunges', cat: 'legs', impact: 'low',
    cue: 'Step one leg diagonally behind the other and lower. Alternate.' },
  { id: 'calf-raises', name: 'Calf Raises', cat: 'legs', impact: 'low',
    cue: 'Rise up onto your toes, pause, lower slowly.' },
  { id: 'good-mornings', name: 'Good Mornings', cat: 'legs', impact: 'low',
    cue: 'Hands behind head, soft knees, hinge forward at the hips with a flat back.' },
  { id: 'side-leg-raise', name: 'Standing Side Leg Raise', cat: 'legs', impact: 'low', sides: true,
    cue: 'Stand tall and lift one leg out to the side without leaning.' },
  { id: 'glute-kickbacks', name: 'Standing Glute Kickbacks', cat: 'legs', impact: 'low', sides: true,
    cue: 'Hands on hips, squeeze and press one leg straight back.' },

  // Core
  { id: 'knee-to-elbow', name: 'Knee-to-Elbow Crunch', cat: 'core', impact: 'low',
    cue: 'Hands behind head, bring knee up to the opposite elbow. Alternate.' },
  { id: 'side-crunch', name: 'Standing Side Crunch', cat: 'core', impact: 'low', sides: true,
    cue: 'Lift knee out to the side and crunch the same elbow down to meet it.' },
  { id: 'torso-twists', name: 'Torso Twists', cat: 'core', impact: 'low',
    cue: 'Arms up at chest height, rotate side to side from the waist, hips still.' },
  { id: 'wood-chops', name: 'Wood Chops', cat: 'core', impact: 'low', sides: true,
    cue: 'Clasp hands, sweep from high on one side down across to the opposite knee.' },
  { id: 'standing-side-bend', name: 'Standing Side Bends', cat: 'core', impact: 'low',
    cue: 'One arm overhead, bend sideways from the waist. Alternate sides.' },
  { id: 'standing-bird-dog', name: 'Standing Bird Dog', cat: 'core', impact: 'low', sides: true,
    cue: 'Reach one arm forward and the opposite leg back, then crunch them together.' },
  { id: 'core-brace', name: 'Standing Core Brace', cat: 'core', impact: 'low',
    cue: 'Arms straight out in front, brace your abs hard, slow breaths. Hold.' },

  // Upper body
  { id: 'wall-push-ups', name: 'Wall Push-Ups', cat: 'upper', impact: 'low',
    cue: 'Hands on the wall at shoulder height, lower your chest in, push away.' },
  { id: 'wall-push-up-rotation', name: 'Wall Push-Up + Rotation', cat: 'upper', impact: 'low',
    cue: 'Wall push-up, then turn and reach one arm to the ceiling. Alternate.' },
  { id: 'arm-circles', name: 'Arm Circles', cat: 'upper', impact: 'low',
    cue: 'Arms straight out to the sides, small fast circles. Switch direction halfway.' },
  { id: 'overhead-punches', name: 'Overhead Punches', cat: 'upper', impact: 'low',
    cue: 'Punch straight up towards the ceiling, alternating arms, core tight.' },
  { id: 'arm-raises', name: 'Alternating Arm Raises', cat: 'upper', impact: 'low',
    cue: 'Swing one straight arm up to shoulder height, then the other. Quick and controlled.' },
  { id: 'shoulder-press', name: 'Overhead Press', cat: 'upper', impact: 'low',
    cue: 'Fists by your shoulders, press both arms straight up overhead, then back down.' },
  { id: 'triceps-pulses', name: 'Triceps Pulses', cat: 'upper', impact: 'low',
    cue: 'Hinge slightly, arms straight back, palms up, pulse them up and back.' },

  // Stretch / cool-down
  { id: 'quad-stretch', name: 'Quad Stretch', cat: 'stretch', impact: 'low', sides: true,
    cue: 'Hold one ankle behind you, knees together, hips pushed forward.' },
  { id: 'hamstring-stretch', name: 'Standing Hamstring Stretch', cat: 'stretch', impact: 'low', sides: true,
    cue: 'Heel forward, toes up, hinge over the straight leg.' },
  { id: 'calf-stretch', name: 'Calf Stretch', cat: 'stretch', impact: 'low', sides: true,
    cue: 'Step one foot back, heel down, lean into the front knee.' },
  { id: 'side-stretch', name: 'Overhead Side Stretch', cat: 'stretch', impact: 'low', sides: true,
    cue: 'Reach one arm overhead and lean gently to the opposite side.' },
  { id: 'chest-opener', name: 'Chest Opener', cat: 'stretch', impact: 'low',
    cue: 'Clasp hands behind your back, lift them and open your chest.' },
  { id: 'shoulder-stretch', name: 'Cross-Body Shoulder Stretch', cat: 'stretch', impact: 'low', sides: true,
    cue: 'Pull one arm across your chest with the other hand.' },
  { id: 'shoulder-rolls', name: 'Shoulder Rolls', cat: 'stretch', impact: 'low',
    cue: 'Big slow circles with your shoulders, forwards then backwards.' },
  { id: 'neck-release', name: 'Neck Release', cat: 'stretch', impact: 'low', sides: true,
    cue: 'Ear towards shoulder, let gravity do the work. No forcing.' },
  { id: 'forward-fold', name: 'Standing Forward Fold', cat: 'stretch', impact: 'low',
    cue: 'Soft knees, fold forward and let your head and arms hang.' },
  { id: 'deep-breathing', name: 'Deep Breathing', cat: 'stretch', impact: 'low',
    cue: 'Arms rise as you breathe in for 4, lower as you breathe out for 6.' },
];

export const EXERCISES = Object.freeze(Object.fromEntries(list.map((e) => [e.id, Object.freeze(e)])));
export const EXERCISE_LIST = Object.freeze(list.map((e) => EXERCISES[e.id]));

export function getExercise(id) {
  return EXERCISES[id] || { id, name: id, cat: 'cardio', impact: 'low', cue: '' };
}

/** Return the low-impact swap for an exercise id (or the id itself). */
export function lowImpactId(id) {
  const ex = EXERCISES[id];
  return ex && ex.impact === 'high' && ex.easier ? ex.easier : id;
}
