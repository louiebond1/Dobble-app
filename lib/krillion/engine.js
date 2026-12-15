'use strict';

// Unlimited rarest-answer dive. Validity comes from the curated bank.
// Rarity blends each answer's built-in weight with plays stored on the volume.
// One player can only nudge a given answer once, so a household cannot farm a tier.

const ROUND_MS = 25000;
const GRACE_MS = 3000;
const ROUNDS = 7;
const METRES = 10;
const START_HEARTS = 2;
const MAX_HEARTS = 5;
const HEART_POINTS = 600;
const FUSE_MIN = 10000;
const FUSE_SPAN = 20001; // 10s through 30s
const FUSE_FLOOR = 8000;
const ANSWERS_BEFORE_NEXT = 6;

const TIERS = [
  { id: 'foam', points: 10, name: 'Foam', minRatio: 0.7, emoji: '🫧' },
  { id: 'clever', points: 15, name: 'Clever', minRatio: 0.4, emoji: '🤡' },
  { id: 'school', points: 30, name: 'School', minRatio: 0.18, emoji: '🐟' },
  { id: 'rare', points: 60, name: 'Rare', minRatio: 0.08, emoji: '🦑' },
  { id: 'deep', points: 85, name: 'Deep', minRatio: 0, emoji: '🏮' },
];
const GEM = { id: 'gem', points: 100, name: 'Gem', emoji: '🌟' };
const MISS = { id: 'miss', points: 0, name: 'Miss', emoji: '⬛' };
const BANDS = [
  { min: 450, name: 'Gem', verdict: 'Gem. You live on the trench floor.' },
  { min: 351, name: 'Deep', verdict: 'Deep. A serious descent.' },
  { min: 251, name: 'Rare', verdict: 'Rare. Under the thermocline.' },
  { min: 151, name: 'School', verdict: 'School. Swimming with the crowd.' },
  { min: 0, name: 'Foam', verdict: 'Foam. Lots of ocean still under you.' },
];
const POP_FREEZE_MS = 1500;

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function withinOne(a, b) {
  return editDistance(a, b, 1) <= 1;
}

function fuzzyLimit(length) {
  if (length < 5) return 0;
  if (length <= 7) return 1;
  if (length <= 12) return 2;
  return 3;
}

function editDistance(a, b, max = 3) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + cost);
      next[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    prev = next;
  }
  return prev[b.length];
}

function promptNoun(prompt) {
  const words = normalize(prompt.text).split(' ').filter(Boolean);
  const noun = words.at(-1);
  if (!noun || noun.length < 3 || ['one', 'thing', 'word', 'item'].includes(noun)) return '';
  return noun;
}

function looseForms(raw, noun) {
  const forms = new Set([raw]);
  const add = (value) => { if (value && value !== raw) forms.add(value); };
  if (raw.length > 4 && raw.endsWith('ies')) add(`${raw.slice(0, -3)}y`);
  if (raw.length > 4 && raw.endsWith('es')) add(raw.slice(0, -2));
  if (raw.length > 3 && raw.endsWith('s') && !raw.endsWith('ss')) add(raw.slice(0, -1));
  if (!raw.endsWith('s')) {
    add(`${raw}s`);
    add(`${raw}es`);
  }
  if (noun) {
    const tail = ` ${noun}`;
    if (raw.endsWith(tail) && raw.length > tail.length + 1) add(raw.slice(0, -tail.length));
    else if (!raw.endsWith(tail)) add(`${raw}${tail}`);
    for (const form of [...forms]) {
      if (form.endsWith(tail) && form.length > tail.length + 1) forms.add(form.slice(0, -tail.length));
    }
  }
  return [...forms];
}

function compile(prompt) {
  if (!prompt || !prompt.id || !prompt.text) throw new Error('Krillion prompt is missing an id or text');
  const exact = new Map();
  const answers = (prompt.answers || []).map((answer) => {
    if (!answer || !answer.name) throw new Error(`Krillion ${prompt.id} has a blank answer`);
    if (!Number.isInteger(answer.weight) || answer.weight < 1) {
      throw new Error(`Krillion ${prompt.id} answer "${answer.name}" needs a positive whole-number weight`);
    }
    const key = normalize(answer.name);
    const keys = [key, ...(answer.aliases || []).map(normalize)].filter(Boolean);
    return { name: answer.name, key, weight: answer.weight, keys: [...new Set(keys)] };
  });
  if (answers.length < 16) throw new Error(`Krillion ${prompt.id} needs at least 16 answers`);
  for (const answer of answers) {
    for (const key of answer.keys) {
      const previous = exact.get(key);
      if (previous && previous !== answer) {
        throw new Error(`Krillion ${prompt.id}: "${key}" belongs to both ${previous.name} and ${answer.name}`);
      }
      exact.set(key, answer);
    }
  }
  return {
    id: prompt.id,
    text: prompt.text,
    type: prompt.type || 'classic',
    difficulty: prompt.difficulty || 'easy',
    group: prompt.group || 'object',
    answers,
    exact,
  };
}

function compileAll(list) {
  const prompts = list.map(compile);
  const ids = new Set();
  for (const prompt of prompts) {
    if (ids.has(prompt.id)) throw new Error(`Duplicate Krillion prompt id ${prompt.id}`);
    ids.add(prompt.id);
  }
  return prompts;
}

function parseBank(list) {
  return compileAll(list.map((prompt) => ({
    id: prompt.id,
    text: prompt.text,
    answers: String(prompt.answers || '').trim().split('\n').map((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return null;
      const [name, weight, ...aliases] = trimmed.split('|').map((part) => part.trim());
      return { name, weight: Number(weight), aliases };
    }).filter(Boolean),
  })));
}

function weightOf(answer, prompt, counts) {
  return answer.weight + (counts?.[prompt.id]?.[answer.key] || 0);
}

function scoreboard(prompt, counts = {}) {
  const rows = prompt.answers.map((answer) => ({ answer, weight: weightOf(answer, prompt, counts) }));
  const max = Math.max(...rows.map((row) => row.weight));
  const min = Math.min(...rows.map((row) => row.weight));
  const rarest = rows.filter((row) => row.weight === min);
  const trenchKey = rarest.length === 1 && min / max < 0.08 ? rarest[0].answer.key : null;
  const byKey = new Map();
  let common = rows[0];
  for (const row of rows) {
    if (row.weight > common.weight) common = row;
    const ratio = row.weight / max;
    let tier = TIERS[TIERS.length - 1];
    if (row.answer.key === trenchKey) tier = GEM;
    else tier = TIERS.find((item) => ratio >= item.minRatio);
    byKey.set(row.answer.key, { points: tier.points, tier: tier.name, id: tier.id, emoji: tier.emoji, weight: row.weight });
  }
  const trench = trenchKey ? rows.find((row) => row.answer.key === trenchKey).answer.name : null;
  return { byKey, common: common.answer.name, trench };
}

function matchAnswer(prompt, text) {
  const full = normalize(text);
  if (!full) return null;
  const direct = prompt.exact.get(full);
  if (direct) return { answer: direct, near: false };
  const raw = full.replace(/^(a|an|the) /, '');
  if (!raw) return null;
  const forms = looseForms(raw, promptNoun(prompt));
  const exact = [...new Set(forms.map((form) => prompt.exact.get(form)).filter(Boolean))];
  if (exact.length === 1) return { answer: exact[0], near: forms.some((form) => form !== exact[0].key && prompt.exact.get(form) === exact[0]) };
  if (exact.length > 1) return null;
  const limit = fuzzyLimit(raw.length);
  if (!limit) return null;
  let best = limit + 1;
  const hits = [];
  for (const [key, answer] of prompt.exact) {
    if (Math.abs(key.length - raw.length) > limit) continue;
    const distance = editDistance(raw, key, limit);
    if (distance > limit || distance >= best && distance !== best) continue;
    if (distance < best) {
      best = distance;
      hits.length = 0;
    }
    if (distance === best) hits.push(answer);
  }
  const unique = [...new Set(hits)];
  return unique.length === 1 ? { answer: unique[0], near: true } : null;
}

function judge(prompt, text, counts) {
  const found = matchAnswer(prompt, text);
  if (!found) return null;
  const board = scoreboard(prompt, counts);
  const scored = board.byKey.get(found.answer.key);
  const typedFull = normalize(text);
  const typedNorm = typedFull.replace(/^(a|an|the) /, '');
  return {
    name: found.answer.name,
    key: found.answer.key,
    points: scored.points,
    tier: scored.tier,
    tierId: scored.id,
    emoji: scored.emoji,
    common: board.common,
    trench: board.trench,
    countedAs: typedFull === found.answer.key || typedNorm === found.answer.key ? null : found.answer.name,
  };
}

function suggest(prompt, text) {
  const found = matchAnswer(prompt, text);
  return found && found.near ? found.answer.name : null;
}

function bandFor(score) {
  return BANDS.find((band) => score >= band.min) || BANDS[BANDS.length - 1];
}

function shuffle(list, random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function deal(prompts, random, n = ROUNDS) {
  return shuffle(prompts, random).slice(0, Math.min(n, prompts.length));
}

function takeDiverse(pool, picked, groups, want, test) {
  for (const prompt of pool) {
    if (want <= 0) break;
    if (picked.includes(prompt) || !test(prompt)) continue;
    const group = prompt.group || 'object';
    if (groups.has(group)) continue;
    picked.push(prompt);
    groups.add(group);
    want -= 1;
  }
}

function selectBalanced(pool, random) {
  const shuffled = shuffle(pool, random);
  const picked = [];
  const groups = new Set();
  takeDiverse(shuffled, picked, groups, 3, (prompt) => prompt.type === 'classic' && prompt.difficulty === 'easy');
  takeDiverse(shuffled, picked, groups, 2, (prompt) => prompt.type === 'playful');
  takeDiverse(shuffled, picked, groups, 1, (prompt) => prompt.type === 'curveball');
  takeDiverse(shuffled, picked, groups, 1, (prompt) => prompt.type === 'classic' && prompt.difficulty !== 'hard');
  for (const prompt of shuffled) {
    if (picked.length >= ROUNDS) break;
    if (picked.includes(prompt) || groups.has(prompt.group || 'object')) continue;
    picked.push(prompt);
    groups.add(prompt.group || 'object');
  }
  for (const prompt of shuffled) {
    if (picked.length >= ROUNDS) break;
    if (!picked.includes(prompt)) picked.push(prompt);
  }
  return picked.slice(0, Math.min(ROUNDS, picked.length));
}

function dealMix(prompts, random, seenIds = []) {
  const seen = new Set((seenIds || []).filter((id) => typeof id === 'string' && id));
  const fresh = prompts.filter((prompt) => !seen.has(prompt.id));
  const reset = fresh.length < ROUNDS;
  const pool = reset ? fresh.concat(shuffle(prompts.filter((prompt) => seen.has(prompt.id)), random)) : fresh;
  let picked = selectBalanced(pool, random);
  if (reset && fresh.length) {
    const rest = picked.filter((prompt) => !fresh.includes(prompt));
    const extras = shuffle(prompts.filter((prompt) => !fresh.includes(prompt) && !rest.includes(prompt)), random);
    picked = fresh.concat(rest, extras).slice(0, Math.min(ROUNDS, prompts.length));
  }
  return { prompts: picked, reset, ids: picked.map((prompt) => prompt.id) };
}

function zone(depth) {
  if (depth <= 0) return { name: 'Surface', line: 'You never left the light.' };
  if (depth < 1000) return { name: 'Sunlight', line: 'Warm water. The obvious answers live here.' };
  if (depth < 2500) return { name: 'Twilight', line: 'The light is going. Better picks from here.' };
  if (depth < 4500) return { name: 'Midnight', line: 'Black water. Most dives turn around above this.' };
  if (depth < 6500) return { name: 'The Abyss', line: 'Almost nobody comes this far down.' };
  return { name: 'The Trench', line: 'The floor. Seven hundred points ends here.' };
}

function formatMetres(depth) {
  return String(depth).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function shareText(diveNumber, score, rounds) {
  const marks = rounds.map((round) => round.emoji || MISS.emoji).join('');
  return `Fathom ∞ #${diveNumber}\n${score}\n\n${marks}`;
}

function opening(session) {
  const round = session.rounds[session.index];
  return {
    done: false,
    index: session.index + 1,
    total: session.rounds.length,
    prompt: round.prompt.text,
    deadline: round.deadline,
    score: session.score,
    depth: session.score * METRES,
    promptId: round.prompt.id,
    seenReset: session.index === 0 && !!session.seenReset,
  };
}

function clientBeat(result, score) {
  return {
    accepted: !result.missed,
    missed: result.missed,
    prompt: result.prompt,
    answer: result.answer,
    points: result.points,
    tier: result.tier,
    tierId: result.tierId,
    emoji: result.emoji,
    metres: result.metres,
    common: result.common,
    trench: result.trench,
    countedAs: result.countedAs || null,
    typed: result.typed || null,
    score,
    depth: score * METRES,
  };
}

function missResult(round, counts) {
  const board = scoreboard(round.prompt, counts);
  return {
    prompt: round.prompt.text,
    answer: null,
    key: null,
    points: 0,
    tier: 'Miss',
    tierId: 'miss',
    emoji: MISS.emoji,
    metres: 0,
    common: board.common,
    trench: board.trench,
    missed: true,
  };
}

function newDive(prompts, random, now, id = 'dive', seenIds) {
  const dealt = dealMix(prompts, random, seenIds);
  const rounds = dealt.prompts.map((prompt) => ({ prompt, deadline: null, result: null }));
  const session = {
    id,
    index: 0,
    rounds,
    score: 0,
    over: false,
    seenReset: dealt.reset,
    promptIds: dealt.ids,
  };
  rounds[0].deadline = now + ROUND_MS;
  return session;
}

function answerDive(session, text, now, counts) {
  if (session.over) return { error: 'That dive is over.' };
  const round = session.rounds[session.index];
  if (round.result) return { beat: clientBeat(round.result, session.score), already: true };
  const late = now > round.deadline + GRACE_MS;
  const typed = String(text || '').trim();
  if (!late && !typed) return { accepted: false, reason: 'Type one answer.' };
  const hit = !late && typed ? judge(round.prompt, typed, counts) : null;
  if (!late && typed && !hit) return { accepted: false, reason: 'Not in this set.' };
  const result = hit ? {
    prompt: round.prompt.text,
    answer: hit.name,
    key: hit.key,
    points: hit.points,
    tier: hit.tier,
    tierId: hit.tierId,
    emoji: hit.emoji,
    metres: hit.points * METRES,
    common: hit.common,
    trench: hit.trench,
    countedAs: hit.countedAs,
    typed,
    missed: false,
  } : missResult(round, counts);
  round.result = result;
  session.score += result.points;
  return { beat: clientBeat(result, session.score), record: hit ? { promptId: round.prompt.id, key: hit.key } : null };
}

function finishDive(session, diveNumber = 1) {
  session.over = true;
  const rounds = session.rounds.map((round) => ({
    prompt: round.prompt.text,
    answer: round.result ? round.result.answer : null,
    points: round.result ? round.result.points : 0,
    tier: round.result ? round.result.tier : 'Miss',
    tierId: round.result ? round.result.tierId : 'miss',
    emoji: round.result ? round.result.emoji : MISS.emoji,
    common: round.result ? round.result.common : null,
    trench: round.result ? round.result.trench : null,
  }));
  const depth = session.score * METRES;
  const place = zone(depth);
  const band = bandFor(session.score);
  return {
    done: true,
    score: session.score,
    depth,
    zone: place.name,
    line: place.line,
    band: band.name,
    verdict: band.verdict,
    rounds,
    share: shareText(diveNumber, session.score, rounds),
  };
}

function advanceDive(session, now, counts) {
  if (session.over) return finishDive(session);
  const round = session.rounds[session.index];
  if (!round.result) {
    round.result = missResult(round, counts);
  }
  if (session.index + 1 >= session.rounds.length) return finishDive(session);
  session.index += 1;
  session.rounds[session.index].deadline = now + ROUND_MS;
  return opening(session);
}

function cleanName(name) {
  return String(name || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16);
}

function freshFuse(random) {
  return FUSE_MIN + Math.floor(random() * FUSE_SPAN);
}

function choosePrompt(prompts, random, avoidId) {
  if (!prompts.length) return null;
  let choice = prompts[Math.floor(random() * prompts.length)];
  if (choice.id === avoidId && prompts.length > 1) {
    choice = prompts[(prompts.indexOf(choice) + 1) % prompts.length];
  }
  return choice;
}

function alivePlayers(state) {
  return state.players.filter((player) => player.alive);
}

function nextAlive(state, from) {
  const total = state.players.length;
  for (let step = 1; step <= total; step += 1) {
    const index = (from + step) % total;
    if (state.players[index].alive) return index;
  }
  return -1;
}

function checkEnd(state) {
  const left = alivePlayers(state);
  if (left.length <= 1) {
    state.phase = 'done';
    state.winnerId = left[0] ? left[0].id : null;
    return true;
  }
  return false;
}

function grant(player, points) {
  player.meter += points;
  let gained = 0;
  while (player.meter >= HEART_POINTS && player.hearts < MAX_HEARTS) {
    player.meter -= HEART_POINTS;
    player.hearts += 1;
    gained += 1;
  }
  if (player.hearts >= MAX_HEARTS) player.meter = Math.min(player.meter, HEART_POINTS - 1);
  return gained;
}

function createParty(code) {
  return {
    code,
    phase: 'lobby',
    players: [],
    hostId: null,
    promptId: null,
    used: [],
    acceptedOnPrompt: 0,
    turn: 0,
    fuseStart: 0,
    fuseMs: 0,
    winnerId: null,
    log: [],
  };
}

function addPlayer(state, { id, name, token }) {
  const clean = cleanName(name);
  if (!clean) return { error: 'Add your name first.' };
  const existing = state.players.find((player) => player.token === token);
  if (existing) {
    existing.name = clean;
    existing.connected = true;
    return { player: existing };
  }
  if (state.phase !== 'lobby') return { error: 'That table has already started.' };
  if (state.players.length >= 8) return { error: 'This table is full.' };
  const player = {
    id, token, name: clean, hearts: START_HEARTS, meter: 0, alive: true, connected: true,
  };
  state.players.push(player);
  if (!state.hostId) state.hostId = id;
  return { player };
}

function beginParty(state, now, random, prompts) {
  const seated = state.players.filter((player) => player.connected);
  if (seated.length < 2) return { error: 'Wait for at least one more player.' };
  state.players = seated;
  for (const player of state.players) {
    player.hearts = START_HEARTS;
    player.meter = 0;
    player.alive = true;
  }
  state.phase = 'countdown';
  state.startsAt = now + 3000;
  state.winnerId = null;
  state.log = [];
  state.turn = 0;
  const prompt = choosePrompt(prompts, random, null);
  state.promptId = prompt.id;
  state.used = [];
  state.acceptedOnPrompt = 0;
  state.fuseStart = now;
  state.fuseMs = 0;
  return { ok: true };
}

function pump(state, now, random, prompts) {
  if (state.phase === 'countdown' && now >= (state.startsAt || 0)) {
    state.phase = 'play';
    state.fuseStart = now;
    state.fuseMs = freshFuse(random);
    return true;
  }
  if (state.phase === 'play') return popParty(state, now, random, prompts);
  return false;
}

function passFuse(state, now) {
  const remaining = state.fuseMs - (now - state.fuseStart);
  if (remaining < FUSE_FLOOR) {
    state.fuseStart = now;
    state.fuseMs = FUSE_FLOOR;
  }
}

function rotatePrompt(state, random, prompts) {
  const next = choosePrompt(prompts, random, state.promptId);
  state.promptId = next.id;
  state.used = [];
  state.acceptedOnPrompt = 0;
}

function sayParty(state, playerId, text, now, random, prompts, counts) {
  if (state.phase !== 'play') return { error: 'The puffer is still asleep.' };
  if (state.freezeUntil && now < state.freezeUntil) return { error: 'Wait for the pop.' };
  const index = state.players.findIndex((player) => player.id === playerId);
  if (index !== state.turn || !state.players[index]?.alive) {
    return { error: 'Hold on. The puffer is with someone else.' };
  }
  const prompt = prompts.find((item) => item.id === state.promptId);
  const hit = judge(prompt, text, counts);
  if (!hit) {
    const correction = suggest(prompt, text);
    return correction
      ? { error: 'Check your spelling.', correction }
      : { error: 'Not in this set.' };
  }
  if (state.used.some((item) => item.key === hit.key)) return { error: 'Already said.' };
  const player = state.players[index];
  const gained = grant(player, hit.points);
  state.used.push({ key: hit.key, name: hit.name });
  state.acceptedOnPrompt += 1;
  state.log.push({
    name: player.name,
    text: `${player.name} · ${hit.name} · ${hit.tier}`,
  });
  if (gained) state.log.push({ name: player.name, text: `${player.name} grew a spare heart.` });
  state.log = state.log.slice(-8);
  passFuse(state, now);
  if (state.acceptedOnPrompt >= ANSWERS_BEFORE_NEXT) rotatePrompt(state, random, prompts);
  state.turn = nextAlive(state, index);
  return { ok: true, record: { promptId: prompt.id, key: hit.key } };
}

function popParty(state, now, random, prompts) {
  if (state.phase !== 'play') return false;
  if (now < state.fuseStart + state.fuseMs) return false;
  const player = state.players[state.turn];
  if (player && player.alive) {
    player.hearts -= 1;
    state.log.push({ name: player.name, text: `The puffer popped on ${player.name}.` });
    if (player.hearts <= 0) {
      player.alive = false;
      player.hearts = 0;
      state.log.push({ name: player.name, text: `${player.name} sank.` });
    }
  }
  state.log = state.log.slice(-8);
  state.freezeUntil = now + POP_FREEZE_MS;
  if (checkEnd(state)) return true;
  rotatePrompt(state, random, prompts);
  state.fuseStart = now;
  state.fuseMs = freshFuse(random);
  state.turn = nextAlive(state, state.turn);
  if (state.turn < 0) checkEnd(state);
  return true;
}

function dropPlayer(state, playerId, now, random, prompts) {
  const index = state.players.findIndex((player) => player.id === playerId);
  if (index < 0) return;
  if (state.phase !== 'play') {
    const [gone] = state.players.splice(index, 1);
    if (state.hostId === gone.id) state.hostId = state.players[0]?.id || null;
    return;
  }
  const player = state.players[index];
  player.connected = false;
  player.alive = false;
  player.hearts = 0;
  state.log.push({ name: player.name, text: `${player.name} left the table.` });
  state.log = state.log.slice(-8);
  if (checkEnd(state)) return;
  if (state.turn === index) {
    rotatePrompt(state, random, prompts);
    state.fuseStart = now;
    state.fuseMs = freshFuse(random);
    state.turn = nextAlive(state, index);
  }
}

function rematch(state) {
  state.phase = 'lobby';
  state.promptId = null;
  state.used = [];
  state.acceptedOnPrompt = 0;
  state.winnerId = null;
  state.log = [];
  state.fuseMs = 0;
  for (const player of state.players) {
    player.hearts = START_HEARTS;
    player.meter = 0;
    player.alive = true;
  }
}

function partyView(state, playerId, now, prompts) {
  const prompt = prompts.find((item) => item.id === state.promptId);
  const current = state.players[state.turn];
  const pressure = state.phase === 'play' && state.fuseMs
    ? Math.max(0, Math.min(1, (now - state.fuseStart) / state.fuseMs))
    : 0;
  const winner = state.players.find((player) => player.id === state.winnerId);
  return {
    code: state.code,
    phase: state.phase,
    you: playerId,
    yourTurn: state.phase === 'play' && current?.id === playerId && !(state.freezeUntil && now < state.freezeUntil),
    countdown: state.phase === 'countdown' ? Math.max(0, Math.ceil(((state.startsAt || now) - now) / 1000)) : 0,
    prompt: prompt ? prompt.text : null,
    used: state.used.map((item) => item.name),
    pressure,
    urgent: pressure >= 0.72,
    frozen: !!(state.freezeUntil && now < state.freezeUntil),
    winnerName: winner ? winner.name : null,
    log: state.log.map((item) => item.text),
    players: state.players.map((player) => ({
      id: player.id,
      name: player.name,
      hearts: player.hearts,
      meter: player.meter,
      meterMax: HEART_POINTS,
      alive: player.alive,
      connected: player.connected,
      turn: player.id === current?.id && state.phase === 'play',
    })),
  };
}

module.exports = {
  ROUND_MS,
  GRACE_MS,
  ROUNDS,
  METRES,
  START_HEARTS,
  MAX_HEARTS,
  HEART_POINTS,
  FUSE_FLOOR,
  normalize,
  withinOne,
  editDistance,
  fuzzyLimit,
  looseForms,
  compile,
  compileAll,
  parseBank,
  scoreboard,
  matchAnswer,
  suggest,
  judge,
  bandFor,
  deal,
  dealMix,
  zone,
  shareText,
  opening,
  newDive,
  answerDive,
  advanceDive,
  grant,
  cleanName,
  createParty,
  addPlayer,
  beginParty,
  pump,
  sayParty,
  popParty,
  dropPlayer,
  rematch,
  partyView,
};
