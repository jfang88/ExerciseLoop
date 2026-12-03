# Exercise Loop

### ▶ Start a workout: **[jfang88.github.io/ExerciseLoop](https://jfang88.github.io/ExerciseLoop/)**

Open the link on your phone, tablet or computer. To use it like an app, add it to your home screen: on iPhone, tap Share then **Add to Home Screen**; on Android Chrome, open the **⋮** menu and choose **Add to Home screen** or **Install app**. After the first visit it works offline.

A single-page web app for **short interval workouts**: 7-minute-style circuits that are almost all done standing, with no mat or equipment. It also includes the original floor-and-chair 7-minute circuit when you want it.

Pick a routine, press start, and a voice coach talks you through each move with countdown beeps. Loops can be any length: set your own work and rest times, run several rounds with a short break between them (or go straight back in), or let it loop until you stop.

## Features

- **Twelve built-in routines**, all standing except the Original 7:

  | Routine | Format | Time |
  | --- | --- | --- |
  | Standing 7 | The classic 12-move circuit, remixed for standing. 30s on, 5s rest | 6:55 |
  | Original 7 | The 2013 circuit as published, with push-ups, crunches, planks and chair step-ups and dips. 30s on, 10s rest | 7:50 |
  | Quiet 7 | 12 moves with no jumping (apartment friendly). 30s on, 5s rest | 6:55 |
  | Nitric Oxide Dump | Squats, arm raises, non-jumping jacks, overhead press. 10 reps each, counted out loud, 3 rounds | 2:31 |
  | Ladder 7 | 20 → 40 → 20 second intervals, 2 rounds | 7:10 |
  | No-Stop 10 | 5 moves × 40s, no rest, 3 rounds | 10:00 |
  | Tabata 4 | 20s on / 10s off × 8 | 3:50 |
  | Endless Loop | 6-move circuit that loops until you stop | ∞ |
  | Warm-Up 2, Warm-Up 3 | Quick mobility to start a session | 2–3 min |
  | Desk Break, Cool-Down 5 | Gentle mobility and standing stretches | 3–5 min |

- **Routine builder**: choose from 55 moves (cardio, legs, core, upper body, stretches). 47 are standing, plus the 8 floor and chair moves from the original circuit, which are tagged so you can spot them. Set work time, rest between moves (0 means straight into the next), rounds or "loop forever", rest between rounds, and per-move durations.
- **Rep counting**: any move can count reps instead of seconds (tap the "s" next to its time to switch). The coach says "Squats", then ticks and counts each rep out loud, shows "3/10" in the ring, keeps the stick figure in time, and moves on after the last rep. A **Rep pace** setting (slow, steady or fast) adjusts the speed.
- **Warm-up first**: if you haven't worked out for a while (2 hours by default), the warm-ups appear at the top of the home screen. Right after a workout you're still warm, so they drop to the bottom. You can change the time or turn this off in Settings.
- **Move animations**: an animated stick figure demonstrates every one of the 55 moves. It shows inside the countdown ring during a workout, previews the next move during rests, and appears as thumbnails in routine lists and the move picker. You can turn it off in Settings, and it holds a still pose if your device is set to reduce motion.
- **Workout player**: a large countdown ring, the current move with a form cue, what's next, and the total time left. It changes colour for work, rest and round breaks. Pause, skip and back controls, plus keyboard shortcuts (Space, ← →, Esc).
- **Coaching**: short spoken cues of two words at most ("Arm raises", "Rest. Squats next."), "switch sides" calls, 3-2-1 beeps, vibration on Android, and the screen stays awake during a workout. The full move name, form tip and rep target stay on screen.
- **Low-impact mode**: one switch replaces every jumping move with a quieter version.
- **History**: day streak, minutes this week, a 4-week activity grid and a session log. Ending a workout early saves the work you did.
- **Works on any screen**: phones (portrait and landscape), tablets and desktops. On a laptop or tablet the timer is sized to read from across the room.
- **Works offline** and can be installed to your home screen (PWA). Everything is stored on your device, and you can export or import a backup in Settings.

## Inspiration and sources

- **The original 7-minute workout**: Brett Klika and Chris Jordan (Johnson & Johnson Human Performance Institute), *"High-Intensity Circuit Training Using Body Weight: Maximum Results With Minimal Investment"*, ACSM's Health & Fitness Journal, 2013. Twelve exercises, about 30 seconds each with short transitions, which can be repeated for a longer session.
  - The Washington Post on the science behind the original 7-minute workout (2025): <https://www.washingtonpost.com/wellness/interactive/2025/7-minute-workout-science-original/>
  - *Original 7* runs the circuit as published: jumping jacks, wall sit, push-ups, crunches, step-ups onto a chair, squats, triceps dips on a chair, plank, high knees, lunges, push-up and rotation, and side plank, at 30 seconds each with 10 seconds between.
  - *Standing 7* follows the same 12-slot structure. The floor moves are swapped for standing ones: push-ups become wall push-ups, crunches become knee-to-elbow crunches, planks become a standing core brace, side planks become standing side crunches, and chair step-ups and dips become a high-knee march and triceps pulses.
- **The Nitric Oxide Dump**: a short routine popularised by Dr. Zach Bush. It is four quick moves (squats, alternating arm raises, non-jumping jacks and overhead presses), about 10 reps each for three rounds, repeated a few times through the day.
  - Video: <https://www.youtube.com/watch?v=PwJCJToQmps>
  - The app counts 10 reps of each move out loud at a brisk pace (Rep pace "steady"; switch it to "fast" to go harder). Watch the video for exact form and his guidance on how often to do it.

> The summaries above are paraphrased. Check the linked sources for the authors' exact instructions.

## Run it locally

No build step and no dependencies. You only need Node 20 or newer for the dev server and the tests.

```bash
npm start
```

Then open <http://localhost:5173>. Any static file server works too, for example `python3 -m http.server`.

```bash
npm test
```

## Deploy

The live app is served by **GitHub Pages** at <https://jfang88.github.io/ExerciseLoop/>, built from the `main` branch root (**Settings → Pages → Deploy from a branch**). Every push to `main` redeploys automatically, usually within a minute or two. You can follow it in the **Actions** tab under "pages build and deployment".

When you change any shipped file, bump `VERSION` in both `sw.js` and `src/version.js` (a test checks they match). How updates reach phones:

- The app checks the server for the latest files every time it opens online, and uses its saved copy only when offline or when the network is slow.
- When a new version is ready, open copies reload into it automatically and show "Updated to vN". If a workout or its summary is on screen, the reload waits until you leave it.
- The current version is shown at the bottom of **Settings**.

It's a static site with relative paths, so it also runs from any other static host (Netlify, Cloudflare Pages, Vercel) with no build command.

Use HTTPS so the service worker (offline mode), wake lock and install prompt work.

## API description (OpenAPI)

[`openapi.yaml`](openapi.yaml) is an [OpenAPI 3.1](https://spec.openapis.org/oas/v3.1.0) description of the app.

Exercise Loop has **no server API**: it's a static site, and your routines, history and settings stay in your browser. So the file describes what does exist:

- **Data formats** (`components.schemas`): `Routine` (with timed and counted moves), `HistoryEntry`, `Settings`, the `Backup` file from Settings → *Export backup*, the exercise library (`ExerciseId`, `Exercise`) and the built-in routine ids (`PresetId`). Use these to validate a backup, or to build routines in another tool and import them.
- **Files served** (`paths`): the app shell, JavaScript modules, icons, manifest and service worker on GitHub Pages.
- **Screens** (`x-client-routes`): hash links such as `#/play/no-dump` that open a screen directly.

To view it:

- Live copy: <https://jfang88.github.io/ExerciseLoop/openapi.yaml>
- Interactive docs: open <https://editor.swagger.io/>, choose **File → Import URL** and paste the link above.

The file is generated from the app source, so it can't drift from the code. Run this after changing exercises, routines, limits or settings:

```bash
npm run openapi
```

`npm test` fails if the file is out of date. It also checks the app's real data against the schemas: every built-in routine and exercise, the default settings, and a backup exported after a real workout. To lint it with an external OpenAPI validator as well:

```bash
npx @redocly/cli lint openapi.yaml
```

## Project layout

```
index.html            App shell
styles.css            All styles (light and dark themes, player, landscape layout)
sw.js                 Service worker: network-first with offline fallback, auto-update. Bump VERSION with src/version.js
manifest.webmanifest  PWA manifest
openapi.yaml          OpenAPI 3.1 description: data formats and static files (generated)
src/
  app.js              Router and views (home, routine, editor, player, done, history, settings)
  exercises.js        Exercise library (standing, plus tagged floor/chair moves), low-impact swaps, rep tempos
  presets.js          Built-in routines
  timeline.js         Turns a routine into timed segments (finite or endless)
  engine.js           Drift-free workout timer (timestamp based; catches up after background tabs)
  figure.js           Stick-figure animations: keyframe poses per move, IK for legs, SVG renderer
  coach.js            Beeps, speech, vibration, screen wake lock
  storage.js          localStorage persistence, export and import
  stats.js            Streaks, weekly totals, and "still warm?" for warm-up ordering
  icons.js            Inline SVG icons
  version.js          App version (shown in Settings; matches sw.js)
tests/                Node built-in test runner (timeline, engine, stats, storage, figure, coach, release, openapi)
scripts/serve.js      Local dev server
scripts/build-openapi.js  Generates openapi.yaml from the source (npm run openapi)
```

See [PLAN.md](PLAN.md) for the design notes and roadmap.

## Safety

This app is not medical advice. Check with a doctor before starting a new exercise programme, and stop if you feel pain, dizziness or shortness of breath.
