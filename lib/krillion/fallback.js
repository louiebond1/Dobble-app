'use strict';

// Free offline fallback for answers the curated bank does not list.
// lib/krillion/wordnet.json.gz is built once from the WordNet noun hierarchy and
// wordfreq zipf frequencies. No network, no API.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let data = null;
function load() {
  if (data) return data;
  const gzPath = path.join(__dirname, 'wordnet.json.gz');
  const packed = fs.existsSync(gzPath)
    ? fs.readFileSync(gzPath)
    : Buffer.from(fs.readFileSync(gzPath + '.b64', 'utf8'), 'base64');
  const raw = JSON.parse(zlib.gunzipSync(packed).toString('utf8'));
  const bit = new Map(raw.cats.map((name, i) => [name, 1n << BigInt(i)]));
  const bits = new Map();
  for (const [word, hex] of Object.entries(raw.bits)) bits.set(word, BigInt('0x' + hex));
  const prompts = new Map();
  for (const [id, cats] of Object.entries(raw.prompts)) {
    let mask = 0n;
    for (const c of cats) mask |= bit.get(c) || 0n;
    prompts.set(id, mask);
  }
  data = { bits, zipf: raw.zipf, bankZipf: raw.bankZipf || {}, prompts };
  return data;
}

function singulars(word) {
  const out = [word];
  const last = word.split(' ').pop();
  const base = word.slice(0, word.length - last.length);
  if (last.length > 4 && last.endsWith('ies')) out.push(base + last.slice(0, -3) + 'y');
  if (last.length > 4 && last.endsWith('ves')) out.push(base + last.slice(0, -3) + 'f', base + last.slice(0, -3) + 'fe');
  if (last.length > 3 && last.endsWith('es')) out.push(base + last.slice(0, -2));
  if (last.length > 3 && last.endsWith('s') && !last.endsWith('ss')) out.push(base + last.slice(0, -1));
  return out;
}

function lookup(prompt, normalized) {
  const db = load();
  const mask = db.prompts.get(prompt.id);
  if (!mask) return null;
  const text = String(normalized || '').replace(/^(a|an|the) /, '');
  if (!text || text.length < 3 || /\d/.test(text)) return null;
  const tries = new Set();
  for (const form of singulars(text)) {
    tries.add(form);
    tries.add(form.replace(/-/g, ' '));
    tries.add(form.replace(/ /g, ''));
  }
  for (const form of tries) {
    const m = db.bits.get(form);
    if (m !== undefined && (m & mask)) return { word: form, zipf: db.zipf[form] ?? 0 };
  }
  return null;
}

function zipfOf(name) {
  const db = load();
  const key = String(name || '').toLowerCase().trim();
  if (db.zipf[key] !== undefined) return db.zipf[key];
  if (db.bankZipf[key] !== undefined) return db.bankZipf[key];
  return 0;
}

module.exports = { lookup, zipfOf };
