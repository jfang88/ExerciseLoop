import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION } from '../src/version.js';

const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('service worker and app agree on the version', () => {
  const m = sw.match(/const VERSION = '([^']+)'/);
  assert.ok(m, 'sw.js must define VERSION');
  assert.equal(m[1], VERSION, 'bump VERSION in both sw.js and src/version.js');
});

test('the offline cache lists every source file', () => {
  for (const f of readdirSync(new URL('../src/', import.meta.url))) {
    if (f.endsWith('.js')) assert.ok(sw.includes(`'src/${f}'`), `sw.js SHELL is missing src/${f}`);
  }
});

test('the service worker bypasses stale HTTP caches', () => {
  assert.match(sw, /cache: 'reload'/, 'install should fetch with cache: reload');
  assert.match(sw, /cache: 'no-cache'/, 'runtime fetches should revalidate with the server');
});
