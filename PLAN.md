# Exercise Loop: plan

## Goal

A phone-first web app for short, mostly **standing** interval workouts. It works like the 7-minute workout and the Nitric Oxide Dump, and you can loop it however you like:

- Any number of moves, each timed in seconds or counted in reps.
- Rest between moves can be a few seconds, or zero for straight into the next.
- Rounds can repeat a set number of times, with an optional break between them, or loop until you stop.

## Principles

1. **Standing first.** Nearly every move is done on your feet, and floor classics get standing equivalents: wall push-ups, standing crunches, a standing core brace. The one exception is the Original 7, which keeps the published floor and chair moves. Those moves are tagged everywhere they appear.
2. **Glanceable from 2 metres away.** The player has one huge number, a colour per phase and the move name. Voice and beeps carry the rest, so you rarely need to look.
3. **Zero friction.** It opens straight to a list of routines and needs one tap to start. There's no account, no build step and no backend.
4. **Honest timing.** The timer runs from timestamps rather than counting ticks, so it never drifts, even when the browser throttles a background tab.
5. **Private by default.** All data stays in the browser, with export and import for moving between devices.

## Architecture

- A static single-page app with plain ES modules: no framework and no bundler. It deploys to any static host, including GitHub Pages.
- Hash routing: `#/`, `#/r/:id`, `#/edit/:id`, `#/new`, `#/play/:id`, `#/done`, `#/history`, `#/settings`.
- **timeline.js** compiles a routine into segments. A counted move becomes a timed segment of reps × seconds-per-rep (each exercise's tempo, scaled by the routine's pace), so the engine stays purely time-based and the player turns elapsed time back into a rep count. Segments run `prep → work → rest → … → round-rest → …`. Endless routines generate segments on demand.
- **engine.js** is a timestamp-driven state machine (idle → running ⇄ paused → finished or stopped). It emits `segment`, `second`, `halfway` and `end` events, which the UI and coach subscribe to. The clock can be injected, so it's fully unit-tested.
- **figure.js** animates the stick figure. Each move is 2–4 keyframe poses (hip position, segment angles, foot and hand targets), blended with easing. Legs use two-bone inverse kinematics so feet stay planted, and limb lengths never change. One shared `requestAnimationFrame` loop drives every figure on screen.
- **coach.js** wraps Web Audio beeps, Speech Synthesis, vibration and the Screen Wake Lock API. Every API is optional and degrades silently.
- **storage.js** keeps settings, custom routines and history in versioned localStorage (`exerciseloop:v1`), with an in-memory fallback.
- A service worker caches the app shell so it works offline and installs as a PWA.

## v1: built

- [x] Library of 55 exercises (47 standing, 8 floor or chair) with form cues, category, impact level, a "sides" flag and low-impact swaps
- [x] 12 built-in routines: Standing 7, Original 7, Quiet 7, Nitric Oxide Dump, Ladder 7, No-Stop 10, Tabata 4, Endless Loop, Warm-Up 2, Warm-Up 3, Desk Break, Cool-Down 5
- [x] Routine builder covering work and rest, rounds or endless, rest between rounds, per-move durations, reordering and a move picker
- [x] Player with ring countdown, phase colours, next-up, pause, skip and back, keyboard controls, and a landscape layout
- [x] Voice coach with move names, "rest, next up…", "switch sides" at halfway, a heads-up before the next move when there's no rest, and 3-2-1 beeps
- [x] Low-impact mode that swaps jumping moves globally
- [x] Completion screen that offers the cool-down, and saves partial sessions when you stop early
- [x] History with streak, weekly minutes, a 28-day activity grid and a session log
- [x] Settings for voice, beeps, vibration, get-ready time, and backup export, import and reset
- [x] Offline and installable (PWA), with light and dark themes
- [x] Animated stick-figure demos for all 55 moves, including a drawn chair and wall where needed, in the player (with next-move previews during rests) and as list thumbnails. A Settings switch turns them off, and they respect reduce-motion
- [x] Rep counting: any move can count reps (spoken count, tick, "3/10" display, figure synced to the count), with a routine-level rep pace
- [x] Warm-up first: warm-ups go to the top of the home screen after a break (2 hours by default, adjustable) and drop to the bottom right after a workout. A Settings switch turns this off
- [x] OpenAPI 3.1 description (`openapi.yaml`) of the data formats, static files and screen links, generated from the source and checked against real data by the tests
- [x] 61 unit tests covering the timeline (including reps and pace), engine, stats (including warm-up status), storage and figure geometry (limb lengths, planted feet, frame bounds), run in CI

## Next: roadmap

### Near term
- [ ] **Daily reminders.** The NO Dump is meant to be repeated a few times a day. Add notification reminders at chosen times (Notifications API plus the service worker), with a "today: 2 of 3 done" counter on the home screen.
- [ ] **Voice options.** Let people pick the voice, rate and volume, and choose whether rest cues name the next move.
- [ ] **Share a routine by link.** Encode the routine in the URL hash so friends can open it and save it.

### Later
- [ ] More interval formats: EMOM (every minute on the minute), AMRAP blocks, and pyramids generated automatically.
- [ ] A shuffle option and a "surprise me" routine generator, filtered by duration, impact and focus area.
- [ ] Optional warm-up and cool-down blocks attached to any routine.
- [ ] Charts for weekly minutes over time and favourite moves.
- [ ] Optional sync between devices (e.g. a small backend or a file in the user's own cloud drive). Any endpoints it adds should be described in `openapi.yaml`.
- [ ] An accessibility pass: screen-reader announcements for each phase, a high-contrast theme and larger text.
- [ ] Translations.

## Open questions

- Should rest between rounds default to the same value as rest between moves?
- Should a partial session count towards the streak? It currently does if it had at least 30 seconds of work.
