'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../lib/krillion/engine');
const mount = require('../lib/krillion/duel');

test('shared duel locks answers, reveals together, advances together and reconnects', () => {
  let t = 1000;
  const bank = Array.from({length: 24}, (_, i) => engine.compile({
    id: 'duel-fixture-' + i, text: 'Name a fruit ' + i,
    type: ['classic','playful','curveball'][i % 3], difficulty: ['easy','medium','hard'][i % 3],
    group: 'group-' + i,
    answers: ['Apple','Banana','Pear','Orange','Plum','Cherry','Mango','Guava','Kiwi','Peach','Apricot','Fig','Lemon','Lime','Grape','Melon'].map((name, j) => ({name, weight: j+1}))
  }));
  let connected;
  const io = { of: () => ({ on: (event, callback) => { connected = callback; } }) };
  const seen = [];
  const noted = [];
  const finishes = [];
  const store = { counts: {}, seenPrompts: () => [],
    rememberPrompts: (id, name, ids) => seen.push({id,name,ids}),
    note: (...args) => noted.push(args), finishDive: (...args) => finishes.push(args) };
  const controller = mount(io, bank, store, () => t, () => 0.35);
  function client(name, token) {
    const handlers = {};
    const messages = {};
    const socket = { on: (e, fn) => handlers[e] = fn, emit: (e, data) => messages[e] = data };
    connected(socket);
    handlers.join({name, token});
    return { handlers, messages, state: () => messages.state, send: (event, text) => {
      const s = messages.state;
      handlers[event]({ matchId: s.matchId, index: s.index, text });
    } };
  }
  try {
    const l = client('Louie');
    let a = client('Ariel');
    l.send('ready');
    assert.equal(l.state().phase, 'lobby');
    a.send('ready');
    assert.equal(l.state().phase, 'play');
    assert.equal(l.state().prompt, a.state().prompt);
    assert.equal(l.state().deadline, a.state().deadline);
    assert.deepEqual(seen[0].ids, seen[1].ids);
    l.send('answer', 'Apple');
    assert.equal(l.state().locked, true);
    assert.equal(a.state().phase, 'play');
    assert.equal(a.state().players[0].result, null);
    assert.equal(a.state().players[0].score, 0);
    assert.equal(noted.length, 0);
    const token = a.messages.ticket.token;
    a.handlers.disconnect();
    a = client('Ariel', token);
    assert.equal(a.state().prompt, l.state().prompt);
    assert.equal(a.state().players[0].locked, true);
    a.send('answer', 'Apple');
    assert.equal(l.state().phase, 'reveal');
    assert.equal(a.state().phase, 'reveal');
    assert.equal(a.state().players[0].result.answer, 'Apple');
    assert.equal(a.state().players[0].score, a.state().players[1].score);
    assert.equal(noted.length, 2);
    l.send('ready');
    assert.equal(l.state().index, 1);
    a.send('ready');
    assert.equal(l.state().index, 2);
    assert.equal(l.state().prompt, a.state().prompt);
    assert.equal(l.state().deadline, a.state().deadline);
    // One player times out, the other had locked in.
    l.send('answer', 'Apple');
    t = l.state().deadline + 1;
    a.send('answer', 'Banana');
    assert.equal(a.state().phase, 'reveal');
    assert.equal(a.state().players[1].result.missed, true);
    for (let i = 3; i <= 7; i++) {
      l.send('ready'); a.send('ready');
      assert.equal(l.state().index, i);
      assert.equal(l.state().prompt, a.state().prompt);
      l.send('answer', 'Apple'); a.send('answer', 'Apple');
      assert.equal(l.state().phase, i === 7 ? 'done' : 'reveal');
    }
    assert.equal(l.state().players[0].rounds.length, 7);
    assert.equal(finishes.length, 2);
    l.send('ready'); a.send('ready');
    assert.equal(l.state().phase, 'play');
    assert.equal(l.state().index, 1);
  } finally { controller.close(); }
});
