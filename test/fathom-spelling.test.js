'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const prompts = require('../lib/krillion/prompts');
const engine = require('../lib/krillion/engine');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openStore } = require('../lib/krillion/store');

const byId = new Map(prompts.map((prompt) => [prompt.id, prompt]));
const judge = (id, word) => engine.judge(byId.get(id), word, {});

test('misspellings are corrected to the bank answer and flagged as corrected', () => {
  const cases = [
    ['muscle', 'bicep', 'Biceps'],
    ['muscle', 'quadracep', 'Quadriceps'],
    ['muscle', 'tricep', 'Triceps'],
    ['muscle', 'gluts', 'Glutes'],
    ['muscle', 'hamstrng', 'Hamstring'],
    ['muscle', 'biscep', 'Biceps'],
    ['fruit', 'bannana', 'Banana'],
  ];
  for (const [id, typed, want] of cases) {
    const hit = judge(id, typed);
    assert.ok(hit, id + ' should correct ' + typed);
    assert.equal(hit.name, want, typed);
    assert.equal(hit.corrected, true, typed + ' should be marked corrected');
  }
});

test('misspellings are corrected against the WordNet vocabulary for the category', () => {
  for (const typed of ['astrofysicist', 'astrophysicst', 'astraphysicist']) {
    const hit = judge('job', typed);
    assert.ok(hit, 'job should correct ' + typed);
    assert.equal(hit.name, 'Astrophysicist');
    assert.equal(hit.corrected, true);
    assert.ok(hit.points >= 60, 'corrected fallback keeps its rarity score');
  }
  const hippo = judge('mammal', 'hipopotamus');
  assert.ok(hippo);
  assert.equal(hippo.name, 'Hippopotamus');
  assert.equal(hippo.corrected, true);
});

test('correct spellings, plurals and aliases are not labelled corrected', () => {
  for (const [id, typed] of [['muscle', 'biceps'], ['muscle', 'quads'], ['fruit', 'apples'], ['bird', 'penguins'], ['job', 'astrophysicist']]) {
    const hit = judge(id, typed);
    assert.ok(hit, typed);
    assert.ok(!hit.corrected, typed + ' should not be marked corrected');
  }
});

test('spell correction stays strict: nonsense and real words are not bent into answers', () => {
  const rejects = [
    ['job', 'xyzzy'], ['job', 'blorp'], ['job', 'asdfgh'], ['job', 'banana'], ['job', 'dog'],
    ['country', 'hungry'], ['fruit', 'zorp'], ['fruit', 'laptop'], ['dessert', 'laptop'],
    ['mammal', 'oak'], ['tree', 'banana'], ['muscle', 'glorb'], ['job', 'qwerty'],
  ];
  for (const [id, typed] of rejects) {
    assert.equal(judge(id, typed), null, id + ' should reject ' + typed);
  }
});

test('fiddle counts as violin in a school band', () => {
  const violin = judge('fun-instruments-school', 'violin');
  const fiddle = judge('fun-instruments-school', 'fiddle');
  assert.ok(fiddle);
  assert.equal(fiddle.name, 'Violin');
  assert.equal(fiddle.points, violin.points);
  assert.equal(fiddle.points, 30);
});

test('a skipped or timed-out prompt is shown as skipped', () => {
  const session = engine.newDive(prompts, () => 0.5, 1000, 'skip-test');
  const round = session.rounds[0];
  const late = engine.answerDive(session, '', round.deadline + 60000, {});
  assert.equal(late.beat.skipped, true);
  assert.equal(late.beat.tier, 'Skipped');
  engine.advanceDive(session, round.deadline + 60000, {});
  const second = session.rounds[1];
  engine.advanceDive(session, second.deadline + 60000, {});
  let summary;
  for (let i = 0; i < 10 && !(summary && summary.done); i += 1) summary = engine.advanceDive(session, Date.now() + 1e9, {});
  assert.ok(summary.rounds.every((row) => row.skipped && row.tier === 'Skipped'));
});

test('better-than percentage stays hidden until 20 different players have dived', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-pct-'));
  const store = openStore(dir);
  const summary = { score: 120, depth: 1200, band: 'Foam', share: 'x' };
  const now = Date.parse('2026-12-14T12:00:00Z');
  let stats;
  for (let i = 0; i < 19; i += 1) stats = store.finishDive('player-' + i, summary, now);
  assert.equal(stats.betterThan, null);
  stats = store.finishDive('player-0', summary, now);
  assert.equal(stats.betterThan, null, 'repeat dives by the same players do not count');
  stats = store.finishDive('player-19', summary, now);
  assert.equal(typeof stats.betterThan, 'number');
});

test('famous answers buried deep in a list score low, obscure ones stay deep', () => {
  const cities = byId.get('fun-us-cities');
  const orlando = judge('fun-us-cities', 'Orlando');
  assert.ok(orlando && orlando.points <= 15, 'Orlando ' + (orlando && orlando.points));
  assert.ok(judge('fun-us-cities', 'Miami').points <= 15);
  assert.ok(judge('fun-us-cities', 'Salt Lake City').points <= 30);
  assert.ok(judge('fun-us-cities', 'Hialeah').points >= 60);
  assert.equal(judge('fun-us-cities', 'New York').points, 10);
  assert.ok(cities);
});

test('rarity audit: no prompt scores a very common answer as Rare or deeper', () => {
  const fallback = require('../lib/krillion/fallback');
  const popularity = require('../lib/krillion/popularity');
  const flagged = [];
  for (const prompt of prompts) {
    for (const answer of prompt.answers) {
      const z = fallback.zipfOf(answer.name);
      const views = popularity.viewsOf(answer.name);
      const confirmed = views !== null && views >= 400;
      if (z >= 4.6 && confirmed) {
        const hit = engine.judge(prompt, answer.name, {});
        if (hit && hit.points >= 60) flagged.push(prompt.id + ': ' + answer.name + ' ' + hit.points);
      }
    }
  }
  assert.deepEqual(flagged, []);
});
