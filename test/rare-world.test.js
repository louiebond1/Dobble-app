const test = require('node:test');
const assert = require('node:assert/strict');
const { makeDecks, shuffledQuiz } = require('../public/rare-decks');
const { COUNTRIES } = require('../lib/countries');
const decks = makeDecks(COUNTRIES);
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/&/g,'and').replace(/[^a-z0-9]/g,'');

test('world questions have distinct prompts and unambiguous answers in all four tiers',()=>{
  assert.equal(new Set(decks.map(d=>d.title)).size,decks.length);
  for(const d of decks){
    assert.doesNotMatch(d.title,/Doodle Duel|Dobble|Jinx|Louie|Ariel/i);
    assert.deepEqual(new Set(d.words.map(w=>w.tier)),new Set([0,1,2,3]));
    const seen = new Map();
    for(const w of d.words)for(const answer of [w.name,...w.aliases]){
      const key=norm(answer);
      assert.ok(key);
      if(seen.has(key))assert.equal(seen.get(key),w.name,d.title);
      seen.set(key,w.name);
    }
  }
});

test('play through the whole pack and change subjects between questions',()=>{
  let last;
  for(let i=0;i<30;i++){
    const bag=shuffledQuiz(decks,last);
    assert.equal(new Set(bag).size,decks.length);
    while(bag.length){
      const next=bag.pop();
      assert.notEqual(last?.topic,next.topic);
      last=next;
    }
  }
});

test('country aliases and difficult geography answers are accepted',()=>{
  const has=(phrase,word)=>decks.find(d=>d.title.includes(phrase)).words
    .some(w=>[w.name,...w.aliases].includes(word));
  assert.ok(has('borders Brazil','France'));
  assert.ok(has('borders Brazil','French Guiana'));
  assert.ok(has('the G20','USA'));
  assert.ok(has('Mediterranean Sea','Turkey'));
  assert.ok(!has('borders Brazil','Chile'));
});
