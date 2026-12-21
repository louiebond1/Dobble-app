'use strict';

// Regression tests for the stuck-at-0 bug: the timer hit 0, the answer stayed
// in the box and no message appeared, because a hung /answer request kept the
// client busy and the timer-0 auto-submit returned silently.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'fathom.js'), 'utf8');

function slice(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  assert.ok(a >= 0, 'missing ' + startMarker);
  const b = src.indexOf(endMarker, a);
  assert.ok(b > a, 'missing ' + endMarker);
  return src.slice(a, b);
}

test('client api() aborts hung requests after about 8 seconds', () => {
  const api = slice('async function api(', 'function paint(');
  assert.match(src, /const API_TIMEOUT = 8000;/);
  assert.match(api, /new AbortController\(\)/);
  assert.match(api, /setTimeout\(\(\) => controller\.abort\(\), API_TIMEOUT\)/);
  assert.match(api, /signal: controller\.signal/);
  assert.match(api, /controller\.signal\.aborted\) throw new Error\('That took too long/);
  assert.match(api, /clearTimeout\(timer\)/);
});

test('a stalled response body also times out instead of being swallowed', () => {
  const api = slice('async function api(', 'function paint(');
  assert.match(api, /res\.json\(\)\.catch\(\(err\) => \{ if \(controller\.signal\.aborted\) throw err;/);
});

test('server error messages such as a lost dive are kept', () => {
  const api = slice('async function api(', 'function paint(');
  assert.match(api, /err\.surfaced = true/);
  assert.match(api, /if \(err && err\.surfaced\) throw err;/);
});

test('timer 0 while a submit is in flight shows feedback and a backstop', () => {
  const tick = slice('const tick = () => {', 'clock = setInterval(tick, 100);');
  assert.doesNotMatch(tick, /if \(left <= 0\) \{ clearInterval\(clock\); sink\(input\.value\); \}/);
  assert.match(tick, /if \(!busy\) \{ sink\(input\.value\); return; \}/);
  assert.match(tick, /Time's up/);
  assert.match(tick, /screen === 'round' && busy/);
  assert.match(tick, /trouble\('That took too long/);
});

test('request failures from the round lead to the trouble screen with a new dive', () => {
  const trouble = slice('function trouble(', 'function boot(');
  assert.match(trouble, /role="alert"/);
  assert.match(trouble, /id="newdive"/);
  const sink = slice('async function sink(text) {', 'async function miss() {');
  assert.match(sink, /catch \(err\) \{\s*trouble\(err\.message\);/);
});
