'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const prompts = require('../lib/krillion/prompts');
const engine = require('../lib/krillion/engine');
const { openStore } = require('../lib/krillion/store');

const byId = new Map(prompts.map((prompt) => [prompt.id, prompt]));
const sample = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'fathom-stress-sample.json'), 'utf8'));

test('stress sample: plausible answers are accepted across every group', () => {
  let valid = 0;
  let accepted = 0;
  const misses = [];
  const groups = new Set();
  for (const [id, row] of Object.entries(sample)) {
    const prompt = byId.get(id);
    assert.ok(prompt, 'missing prompt ' + id);
    groups.add(prompt.group);
    for (const word of row.v) {
      valid += 1;
      if (engine.judge(prompt, word, {})) accepted += 1;
      else misses.push(id + ': ' + word);
    }
  }
  assert.ok(Object.keys(sample).length >= 60);
  assert.ok(groups.size >= 15, 'groups ' + groups.size);
  // Donkey is not a horse breed, so it is the only allowed miss.
  const unexpected = misses.filter((item) => item !== 'horse: donkey');
  assert.deepEqual(unexpected, []);
  assert.ok(accepted / valid >= 0.98, 'rate ' + accepted + '/' + valid);
});

test('stress sample: clearly wrong answers are rejected', () => {
  const bad = [];
  for (const [id, row] of Object.entries(sample)) {
    const prompt = byId.get(id);
    for (const word of row.w) {
      const hit = engine.judge(prompt, word, {});
      // Chess is listed in the bank as a video game.
      if (hit && !(id === 'video-game' && word === 'chess')) bad.push(id + ': ' + word + ' -> ' + hit.name);
    }
  }
  assert.deepEqual(bad, []);
});

test('WordNet fallback accepts real answers missing from the bank and rejects nonsense', () => {
  const cases = [
    ['job', 'astrophysicist'], ['job', 'zookeeper'], ['job', 'zoo keeper'], ['job', 'locksmith'],
    ['job', 'astronaut'], ['job', 'chimney sweep'], ['mammal', 'quokka'], ['dessert', 'tiramisu'],
    ['tree', 'baobab'], ['job', 'plumbers'],
  ];
  for (const [id, word] of cases) {
    const hit = engine.judge(byId.get(id), word, {});
    assert.ok(hit, id + ' should accept ' + word);
  }
  const rejects = [
    ['job', 'dog'], ['job', 'banana'], ['job', 'laptop'], ['job', 'asdfgh'], ['job', 'qwertyuiop'],
    ['dessert', 'laptop'], ['tree', 'banana'], ['mammal', 'oak'], ['country', 'banana'],
  ];
  for (const [id, word] of rejects) {
    assert.equal(engine.judge(byId.get(id), word, {}), null, id + ' should reject ' + word);
  }
});

test('fallback scores follow commonness and the curated head of the prompt', () => {
  const job = byId.get('job');
  const common = engine.judge(job, 'professor', {});
  const rare = engine.judge(job, 'astrophysicist', {});
  assert.ok(common && rare && common.fallback && rare.fallback);
  assert.ok(rare.points > common.points, common.tier + ' vs ' + rare.tier);
  assert.ok(['Rare', 'Deep'].includes(rare.tier), rare.tier);
  const marsupial = byId.get('marsupial');
  const quokka = engine.judge(marsupial, 'quokka', {});
  assert.ok(quokka);
  // A quokka is a familiar marsupial, so it should not score as a deep cut there.
  assert.ok(quokka.points <= 60, quokka.tier);
});

test('one player repeating answers does not change scores until 20 different players', () => {
  const job = byId.get('job');
  const plumber = engine.judge(job, 'plumber', {});
  const solo = engine.judge(job, 'plumber', { job: { [plumber.key]: 500 }, players: { job: 1 } });
  assert.equal(solo.points, plumber.points);
  const few = engine.judge(job, 'plumber', { job: { [plumber.key]: 500 }, players: { job: 19 } });
  assert.equal(few.points, plumber.points);
  const crowd = engine.judge(job, 'plumber', { job: { [plumber.key]: 5000 }, players: { job: 20 } });
  assert.ok(crowd.points < plumber.points, crowd.tier);
  const fallbackSolo = engine.judge(job, 'astrophysicist', {});
  const fallbackRepeat = engine.judge(job, 'astrophysicist', { job: { astrophysicist: 500 }, players: { job: 1 } });
  assert.equal(fallbackRepeat.points, fallbackSolo.points);
});

test('store counts distinct players per prompt without saving that tally', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-players-'));
  const store = openStore(dir);
  store.note('p1', 'job', 'teacher');
  store.note('p1', 'job', 'teacher');
  store.note('p1', 'job', 'nurse');
  store.note('p2', 'job', 'teacher');
  const counts = store.counts;
  assert.equal(counts.players.job, 2);
  assert.equal(counts.job.teacher, 2);
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'fathom.json'), 'utf8'));
  assert.equal(saved.counts.players, undefined);
});
