'use strict';

const crypto = require('crypto');
const engine = require('./engine');
const NAMES = ['Louie', 'Ariel'];

// One shared head-to-head table, with a private seat on each device.
function mountDuel(io, bank, store, now, random) {
  const nsp = io.of('/fathom-duel');
  const seats = new Map();
  let match = null;
  let idleSince = now();
  const connected = () => NAMES.every(name => seats.get(name)?.socket);
  const view = (name) => {
    const own = seats.get(name);
    const playing = match && match.phase === 'play';
    const revealed = match && (match.phase === 'reveal' || match.phase === 'done');
    const session = match?.sessions[name];
    const round = session?.rounds[session.index];
    return {
      phase: match?.phase || 'lobby', you: name, matchId: match?.id,
      index: session ? session.index + 1 : 0, total: session?.rounds.length || engine.ROUNDS,
      prompt: round?.prompt.text, promptId: round?.prompt.id, deadline: round?.deadline,
      serverNow: now(), locked: !!round?.result,
      players: NAMES.map(n => {
        const s = seats.get(n);
        const dive = match?.sessions[n];
        const r = dive?.rounds[dive.index];
        return {
          name: n, connected: !!s?.socket, ready: !!s?.ready,
          locked: !!r?.result,
          score: dive ? dive.score - (playing ? (r?.result?.points || 0) : 0) : 0,
          result: revealed && r?.result ? { answer: r.result.answer, points: r.result.points, tier: r.result.tier, tierId: r.result.tierId, missed: r.result.missed } : null,
          rounds: match?.phase === 'done' ? dive.rounds.map(x => ({ prompt: x.prompt.text, answer: x.result?.answer, points: x.result?.points || 0 })) : undefined,
        };
      }),
      // Never expose either answer, its points, or scoring hints before reveal.
      waiting: !own?.socket || !connected(),
    };
  };
  function broadcast() {
    for (const [name, seat] of seats) seat.socket?.emit('state', view(name));
  }
  function snapshotCounts() {
    const counts = store.counts;
    const snapshot = JSON.parse(JSON.stringify(counts));
    if (counts.players) snapshot.players = { ...counts.players };
    return snapshot;
  }
  function start() {
    const seen = NAMES.flatMap(n => {
      const s = seats.get(n);
      return [...s.seen, ...store.seenPrompts(s.playerId, n)];
    });
    const id = crypto.randomUUID();
    const t = now();
    const a = engine.newDive(bank, random, t, id, [...new Set(seen)]);
    const b = { ...a, rounds: a.rounds.map(r => ({ ...r })), score: 0 };
    match = { id, phase: 'play', sessions: { Louie: a, Ariel: b }, counts: snapshotCounts() };
    for (const n of NAMES) {
      const s = seats.get(n);
      s.ready = false;
      store.rememberPrompts(s.playerId, n, a.promptIds, a.seenReset);
      s.seen = a.seenReset ? [...a.promptIds] : [...new Set([...s.seen, ...a.promptIds])];
    }
  }
  function current(n) {
    const s = match.sessions[n];
    return s.rounds[s.index];
  }
  function reveal() {
    if (match?.phase !== 'play') return;
    if (!NAMES.every(n => current(n).result)) return;
    // Update popularity only after both players have been scored against the same data.
    for (const n of NAMES) {
      const r = current(n);
      if (r.result.key) store.note(seats.get(n).playerId, r.prompt.id, r.result.key);
      seats.get(n).ready = false;
    }
    match.phase = current('Louie') === match.sessions.Louie.rounds.at(-1) ? 'done' : 'reveal';
    if (match.phase === 'done') {
      for (const n of NAMES) {
        const summary = engine.advanceDive(match.sessions[n], now(), store.counts);
        store.finishDive(seats.get(n).playerId, summary, now());
      }
    }
    broadcast();
  }
  function expire() {
    if (match?.phase !== 'play' || now() < current('Louie').deadline) return;
    for (const n of NAMES) {
      const r = current(n);
      if (!r.result) engine.answerDive(match.sessions[n], '', r.deadline + engine.GRACE_MS + 1, match.counts);
    }
    reveal();
  }
  function ready(name) {
    if (!connected() || match?.phase === 'play') return;
    seats.get(name).ready = true;
    if (NAMES.every(n => seats.get(n).ready)) {
      if (!match || match.phase === 'done') start();
      else {
        for (const n of NAMES) {
          engine.advanceDive(match.sessions[n], now(), store.counts);
          seats.get(n).ready = false;
        }
        // Both players must have the exact same deadline.
        current('Ariel').deadline = current('Louie').deadline;
        match.counts = snapshotCounts();
        match.phase = 'play';
      }
    }
    broadcast();
  }
  nsp.on('connection', socket => {
    let name;
    const active = () => name && seats.get(name)?.socket === socket;
    socket.on('join', data => {
      const n = data?.name;
      if (!NAMES.includes(n)) return socket.emit('nope', { error: 'Choose Louie or Ariel.' });
      if (active() && name !== n) return;
      const prior = seats.get(n);
      if (prior?.socket && prior.token !== data.token) return socket.emit('nope', { error: n + ' is already playing on another device.' });
      name = n;
      const token = prior?.token || crypto.randomUUID();
      const playerId = /^[0-9a-f-]{36}$/i.test(data.playerId || '') ? data.playerId : crypto.randomUUID();
      if (prior?.socket && prior.socket !== socket) prior.socket.emit('booted');
      seats.set(n, prior ? { ...prior, socket } : {
        socket, token, playerId, ready: false,
        seen: Array.isArray(data.seen) ? data.seen.filter(x => typeof x === 'string').slice(0, 8000) : [],
      });
      socket.emit('ticket', { token, playerId: seats.get(n).playerId });
      expire();
      broadcast();
    });
    socket.on('ready', data => {
      if (!active() || (match && (data?.matchId !== match.id || data?.index !== match.sessions[name].index + 1))) return;
      ready(name);
    });
    socket.on('answer', data => {
      if (!active()) return;
      expire();
      if (match?.phase !== 'play' || data?.matchId !== match.id || data?.index !== match.sessions[name].index + 1 || current(name).result) return;
      const result = engine.answerDive(match.sessions[name], String(data.text || '').slice(0, 80), now(), match.counts);
      if (!result.beat) return socket.emit('nope', { error: result.reason || result.error || 'Not on the list.', correction: result.correction });
      reveal();
      broadcast();
    });
    socket.on('leave', (ack) => {
      if (!active()) return;
      seats.delete(name);
      match = null;
      for (const s of seats.values()) s.ready = false;
      idleSince = now();
      broadcast();
      if (typeof ack === 'function') ack();
    });
    socket.on('disconnect', () => {
      if (!active()) return;
      seats.get(name).socket = null;
      idleSince = now();
      broadcast();
    });
  });
  const timer = setInterval(() => {
    expire();
    if (!NAMES.some(n => seats.get(n)?.socket) && now() - idleSince > 10 * 60 * 1000) {
      seats.clear(); match = null;
    }
  }, 100);
  timer.unref?.();
  return { close: () => clearInterval(timer) };
}

module.exports = mountDuel;
