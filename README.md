# Exercise Loop

### ▶ Start a workout: **[jfang88.github.io/ExerciseLoop](https://jfang88.github.io/ExerciseLoop/)**

Open the link on your phone, tablet or computer. To use it like an app, add it to your home screen: on iPhone, tap Share then **Add to Home Screen**; on Android Chrome, open the **⋮** menu and choose **Add to Home screen** or **Install app**. After the first visit it works offline.

A single-page web app for **standing interval workouts**: 7-minute-style circuits where nothing goes on the floor and you need no mat or equipment.

Pick a routine, press start, and a voice coach talks you through each move with countdown beeps. Loops can be any length: set your own work and rest times, run several rounds with a short break between them (or go straight back in), or let it loop until you stop.

## Features

- **Ten built-in routines**, all standing:

  | Routine | Format | Time |
  | --- | --- | --- |
  | Standing 7 | The classic 12-move circuit, remixed for standing. 30s on, 5s rest | 6:55 |
  | Quiet 7 | 12 moves with no jumping (apartment friendly). 30s on, 5s rest | 6:55 |
  | Nitric Oxide Dump | Squats, arm raises, non-jumping jacks, overhead press. 15s each, 3 rounds | 3:10 |
  | Ladder 7 | 20 → 40 → 20 second intervals, 2 rounds | 7:10 |
  | No-Stop 10 | 5 moves × 40s, no rest, 3 rounds | 10:00 |
  | Tabata 4 | 20s on / 10s off × 8 | 3:50 |
  | Endless Loop | 6-move circuit that loops until you stop | ∞ |
  | Warm-Up 3, Desk Break, Cool-Down 5 | Gentle mobility and standing stretches | 3–5 min |

- **Routine builder**: choose from 47 standing moves (cardio, legs, core, upper body, stretches). Set work time, rest between moves (0 means straight into the next), rounds or "loop forever", rest between rounds, and per-move durations.
- **Move animations**: an animated stick figure demonstrates every one of the 47 moves. It shows inside the countdown ring during a workout, previews the next move during rests, and appears as thumbnails in routine lists and the move picker. You can turn it off in Settings, and it holds a still pose if your device is set to reduce motion.
- **Workout player**: a large countdown ring, the current move with a form cue, what's next, and the total time left. It changes colour for work, rest and round breaks. Pause, skip and back controls, plus keyboard shortcuts (Space, ← →, Esc).
- **Coaching**: spoken move names and "switch sides" cues, 3-2-1 beeps, vibration on Android, and the screen stays awake during a workout.
- **Low-impact mode**: one switch replaces every jumping move with a quieter version.
- **History**: day streak, minutes this week, a 4-week activity grid and a session log. Ending a workout early saves the work you did.
- **Works on any screen**: phones (portrait and landscape), tablets and desktops. On a laptop or tablet the timer is sized to read from across the room.
- **Works offline** and can be installed to your home screen (PWA). Everything is stored on your device, and you can export or import a backup in Settings.

## Inspiration and sources

- **The original 7-minute workout**: Brett Klika and Chris Jordan (Johnson & Johnson Human Performance Institute), *"High-Intensity Circuit Training Using Body Weight: Maximum Results With Minimal Investment"*, ACSM's Health & Fitness Journal, 2013. Twelve exercises, about 30 seconds each with short transitions, which can be repeated for a longer session.
  - The Washington Post on the science behind the original 7-minute workout (2025): <https://www.washingtonpost.com/wellness/interactive/2025/7-minute-workout-science-original/>
  - *Standing 7* in this app follows the same 12-slot structure. The floor moves are swapped for standing ones: push-ups become wall push-ups, crunches become knee-to-elbow crunches, planks become a standing core brace, side planks become standing side crunches, and chair step-ups and dips become a high-knee march and triceps pulses.
- **The Nitric Oxide Dump**: a short routine popularised by Dr. Zach Bush. It is four quick moves (squats, alternating arm raises, non-jumping jacks and overhead presses), about 10 reps each for three rounds, repeated a few times through the day.
  - Video: <https://www.youtube.com/watch?v=PwJCJToQmps>
  - The app times this routine (15 seconds per move) rather than counting reps, so aim for about 10 fast reps in each window. Watch the video for exact form and his guidance on how often to do it.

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

When you change any shipped file, bump `VERSION` in `sw.js`. Installed copies then fetch the new version instead of serving the old cache.

It's a static site with relative paths, so it also runs from any other static host (Netlify, Cloudflare Pages, Vercel) with no build command.

Use HTTPS so the service worker (offline mode), wake lock and install prompt work.

## Project layout

```
index.html            App shell
styles.css            All styles (light and dark themes, player, landscape layout)
sw.js                 Service worker (offline cache). Bump VERSION when you ship changes
manifest.webmanifest  PWA manifest
src/
  app.js              Router and views (home, routine, editor, player, done, history, settings)
  exercises.js        Exercise library (all standing), with low-impact swaps
  presets.js          Built-in routines
  timeline.js         Turns a routine into timed segments (finite or endless)
  engine.js           Drift-free workout timer (timestamp based; catches up after background tabs)
  figure.js           Stick-figure animations: keyframe poses per move, IK for legs, SVG renderer
  coach.js            Beeps, speech, vibration, screen wake lock
  storage.js          localStorage persistence, export and import
  stats.js            Streaks and weekly totals
  icons.js            Inline SVG icons
tests/                Node built-in test runner (timeline, engine, stats, storage, figure)
scripts/serve.js      Local dev server
```

See [PLAN.md](PLAN.md) for the design notes and roadmap.

## Safety

This app is not medical advice. Check with a doctor before starting a new exercise programme, and stop if you feel pain, dizziness or shortness of breath.
