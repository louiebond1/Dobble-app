'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const engine = require('../lib/krillion/engine');
const prompts = require('../lib/krillion/prompts');
const { openStore } = require('../lib/krillion/store');

function toyPrompt(id, type, difficulty, group) {
  return {
    id,
    text: `A ${group} ${type}`,
    type,
    difficulty,
    group,
    answers: Array.from({ length: 16 }, (_, index) => ({
      name: `${id} answer ${index}`,
      weight: 1000 - index * 10,
    })),
  };
}

function toyBank() {
  const made = [];
  const groups = ['food', 'animal', 'place', 'people', 'culture', 'word', 'sport', 'object', 'nature', 'science', 'name', 'home'];
  for (const group of groups) {
    made.push(toyPrompt(`classic-${group}`, 'classic', 'easy', group));
    made.push(toyPrompt(`play-${group}`, 'playful', 'medium', group));
    made.push(toyPrompt(`curve-${group}`, 'curveball', 'hard', group));
  }
  return engine.compileAll(made);
}

function assertMix(dealt) {
  assert.equal(dealt.prompts.length, 7);
  const types = dealt.prompts.map((prompt) => prompt.type);
  assert.ok(types.filter((type) => type === 'classic').length >= 3);
  assert.ok(types.filter((type) => type === 'playful').length >= 2);
  assert.equal(types.filter((type) => type === 'curveball').length, 1);
  assert.equal(new Set(dealt.prompts.map((prompt) => prompt.group)).size, 7);
  for (const prompt of dealt.prompts) {
    if (prompt.type === 'classic') assert.notEqual(prompt.difficulty, 'hard');
  }
}

test('a seven prompt dive mixes easy classics, playful prompts, and one curveball', () => {
  const bank = toyBank();
  for (const seed of [0.1, 0.17, 0.42, 0.83]) {
    assertMix(engine.dealMix(bank, () => seed, []));
  }
});

test('the live bank deals a mixed dive with no similar pair', () => {
  for (const seed of [0.13, 0.37, 0.61, 0.88]) {
    assertMix(engine.dealMix(prompts, () => seed, []));
  }
});

test('a player does not see a prompt again until the pool has been used', () => {
  const bank = toyBank();
  const seen = [];
  const used = new Set();
  while (seen.length + 7 <= bank.length) {
    const dealt = engine.dealMix(bank, () => 0.27, seen);
    assert.equal(dealt.reset, false);
    for (const id of dealt.ids) {
      assert.equal(used.has(id), false, id);
      used.add(id);
      seen.push(id);
    }
  }
  const leftover = bank.map((prompt) => prompt.id).filter((id) => !seen.includes(id));
  assert.ok(leftover.length > 0);
  assert.ok(leftover.length < 7);
  const wrap = engine.dealMix(bank, () => 0.27, seen);
  assert.equal(wrap.reset, true);
  for (const id of leftover) assert.ok(wrap.ids.includes(id), id);
  const again = engine.dealMix(bank, () => 0.27, wrap.ids);
  if (!again.reset) {
    for (const id of again.ids) assert.equal(wrap.ids.includes(id), false);
  }
});

test('seen prompts are stored for the player and their name', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-seen-'));
  const store = openStore(dir);
  store.rememberPrompts('player-1', 'Lou', ['fruit', 'tree'], false);
  assert.deepEqual(store.seenPrompts('player-1', '').sort(), ['fruit', 'tree']);
  assert.deepEqual(store.seenPrompts('player-2', 'Lou').sort(), ['fruit', 'tree']);
  store.rememberPrompts('player-1', 'Lou', ['bird'], false);
  assert.ok(store.seenPrompts('player-2', 'lou').includes('bird'));
  store.rememberPrompts('player-1', 'Lou', ['cake'], true);
  assert.deepEqual(store.seenPrompts('player-1', '').sort(), ['cake']);
  const reopened = openStore(dir);
  assert.deepEqual(reopened.seenPrompts('player-1', 'Lou').sort(), ['cake']);
});
