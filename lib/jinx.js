'use strict';
const crypto = require('node:crypto');
const rules = require('../public/jinx-engine');
const packs = require('./jinx-deck');

module.exports = function jinx(app, io) {
  app.get('/api/jinx-deck', (_req,res) => res.json(packs));
  const rooms = new Map();
  const ttl = 2 * 60 * 60 * 1000;
  const seed = () => crypto.randomInt(2**32);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function expire(room) {
    rooms.delete(room.code);
    for (const player of room.players) player?.socket?.emit('closed');
  }
  setInterval(() => {
    for (const room of rooms.values()) if (Date.now() - room.updated > ttl) expire(room);
  }, 60000).unref();

  function broadcast(room) {
    const online = room.players.map(p => !!p?.socket);
    const state = rules.view(room.game);
    room.players.forEach((p,seat) => p?.socket?.emit('state', {
      ...state,seat,online,code:room.code,started:room.players.every(Boolean)
    }));
  }

  io.of('/jinx').on('connection', socket => {
    let room, seat;
    const error = message => socket.emit('notice',message);
    const active = () => room && rooms.get(room.code) === room && room.players[seat]?.socket === socket;
    socket.on('enter', data => {
      if (room || !data || typeof data !== 'object') return;
      let candidate, index;
      if (data.create === true && [0,1].includes(data.seat)) {
        if (rooms.size >= 500) return error('Rooms are busy. Try one phone for now.');
        let code;
        do {
          code = Array.from({length:6}, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
        } while (rooms.has(code));
        const first = data.daily ? Math.floor(Date.now()/86400000) : seed();
        candidate = {code,game:rules.newGame(packs,first),players:[null,null]};
        rooms.set(code,candidate);
        index = data.seat;
      } else {
        candidate = rooms.get(data.code);
        if (!candidate) return error('Room missing or expired. Check the code or start again.');
        index = candidate.players.findIndex(p => p && p.token === data.token);
        if (index === -1) index = candidate.players.indexOf(null);
        if (index === -1) return error('Both seats are taken. Reopen the original tab.');
      }
      room = candidate;
      seat = index;
      const player = room.players[seat] ||= {token:crypto.randomUUID()};
      const previous = player.socket;
      player.socket = socket;
      previous?.emit('closed');
      room.updated = Date.now();
      socket.emit('ticket',{code:room.code,token:player.token});
      broadcast(room);
    });
    socket.on('move', data => {
      if (!active() || !room.players.every(Boolean) || !data) return;
      const game = room.game;
      if (game.seed !== data.seed || game.history.length !== data.turn) return broadcast(room);
      const ok = data.next === true ? rules.advance(game,seat) : rules.lock(game,seat,data);
      if (!ok) return error('Check your answer and try again.');
      if (game.history.length === game.rounds.length && !game.picks[0]) {
        room.game = rules.newGame(packs,seed());
      }
      room.updated = Date.now();
      broadcast(room);
    });
    socket.on('disconnect', () => {
      if (!active()) return;
      room.players[seat].socket = null;
      broadcast(room);
    });
  });
};
