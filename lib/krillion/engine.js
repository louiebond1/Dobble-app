'use strict';

const fallback = require('./fallback');
const popularity = require('./popularity');
const spell = require('./spell');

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
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/['’‘`´]/g, '')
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

const IRREGULAR = {
  feet: 'foot', teeth: 'tooth', mice: 'mouse', geese: 'goose', children: 'child', men: 'man', women: 'woman',
  people: 'person', leaves: 'leaf', knives: 'knife', wolves: 'wolf', loaves: 'loaf', shelves: 'shelf',
  lives: 'life', wives: 'wife', halves: 'half', calves: 'calf', scarves: 'scarf', dwarves: 'dwarf',
  cacti: 'cactus', fungi: 'fungus', dice: 'die', oxen: 'ox', lice: 'louse',
};

const SPELLING = [
  ['grey', 'gray'], ['yoghurt', 'yogurt'], ['sulphur', 'sulfur'], ['aluminium', 'aluminum'],
  ['mould', 'mold'], ['plough', 'plow'], ['draught', 'draft'], ['kerb', 'curb'], ['tyre', 'tire'],
  ['pyjama', 'pajama'], ['moustache', 'mustache'], ['storey', 'story'], ['cheque', 'check'],
  ['doughnut', 'donut'], ['whisky', 'whiskey'], ['omelette', 'omelet'], ['jewellery', 'jewelry'],
  ['cosy', 'cozy'], ['manoeuvre', 'maneuver'], ['liquorice', 'licorice'],
  ['speciality', 'specialty'], ['mollusc', 'mollusk'], ['aeroplane', 'airplane'],
  ['colour', 'color'], ['flavour', 'flavor'], ['favour', 'favor'], ['honour', 'honor'], ['humour', 'humor'],
  ['neighbour', 'neighbor'], ['harbour', 'harbor'], ['behaviour', 'behavior'], ['armour', 'armor'],
  ['centre', 'center'], ['metre', 'meter'], ['litre', 'liter'], ['theatre', 'theater'], ['fibre', 'fiber'],
  ['defence', 'defense'], ['offence', 'offense'], ['licence', 'license'],
  ['programme', 'program'], ['catalogue', 'catalog'],
];

function spellingFold(key) {
  let out = key;
  for (const [uk, us] of SPELLING) {
    if (out.includes(uk)) out = out.split(uk).join(us);
  }
  return out;
}

function canonicalWords(key) {
  return key.split(' ').map((word) => {
    if (IRREGULAR[word]) return IRREGULAR[word];
    if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
    if (word.length > 4 && word.endsWith('es') && !word.endsWith('ses') && !word.endsWith('ies')) {
      const stem = word.slice(0, -2);
      if (/(s|x|z|ch|sh|o)$/.test(stem)) return stem;
    }
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && !word.endsWith('is')) return word.slice(0, -1);
    return word;
  }).join(' ');
}

const ABBREVIATIONS = { mt: 'mount', st: 'saint', dr: 'doctor', mister: 'mr' };

function expandAbbreviations(key) {
  return key.split(' ').map((word) => ABBREVIATIONS[word] || word).join(' ');
}

// Looser spellings of a key: leading "the", plural endings, UK/US spelling,
// doubled letters, spaces and hyphens, and short forms like "mt".
function keyVariants(key) {
  const out = new Set();
  const seeds = [key, key.replace(/^the /, ''), expandAbbreviations(key)];
  for (const seed of seeds) {
    if (!seed) continue;
    out.add(seed);
    const words = canonicalWords(seed);
    out.add(words);
    out.add(spellingFold(seed));
    out.add(spellingFold(words));
    out.add(seed.replace(/ /g, ''));
    out.add(words.replace(/ /g, ''));
    out.add(spellingFold(words).replace(/ /g, ''));
  }
  out.delete(key);
  return [...out].filter(Boolean);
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
  const variants = new Map();
  const addVariant = (variant, answer) => {
    if (!variant || exact.has(variant)) return;
    if (variants.has(variant)) {
      if (variants.get(variant) !== answer) variants.set(variant, null);
      return;
    }
    variants.set(variant, answer);
  };
  for (const answer of answers) {
    for (const key of answer.keys) {
      for (const variant of keyVariants(key)) addVariant(variant, answer);
    }
  }
  return {
    id: prompt.id,
    text: prompt.text,
    variants,
    type: prompt.type || 'classic',
    difficulty: prompt.difficulty || 'easy',
    group: prompt.group || 'object',
    answers,
    exact,
  };
}

function vocabularyOf(text) {
  return normalize(text).replace(/^(a|an|the) /, '');
}

function compileAll(list) {
  const prompts = list.map(compile);
  // Every word that is a real answer somewhere in the bank. A typo correction is
  // not allowed to turn one of these into a different word ("mouse" is not "mousse").
  const vocabulary = new Set();
  for (const prompt of prompts) {
    for (const key of prompt.exact.keys()) {
      const word = vocabularyOf(key);
      if (word) vocabulary.add(word);
    }
  }
  for (const prompt of prompts) prompt.vocabulary = vocabulary;
  // Which prompts list each word as an answer of its own.
  const owners = new Map();
  for (const prompt of prompts) {
    for (const answer of prompt.answers) {
      if (!owners.has(answer.key)) owners.set(answer.key, new Set());
      owners.get(answer.key).add(prompt.id);
    }
  }
  for (const prompt of prompts) { prompt.owners = owners; prompt.siblings = prompts; }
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

// Player answers only start to move scores once plenty of different people have
// answered the prompt. With one or a few players, curated rarity and word
// commonness decide the score, so one person's answers never lower their own.
const PLAYER_BLEND_MIN = 20;

function crowdCounts(prompt, counts) {
  if (!counts) return null;
  const players = counts.players && counts.players[prompt.id];
  if (!players || players < PLAYER_BLEND_MIN) return null;
  return counts[prompt.id];
}

function weightOf(answer, prompt, counts) {
  const crowd = crowdCounts(prompt, counts);
  return answer.weight + (crowd?.[answer.key] || 0);
}


// Rarity sanity check. Many long lists are ordered by population or filled
// automatically, so famous answers can sit deep (Orlando was Deep for US
// cities). Word commonness (wordfreq zipf) sets the lowest tier a well-known
// answer may fall to, and Wikipedia pageviews stop a word that is common for
// another reason from being lifted. This only ever lowers points.
function fameCeiling(prompt, name) {
  const z = fallback.zipfOf(name);
  if (!z) return 100;
  let ceiling = z >= 4.6 ? 10 : z >= 4.0 ? 15 : z >= 3.3 ? 30 : z >= 2.2 ? 60 : 100;
  if (ceiling >= 100) return 100;
  const place = prompt.group === 'place';
  const views = popularity.viewsOf(name);
  if (views === null || views === -1 || views === -2 || views === -3) {
    // No reliable article views: trust wordfreq fully for places, otherwise
    // let it lift an answer no further than School.
    return place ? ceiling : Math.max(ceiling, 30);
  }
  if (views < 120) return 100;
  if (views < 400) return Math.max(ceiling, 30);
  return ceiling;
}

function tierForPoints(points) {
  if (points >= 100) return GEM;
  return TIERS.find((tier) => tier.points === points) || TIERS[TIERS.length - 1];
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
    const ceiling = fameCeiling(prompt, row.answer.name);
    if (tier.points > ceiling) tier = tierForPoints(ceiling);
    byKey.set(row.answer.key, { points: tier.points, tier: tier.name, id: tier.id, emoji: tier.emoji, weight: row.weight });
  }
  const trench = trenchKey ? rows.find((row) => row.answer.key === trenchKey).answer.name : null;
  return { byKey, common: common.answer.name, trench };
}

// Prompts whose answers are whole things of one kind. If a player types one of
// those on a sibling prompt, they mean that thing, not a compound named after it:
// "whale" for a shark is a whale, not a whale shark; "bread" for a soup is bread.
const KIND_FAMILIES = [
  ['bird', 'fish', 'mammal', 'insect', 'reptile', 'farm', 'snake', 'horse', 'shark', 'whale', 'butterfly', 'beetle', 'spider', 'amphibian', 'rodent', 'primate', 'marsupial', 'crustacean', 'mollusc', 'dinosaur', 'dog', 'cat-breed'],
  ['dessert', 'bread', 'cake', 'soup', 'pie', 'pastry', 'stew', 'candy', 'biscuit', 'salad', 'curry', 'sushi', 'sausage', 'pasta', 'cereal'],
  ['cloud', 'weather'],
];

function standaloneElsewhere(prompt, raw) {
  if (!prompt.owners) return false;
  const owners = new Set(prompt.owners.get(raw) || []);
  // The head noun of a sibling prompt is a thing of that kind too ("bread").
  for (const other of prompt.siblings || []) if (promptNoun(other) === raw) owners.add(other.id);
  for (const family of KIND_FAMILIES) {
    if (!family.includes(prompt.id)) continue;
    for (const id of owners) if (id !== prompt.id && family.includes(id)) return true;
  }
  return false;
}

function appendedNoun(prompt, raw, answer) {
  const noun = promptNoun(prompt);
  if (!noun || !answer) return false;
  const key = answer.key;
  return key !== raw && (key === raw + ' ' + noun || key.startsWith(raw + ' ') || key.endsWith(' ' + raw));
}

const TAIL_WORDS = new Set(['cake', 'cat', 'spider', 'tree', 'dog', 'fish', 'bird']);

function matchAnswer(prompt, text) {
  const full = normalize(text);
  if (!full) return null;
  const direct = prompt.exact.get(full);
  if (direct) return { answer: direct, near: false };
  const raw = full.replace(/^(a|an|the) /, '');
  if (!raw) return null;
  const forms = looseForms(raw, promptNoun(prompt));
  const exact = [...new Set(forms.map((form) => prompt.exact.get(form)).filter(Boolean))];
  if (exact.length === 1) {
    if (exact[0].key !== raw && appendedNoun(prompt, raw, exact[0]) && !prompt.exact.has(raw) && standaloneElsewhere(prompt, raw)) return null;
    return { answer: exact[0], near: forms.some((form) => form !== exact[0].key && prompt.exact.get(form) === exact[0]) };
  }
  if (exact.length > 1) return null;
  // "tiramisu cake", "ginger cat", "incy wincy spider", "christmas tree": a trailing
  // category word that the answer itself does not need. Only accepted when what is
  // left is an answer on this prompt.
  const tailWords = raw.split(' ');
  if (tailWords.length > 1 && TAIL_WORDS.has(tailWords[tailWords.length - 1])) {
    const head = tailWords.slice(0, -1).join(' ');
    const hit = prompt.exact.get(head) || (prompt.variants && prompt.variants.get(head));
    if (hit) return { answer: hit, near: true };
  }
  if (prompt.variants) {
    const tries = [raw, ...forms];
    const variantHits = [];
    for (const form of tries) {
      for (const variant of [form, ...keyVariants(form)]) {
        const hit = prompt.variants.has(variant) ? prompt.variants.get(variant) : prompt.exact.get(variant);
        if (hit && !variantHits.includes(hit)) variantHits.push(hit);
      }
      if (variantHits.length) break;
    }
    if (variantHits.length === 1) return { answer: variantHits[0], near: true };
    if (variantHits.length > 1) return null;
  }
  let limit = fuzzyLimit(raw.length);
  if (!limit) return null;
  // A real word from anywhere in the bank is only corrected for a slip of one
  // letter, and only when it starts the same way, so "hungry" is not "Hungary".
  // If what was typed is a real answer somewhere in the bank, it is a word in its
  // own right, so don't bend it into a different answer ("mouse" is not "mousse").
  if (prompt.vocabulary && prompt.vocabulary.has(raw)) return null;
  const digits = (value) => (value.match(/[0-9]+/g) || []).join(',');
  const rawDigits = digits(raw);
  let best = limit + 1;
  const hits = [];
  for (const [key, answer] of prompt.exact) {
    if (Math.abs(key.length - raw.length) > limit) continue;
    if (digits(key) !== rawDigits) continue;
    if (key[0] !== raw[0]) continue;
    const distance = editDistance(raw, key, limit);
    if (distance > limit || distance >= best && distance !== best) continue;
    if (distance < best) {
      best = distance;
      hits.length = 0;
    }
    if (distance === best) hits.push(answer);
  }
  const unique = [...new Set(hits)];
  if (unique.length !== 1) return null;
  const chosen = unique[0];
  // Multi-word answers: every word has to be close, so "beaver dam" is not "Belver Dam".
  const rawWords = raw.split(' ');
  if (rawWords.length > 1) {
    const keyWords = chosen.keys.map((key) => key.split(' ')).find((words) => words.length === rawWords.length);
    if (keyWords) {
      for (let i = 0; i < rawWords.length; i += 1) {
        if (rawWords[i] === keyWords[i]) continue;
        const wordLimit = rawWords[i].length <= 4 ? 0 : 1;
        if (editDistance(rawWords[i], keyWords[i], 2) > wordLimit && !doubledLetterApart(rawWords[i], keyWords[i])) return null;
      }
    }
  }
  // "hungry" is a word, not a misspelling of Hungary.
  if (FUZZY_BLOCK.has(`${prompt.id}|${raw}`)) return null;
  return { answer: chosen, near: true, spelling: true };
}

function doubledLetterApart(a, b) {
  if (Math.abs(a.length - b.length) !== 1) return false;
  const [longer, shorter] = a.length > b.length ? [a, b] : [b, a];
  for (let i = 0; i < longer.length; i += 1) {
    if (longer.slice(0, i) + longer.slice(i + 1) !== shorter) continue;
    if ((i > 0 && longer[i] === longer[i - 1]) || (i < longer.length - 1 && longer[i] === longer[i + 1])) return true;
  }
  return false;
}

const FUZZY_BLOCK = new Set(['country|hungry', 'dam|beaver dam']);

const ZIPF_BANDS = [
  { min: 4.6, ratio: 0.8 },
  { min: 4.0, ratio: 0.5 },
  { min: 3.3, ratio: 0.25 },
  { min: 2.2, ratio: 0.12 },
  { min: 0, ratio: 0.04 },
];

function ratioForZipf(z) {
  return ZIPF_BANDS.find((band) => z >= band.min).ratio;
}

function titleCase(text) {
  return text.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function sentenceCase(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

// Flavour compounds the bank does not list, e.g. "chicken and apricot" on
// "A sausage". Accepted only when every ingredient is itself a word in this
// prompt's own fallback category, so "chicken and apricot" dives but
// "concrete and sadness" does not. A specific combination is rarer than any
// single ingredient, so it scores one band deeper than its rarest part.
function compoundLookup(prompt, normalized) {
  const base = String(normalized || '').replace(/^(a|an|the) /, '').trim();
  if (!base.includes(' and ')) return null;
  const noun = promptNoun(prompt);
  let raw = base;
  if (noun && raw.endsWith(' ' + noun) && raw.length > noun.length + 1) {
    raw = raw.slice(0, -(noun.length + 1)).trim();
  }
  const parts = raw.split(' and ').map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return null;
  let rarest = Infinity;
  for (const part of parts) {
    if (part.length < 3 || /\d/.test(part)) return null;
    const hit = fallback.lookup(prompt, part);
    if (!hit) return null;
    rarest = Math.min(rarest, hit.zipf || 0);
  }
  return { word: raw, zipf: Math.max(0, rarest - 1), compound: true };
}

// Score a WordNet answer on the same scale as the bank: find where its
// commonness sits among this prompt's own answers, then take the curated tier
// of the answers around that spot. Very common words land near the common
// answers, very rare words land deep.
function tierForRatio(ratio) {
  return TIERS.find((item) => ratio >= item.minRatio) || TIERS[TIERS.length - 1];
}

// Score a WordNet answer on the same scale as the bank. Its commonness is
// compared with the curated head of this prompt's list, and it takes the tier
// of the curated answers whose commonness is closest. So a word that is rare
// for this prompt scores like the prompt's rare answers, even if the whole
// category is obscure (a quokka is a well-known marsupial).
function fallbackScore(prompt, hit, counts) {
  const board = scoreboard(prompt, counts);
  const max = Math.max(...prompt.answers.map((answer) => answer.weight));
  const known = prompt.answers
    .slice()
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 30)
    .map((answer) => ({ zipf: fallback.zipfOf(answer.name), ratio: board.byKey.get(answer.key).weight / max }))
    .filter((row) => row.zipf > 0);
  let ratio = ratioForZipf(hit.zipf);
  if (known.length >= 8) {
    const byZipf = known.slice().sort((a, b) => b.zipf - a.zipf);
    const at = byZipf.filter((row) => row.zipf > hit.zipf).length;
    const from = Math.max(0, Math.min(at - 2, byZipf.length - 5));
    const window = byZipf.slice(from, from + 5).map((row) => row.ratio).sort((a, b) => a - b);
    ratio = window[Math.floor(window.length / 2)];
    const rarestHead = Math.min(...known.map((row) => row.zipf));
    // Rarer than anything in the curated head: rarer than the head's last tier.
    if (hit.zipf < rarestHead - 0.3) ratio = Math.min(ratio, byZipf[byZipf.length - 1].ratio, 0.07);
  }
  const crowd = crowdCounts(prompt, counts);
  if (crowd && crowd[hit.word]) ratio = Math.min(1, ratio + crowd[hit.word] / max);
  return { tier: tierForRatio(ratio), common: board.common, trench: board.trench };
}


// Spelling correction, tried only after the normal match and the exact
// WordNet lookup both fail. Looks at this prompt's bank answers and the
// WordNet vocabulary for the prompt's category.
const spellCache = new Map();
function spellCandidates(prompt) {
  if (spellCache.has(prompt.id)) return spellCache.get(prompt.id);
  const out = new Map();
  for (const answer of prompt.answers) for (const key of answer.keys) out.set(key, { answer, bank: true });
  for (const word of spell.categoryWords(prompt.id)) if (!out.has(word)) out.set(word, { word, bank: false });
  const list = [...out].map(([key, info]) => ({ key, ...info, ph: spell.phonetic(key) }));
  spellCache.set(prompt.id, list);
  return list;
}

function isPluralOf(typed, key) {
  if (IRREGULAR[typed] === key) return true;
  return [key + 's', key + 'es', key.replace(/y$/, 'ies'), key.replace(/f$/, 'ves'), key.replace(/fe$/, 'ves')].includes(typed);
}

function spellCorrect(prompt, text) {
  const raw = normalize(text).replace(/^(a|an|the) /, '');
  if (!raw || /\d/.test(raw) || raw.length < 4) return null;
  // A real answer from somewhere in the bank is a word in its own right.
  if (prompt.vocabulary && prompt.vocabulary.has(raw)) return null;
  // So is a common English word: "hungry" is not a misspelling of Hungary.
  if (spell.zipf(raw) >= 3) return null;
  const len = raw.replace(/ /g, '').length;
  const limit = len <= 5 ? 1 : 2;
  const typedSound = spell.phonetic(raw);
  const hits = [];
  for (const cand of spellCandidates(prompt)) {
    const key = cand.key;
    if (Math.abs(key.length - raw.length) > limit) continue;
    if (key[0] !== raw[0] && cand.ph[0] !== typedSound[0]) continue;
    const d = spell.damerau(raw, key, limit + 1);
    const pd = spell.damerau(typedSound, cand.ph, 3);
    let ok = false;
    if (d <= limit && (pd <= 1 || len >= 8)) ok = true;
    else if (pd === 0 && d <= limit + 1) ok = true;
    if (!ok) continue;
    hits.push({ ...cand, d, pd, cost: Math.min(d, pd + 0.5) });
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.cost - b.cost || a.d - b.d);
  const best = hits[0].cost;
  let tied = hits.filter((hit) => hit.cost === best);
  if (tied.some((hit) => hit.bank)) tied = tied.filter((hit) => hit.bank);
  const ids = (list) => new Set(list.map((hit) => (hit.bank ? hit.answer.key : hit.key)));
  if (ids(tied).size > 1) {
    // "gluts" is one edit from both Glute and Glutes: keep the one that ends like the typed word.
    const sameEnd = tied.filter((hit) => hit.key.at(-1) === raw.at(-1));
    if (sameEnd.length && ids(sameEnd).size === 1) tied = sameEnd;
    else {
      const keys = tied.map((hit) => (hit.bank ? hit.answer.key : hit.key));
      const pair = keys.length === 2 && tied.every((hit) => hit.bank)
        && (keys[0] === keys[1] + 's' || keys[1] === keys[0] + 's' || keys[0] === keys[1] + 'es' || keys[1] === keys[0] + 'es');
      if (pair) tied = [tied.find((hit) => hit.answer.key.endsWith('s'))];
      else return null;
    }
  }
  return tied[0];
}

function judge(prompt, text, counts) {
  const found = matchAnswer(prompt, text);
  if (!found) {
    const typedNorm = normalize(text);
    let hit = typedNorm ? fallback.lookup(prompt, typedNorm) : null;
    let corrected = null;
    if (!hit) {
      const fix = spellCorrect(prompt, text);
      if (fix && fix.bank) {
        const board = scoreboard(prompt, counts);
        const scored = board.byKey.get(fix.answer.key);
        return {
          name: fix.answer.name,
          key: fix.answer.key,
          points: scored.points,
          tier: scored.tier,
          tierId: scored.id,
          emoji: scored.emoji,
          common: board.common,
          trench: board.trench,
          countedAs: fix.answer.name,
          corrected: true,
        };
      }
      if (fix) {
        hit = fallback.lookup(prompt, fix.key);
        if (hit) corrected = titleCase(fix.key);
      }
      if (!hit) hit = compoundLookup(prompt, typedNorm);
      if (!hit) return null;
    }
    const scored = fallbackScore(prompt, hit, counts);
    const name = corrected || (hit.compound ? sentenceCase(hit.word) : titleCase(typedNorm.replace(/^(a|an|the) /, '')));
    return {
      name,
      corrected: corrected ? true : undefined,
      countedAs: corrected,
      key: hit.word,
      points: scored.tier.points,
      tier: scored.tier.name,
      tierId: scored.tier.id,
      emoji: scored.tier.emoji,
      common: scored.common,
      trench: scored.trench,
      fallback: true,
    };
  }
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
    corrected: typedNorm !== found.answer.key && !found.answer.keys.includes(typedNorm) && !isPluralOf(typedNorm, found.answer.key)
      && (found.spelling || spell.damerau(typedNorm.replace(/ /g, ''), found.answer.key.replace(/ /g, ''), 2) <= 2) ? true : undefined,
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
    skipped: result.skipped || false,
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
    corrected: result.corrected || false,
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
    tier: 'Skipped',
    tierId: 'miss',
    emoji: MISS.emoji,
    metres: 0,
    common: board.common,
    trench: board.trench,
    missed: true,
    skipped: true,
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
    corrected: hit.corrected || false,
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
    tier: round.result ? round.result.tier : 'Skipped',
    skipped: round.result ? !!round.result.skipped : true,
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
