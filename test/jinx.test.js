const test = require('node:test');
const assert = require('node:assert/strict');
const packs = require('../lib/jinx-deck');
const J = require('../public/jinx-engine');

test('daily deal is deterministic, uses three distinct rarity bands and ends in the personal deck', () => {
  const seen = new Set();
  for (let seed=20500;seed<21500;seed++) {
    const rounds = J.deal(packs,seed);
    assert.deepEqual(rounds,J.deal(packs,seed));
    assert.equal(rounds.length,5);
    assert.match(rounds.at(-1).title,/Dobble/);
    for (const round of rounds) {
      seen.add(round.title);
      assert.deepEqual(round.slots.map(s=>s.points),[1,3,5]);
      assert.equal(new Set(round.slots.map(s=>s.letter)).size,3);
      for (const slot of round.slots) {
        for (const w of slot.words) assert.deepEqual(J.resolve(round,w.name.toLowerCase()),{answer:w.name,points:slot.points});
      }
    }
  }
  assert.equal(seen.size,packs.flat().length);
});
test('only accepted answers count, aliases and punctuation resolve to the same card', () => {
  const round = {slots:[{points:5,words:[{name:'Crème brûlée',aliases:['pudding']}]}]};
  assert.deepEqual(J.resolve(round,'creme-brulee'),J.resolve(round,'pudding'));
  assert.equal(J.resolve(round,'xyz'),null);
});
test('answers stay secret until both lock and a matching answer cancels base points', () => {
  const g=J.newGame(packs,7);
  const pick={answer:g.rounds[0].slots[2].words[0].name,call:'jinx',double:true};
  assert.equal(J.lock(g,0,{...pick,answer:'bogus'}),false);
  assert.equal(J.lock(g,0,pick),true);
  assert.equal(J.lock(g,0,pick),false);
  assert.equal(J.advance(g,1),false);
  assert.deepEqual(J.view(g),{seed:7,locked:[true,false],ready:[false,false],history:[]});
  assert.equal(J.lock(g,1,{...pick,call:'split',double:false}),true);
  assert.deepEqual(g.history[0].plays.map(p=>p.score),[18,0]);
  assert.equal(J.advance(g,0),true);
  assert.equal(J.advance(g,0),false);
  assert.equal(J.advance(g,1),true);
  const next={...pick,answer:g.rounds[1].slots[2].words[0].name};
  assert.equal(J.lock(g,0,next),false);
  assert.equal(J.lock(g,0,{...next,double:false}),true);
  assert.equal(J.lock(g,1,{...next,answer:g.rounds[1].slots[1].words[0].name,call:'split'}),true);
  assert.deepEqual(g.history[1].plays.map(p=>p.score),[5,10]);
});
