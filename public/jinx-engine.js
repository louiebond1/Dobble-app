// One set of rules for the two-phone server and offline play.
(function (root) {
  'use strict';
  const names = ['Louie','Ariel'];
  const clean = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toUpperCase().replace(/&/g,'AND').replace(/[^A-Z0-9]/g,'');
  function deal(packs, seed) {
    // Deterministic daily deal. Both clients can deal from the public seed.
    let state = Math.imul(seed ^ (seed >>> 16), 0x9e3779b1) >>> 0;
    function pick(list) {
      state = (Math.imul(1664525,state) + 1013904223) >>> 0;
      return list[Math.floor(state / 4294967296 * list.length)];
    }
    return packs.map(group => {
      const {title,words} = pick(group);
      const letters = {};
      for (const word of words) (letters[clean(word.name)[0]] ||= []).push(word);
      const slots = [1,3,5].map(points => {
        const options = Object.keys(letters).filter(key => {
          const n = letters[key].length;
          return (n === 1 ? 5 : n <= 3 ? 3 : 1) === points;
        });
        if (!options.length) throw Error('Check letter counts for '+title);
        const letter = pick(options);
        return {letter, points, words:letters[letter]};
      });
      return {title, slots};
    });
  }
  function resolve(round, input) {
    const key = clean(input);
    if (!key) return null;
    for (const aliases of [false,true]) {
      for (const slot of round.slots) {
        const found = slot.words.find(w => aliases
          ? w.aliases?.some(a => clean(a) === key)
          : clean(w.name) === key);
        if (found) return {answer:found.name, points:slot.points};
      }
    }
    return null;
  }
  function newGame(packs,seed) {
    return {seed,rounds:deal(packs,seed),history:[],picks:[null,null],ready:[false,false]};
  }
  function doubled(game,seat) {
    return game.history.some(r => r.plays[seat].double);
  }
  function lock(game,seat,move) {
    const round = game.rounds[game.history.length];
    if (!round || game.picks[seat] || !move || typeof move.answer !== 'string' ||
      move.answer.length > 100 || !['jinx','split'].includes(move.call) ||
      typeof move.double !== 'boolean' || (move.double && doubled(game,seat))) return false;
    const match = resolve(round, move.answer);
    if (!match) return false;
    game.picks[seat] = {...match,call:move.call,double:move.double};
    if (game.picks.every(Boolean)) {
      const same = game.picks[0].answer === game.picks[1].answer;
      const plays = game.picks.map(p => {
        const base = same ? 0 : p.points;
        const bonus = p.call === (same ? 'jinx' : 'split') ? (same ? 9 : 2) : 0;
        return {...p,base,bonus,score:(base+bonus)*(p.double ? 2 : 1)};
      });
      game.history.push({title:round.title,same,plays});
    }
    return true;
  }
  function view(game) {
    // No individual answer, call or multiplier leaves the referee before reveal.
    return {seed:game.seed,history:game.history,ready:game.ready.slice(),locked:game.picks.map(Boolean)};
  }
  function advance(game,seat) {
    if (!game.picks.every(Boolean) || game.ready[seat]) return false;
    game.ready[seat] = true;
    if (game.ready.every(Boolean)) {
      game.ready = [false,false];
      game.picks = [null,null];
    }
    return true;
  }
  const api = { names, clean, deal, resolve, newGame, doubled, lock, view, advance };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Jinx = api;
})(globalThis);
