'use strict';

// Wikipedia pageviews for bank answers, collected offline (December 2026).
// Values: daily views; -1 no article; -2 disambiguation page; -3 article whose
// disambiguation status was not checked. Missing key: not collected.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

let data = null;
function load() {
  if (data) return data;
  const gz = path.join(__dirname, 'popularity.json.gz');
  const packed = fs.existsSync(gz) ? fs.readFileSync(gz) : Buffer.from(fs.readFileSync(gz + '.b64', 'utf8'), 'base64');
  data = JSON.parse(zlib.gunzipSync(packed).toString('utf8'));
  return data;
}

function viewsOf(name) {
  const db = load();
  const key = String(name || '').toLowerCase().trim();
  return db[key] === undefined ? null : db[key];
}

module.exports = { viewsOf };
