'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR } = require('./data-dir');

const MAX_MESSAGES = 2000;
const MAX_CIPHERTEXT = 5600;
const vaultDir = path.join(__dirname, '..', 'vault');
const canonical = (value, bytes) => typeof value === 'string' &&
  /^[A-Za-z0-9_-]+$/.test(value) && Buffer.from(value, 'base64url').length === bytes &&
  Buffer.from(value, 'base64url').toString('base64url') === value;
function authenticate(header, env = process.env) {
  const hashes = [env.VAULT_LOUIE_TOKEN_SHA256, env.VAULT_ARIEL_TOKEN_SHA256];
  if (hashes.some(h => typeof h !== 'string' || !/^[a-f0-9]{64}$/.test(h)) ||
      hashes[0] === hashes[1]) return { status: 503 };
  const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!canonical(token, 32)) return { status: 401 };
  const digest = crypto.createHash('sha256').update(token, 'ascii').digest();
  const matches = hashes.map(h => crypto.timingSafeEqual(digest, Buffer.from(h, 'hex')));
  return matches[0] ? { role: 'louie' } : matches[1] ? { role: 'ariel' } : { status: 401 };
}
function validMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).sort().join(',') !== 'ciphertext,id,iv') return false;
  const { id, iv, ciphertext } = body;
  if (!canonical(id, 16) || !canonical(iv, 12) || typeof ciphertext !== 'string' ||
      ciphertext.length > MAX_CIPHERTEXT || ciphertext.length < 22 ||
      !/^[A-Za-z0-9_-]+$/.test(ciphertext)) return false;
  return Buffer.from(ciphertext, 'base64url').toString('base64url') === ciphertext;
}
function createStore(dir = DATA_DIR) {
  const file = path.join(dir, 'private-vault-v1.jsonl');
  let messages = null;
  function load() {
    if (messages !== null) return messages;
    if (!fs.existsSync(file)) { messages = []; return messages; }
    const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
    if (rows.length > MAX_MESSAGES ||
      rows.some(({ role, ...body }) => !['louie', 'ariel'].includes(role) || !validMessage(body)) ||
      new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Invalid vault store');
    messages = rows;
    return messages;
  }
  return {
    history(after) {
      const rows = load();
      if (!after) return rows.slice();
      const index = rows.findIndex(r => r.id === after);
      return index < 0 ? rows.slice() : rows.slice(index + 1);
    },
    append(role, body) {
      if (!['louie', 'ariel'].includes(role) || !validMessage(body)) throw new Error('Invalid message');
      const rows = load();
      const prior = rows.find(r => r.id === body.id);
      if (prior) return prior.role === role && prior.iv === body.iv && prior.ciphertext === body.ciphertext ? 200 : 409;
      if (rows.length >= MAX_MESSAGES) return 507;
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const row = { role, id: body.id, iv: body.iv, ciphertext: body.ciphertext };
      // Single app process with one persistent volume. Do not silently discard history.
      const fd = fs.openSync(file, 'a', 0o600);
      try {
        fs.writeFileSync(fd, JSON.stringify(row) + '\n', 'utf8');
        fs.fsyncSync(fd);
      } finally { fs.closeSync(fd); }
      rows.push(row);
      return 201;
    }
  };
}
function privacyHeaders(_req, res, next) {
  res.set({
    'Cache-Control': 'no-store, private, max-age=0',
    'Pragma': 'no-cache',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; worker-src 'none'",
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
}
function registerPrivateVault(app, { env = process.env, store = createStore() } = {}) {
  const express = require('express');
  app.use('/api/private-vault', privacyHeaders);
  app.use('/private-vault', privacyHeaders);
  function auth(req, res, next) {
    const result = authenticate(req.get('authorization'), env);
    if (!result.role) return res.status(result.status).json({ error: result.status === 503 ? 'Vault is not provisioned.' : 'Access denied.' });
    req.vaultRole = result.role;
    next();
  }
  const parse = express.json({ limit: '8kb', strict: true });
  app.post('/api/private-vault/history', auth, parse, (req, res) => {
    const after = req.body && req.body.after;
    if (after != null && !canonical(after, 16)) return res.status(400).json({ error: 'Invalid cursor.' });
    try { res.json({ role: req.vaultRole, messages: store.history(after) }); }
    catch { res.status(503).json({ error: 'Vault storage unavailable.' }); }
  });
  app.post('/api/private-vault/send', auth, parse, (req, res) => {
    if (!validMessage(req.body)) return res.status(400).json({ error: 'Invalid encrypted message.' });
    try {
      const status = store.append(req.vaultRole, req.body);
      res.status(status).json(status < 300 ? { ok: true } : { error: status === 507 ? 'Vault is full.' : 'Message ID conflict.' });
    } catch { res.status(503).json({ error: 'Vault storage unavailable.' }); }
  });
  app.use('/api/private-vault', (err, _req, res, _next) => {
    // Do not log parser errors: they can embed entire request bodies.
    res.status(err.status === 413 ? 413 : 400).json({ error: 'Invalid request.' });
  });
  app.use('/api/private-vault', (_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.get('/private-vault', (_req, res) => res.sendFile(path.join(vaultDir, 'index.html'), { cacheControl: false }));
  for (const asset of ['vault.css', 'vault-crypto.js', 'vault-ui.js']) {
    app.get('/private-vault/' + asset, (_req, res) => res.sendFile(path.join(vaultDir, asset), { cacheControl: false }));
  }
}
module.exports = { registerPrivateVault, authenticate, validMessage, createStore };
