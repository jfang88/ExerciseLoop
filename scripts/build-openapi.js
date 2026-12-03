// Builds openapi.yaml from the app's own source, so the description never
// drifts from the code: exercise ids, built-in routines, limits and settings
// all come straight from src/.
//
//   npm run openapi            write openapi.yaml
//   npm run openapi -- --check exit 1 if openapi.yaml is out of date
//
// Exercise Loop has no server API: it is a static site and all data lives in
// the browser. This document describes the files GitHub Pages serves and the
// JSON formats the app stores and exports (routines, history, settings and the
// backup file), so other tools can read, validate or generate them.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CATEGORIES, EXERCISE_LIST } from '../src/exercises.js';
import { PRESETS } from '../src/presets.js';
import { LIMITS, PACES } from '../src/timeline.js';
import { DEFAULT_SETTINGS, SETTING_OPTIONS } from '../src/storage.js';
import { VERSION } from '../src/version.js';

const ROOT = new URL('..', import.meta.url);
const OUT = new URL('openapi.yaml', ROOT);
const SITE = 'https://jfang88.github.io/ExerciseLoop';
const REPO = 'https://github.com/jfang88/ExerciseLoop';

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const range = ([minimum, maximum]) => ({ type: 'integer', minimum, maximum });
const files = (dir, ext) => readdirSync(new URL(dir, ROOT)).filter((f) => ext.some((e) => f.endsWith(e))).sort();

function staticFile(summary, mediaType, extra = {}) {
  return {
    get: {
      tags: ['App files'],
      summary,
      ...extra,
      responses: {
        200: { description: 'The file.', content: { [mediaType]: { schema: { type: 'string' } } } },
        ...(extra.parameters ? { 404: { description: 'No such file.' } } : {}),
      },
    },
  };
}

export function buildSpec() {
  const exerciseIds = EXERCISE_LIST.map((e) => e.id);
  const presetIds = PRESETS.map((p) => p.id);
  const sampleRoutine = {
    id: 'r-3f9c2a7b1d40',
    name: 'Lunch loop',
    blurb: '',
    work: 30,
    rest: 10,
    rounds: 2,
    roundRest: 20,
    pace: 'steady',
    items: [{ id: 'march' }, { id: 'squats', reps: 12 }, { id: 'wall-push-ups', work: 40 }],
    builtIn: false,
    updatedAt: 1764750000000,
  };
  const sampleHistory = {
    id: 'h-8e21b04c9a77',
    at: 1764753600000,
    routineId: 'no-dump',
    name: 'Nitric Oxide Dump',
    lowImpact: false,
    completed: true,
    workSeconds: 141,
    totalSeconds: 161,
    moves: 12,
    rounds: 3,
  };

  return {
    openapi: '3.1.0',
    info: {
      title: 'Exercise Loop',
      version: VERSION,
      summary: 'Static files and data formats of the Exercise Loop workout app.',
      description: [
        'Exercise Loop is a single-page web app for short, mostly standing interval workouts.',
        '',
        '**There is no server API.** The app is a static site on GitHub Pages and runs entirely in the browser.',
        'Routines, workout history and settings are stored in `localStorage` under the key `exerciseloop:v1`',
        '(see `StoredData`), and Settings → *Export backup* downloads the same data as a JSON file (see `Backup`).',
        '',
        'This document describes:',
        '',
        '- the files GitHub Pages serves (`paths`), and',
        '- the JSON formats the app stores, exports and imports (`components.schemas`),',
        '  so other tools can read, validate or generate routines and backups.',
        '',
        'Screens are reached with hash links such as `#/play/no-dump`; they are listed in `x-client-routes`.',
        '',
        `Generated from the app source by \`npm run openapi\` (scripts/build-openapi.js). Source: ${REPO}`,
      ].join('\n'),
    },
    servers: [{ url: SITE, description: 'GitHub Pages' }, { url: 'http://localhost:5173', description: 'Local dev server (npm start)' }],
    tags: [{ name: 'App files', description: 'Static files served by GitHub Pages. All are public, need no authentication and are cached for offline use by the service worker.' }],
    'x-client-routes': [
      { route: '#/', screen: 'Home: built-in and saved routines, progress, warm-up suggestion' },
      { route: '#/r/{routineId}', screen: 'Routine details and Start button' },
      { route: '#/play/{routineId}', screen: 'Workout player for a routine' },
      { route: '#/done', screen: 'Summary of the workout just finished' },
      { route: '#/new', screen: 'Build a new routine' },
      { route: '#/edit/{routineId}', screen: 'Edit a saved routine, or customise a built-in one as a copy' },
      { route: '#/history', screen: 'Workout history' },
      { route: '#/settings', screen: 'Settings, backup export and import' },
    ],
    paths: {
      '/': staticFile('App shell (index.html)', 'text/html', { operationId: 'getApp', description: 'Loads the app. Add a hash route (see `x-client-routes`) to open a specific screen, e.g. `/#/play/standing-7`.' }),
      '/styles.css': staticFile('Stylesheet', 'text/css', { operationId: 'getStyles' }),
      '/manifest.webmanifest': {
        get: {
          tags: ['App files'],
          operationId: 'getManifest',
          summary: 'Web app manifest (install to home screen)',
          responses: { 200: { description: 'The manifest.', content: { 'application/manifest+json': { schema: ref('WebAppManifest') } } } },
        },
      },
      '/sw.js': staticFile('Service worker (offline cache and automatic updates)', 'text/javascript', { operationId: 'getServiceWorker' }),
      '/src/{module}': staticFile('JavaScript module', 'text/javascript', {
        operationId: 'getModule',
        parameters: [{ name: 'module', in: 'path', required: true, schema: { type: 'string', enum: files('src/', ['.js']) } }],
      }),
      '/icons/{icon}': staticFile('App icon', 'image/*', {
        operationId: 'getIcon',
        parameters: [{ name: 'icon', in: 'path', required: true, schema: { type: 'string', enum: files('icons/', ['.svg', '.png']) } }],
      }),
      '/openapi.yaml': staticFile('This document', 'application/yaml', { operationId: 'getOpenApi' }),
    },
    components: {
      schemas: {
        ExerciseId: {
          type: 'string',
          description: `One of the ${exerciseIds.length} moves in the library.`,
          enum: exerciseIds,
          'x-enumDescriptions': Object.fromEntries(EXERCISE_LIST.map((e) => [e.id, e.place ? `${e.name} (${e.place})` : e.name])),
        },
        Category: { type: 'string', enum: Object.keys(CATEGORIES) },
        Exercise: {
          type: 'object',
          description: 'A move in the built-in library (src/exercises.js). Read-only reference data.',
          required: ['id', 'name', 'cat', 'impact', 'cue'],
          additionalProperties: false,
          properties: {
            id: ref('ExerciseId'),
            name: { type: 'string', description: 'Name shown on screen.' },
            say: { type: 'string', description: 'Short spoken name (two words at most) when `name` is longer.' },
            cat: ref('Category'),
            impact: { type: 'string', enum: ['low', 'high'], description: '`high` moves involve jumping.' },
            sides: { type: 'boolean', description: 'Done one side at a time; the coach calls "switch sides" halfway.' },
            easier: { ...ref('ExerciseId'), description: 'Low-impact swap used when Low-impact mode is on.' },
            cue: { type: 'string', description: 'One-line form tip.' },
            place: { type: 'string', enum: ['floor', 'chair'], description: 'Present only for moves that are not done standing.' },
            tempo: { type: 'number', exclusiveMinimum: 0, description: 'Seconds per rep at a steady pace (otherwise a per-category default).' },
          },
        },
        PresetId: {
          type: 'string',
          description: 'Id of a built-in routine.',
          enum: presetIds,
          'x-enumDescriptions': Object.fromEntries(PRESETS.map((p) => [p.id, p.name])),
        },
        RoutineId: {
          description: 'A built-in routine id, or the id of a routine you saved.',
          anyOf: [ref('PresetId'), { type: 'string', pattern: '^r-[0-9a-z]+$' }],
        },
        TimedItem: {
          type: 'object',
          title: 'Timed move',
          required: ['id'],
          additionalProperties: false,
          properties: {
            id: ref('ExerciseId'),
            work: { ...range(LIMITS.work), description: "Seconds for this move. Defaults to the routine's `work`." },
          },
        },
        RepItem: {
          type: 'object',
          title: 'Counted move',
          required: ['id', 'reps'],
          additionalProperties: false,
          properties: {
            id: ref('ExerciseId'),
            reps: { ...range(LIMITS.reps), description: "Reps to count out loud. Takes reps × the exercise's tempo × the routine's pace." },
          },
        },
        RoutineItem: { oneOf: [ref('TimedItem'), ref('RepItem')] },
        Pace: {
          type: 'string',
          enum: Object.keys(PACES),
          default: 'steady',
          description: `Rep speed for counted moves. Multiplies seconds per rep: ${Object.entries(PACES).map(([k, v]) => `${k} ×${v}`).join(', ')}.`,
        },
        Routine: {
          type: 'object',
          description: 'A workout: a list of moves looped for a number of rounds. Built-in routines (src/presets.js) and saved ones share this shape.',
          required: ['name', 'work', 'rest', 'rounds', 'roundRest', 'items'],
          additionalProperties: false,
          properties: {
            id: { type: 'string', description: 'PresetId for built-in routines; `r-…` for saved ones.' },
            name: { type: 'string', minLength: 1, maxLength: 60 },
            blurb: { type: 'string' },
            warmup: { type: 'boolean', description: 'A warm-up: listed first on the home screen after a break.' },
            work: { ...range(LIMITS.work), default: 30, description: 'Default seconds per timed move.' },
            rest: { ...range(LIMITS.rest), description: 'Seconds between moves; 0 goes straight into the next.' },
            rounds: { ...range(LIMITS.rounds), description: 'Times through the list; 0 loops until you stop.' },
            roundRest: { ...range(LIMITS.roundRest), description: 'Seconds between rounds; 0 goes straight back in.' },
            pace: ref('Pace'),
            items: { type: 'array', minItems: 1, items: ref('RoutineItem') },
            builtIn: { type: 'boolean', description: 'true for built-in routines, false for saved ones.' },
            updatedAt: { type: 'integer', description: 'When a saved routine was last saved (ms since the Unix epoch).' },
          },
          examples: [sampleRoutine],
        },
        Settings: {
          type: 'object',
          required: Object.keys(DEFAULT_SETTINGS),
          additionalProperties: false,
          properties: {
            voice: { type: 'boolean', default: DEFAULT_SETTINGS.voice, description: 'Voice coach.' },
            beeps: { type: 'boolean', default: DEFAULT_SETTINGS.beeps, description: '3-2-1 countdown beeps and rep ticks.' },
            vibrate: { type: 'boolean', default: DEFAULT_SETTINGS.vibrate, description: 'Vibrate on each change (Android).' },
            lowImpact: { type: 'boolean', default: DEFAULT_SETTINGS.lowImpact, description: 'Swap jumping moves for quieter versions.' },
            showMoves: { type: 'boolean', default: DEFAULT_SETTINGS.showMoves, description: 'Stick-figure move animations.' },
            warmupFirst: { type: 'boolean', default: DEFAULT_SETTINGS.warmupFirst, description: 'List warm-ups first after a break.' },
            warmupGapHours: { type: 'integer', enum: [...SETTING_OPTIONS.warmupGapHours], default: DEFAULT_SETTINGS.warmupGapHours, description: 'Hours after a workout before warm-ups move back to the top.' },
            prep: { type: 'integer', enum: [...SETTING_OPTIONS.prep], default: DEFAULT_SETTINGS.prep, description: 'Get-ready countdown in seconds (0 = off).' },
          },
          examples: [{ ...DEFAULT_SETTINGS }],
        },
        HistoryEntry: {
          type: 'object',
          description: 'One saved workout. Saved when a routine is finished, or ended early after at least 30 seconds of work.',
          required: ['id', 'at', 'routineId', 'name', 'lowImpact', 'completed', 'workSeconds', 'totalSeconds', 'moves', 'rounds'],
          additionalProperties: false,
          properties: {
            id: { type: 'string', pattern: '^h-[0-9a-z]+$' },
            at: { type: 'integer', description: 'When the workout ended (ms since the Unix epoch).' },
            routineId: ref('RoutineId'),
            name: { type: 'string', description: 'Routine name at the time.' },
            lowImpact: { type: 'boolean' },
            completed: { type: 'boolean', description: 'false if ended early.' },
            workSeconds: { type: 'integer', minimum: 0, description: 'Seconds spent on moves.' },
            totalSeconds: { type: 'integer', minimum: 0, description: 'Seconds including rests, excluding pauses.' },
            moves: { type: 'integer', minimum: 0, description: 'Moves done (at least half of each).' },
            rounds: { type: 'integer', minimum: 0, description: 'Full rounds finished.' },
          },
          examples: [sampleHistory],
        },
        StoredData: {
          type: 'object',
          description: 'What the app keeps in localStorage under the key `exerciseloop:v1`. Newest history first, at most 1000 entries.',
          required: ['settings', 'routines', 'history'],
          additionalProperties: false,
          properties: {
            settings: ref('Settings'),
            routines: { type: 'array', items: ref('Routine'), description: 'Saved routines (built-in ones are not stored).' },
            history: { type: 'array', maxItems: 1000, items: ref('HistoryEntry') },
          },
        },
        Backup: {
          type: 'object',
          description: 'The file written by Settings → Export backup, and read by Settings → Import backup.',
          required: ['app', 'version', 'settings', 'routines', 'history'],
          additionalProperties: false,
          properties: {
            app: { const: 'exerciseloop' },
            version: { const: 1, description: 'Backup format version.' },
            settings: ref('Settings'),
            routines: { type: 'array', items: ref('Routine') },
            history: { type: 'array', maxItems: 1000, items: ref('HistoryEntry') },
          },
          examples: [{ app: 'exerciseloop', version: 1, settings: { ...DEFAULT_SETTINGS }, routines: [sampleRoutine], history: [sampleHistory] }],
        },
        WebAppManifest: {
          type: 'object',
          description: 'Subset of the W3C Web App Manifest fields this app uses.',
          required: ['name', 'start_url', 'display', 'icons'],
          properties: {
            name: { type: 'string' },
            short_name: { type: 'string' },
            description: { type: 'string' },
            start_url: { type: 'string' },
            scope: { type: 'string' },
            display: { type: 'string' },
            orientation: { type: 'string' },
            background_color: { type: 'string' },
            theme_color: { type: 'string' },
            icons: {
              type: 'array',
              items: {
                type: 'object',
                required: ['src'],
                properties: { src: { type: 'string' }, sizes: { type: 'string' }, type: { type: 'string' }, purpose: { type: 'string' } },
              },
            },
          },
        },
      },
    },
  };
}

// ---------- a small, strict YAML writer (no dependencies) ----------

const PLAIN_KEY = /^[A-Za-z_$][\w$.-]*$/;
const RESERVED = /^(y|n|yes|no|true|false|on|off|null|~)$/i;
const SAFE_PLAIN = /^[A-Za-z][A-Za-z0-9 _.()/-]*[A-Za-z0-9)]$|^[A-Za-z]$/;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isEmpty = (v) => (Array.isArray(v) ? !v.length : isObject(v) ? !Object.keys(v).length : false);
const yamlKey = (k) => (PLAIN_KEY.test(k) && !RESERVED.test(k) ? k : JSON.stringify(k));

function scalar(v, indent) {
  if (v === null) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v !== 'string') throw new Error(`Cannot write ${typeof v} to YAML`);
  if (v.includes('\n') && !/^\s/.test(v)) return `|-\n${v.split('\n').map((l) => (l ? indent + l : '')).join('\n')}`;
  return SAFE_PLAIN.test(v) && !RESERVED.test(v) ? v : JSON.stringify(v);
}

function node(v, indent) {
  if (Array.isArray(v)) return v.length ? `\n${list(v, indent)}` : ' []';
  if (isObject(v)) return Object.keys(v).length ? `\n${map(v, indent)}` : ' {}';
  return ` ${scalar(v, indent)}`;
}

function map(obj, indent) {
  return Object.entries(obj).map(([k, v]) => `${indent}${yamlKey(k)}:${node(v, indent + '  ')}`).join('\n');
}

function list(arr, indent) {
  return arr
    .map((v) => {
      if ((isObject(v) || Array.isArray(v)) && !isEmpty(v)) {
        const inner = isObject(v) ? map(v, indent + '  ') : list(v, indent + '  ');
        return `${indent}- ${inner.slice(indent.length + 2)}`;
      }
      return `${indent}-${node(v, indent + '  ')}`;
    })
    .join('\n');
}

export function toYaml(doc) {
  const header = '# Generated by scripts/build-openapi.js from the app source. Do not edit by hand:\n# run `npm run openapi` after changing exercises, routines, limits or settings.\n';
  return `${header}${map(doc, '')}\n`;
}

// ---------- CLI ----------

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const yaml = toYaml(buildSpec());
  if (process.argv.includes('--check')) {
    const current = readFileSync(OUT, 'utf8');
    if (current !== yaml) {
      console.error('openapi.yaml is out of date. Run: npm run openapi');
      process.exit(1);
    }
    console.log('openapi.yaml is up to date.');
  } else {
    writeFileSync(OUT, yaml);
    console.log(`Wrote ${fileURLToPath(OUT)}`);
  }
}
