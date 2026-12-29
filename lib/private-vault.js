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
// Pairing identities are stored on the existing persistent volume. The
// bootstrap and invitation are one-use bearer capabilities, never message keys.
const validHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const bearer = header => typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
const hashCode = code => crypto.createHash('sha256').update(code, 'ascii').digest('hex');
const matchesHash = (code, digest) => canonical(code, 32) && validHash(digest) &&
  crypto.timingSafeEqual(Buffer.from(hashCode(code), 'hex'), Buffer.from(digest, 'hex'));
function createIdentityStore(dir = DATA_DIR, env = process.env) {
  const file = path.join(dir, 'private-vault-identities-v1.json');
  const legacy = () => env.VAULT_LOUIE_TOKEN_SHA256 != null || env.VAULT_ARIEL_TOKEN_SHA256 != null;
  function load() {
    if (!fs.existsSync(file)) return null;
    const r = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (r.v !== 1 || !validHash(r.louieHash) ||
        (r.arielHash === null ? !validHash(r.inviteHash) || r.inviteHash === r.louieHash :
          !validHash(r.arielHash) || r.arielHash === r.louieHash || r.inviteHash !== null))
      throw new Error('Invalid identity store');
    return r;
  }
  function write(record, first) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const temp = file + '.' + crypto.randomBytes(12).toString('hex') + '.tmp';
    try {
      const fd = fs.openSync(temp, 'wx', 0o600);
      try { fs.writeFileSync(fd, JSON.stringify(record), 'utf8'); fs.fsyncSync(fd); }
      finally { fs.closeSync(fd); }
      if (first) fs.linkSync(temp, file); // atomic, never overwrite an existing vault
      else fs.renameSync(temp, file); // one writer process, atomic replacement
      const directory = fs.openSync(dir, 'r');
      try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
    } finally { try { fs.unlinkSync(temp); } catch {} }
  }
  function current() {
    const r = load();
    return r || (legacy() ? { legacy: true, paired: true } : null);
  }
  return {
    authenticate(header) {
      try {
        const r = current();
        if (!r) return { status: 503 };
        if (r.legacy) return authenticate(header, env);
        const token = bearer(header);
        return matchesHash(token, r.louieHash) ? { role: 'louie' } :
          matchesHash(token, r.arielHash) ? { role: 'ariel' } : { status: 401 };
      } catch { return { status: 503 }; }
    },
    paired() { const r = current(); return !!(r && (r.legacy || r.arielHash)); },
    claimOwner(header, body, now = Date.now()) {
      if (current() || fs.existsSync(path.join(dir, 'private-vault-v1.jsonl'))) return 409;
      const expires = Number(env.VAULT_SETUP_EXPIRES_AT);
      if (!Number.isSafeInteger(expires) || expires <= now ||
          !matchesHash(bearer(header), env.VAULT_SETUP_TOKEN_SHA256)) return 401;
      if (!body || Object.keys(body).sort().join(',') !== 'inviteHash,louieHash' ||
          !validHash(body.louieHash) || !validHash(body.inviteHash) ||
          body.louieHash === body.inviteHash || [body.louieHash, body.inviteHash].includes(env.VAULT_SETUP_TOKEN_SHA256)) return 400;
      write({ v: 1, louieHash: body.louieHash, inviteHash: body.inviteHash, arielHash: null }, true);
      return 201;
    },
    claimAriel(header, body) {
      const r = load();
      if (!r || r.arielHash !== null) return 409;
      if (!matchesHash(bearer(header), r.inviteHash)) return 401;
      if (!body || Object.keys(body).join(',') !== 'arielHash' || !validHash(body.arielHash) ||
          [r.inviteHash, r.louieHash].includes(body.arielHash)) return 400;
      write({ v: 1, louieHash: r.louieHash, inviteHash: null, arielHash: body.arielHash }, false);
      return 201;
    }
  };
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
function registerPrivateVault(app, { env = process.env, store = createStore(), identities = createIdentityStore(DATA_DIR, env) } = {}) {
  const express = require('express');
  app.use('/api/private-vault', privacyHeaders);
  app.use('/private-vault', privacyHeaders);
  function auth(req, res, next) {
    const result = identities.authenticate(req.get('authorization'));
    if (!result.role) return res.status(result.status).json({ error: result.status === 503 ? 'Vault is not provisioned.' : 'Access denied.' });
    req.vaultRole = result.role;
    next();
  }
  const parse = express.json({ limit: '8kb', strict: true });
  for (const [route, claim] of [['claim-owner', 'claimOwner'], ['claim-ariel', 'claimAriel']]) {
    app.post('/api/private-vault/' + route, parse, (req, res) => {
      try {
        const status = identities[claim](req.get('authorization'), req.body);
        res.status(status).json(status === 201 ? { ok: true } : { error: 'This setup link is invalid, expired or already used.' });
      } catch { res.status(503).json({ error: 'Vault setup unavailable.' }); }
    });
  }
  app.post('/api/private-vault/history', auth, parse, (req, res) => {
    const after = req.body && req.body.after;
    if (after != null && !canonical(after, 16)) return res.status(400).json({ error: 'Invalid cursor.' });
    try { res.json({ role: req.vaultRole, messages: store.history(after), paired: identities.paired() }); }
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
module.exports = { registerPrivateVault, authenticate, validMessage, createStore, createIdentityStore };
