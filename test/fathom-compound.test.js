'use strict';

// Regression tests for the "chicken and apricot" bug: sensible multi-word
// flavour answers that the bank does not list should still dive, while nonsense
// joined by "and" must stay rejected. See lib/krillion/engine.js compoundLookup.

const test = require('node:test');
const assert = require('node:assert/strict');
const prompts = require('../lib/krillion/prompts');
const engine = require('../lib/krillion/engine');

const byId = new Map(prompts.map((prompt) => [prompt.id, prompt]));
const judge = (id, word) => engine.judge(byId.get(id), word, {});

test('unlisted flavour compounds dive on "A sausage"', () => {
  for (const typed of ['chicken and apricot', 'chicken & apricot', 'chicken and apricot sausage', 'pork and leek']) {
    const hit = judge('sausage', typed);
    assert.ok(hit, typed + ' should be accepted');
    assert.ok(hit.points > 0, typed + ' should score above a miss');
  }
});

test('"chicken and apricot" is named cleanly and not flagged as a correction', () => {
  const hit = judge('sausage', 'chicken and apricot');
  assert.equal(hit.name, 'Chicken and apricot');
  assert.ok(!hit.corrected, 'a genuine flavour is not a spelling correction');
});

test('answers already in the bank still win over the compound path', () => {
  const porkApple = judge('sausage', 'pork and apple');
  assert.ok(porkApple, 'pork and apple should be accepted');
  assert.equal(porkApple.name, 'Pork and apple sausage');
  const cumberland = judge('sausage', 'cumberland');
  assert.ok(cumberland, 'cumberland should be accepted');
  assert.equal(cumberland.name, 'Cumberland');
});

test('nonsense joined by "and" is still rejected on "A sausage"', () => {
  for (const typed of ['concrete and sadness', 'love and war', 'chorizo and nothingness']) {
    assert.equal(judge('sausage', typed), null, typed + ' must be rejected');
  }
});

test('the compound path does not accept off-category "X and Y" phrases', () => {
  // "hungry and thirsty" are real words but not in the country category.
  assert.equal(judge('country', 'hungry and thirsty'), null);
});

test('both ingredients must belong to this prompt category', () => {
  // "chicken" belongs to the sausage category but "unicorn" does not.
  assert.equal(judge('sausage', 'chicken and unicorn'), null);
});

// Requirement: the DIVE button must never fail silently. The client shows the
// reason it gets back, so answerDive must always hand a rejection a message.
test('every rejection carries a human-readable reason for the client to show', () => {
  const now = 2_000_000;
  const session = engine.newDive(prompts, () => 0.1, now, 'reasons');
  const blank = engine.answerDive(session, '', now + 1000, {});
  assert.equal(blank.accepted, false);
  assert.ok(blank.reason && typeof blank.reason === 'string', 'blank answer has a reason');
  const bogus = engine.answerDive(session, 'zzzqxwerty', now + 1000, {});
  assert.equal(bogus.accepted, false);
  assert.ok(bogus.reason && typeof bogus.reason === 'string', 'rejected answer has a reason');
});

test('an accepted flavour compound records a crowd key and scores', () => {
  const sausage = byId.get('sausage');
  const session = { id: 's', index: 0, rounds: [{ prompt: sausage, deadline: 100000, result: null }], score: 0, over: false };
  const out = engine.answerDive(session, 'chicken and apricot', 1000, {});
  assert.ok(out.beat, 'the compound is accepted as a beat');
  assert.equal(out.beat.accepted, true);
  assert.ok(out.beat.points > 0);
  assert.ok(out.record && out.record.key, 'the accepted compound is recorded for crowd rarity');
});
