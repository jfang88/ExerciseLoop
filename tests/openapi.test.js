import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Minimal localStorage stand-in so storage.js can export a real backup.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const { buildSpec, toYaml } = await import('../scripts/build-openapi.js');
const { EXERCISE_LIST } = await import('../src/exercises.js');
const { PRESETS } = await import('../src/presets.js');
const { createPlan, normalizeRoutine } = await import('../src/timeline.js');
const { WorkoutEngine } = await import('../src/engine.js');
const store = await import('../src/storage.js');

const spec = buildSpec();
const schemas = spec.components.schemas;

// ---------- a small JSON Schema checker for the keywords the spec uses ----------

function resolve(ref) {
  const m = ref.match(/^#\/components\/schemas\/(.+)$/);
  assert.ok(m && schemas[m[1]], `unresolved $ref ${ref}`);
  return schemas[m[1]];
}

const typeOk = {
  string: (v) => typeof v === 'string',
  number: (v) => typeof v === 'number' && Number.isFinite(v),
  integer: (v) => Number.isInteger(v),
  boolean: (v) => typeof v === 'boolean',
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: (v) => Array.isArray(v),
  null: (v) => v === null,
};

function check(schema, value, path = '$') {
  const errors = [];
  if (schema.$ref) {
    const { $ref, ...rest } = schema;
    return [...check(resolve($ref), value, path), ...check(rest, value, path)];
  }
  if ('const' in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) errors.push(`${path}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: ${JSON.stringify(value)} is not one of the allowed values`);
  if (schema.type && !typeOk[schema.type](value)) return [...errors, `${path}: expected ${schema.type}`];
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) errors.push(`${path}: below ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errors.push(`${path}: above ${schema.maximum}`);
    if (schema.exclusiveMinimum != null && value <= schema.exclusiveMinimum) errors.push(`${path}: must be > ${schema.exclusiveMinimum}`);
  }
  if (typeof value === 'string') {
    if (schema.minLength != null && value.length < schema.minLength) errors.push(`${path}: too short`);
    if (schema.maxLength != null && value.length > schema.maxLength) errors.push(`${path}: too long`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: does not match ${schema.pattern}`);
  }
  if (typeOk.object(value) && (schema.properties || schema.required)) {
    for (const k of schema.required || []) if (!(k in value)) errors.push(`${path}: missing ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) errors.push(...check(schema.properties[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) errors.push(`${path}: unexpected property ${k}`);
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) errors.push(`${path}: needs at least ${schema.minItems} items`);
    if (schema.maxItems != null && value.length > schema.maxItems) errors.push(`${path}: at most ${schema.maxItems} items`);
    if (schema.items) value.forEach((v, i) => errors.push(...check(schema.items, v, `${path}[${i}]`)));
  }
  if (schema.oneOf) {
    const passing = schema.oneOf.filter((s) => check(s, value, path).length === 0).length;
    if (passing !== 1) errors.push(`${path}: matches ${passing} of oneOf (needs exactly 1)`);
  }
  if (schema.anyOf && !schema.anyOf.some((s) => check(s, value, path).length === 0)) errors.push(`${path}: matches none of anyOf`);
  return errors;
}

const valid = (name, value) => assert.deepEqual(check(schemas[name], value), [], `${name} should accept ${JSON.stringify(value).slice(0, 120)}`);
const invalid = (name, value) => assert.notDeepEqual(check(schemas[name], value), [], `${name} should reject ${JSON.stringify(value)}`);

// ---------- tests ----------

test('openapi.yaml is up to date with the app source (run `npm run openapi`)', () => {
  const committed = readFileSync(new URL('../openapi.yaml', import.meta.url), 'utf8');
  assert.equal(committed, toYaml(spec));
});

test('the document is well formed OpenAPI 3.1', () => {
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.info.title && spec.info.version);
  // every $ref resolves
  const walk = (v) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      if (typeof v.$ref === 'string') resolve(v.$ref);
      Object.values(v).forEach(walk);
    }
  };
  walk(spec);
  // path templates are declared as required path parameters; operation ids are unique
  const ids = new Set();
  for (const [path, item] of Object.entries(spec.paths)) {
    assert.ok(path.startsWith('/'), path);
    for (const [method, op] of Object.entries(item)) {
      assert.ok(['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'].includes(method));
      assert.ok(!ids.has(op.operationId), `duplicate operationId ${op.operationId}`);
      ids.add(op.operationId);
      const templated = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const declared = (op.parameters || []).filter((p) => p.in === 'path' && p.required).map((p) => p.name);
      assert.deepEqual(declared.sort(), templated.sort(), `${path} path parameters`);
      for (const code of Object.keys(op.responses)) assert.match(code, /^[1-5]\d\d$|^default$/);
    }
  }
});

test('every exercise in the library matches the Exercise schema', () => {
  for (const ex of EXERCISE_LIST) valid('Exercise', { ...ex });
});

test('every built-in routine matches the Routine schema', () => {
  for (const p of PRESETS) valid('Routine', { ...p });
});

test('default settings match the Settings schema', () => {
  valid('Settings', { ...store.DEFAULT_SETTINGS });
});

test('every example in the document matches its own schema', () => {
  for (const [name, s] of Object.entries(schemas)) for (const ex of s.examples || []) valid(name, ex);
});

test('a real exported backup matches the Backup schema', () => {
  store._resetCache();
  mem.clear();
  // A routine saved the way the editor saves it, with timed and counted moves.
  const saved = store.saveRoutine(normalizeRoutine({
    name: 'Lunch loop', blurb: '', work: 30, rest: 10, rounds: 2, roundRest: 20, pace: 'fast',
    items: [{ id: 'march' }, { id: 'squats', reps: 12 }, { id: 'wall-push-ups', work: 40 }],
  }));
  // A history entry recorded the way the player records it, from a real run.
  let t = 0;
  const engine = new WorkoutEngine(createPlan(saved, { prep: 0 }), { now: () => t });
  let summary;
  engine.on('end', (s) => (summary = s));
  engine.start();
  while (engine.status === 'running') {
    t += 250;
    engine.tick();
  }
  store.addHistory({ routineId: saved.id, name: saved.name, lowImpact: false, ...summary });
  const backup = JSON.parse(store.exportData());
  valid('Backup', backup);
  valid('StoredData', { settings: backup.settings, routines: backup.routines, history: backup.history });
});

test('bad data is rejected', () => {
  invalid('RoutineItem', { id: 'squats', reps: 10, work: 30 }); // timed or counted, not both
  invalid('RoutineItem', { id: 'burpees' }); // not in the library
  invalid('Routine', { name: 'x', work: 30, rest: 0, rounds: 51, roundRest: 0, items: [{ id: 'squats' }] });
  invalid('Routine', { name: 'x', work: 30, rest: 0, rounds: 1, roundRest: 0, items: [] });
  invalid('Settings', { ...store.DEFAULT_SETTINGS, prep: 7 });
  invalid('Backup', { app: 'other', version: 1, settings: store.DEFAULT_SETTINGS, routines: [], history: [] });
});
