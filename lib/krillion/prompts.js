'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { compileAll } = require('./engine');

// The bank is stored as lib/krillion/bank.json, or as base64 gzip in
// bank.json.gz.b64 when only that copy is present.
function loadBank() {
  const jsonPath = path.join(__dirname, 'bank.json');
  if (fs.existsSync(jsonPath) && fs.statSync(jsonPath).size > 0) return JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const packed = Buffer.from(fs.readFileSync(path.join(__dirname, 'bank.json.gz.b64'), 'utf8'), 'base64');
  return JSON.parse(zlib.gunzipSync(packed).toString('utf8'));
}

module.exports = compileAll(loadBank());
