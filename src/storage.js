// Local persistence. All data lives in this browser only (localStorage).
// Falls back to memory when storage is unavailable (private mode, blocked).

const KEY = 'exerciseloop:v1';

export const DEFAULT_SETTINGS = Object.freeze({
  voice: true,
  beeps: true,
  vibrate: true,
  lowImpact: false,
  showMoves: true,
  warmupFirst: true,
  warmupGapHours: 2,
  prep: 10,
});

/** Choices offered in Settings (also used by the OpenAPI description). */
export const SETTING_OPTIONS = Object.freeze({
  prep: Object.freeze([0, 5, 10, 15, 20]),
  warmupGapHours: Object.freeze([1, 2, 3, 4, 6, 12]),
});

function blank() {
  return { settings: { ...DEFAULT_SETTINGS }, routines: [], history: [] };
}

let memory = null;

function read() {
  if (memory) return memory;
  let data = blank();
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      data = {
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        routines: Array.isArray(parsed.routines) ? parsed.routines : [],
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    }
  } catch {
    /* fall through to defaults */
  }
  memory = data;
  return memory;
}

function write() {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* storage full or blocked: keep the in-memory copy */
  }
}

export function getSettings() {
  return { ...read().settings };
}

export function setSettings(patch) {
  read().settings = { ...read().settings, ...patch };
  write();
  return getSettings();
}

export function listRoutines() {
  return read().routines.map((r) => ({ ...r }));
}

export function getRoutine(id) {
  const r = read().routines.find((x) => x.id === id);
  return r ? { ...r } : null;
}

export function saveRoutine(routine) {
  const data = read();
  const r = { ...routine, builtIn: false, updatedAt: Date.now() };
  if (!r.id) r.id = newId('r');
  const i = data.routines.findIndex((x) => x.id === r.id);
  if (i >= 0) data.routines[i] = r;
  else data.routines.unshift(r);
  write();
  return r;
}

export function deleteRoutine(id) {
  const data = read();
  data.routines = data.routines.filter((r) => r.id !== id);
  write();
}

export function getHistory() {
  return read().history.map((h) => ({ ...h }));
}

export function addHistory(entry) {
  const data = read();
  const h = { id: newId('h'), at: Date.now(), ...entry };
  data.history.unshift(h);
  if (data.history.length > 1000) data.history.length = 1000;
  write();
  return h;
}

export function clearHistory() {
  read().history = [];
  write();
}

export function resetAll() {
  memory = blank();
  write();
}

export function exportData() {
  return JSON.stringify({ app: 'exerciseloop', version: 1, ...read() }, null, 2);
}

export function importData(json) {
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object') throw new Error('Not a backup file');
  memory = {
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    routines: Array.isArray(parsed.routines) ? parsed.routines : [],
    history: Array.isArray(parsed.history) ? parsed.history : [],
  };
  write();
}

function newId(prefix) {
  const rand = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${prefix}-${rand.replace(/-/g, '').slice(0, 12)}`;
}

/** For tests: forget the cached copy so the next read hits storage again. */
export function _resetCache() {
  memory = null;
}
