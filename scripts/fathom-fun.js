'use strict';

// Playful, checkable prompts. A list under 40 answers is dropped.
// Wikidata categories live in build-fathom-bank.js.

function words(text) {
  return String(text).split(/[,|\n]/).map((part) => part.trim()).filter(Boolean);
}

const out = [];
const seen = new Set();

function add(id, text, type, group, body, difficulty) {
  if (seen.has(id)) throw new Error(`Duplicate fun prompt ${id}`);
  const head = [...new Set(words(body))];
  if (head.length < 40) return;
  seen.add(id);
  out.push({
    id,
    text,
    type,
    group,
    difficulty: difficulty || (type === 'curveball' ? 'hard' : type === 'playful' ? 'medium' : 'easy'),
    head,
  });
}

require('./fathom-themes')(add);
require('./fathom-themes-2')(add);
require('./fathom-themes-3')(add);
require('./fathom-words')(add);

const required = ['fun-handbag', 'fun-famous-dog', 'fun-rhyme-cat', 'fun-pizza-fight', 'fun-premier', 'fun-disney-villain', 'fun-yellow'];
for (const id of required) {
  if (!out.some((prompt) => prompt.id === id)) throw new Error(`Missing required prompt ${id}`);
}

module.exports = out;

if (require.main === module) console.log(`fun prompts ${out.length}`);
