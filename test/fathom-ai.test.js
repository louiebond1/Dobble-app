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
const { createChecker } = require('../lib/krillion/ai');
const mount = require('../lib/krillion');

const sausage = prompts.find((prompt) => prompt.id === 'sausage');

// A stand-in for the Anthropic client: answers from a table, counts calls.
function fakeClient(table, { delay = 0, fail = false } = {}) {
  const calls = [];
  return {
    calls,
    beta: {
      messages: {
        async create(params) {
          calls.push(params);
          if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
          if (fail) throw new Error('network down');
          const typed = JSON.parse(params.messages[0].content.split('Typed answer: ')[1]);
          const verdict = table[typed.toLowerCase()] || { valid: false, name: typed, band: 'common' };
          return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(verdict) }] };
        },
      },
    },
  };
}

test('the bank alone rejects chicken and apricot, which is why the AI check exists', () => {
  assert.equal(engine.judge(sausage, 'chicken and apricot', {}), null);
});

test('an AI-approved answer scores on the bank tiers', () => {
  const hit = engine.aiHit(sausage, { valid: true, name: 'Chicken and apricot sausage', band: 'rare' }, {});
  assert.equal(hit.name, 'Chicken and apricot sausage');
  assert.equal(hit.points, 60);
  assert.equal(hit.tier, 'Rare');
  assert.equal(engine.aiHit(sausage, { valid: false, name: 'x', band: 'rare' }, {}), null);
  assert.equal(engine.aiHit(sausage, null, {}), null);
});

test('the checker caches verdicts, shares in-flight requests and survives failures', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-ai-'));
  const client = fakeClient({ 'chicken and apricot': { valid: true, name: 'Chicken and apricot sausage', band: 'rare' } }, { delay: 20 });
  const checker = createChecker({ client, dir });
  const [a, b] = await Promise.all([checker.check(sausage, 'chicken and apricot'), checker.check(sausage, 'Chicken & Apricot')]);
  assert.equal(a.valid, true);
  assert.deepEqual(a, b);
  assert.equal(client.calls.length, 1);
  await checker.check(sausage, 'chicken and apricot');
  assert.equal(client.calls.length, 1);
  // The request asks for structured JSON and keeps the typed text out of the instructions.
  assert.equal(client.calls[0].output_config.format.type, 'json_schema');
  assert.match(client.calls[0].messages[0].content, /Prompt: A sausage/);

  await new Promise((resolve) => setTimeout(resolve, 1200));
  const reopened = createChecker({ client: fakeClient({}), dir });
  assert.equal((await reopened.check(sausage, 'chicken and apricot')).valid, true);

  const broken = createChecker({ client: fakeClient({}, { fail: true }), file: null });
  assert.equal(await broken.check(sausage, 'anything'), null);
  const off = createChecker({ client: null, file: null });
  assert.equal(off.enabled, false);
  assert.equal(await off.check(sausage, 'anything'), null);
});

function serve(options) {
  const app = express();
  const handles = mount(app, null, options);
  const server = http.createServer(app);
  return new Promise((resolve) => server.listen(0, () => resolve({ server, handles, base: `http://127.0.0.1:${server.address().port}` })));
}

async function post(base, route, body) {
  const res = await fetch(base + route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return res.json();
}

test('a solo dive accepts chicken and apricot for a sausage through the AI check', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-ai-'));
  const client = fakeClient({ 'chicken and apricot': { valid: true, name: 'Chicken and apricot sausage', band: 'very_rare' } });
  const ai = createChecker({ client, file: null });
  const { server, handles, base } = await serve({ store: openStore(dir), ai, prompts });
  try {
    const dive = await post(base, '/api/fathom/dive', {});
    // Put the sausage prompt first in this dive.
    const session = handles.sessions.get(dive.diveId);
    session.rounds[0].prompt = sausage;

    const bad = await post(base, '/api/fathom/answer', { diveId: dive.diveId, text: 'my car keys' });
    assert.equal(bad.accepted, false);

    const known = client.calls.length;
    const beat = await post(base, '/api/fathom/answer', { diveId: dive.diveId, text: 'chicken and apricot' });
    assert.equal(beat.accepted, true);
    assert.equal(beat.answer, 'Chicken and apricot sausage');
    assert.equal(beat.points, 85);
    assert.equal(client.calls.length, known + 1);

    // Bank answers never reach the AI.
    const next = await post(base, '/api/fathom/next', { diveId: dive.diveId });
    session.rounds[1].prompt = sausage;
    assert.equal(next.done, false);
    const before = client.calls.length;
    const banger = await post(base, '/api/fathom/answer', { diveId: dive.diveId, text: 'banger' });
    assert.equal(banger.accepted, true);
    assert.equal(client.calls.length, before);
  } finally {
    server.close();
  }
});

test('with the AI unreachable the answer is simply not on the list', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fathom-ai-'));
  const ai = createChecker({ client: fakeClient({}, { fail: true }), file: null });
  const { server, handles, base } = await serve({ store: openStore(dir), ai, prompts });
  try {
    const dive = await post(base, '/api/fathom/dive', {});
    handles.sessions.get(dive.diveId).rounds[0].prompt = sausage;
    const beat = await post(base, '/api/fathom/answer', { diveId: dive.diveId, text: 'chicken and apricot' });
    assert.equal(beat.accepted, false);
  } finally {
    server.close();
  }
});

test('party mode accepts an AI-approved answer and blocks it being said twice', () => {
  const room = engine.createParty('ABCD');
  engine.addPlayer(room, { id: 'p1', name: 'Ana', token: 't1' });
  engine.addPlayer(room, { id: 'p2', name: 'Bo', token: 't2' });
  engine.beginParty(room, 0, () => 0.1, prompts);
  room.phase = 'play';
  room.freezeUntil = 0;
  room.promptId = 'sausage';
  const hit = engine.aiHit(sausage, { valid: true, name: 'Chicken and apricot sausage', band: 'rare' }, {});
  hit.promptId = 'sausage';
  const first = room.players[room.turn].id;
  const ok = engine.sayParty(room, first, 'chicken and apricot', 1, () => 0.1, prompts, {}, hit);
  assert.equal(ok.ok, true);
  const second = room.players[room.turn].id;
  const again = engine.sayParty(room, second, 'chicken and apricot', 2, () => 0.1, prompts, {}, hit);
  assert.equal(again.error, 'Already said.');
  // A verdict for another prompt is ignored.
  const stale = { ...hit, promptId: 'fruit' };
  assert.equal(engine.sayParty(room, second, 'chicken and apricot', 3, () => 0.1, prompts, {}, stale).error, 'Not in this set.');
});
