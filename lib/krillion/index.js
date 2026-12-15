'use strict';

const path = require('path');
const crypto = require('crypto');
const express = require('express');
const prompts = require('./prompts');
const { openStore } = require('./store');
const engine = require('./engine');
const { createChecker } = require('./ai');

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mount(app, io, options = {}) {
  const bank = options.prompts || prompts;
  const store = options.store || openStore();
  const now = options.now || (() => Date.now());
  const random = options.random || Math.random;
  const ai = options.ai || createChecker();
  if (!options.ai) console.log(ai.enabled ? 'Fathom AI answer check: on' : 'Fathom AI answer check: off (no ANTHROPIC_API_KEY)');

  // Only for answers the bank, dictionary and spelling check all reject.
  async function aiFallback(prompt, text, counts, onWait) {
    if (!ai.enabled || !prompt) return null;
    const typed = String(text || '').trim();
    if (!typed || engine.judge(prompt, typed, counts)) return null;
    if (onWait) onWait();
    const verdict = await ai.check(prompt, typed);
    const hit = engine.aiHit(prompt, verdict, counts);
    if (hit) hit.promptId = prompt.id;
    return hit;
  }
  const sessions = new Map();
  const rooms = new Map();

  function pid(value) {
    const id = String(value || '');
    return UUID.test(id) ? id : crypto.randomUUID();
  }

  app.use(['/fathom', '/fathom.html', '/fathom.js', '/fathom-sea.js', '/fathom.css'], (_req, res, next) => {
    res.set('Cache-Control', 'no-cache');
    next();
  });
  app.get(['/fathom', '/fathom.html'], (_req, res) => {
    res.sendFile(path.join(__dirname, '../../public/fathom.html'));
  });

  const api = express.Router();
  api.use(express.json({ limit: '64kb' }));

  api.get('/card', (req, res) => {
    res.json(store.card(String(req.query.playerId || '')));
  });

  api.post('/dive', (req, res) => {
    if (sessions.size > 500) return res.status(429).json({ error: 'Too many dives at once. Try again shortly.' });
    const playerId = pid(req.body && req.body.playerId);
    const name = String((req.body && req.body.name) || '').trim().slice(0, 40);
    const clientSeen = Array.isArray(req.body && req.body.seen) ? req.body.seen.map((item) => String(item)).slice(0, 8000) : [];
    const seen = [...new Set([...clientSeen, ...store.seenPrompts(playerId, name)])];
    const diveId = crypto.randomUUID();
    const session = engine.newDive(bank, random, now(), diveId, seen);
    session.playerId = playerId;
    session.logged = false;
    sessions.set(diveId, session);
    store.rememberPrompts(playerId, name, session.promptIds, session.seenReset);
    const card = store.card(playerId);
    res.json({
      diveId,
      playerId,
      ...engine.opening(session),
      streak: card.streak,
      best: card.best,
      diveNumber: store.dives + 1,
    });
  });

  api.post('/answer', async (req, res) => {
    const session = sessions.get(String(req.body && req.body.diveId || ''));
    if (!session) return res.status(404).json({ error: 'That dive has gone.' });
    // Lateness is judged on arrival, so time spent on the AI check is never held against the player.
    const arrived = now();
    const index = session.index;
    const round = session.rounds[index];
    let extra = null;
    if (!session.over && !round.result && arrived <= round.deadline + engine.GRACE_MS) {
      extra = await aiFallback(round.prompt, req.body && req.body.text, store.counts);
    }
    if (session.index !== index) return res.json({ accepted: false, reason: 'That prompt has passed.' });
    const result = engine.answerDive(session, req.body && req.body.text, arrived, store.counts, extra);
    if (result.record) store.note(session.playerId, result.record.promptId, result.record.key);
    if (result.beat) return res.json(result.beat);
    res.json({ accepted: false, reason: result.reason || result.error, correction: result.correction || null });
  });

  api.post('/next', (req, res) => {
    const session = sessions.get(String(req.body && req.body.diveId || ''));
    if (!session) return res.status(404).json({ error: 'That dive has gone.' });
    const result = engine.advanceDive(session, now(), store.counts);
    if (result.done && !session.logged) {
      result.share = engine.shareText(store.dives + 1, result.score, result.rounds);
      session.logged = true;
      const stats = store.finishDive(session.playerId, result, now());
      session.stats = stats;
      Object.assign(result, stats);
    } else if (result.done && session.stats) {
      result.share = engine.shareText(session.stats.diveNumber, result.score, result.rounds);
      Object.assign(result, session.stats);
    }
    res.json(result);
  });

  app.use('/api/fathom', api);

  function code() {
    let next;
    do {
      next = Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
    } while (rooms.has(next));
    return next;
  }

  function tables() {
    return [...rooms.values()].filter((room) => room.listed && room.phase === 'lobby').slice(0, 20).map((room) => ({
      code: room.code,
      players: room.players.filter((player) => player.connected).length,
    }));
  }

  function broadcast(room) {
    const t = now();
    for (const player of room.players) {
      if (!player.socket) continue;
      player.socket.emit('state', engine.partyView(room, player.id, t, bank));
    }
  }

  if (io) {
    io.of('/fathom').on('connection', (socket) => {
      let room;
      let seat;
      const active = () => room && rooms.get(room.code) === room && room.players[seat]?.socket === socket;
      socket.on('join', (data) => {
        if (!data || typeof data !== 'object') return;
        const name = engine.cleanName(data.name);
        if (data.create === true) {
          if (rooms.size > 200) return socket.emit('nope', { error: 'Tables are full. Try again shortly.' });
          room = engine.createParty(code());
          room.listed = data.listed === true;
          rooms.set(room.code, room);
          const token = crypto.randomUUID();
          const id = crypto.randomUUID();
          const added = engine.addPlayer(room, { id, name, token });
          if (added.error) return socket.emit('nope', { error: added.error });
          seat = room.players.indexOf(added.player);
          added.player.socket = socket;
          socket.emit('ticket', { code: room.code, token, playerId: id });
          socket.nsp.emit('tables', tables());
          broadcast(room);
          return;
        }
        room = rooms.get(String(data.code || '').toUpperCase());
        if (!room) return socket.emit('nope', { error: 'No table with that code.' });
        const added = engine.addPlayer(room, { id: crypto.randomUUID(), name, token: data.token });
        if (added.error) return socket.emit('nope', { error: added.error });
        const previous = added.player.socket;
        seat = room.players.indexOf(added.player);
        added.player.socket = socket;
        previous?.emit('booted');
        socket.emit('ticket', { code: room.code, token: added.player.token, playerId: added.player.id });
        broadcast(room);
      });
      socket.on('wake', () => {
        if (!active()) return;
        const result = engine.beginParty(room, now(), random, bank);
        if (result.error) return socket.emit('nope', { error: result.error });
        broadcast(room);
      });
      socket.on('say', async (data) => {
        if (!active()) return;
        const here = room;
        const player = room.players[seat];
        const prompt = room.phase === 'play' ? bank.find((item) => item.id === room.promptId) : null;
        let extra = null;
        if (prompt) {
          extra = await aiFallback(prompt, data && data.text, store.counts, () => socket.emit('checking'));
        }
        if (!active() || room !== here) return;
        const result = engine.sayParty(room, player.id, data && data.text, now(), random, bank, store.counts, extra);
        if (result.record) store.note(player.token, result.record.promptId, result.record.key);
        if (result.error) socket.emit('nope', { error: result.error, correction: result.correction || null });
        broadcast(room);
      });
      socket.on('again', () => {
        if (!active() || room.phase !== 'done') return;
        engine.rematch(room);
        broadcast(room);
      });
      socket.on('leave', () => {
        if (!active()) return;
        const player = room.players[seat];
        engine.dropPlayer(room, player.id, now(), random, bank);
        player.socket = null;
        room = null;
        socket.emit('left');
      });
      socket.on('disconnect', () => {
        if (!active()) return;
        room.players[seat].connected = false;
        room.players[seat].socket = null;
        broadcast(room);
      });
      socket.emit('tables', tables());
    });

    const timer = setInterval(() => {
      const t = now();
      for (const room of rooms.values()) {
        if (engine.pump(room, t, random, bank)) broadcast(room);
        else if (room.phase === 'play' || room.phase === 'countdown') broadcast(room);
      }
    }, 400);
    if (timer.unref) timer.unref();
  }

  const sweeper = setInterval(() => {
    const t = now();
    for (const [id, session] of sessions) if (t - (session.rounds[0].deadline - engine.ROUND_MS) > 2 * 60 * 60 * 1000) sessions.delete(id);
    for (const [id, room] of rooms) {
      const quiet = room.players.every((player) => !player.connected);
      if (quiet) rooms.delete(id);
    }
  }, 60000);
  if (sweeper.unref) sweeper.unref();

  return { store, sessions, rooms };
}

module.exports = mount;
