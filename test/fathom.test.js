'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const prompts = require('../lib/krillion/prompts');
const engine = require('../lib/krillion/engine');
const { openStore } = require('../lib/krillion/store');
const mount = require('../lib/krillion');

const fruit = prompts.find((prompt) => prompt.id === 'fruit');
const states = prompts.find((prompt) => prompt.id === 'us-state');
const europe = prompts.find((prompt) => prompt.id === 'europe');

test('the bank is large, closed, and fair on day one', () => {
  assert.ok(prompts.length >= 40);
  assert.equal(states.answers.length, 50);
  assert.ok(europe.answers.length >= 40);
  for (const prompt of prompts) {
    const board = engine.scoreboard(prompt, {});
    const weights = prompt.answers.map((answer) => answer.weight);
    const min = Math.min(...weights);
    assert.equal(weights.filter((weight) => weight === min).length, 1, prompt.id);
    const gem = engine.judge(prompt, prompt.answers.find((answer) => answer.weight === min).name, {});
    assert.equal(gem.points, 100, prompt.id);
    assert.equal(gem.tier, 'Gem');
    const heaviest = prompt.answers.reduce((best, answer) => answer.weight > best.weight ? answer : best);
    assert.equal(engine.judge(prompt, heaviest.name, {}).points, 10, prompt.id);
  }
  assert.equal(engine.judge(fruit, 'oranges', {}).name, 'Orange');
  assert.equal(engine.judge(fruit, 'a banana', {}).name, 'Banana');
  assert.equal(engine.judge(states, 'North Dakota', {}).points, 100);
  assert.equal(engine.judge(europe, 'Belgium', {}).name, 'Belgium');
  assert.equal(engine.judge(prompts.find((prompt) => prompt.id === 'sport'), 'soccer', {}).name, 'Football');
  assert.equal(engine.suggest(fruit, 'bannana'), 'Banana');
  assert.equal(engine.judge(fruit, 'bannana', {}), null);
  assert.equal(engine.suggest(fruit, 'zzzzzz'), null);
});

test('plays on the volume can pull a gem out of the trench', () => {
  assert.equal(engine.judge(fruit, 'salak', { fruit: { salak: 2 } }).points, 100);
  const popular = engine.judge(fruit, 'salak', { fruit: { salak: 80 } });
  assert.equal(popular.points, 10);
  assert.equal(popular.tier, 'Foam');
});

test('a dive is seven prompts and the clock is final', () => {
  let now = 1_000_000;
  const session = engine.newDive(prompts, () => 0.1, now, 'd1');
  assert.equal(session.rounds.length, 7);
  const first = engine.answerDive(session, 'not-a-real-answer', now + 1000, {});
  assert.equal(first.accepted, false);
  assert.equal(session.rounds[0].result, null);
  const late = engine.answerDive(session, session.rounds[0].prompt.answers[0].name, now + 40000, {});
  assert.equal(late.beat.missed, true);
  assert.equal(late.beat.points, 0);
  const again = engine.newDive(prompts, () => 0.2, now, 'd2');
  assert.equal(again.rounds.length, 7);
  assert.notEqual(again, session);
});

test('party passes a shared fuse, rejects repeats, and pops a heart', () => {
  const rolls = [0, 0, 0.2, 0.4];
  const random = () => rolls.shift() ?? 0;
  const state = engine.createParty('WAVE');
  engine.addPlayer(state, { id: 'lou', name: 'Lou', token: 'L' });
  engine.addPlayer(state, { id: 'ari', name: 'Ari', token: 'A' });
  assert.equal(engine.beginParty(state, 0, random, prompts).ok, true);
  assert.equal(state.phase, 'countdown');
  assert.equal(engine.pump(state, 2999, random, prompts), false);
  assert.equal(engine.pump(state, 3000, random, prompts), true);
  assert.equal(state.phase, 'play');
  assert.equal(state.fuseMs, 10000);
  const prompt = prompts.find((item) => item.id === state.promptId);
  const hidden = JSON.stringify(engine.partyView(state, 'lou', 3000, prompts));
  assert.equal(hidden.includes(prompt.answers.at(-1).name), false);
  assert.equal(hidden.includes('"token"'), false);
  const said = engine.sayParty(state, 'lou', prompt.answers[0].name, 3000, random, prompts, {});
  assert.equal(said.ok, true);
  assert.match(engine.sayParty(state, 'ari', prompt.answers[0].name, 3200, random, prompts, {}).error, /Already/);
  assert.match(engine.sayParty(state, 'ari', 'not-in-the-set', 3300, random, prompts, {}).error, /Not in this set/);
  state.fuseStart = 3000;
  state.fuseMs = 10000;
  state.turn = 1;
  assert.equal(engine.pump(state, 12999, random, prompts), false);
  assert.equal(engine.pump(state, 13000, random, prompts), true);
  assert.equal(state.players[1].hearts, 1);
  assert.equal(state.freezeUntil, 13000 + 1500);
  const player = { hearts: 2, meter: 0 };
  assert.equal(engine.grant(player, 599), 0);
  assert.equal(engine.grant(player, 1), 1);
  assert.equal(player.hearts, 3);
  engine.grant(player, 600 * 8);
  assert.equal(player.hearts, 5);
});

test('answer counts and streaks persist on disk and a second dive is allowed', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-'));
  const store = openStore(dir);
  let now = Date.parse('2026-12-14T12:00:00Z');
  const app = express();
  mount(app, null, { store, now: () => now });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (pathName, body) => fetch(base + pathName, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }).then(async (res) => ({ status: res.status, body: await res.json() }));
  try {
    const first = await post('/api/fathom/dive', {});
    assert.equal(first.status, 200);
    assert.equal(first.body.total, 7);
    const dealt = prompts.find((prompt) => prompt.text === first.body.prompt);
    const packed = JSON.stringify(first.body).toLowerCase();
    for (const answer of dealt.answers) assert.equal(packed.includes(answer.name.toLowerCase()), false, answer.name);
    const rejected = await post('/api/fathom/answer', { diveId: first.body.diveId, text: 'zzzz-nope' });
    assert.equal(rejected.body.accepted, false);
    const top = dealt.answers.reduce((best, answer) => answer.weight > best.weight ? answer : best);
    const good = await post('/api/fathom/answer', { diveId: first.body.diveId, text: top.name });
    assert.equal(good.body.accepted, true);
    assert.equal(good.body.points, 10);
    const again = await post('/api/fathom/dive', { playerId: first.body.playerId });
    assert.equal(again.status, 200);
    assert.notEqual(again.body.diveId, first.body.diveId);
    now += 40000;
    const missed = await post('/api/fathom/answer', { diveId: again.body.diveId, text: 'apple' });
    assert.equal(missed.body.missed, true);
    for (let i = 0; i < 7; i += 1) await post('/api/fathom/next', { diveId: first.body.diveId });
    const done = await post('/api/fathom/next', { diveId: first.body.diveId });
    assert.equal(done.body.done, true);
    assert.equal(done.body.streak, 1);
    assert.match(done.body.share, /Fathom ∞ #1/);
    const reopened = openStore(dir);
    assert.equal(reopened.dives, 1);
    assert.ok(reopened.counts[dealt.id][engine.normalize(top.name)] >= 1);
    const nextDay = openStore(dir);
    nextDay.finishDive(first.body.playerId, { score: 20, depth: 200, band: 'Foam', share: 'x' }, Date.parse('2026-12-15T12:00:00Z'));
    assert.equal(nextDay.card(first.body.playerId).streak, 2);
    nextDay.finishDive(first.body.playerId, { score: 20, depth: 200, band: 'Foam', share: 'x' }, Date.parse('2026-12-17T12:00:00Z'));
    assert.equal(nextDay.card(first.body.playerId).streak, 1);
  } finally {
    server.close();
  }
});

test('outbound Krillion links and Jinx are gone and Fathom remains', () => {
  const index = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const page = fs.readFileSync(path.join(__dirname, '../public/fathom.html'), 'utf8');
  const server = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8');
  assert.equal(index.includes('krillion.io'), false);
  assert.equal(page.includes('krillion.io'), false);
  assert.equal(index.includes('jinx'), false);
  assert.equal(server.includes("require('./lib/jinx')"), false);
  assert.equal(fs.existsSync(path.join(__dirname, '../public/jinx.html')), false);
  assert.match(index, /href="\/fathom"/);
  assert.match(page, /Fathom/);
});
