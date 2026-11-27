// Built-in routines. All moves are done standing.
//
// Routine shape:
//   id, name, blurb
//   work       default seconds per move
//   rest       seconds between moves (0 = straight into the next move)
//   rounds     times to loop the circuit (0 = endless, loops until you stop)
//   roundRest  seconds between rounds (0 = straight back into round 1)
//   items      [{ id, work? }] where work overrides the default for that move

const m = (...ids) => ids.map((id) => (typeof id === 'string' ? { id } : id));

export const PRESETS = [
  {
    id: 'standing-7',
    name: 'Standing 7',
    blurb: 'The classic 12-move, 7-minute circuit, remixed so nothing touches the floor.',
    work: 30, rest: 5, rounds: 1, roundRest: 0,
    items: m(
      'jumping-jacks', 'wall-sit', 'wall-push-ups', 'knee-to-elbow',
      'march', 'squats', 'triceps-pulses', 'core-brace',
      'high-knees', 'reverse-lunges', 'wall-push-up-rotation', 'side-crunch',
    ),
  },
  {
    id: 'quiet-7',
    name: 'Quiet 7',
    blurb: 'No jumping and no noise. Good for apartments, early mornings and sore knees.',
    work: 30, rest: 5, rounds: 1, roundRest: 0,
    items: m(
      'step-jacks', 'squats', 'wall-push-ups', 'knee-to-elbow',
      'march', 'reverse-lunges', 'triceps-pulses', 'torso-twists',
      'skater-steps', 'side-lunges', 'arm-circles', 'standing-side-bend',
    ),
  },
  {
    id: 'no-dump',
    name: 'Nitric Oxide Dump',
    blurb: 'The quick four-move routine popularised by Dr. Zach Bush. Aim for about 10 fast reps per move, three rounds. Repeat a few times a day.',
    work: 15, rest: 0, rounds: 3, roundRest: 5,
    items: m('squats', 'arm-raises', 'arm-jacks', 'shoulder-press'),
  },
  {
    id: 'ladder-7',
    name: 'Ladder 7',
    blurb: 'Intervals climb from 20 to 40 seconds and back down. Two rounds.',
    work: 30, rest: 5, rounds: 2, roundRest: 20,
    items: m(
      { id: 'jumping-jacks', work: 20 },
      { id: 'squats', work: 30 },
      { id: 'high-knees', work: 40 },
      { id: 'reverse-lunges', work: 40 },
      { id: 'shadow-boxing', work: 30 },
      { id: 'torso-twists', work: 20 },
    ),
  },
  {
    id: 'no-stop-10',
    name: 'No-Stop 10',
    blurb: 'Five moves, 40 seconds each, no rests. Loop three times straight through.',
    work: 40, rest: 0, rounds: 3, roundRest: 0,
    items: m('march', 'squats', 'shadow-boxing', 'reverse-lunges', 'torso-twists'),
  },
  {
    id: 'tabata-4',
    name: 'Tabata 4',
    blurb: '20 seconds all-out, 10 seconds off, eight times. Short and brutal.',
    work: 20, rest: 10, rounds: 2, roundRest: 10,
    items: m('high-knees', 'jump-squats', 'skaters', 'shadow-boxing'),
  },
  {
    id: 'endless',
    name: 'Endless Loop',
    blurb: 'A balanced six-move circuit that keeps looping until you stop it.',
    work: 40, rest: 10, rounds: 0, roundRest: 20,
    items: m('step-jacks', 'squats', 'knee-to-elbow', 'wall-push-ups', 'side-lunges', 'shadow-boxing'),
  },
  {
    id: 'warm-up-3',
    name: 'Warm-Up 3',
    blurb: 'Three easy minutes to loosen up before a harder circuit.',
    work: 30, rest: 0, rounds: 1, roundRest: 0,
    items: m('arm-circles', 'march', 'torso-twists', 'good-mornings', 'side-lunges', 'shoulder-rolls'),
  },
  {
    id: 'desk-break',
    name: 'Desk Break',
    blurb: 'A gentle three-minute reset for when you have been sitting too long.',
    work: 25, rest: 0, rounds: 1, roundRest: 0,
    items: m('shoulder-rolls', 'march', 'torso-twists', 'calf-raises', 'chest-opener', 'side-stretch', 'neck-release'),
  },
  {
    id: 'cool-down-5',
    name: 'Cool-Down 5',
    blurb: 'Standing stretches to finish. One-sided stretches switch sides halfway.',
    work: 30, rest: 0, rounds: 1, roundRest: 0,
    items: m(
      { id: 'quad-stretch', work: 40 },
      { id: 'hamstring-stretch', work: 40 },
      { id: 'calf-stretch', work: 40 },
      { id: 'side-stretch', work: 40 },
      { id: 'shoulder-stretch', work: 40 },
      'chest-opener',
      'forward-fold',
      { id: 'deep-breathing', work: 40 },
    ),
  },
].map((r) => Object.freeze({ ...r, builtIn: true }));

export const COOL_DOWN_ID = 'cool-down-5';
