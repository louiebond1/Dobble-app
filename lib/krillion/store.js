'use strict';

const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('../data-dir');

// A quiet prior, so the first real dive still has someone to be better than.
const PRIOR_SCORES = [40, 55, 70, 85, 95, 110, 120, 130, 140, 150, 155, 165, 170, 180, 185, 190, 200, 205, 210, 220, 230, 240, 250, 260, 275, 290, 310, 330, 360, 400];

function utcDay(now) {
  return new Date(now).toISOString().slice(0, 10);
}

function previousDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  const stamp = new Date(Date.UTC(year, month - 1, date));
  stamp.setUTCDate(stamp.getUTCDate() - 1);
  return stamp.toISOString().slice(0, 10);
}

function percentile(score, scores) {
  if (!scores.length) return 0;
  const below = scores.filter((item) => item < score).length;
  return Math.round((100 * below) / scores.length);
}

function nameKey(name) {
  const clean = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);
  return clean ? `name:${clean}` : '';
}

function openStore(dir = DATA_DIR) {
  const file = path.join(dir, 'fathom.json');
  const state = { version: 1, counts: {}, seen: {}, dives: 0, scores: [], players: {} };

  function load() {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!parsed || typeof parsed !== 'object') return;
      state.counts = parsed.counts && typeof parsed.counts === 'object' ? parsed.counts : {};
      state.seen = parsed.seen && typeof parsed.seen === 'object' ? parsed.seen : {};
      state.dives = Number.isInteger(parsed.dives) ? parsed.dives : 0;
      state.scores = Array.isArray(parsed.scores) ? parsed.scores.filter((n) => Number.isInteger(n)).slice(-400) : [];
      state.players = parsed.players && typeof parsed.players === 'object' ? parsed.players : {};
    } catch {
      // First run, or a damaged file: the built-in weights still score the game.
    }
  }

  function save() {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state));
      fs.renameSync(tmp, file);
    } catch (err) {
      console.error('Failed to save Fathom answers:', err.message);
    }
  }

  function player(id) {
    return state.players[id] || (state.players[id] = { streak: 0, lastDay: '', best: 0, dives: 0, recent: [] });
  }

  load();

  return {
    get file() { return file; },
    get counts() {
      // Distinct players per prompt, so scoring can tell one keen player from a crowd.
      const players = {};
      const uniq = {};
      for (const stamp of Object.keys(state.seen)) {
        const parts = stamp.split('|');
        if (parts.length < 3) continue;
        const prompt = parts[parts.length - 2];
        const id = parts.slice(0, parts.length - 2).join('|');
        (uniq[prompt] || (uniq[prompt] = new Set())).add(id);
      }
      for (const [prompt, set] of Object.entries(uniq)) players[prompt] = set.size;
      Object.defineProperty(state.counts, 'players', { value: players, enumerable: false, configurable: true, writable: true });
      return state.counts;
    },
    get dives() { return state.dives; },
    seenPrompts(playerId, name) {
      const ids = [];
      const id = String(playerId || '').slice(0, 80);
      const named = nameKey(name);
      for (const key of [id, named]) {
        const row = key && state.players[key];
        if (row && Array.isArray(row.seenPrompts)) ids.push(...row.seenPrompts);
      }
      return [...new Set(ids.filter((item) => typeof item === 'string' && item))];
    },
    rememberPrompts(playerId, name, promptIds, reset) {
      const ids = [...new Set((promptIds || []).map((item) => String(item || '')).filter(Boolean))];
      const apply = (key) => {
        if (!key) return;
        const row = player(key);
        const prev = reset ? [] : (Array.isArray(row.seenPrompts) ? row.seenPrompts : []);
        row.seenPrompts = [...new Set([...prev, ...ids])].slice(-8000);
      };
      apply(String(playerId || '').slice(0, 80));
      apply(nameKey(name));
      save();
    },
    card(playerId) {
      const id = String(playerId || '').slice(0, 80);
      const row = id && state.players[id];
      return {
        streak: row ? row.streak : 0,
        best: row ? row.best : 0,
        dives: row ? row.dives : 0,
        recent: row ? row.recent.slice(0, 12) : [],
      };
    },
    note(playerId, promptId, answerKey) {
      const id = String(playerId || '').slice(0, 80);
      const prompt = String(promptId || '');
      const key = String(answerKey || '');
      if (!id || !prompt || !key) return false;
      const stamp = `${id}|${prompt}|${key}`;
      if (state.seen[stamp]) return false;
      state.seen[stamp] = 1;
      const bucket = state.counts[prompt] || (state.counts[prompt] = {});
      bucket[key] = (bucket[key] || 0) + 1;
      save();
      return true;
    },
    finishDive(playerId, summary, now) {
      const id = String(playerId || '').slice(0, 80);
      const row = player(id || 'anon');
      const day = utcDay(now);
      if (row.lastDay !== day) {
        row.streak = row.lastDay === previousDay(day) ? row.streak + 1 : 1;
        row.lastDay = day;
      }
      row.dives += 1;
      row.best = Math.max(row.best, summary.score);
      row.recent.unshift({
        at: now,
        score: summary.score,
        depth: summary.depth,
        band: summary.band,
        share: summary.share,
      });
      row.recent = row.recent.slice(0, 20);
      state.scores.push(summary.score);
      state.scores = state.scores.slice(-400);
      state.dives += 1;
      // Only compare with other dives once plenty of different people have played.
      const distinctPlayers = Object.keys(state.players).length;
      const betterThan = distinctPlayers >= PERCENTILE_MIN_PLAYERS ? percentile(summary.score, PRIOR_SCORES.concat(state.scores)) : null;
      save();
      return { streak: row.streak, best: row.best, dives: row.dives, diveNumber: state.dives, betterThan };
    },
  };
}

const PERCENTILE_MIN_PLAYERS = 20;

module.exports = { openStore, utcDay, percentile, PRIOR_SCORES };
