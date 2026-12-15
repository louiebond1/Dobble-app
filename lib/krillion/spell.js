
'use strict';

// Spelling correction for answers that miss both the bank and the exact
// WordNet lookup. Candidates are this prompt's bank answers and the WordNet
// vocabulary of the prompt's category. Offline, no API.
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

let vocab = null;
function loadVocab() {
  if (vocab) return vocab;
  const gz = path.join(__dirname, 'wordnet.json.gz');
  const packed = fs.existsSync(gz) ? fs.readFileSync(gz) : Buffer.from(fs.readFileSync(gz + '.b64', 'utf8'), 'base64');
  const raw = JSON.parse(zlib.gunzipSync(packed).toString('utf8'));
  const cats = raw.cats;
  const masks = cats.map((_, i) => 1n << BigInt(i));
  const byCat = cats.map(() => []);
  for (const [word, hex] of Object.entries(raw.bits)) {
    if (!/^[a-z][a-z '-]*$/.test(word)) continue;
    // Skip the squashed and hyphenated copies of multi-word lemmas.
    if (!word.includes(' ') && word.includes('-')) continue;
    const m = BigInt('0x' + hex);
    for (let i = 0; i < cats.length; i += 1) if (m & masks[i]) byCat[i].push(word);
  }
  const promptCats = new Map();
  for (const [id, list] of Object.entries(raw.prompts)) promptCats.set(id, list.map((c) => cats.indexOf(c)).filter((i) => i >= 0));
  const commonPath = path.join(__dirname, 'common-zipf.json.gz');
  const commonPacked = fs.existsSync(commonPath) ? fs.readFileSync(commonPath) : Buffer.from(fs.readFileSync(commonPath + '.b64', 'utf8'), 'base64');
  const common = JSON.parse(zlib.gunzipSync(commonPacked).toString('utf8'));
  vocab = { byCat, promptCats, zipf: raw.zipf, bankZipf: raw.bankZipf || {}, common };
  return vocab;
}

function categoryWords(promptId) {
  const db = loadVocab();
  const ids = db.promptCats.get(promptId);
  if (!ids) return [];
  const out = new Set();
  for (const i of ids) for (const w of db.byCat[i]) out.add(w);
  return [...out];
}

function zipf(word) {
  const db = loadVocab();
  return Math.max(db.zipf[word] ?? 0, db.bankZipf[word] ?? 0, db.common[word] ?? 0);
}

// Sound-alike spelling: letters that commonly stand for the same sound.
function phonetic(word) {
  let s = word.toLowerCase().replace(/[^a-z]/g, '');
  s = s.replace(/ph/g, 'f').replace(/gh/g, 'g').replace(/ck/g, 'k').replace(/qu/g, 'kw')
    .replace(/wr/g, 'r').replace(/kn/g, 'n').replace(/wh/g, 'w').replace(/tch/g, 'ch')
    .replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k')
    .replace(/z/g, 's').replace(/y/g, 'i');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

function damerau(a, b, max) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) d[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function limitFor(length) {
  if (length < 4) return 0;
  if (length <= 5) return 1;
  return 2;
}

module.exports = { categoryWords, zipf, phonetic, damerau, limitFor };
