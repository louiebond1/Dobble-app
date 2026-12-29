'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { authenticate, validMessage, createStore } = require('../lib/private-vault');
const C = require('../vault/vault-crypto');
const hash = token => createHash('sha256').update(token).digest('hex');
const code = () => randomBytes(32).toString('base64url');

test('only two distinct configured access tokens authenticate; role cannot be supplied by client', () => {
  const louie = code(), ariel = code();
  const env = { VAULT_LOUIE_TOKEN_SHA256: hash(louie), VAULT_ARIEL_TOKEN_SHA256: hash(ariel) };
  assert.deepEqual(authenticate('Bearer ' + louie, env), { role: 'louie' });
  assert.deepEqual(authenticate('Bearer ' + ariel, env), { role: 'ariel' });
  assert.equal(authenticate('Bearer ' + code(), env).status, 401);
  assert.equal(authenticate('Bearer Louie', env).status, 401);
  assert.equal(authenticate(undefined, env).status, 401);
  assert.equal(authenticate('Bearer ' + louie, {}).status, 503);
  assert.equal(authenticate('Bearer ' + louie, { ...env, VAULT_ARIEL_TOKEN_SHA256: hash(louie) }).status, 503);
});

test('device password protects only an encrypted local credential bundle', async () => {
  const bundle = { role: 'louie', token: code(), secret: code() };
  const pass = 'seven random words are better';
  const wrapped = await C.wrap(pass, bundle);
  const serialized = JSON.stringify(wrapped);
  for (const value of [bundle.token, bundle.secret, pass]) assert.ok(!serialized.includes(value));
  assert.deepEqual(await C.unwrap(pass, wrapped), bundle);
  await assert.rejects(C.unwrap('a different password entirely', wrapped));
  await assert.rejects(C.wrap('1234', bundle));
  const other = await C.wrap(pass, bundle);
  assert.notEqual(wrapped.salt, other.salt);
  assert.notEqual(wrapped.iv, other.iv);
});

test('messages decrypt across devices; wrong key, modified sender, ID or ciphertext fail', async () => {
  const secret = C.generateSecret();
  const first = await C.importMessageKey(secret), second = await C.importMessageKey(secret);
  const encrypted = await C.encrypt(first, 'louie', 'private text ♥');
  const row = { ...encrypted, role: 'louie' };
  assert.equal((await C.decrypt(second, row)).text, 'private text ♥');
  assert.ok(validMessage(encrypted));
  assert.ok(!JSON.stringify(row).includes('private text'));
  assert.ok(!validMessage({ ...encrypted, role: 'ariel' }));
  assert.ok(!validMessage({ ...encrypted, text: 'plaintext' }));
  assert.notEqual((await C.encrypt(first, 'louie', 'private text ♥')).iv, encrypted.iv);
  await assert.rejects(C.decrypt(await C.importMessageKey(C.generateSecret()), row));
  await assert.rejects(C.decrypt(second, { ...row, role: 'ariel' }));
  await assert.rejects(C.decrypt(second, { ...row, id: randomBytes(16).toString('base64url') }));
  const damaged = Buffer.from(row.ciphertext, 'base64url'); damaged[0] ^= 1;
  await assert.rejects(C.decrypt(second, { ...row, ciphertext: damaged.toString('base64url') }));
});

test('durable store contains ciphertext only, survives restart, rejects spoofed/plaintext and duplicate conflicts', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'private-vault-test-'));
  try {
    const key = await C.importMessageKey(C.generateSecret());
    const msg = await C.encrypt(key, 'ariel', 'a private message');
    const store = createStore(dir);
    assert.equal(store.append('ariel', msg), 201);
    assert.equal(store.append('ariel', msg), 200);
    assert.equal(store.append('louie', msg), 409);
    assert.throws(() => store.append('ariel', { ...msg, plaintext: 'leak' }));
    assert.throws(() => store.append('stranger', msg));
    const text = readFileSync(path.join(dir, 'private-vault-v1.jsonl'), 'utf8');
    assert.ok(!text.includes('a private message'));
    assert.deepEqual(createStore(dir).history(), [{ role: 'ariel', ...msg }]);
    assert.deepEqual(store.history(msg.id), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('private transport is POST-only; vault credentials never enter public game storage or service-worker cache', () => {
  const routes = readFileSync(path.join(__dirname, '../lib/private-vault.js'), 'utf8');
  const sw = readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8');
  const home = readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
  const ui = readFileSync(path.join(__dirname, '../vault/vault-ui.js'), 'utf8');
  assert.match(routes, /app\.post\('\/api\/private-vault\/history', auth, parse/);
  assert.match(routes, /app\.post\('\/api\/private-vault\/send', auth, parse/);
  assert.match(routes, /Cache-Control.*no-store/);
  assert.match(sw, /url\.pathname\.startsWith\('\/api\/private-vault\/'\)/);
  assert.match(home, /id="vaultHeart"/);
  assert.match(ui, /document\.addEventListener\('visibilitychange'/);
  assert.match(ui, /localStorage\.setItem\(STORAGE, JSON\.stringify\(stored\)\)/);
});

test('requires three quick heart taps, ignores slow taps', () => {
  const vm = require('node:vm');
  let listener, now = 0, destinations = [];
  vm.runInNewContext(readFileSync(path.join(__dirname, '../public/vault-heart.js'), 'utf8'), {
    document: { getElementById: () => ({ addEventListener: (_type, fn) => { listener = fn; } }) },
    performance: { now: () => now },
    location: { assign: path => destinations.push(path) },
  });
  for (const t of [0, 1200, 2400]) { now = t; listener(); }
  assert.deepEqual(destinations, []);
  for (const t of [3600, 3900, 4200]) { now = t; listener(); }
  assert.deepEqual(destinations, ['/private-vault']);
});
