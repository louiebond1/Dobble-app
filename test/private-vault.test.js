'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, randomBytes } = require('node:crypto');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { authenticate, validMessage, createStore, createIdentityStore } = require('../lib/private-vault');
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

test('on-device provisioning produces independent high-entropy codes and only matching hosting hashes', async () => {
  const setup = await C.generateSetupCodes();
  const codes = [setup.louie, setup.ariel, setup.shared];
  assert.ok(codes.every(C.validSecret));
  assert.equal(new Set(codes).size, 3);
  assert.equal(setup.louieHash, hash(setup.louie));
  assert.equal(setup.arielHash, hash(setup.ariel));
  const env = { VAULT_LOUIE_TOKEN_SHA256: setup.louieHash, VAULT_ARIEL_TOKEN_SHA256: setup.arielHash };
  assert.deepEqual(authenticate('Bearer ' + setup.louie, env), { role: 'louie' });
  assert.deepEqual(authenticate('Bearer ' + setup.ariel, env), { role: 'ariel' });
  assert.equal(authenticate('Bearer ' + setup.shared, env).status, 401);
});

test('a complete setup code copies both secrets together without changing them', () => {
  const token = code(), secret = code(), packed = C.packSetupCode(token, secret);
  assert.deepEqual(C.unpackSetupCode(packed), { token, secret });
  assert.deepEqual(C.unpackSetupCode('  ' + packed + '  '), { token, secret });
  assert.throws(() => C.unpackSetupCode(token));
  assert.throws(() => C.packSetupCode(token, token));
  assert.throws(() => C.unpackSetupCode(packed + '.extra'));
});

test('pre-auth setup survives app switching, but clears on expiration or navigation', async () => {
  const vm = require('node:vm');
  const elements = new Map(), docHandlers = {}, winHandlers = {}, clipboard = [];
  let currentTime = 1000;
  function elem(id) {
    if (!elements.has(id)) elements.set(id, {
      value: '', hidden: false, disabled: false, open: false, textContent: '', style: {}, handlers: {},
      addEventListener(event, fn) { this.handlers[event] = fn; },
      querySelector(selector) { return elem(id + selector); },
      replaceChildren() {}, focus() {}, select() {}, setSelectionRange() {},
      reset() { if (id === 'setupForm') for (const item of ['setupCode','token','secret']) elem(item).value = ''; }
    });
    return elements.get(id);
  }
  const doc = { hidden: false, getElementById: elem, querySelectorAll: () => [], addEventListener: (e, f) => docHandlers[e] = f };
  const win = { VaultCrypto: C, isSecureContext: true, PublicKeyCredential: function(){}, addEventListener: (e, f) => winHandlers[e] = f };
  const context = { window: win, document: doc, navigator: { credentials: { create(){}, get(){} }, clipboard: { writeText: async value => clipboard.push(value) } },
    localStorage: { getItem: () => null, setItem() { throw Error('setup must not persist'); } },
    Date: { now: () => currentTime }, clearTimeout(){}, clearInterval(){}, setTimeout(){return 1;}, setInterval(){return 1;}, confirm: () => true };
  vm.runInNewContext(readFileSync(path.join(__dirname, '../vault/vault-ui.js'), 'utf8'), context);
  elem('openProvision').handlers.click();
  await elem('generateCodes').handlers.click();
  const access = elem('generatedLouie').value, shared = elem('generatedShared').value;
  assert.ok(C.validSecret(access));
  await elem('copyLouieSetup').handlers.click();
  assert.deepEqual(C.unpackSetupCode(clipboard[0]), { token: access, secret: shared });
  doc.hidden = true; docHandlers.visibilitychange();
  assert.equal(elem('locked').hidden, true);
  doc.hidden = false; docHandlers.visibilitychange();
  assert.equal(elem('locked').hidden, false);
  assert.equal(elem('generatedLouie').value, access);
  await elem('copyHashes').handlers.click();
  assert.ok(clipboard[1].includes('VAULT_LOUIE_TOKEN_SHA256='));
  assert.ok(!clipboard[1].includes(access) && !clipboard[1].includes(shared));
  elem('useLouieSetup').handlers.click();
  const packed = elem('setupCode').value;
  assert.deepEqual(C.unpackSetupCode(packed), { token: access, secret: shared });
  doc.hidden = true; docHandlers.visibilitychange();
  doc.hidden = false; docHandlers.visibilitychange();
  assert.equal(elem('setupCode').value, packed);
  doc.hidden = true; docHandlers.visibilitychange();
  currentTime += 600001;
  doc.hidden = false; docHandlers.visibilitychange();
  assert.equal(elem('setupCode').value, '');
  assert.equal(elem('generatedLouie').value, '');
  elem('setupCode').value = packed; docHandlers.input();
  winHandlers.pagehide();
  assert.equal(elem('setupCode').value, '');
});

test('owner activation and Ariel invitation are one-use; separate access tokens survive restart', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pair-vault-'));
  try {
    const claim = code(), owner = code(), invite = code(), guest = code(), now = Date.now();
    const env = { VAULT_SETUP_TOKEN_SHA256: hash(claim), VAULT_SETUP_EXPIRES_AT: String(now + 60000) };
    const initial = createIdentityStore(dir, env);
    const payload = { louieHash: hash(owner), inviteHash: hash(invite) };
    assert.equal(initial.authenticate('Bearer ' + owner).status, 503);
    assert.equal(initial.claimOwner('Bearer ' + code(), payload, now), 401);
    assert.equal(initial.claimOwner('Bearer ' + claim, payload, now + 60001), 401);
    assert.equal(initial.claimOwner('Bearer ' + claim, { ...payload, secret: code() }, now), 400);
    assert.equal(initial.claimOwner('Bearer ' + claim, payload, now), 201);
    assert.equal(initial.claimOwner('Bearer ' + claim, payload, now), 409);
    assert.deepEqual(initial.authenticate('Bearer ' + owner), { role: 'louie' });
    assert.equal(initial.authenticate('Bearer ' + invite).status, 401);
    assert.equal(initial.paired(), false);
    const afterRestart = createIdentityStore(dir, env);
    assert.equal(afterRestart.claimAriel('Bearer ' + code(), { arielHash: hash(guest) }), 401);
    assert.equal(afterRestart.claimAriel('Bearer ' + invite, { arielHash: hash(invite) }), 400);
    assert.equal(afterRestart.claimAriel('Bearer ' + invite, { arielHash: hash(guest) }), 201);
    assert.equal(afterRestart.claimAriel('Bearer ' + invite, { arielHash: hash(code()) }), 409);
    assert.deepEqual(afterRestart.authenticate('Bearer ' + guest), { role: 'ariel' });
    assert.equal(afterRestart.authenticate('Bearer ' + invite).status, 401);
    assert.equal(afterRestart.paired(), true);
    const raw = readFileSync(path.join(dir, 'private-vault-identities-v1.json'), 'utf8');
    for (const secret of [claim, owner, invite, guest]) assert.ok(!raw.includes(secret));
    assert.ok(!raw.includes(hash(invite)));
    assert.deepEqual(createIdentityStore(dir, env).authenticate('Bearer ' + guest), { role: 'ariel' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('activation cannot replace a preconfigured vault, even before it has messages', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'pair-vault-legacy-'));
  try {
    const claim = code(), owner = code(), guest = code();
    const env = { VAULT_SETUP_TOKEN_SHA256: hash(claim), VAULT_SETUP_EXPIRES_AT: String(Date.now() + 60000),
      VAULT_LOUIE_TOKEN_SHA256: hash(owner), VAULT_ARIEL_TOKEN_SHA256: hash(guest) };
    const ids = createIdentityStore(dir, env);
    assert.equal(ids.claimOwner('Bearer ' + claim, { louieHash: hash(code()), inviteHash: hash(code()) }), 409);
    assert.deepEqual(ids.authenticate('Bearer ' + owner), { role: 'louie' });
    assert.deepEqual(ids.authenticate('Bearer ' + guest), { role: 'ariel' });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('pending claim and invite credentials are encrypted inside the passkey recovery record', async () => {
  const pending = { role: 'louie', token: code(), secret: code(), claimToken: code(), inviteToken: code() };
  const descriptor = { credentialId: randomBytes(40).toString('base64url'), salt: code() };
  const prf = new Uint8Array(randomBytes(32));
  const wrapped = await C.wrapPasskey(prf, descriptor, pending);
  for (const value of Object.values(pending).filter(v => v !== 'louie')) assert.ok(!JSON.stringify(wrapped).includes(value));
  assert.deepEqual(await C.unwrapPasskey(prf, wrapped), pending);
  await assert.rejects(C.wrapPasskey(prf, descriptor, { ...pending, inviteToken: pending.token }));
});

test('local credential bundle is encrypted by a 256-bit passkey PRF output, never a password', async () => {
  const bundle = { role: 'louie', token: code(), secret: code() };
  const descriptor = { credentialId: randomBytes(40).toString('base64url'), salt: code() };
  const prf = new Uint8Array(randomBytes(32));
  const wrapped = await C.wrapPasskey(prf, descriptor, bundle);
  const serialized = JSON.stringify(wrapped);
  assert.equal(wrapped.v, 2);
  for (const value of [bundle.token, bundle.secret, Buffer.from(prf).toString('base64url')]) assert.ok(!serialized.includes(value));
  assert.deepEqual(await C.unwrapPasskey(prf, wrapped), bundle);
  await assert.rejects(C.unwrapPasskey(new Uint8Array(randomBytes(32)), wrapped));
  await assert.rejects(C.unwrapPasskey(prf, { ...wrapped, credentialId: randomBytes(40).toString('base64url') }));
  await assert.rejects(C.unwrapPasskey(prf, { ...wrapped, v: 1 }));
  await assert.rejects(C.wrapPasskey(new Uint8Array(5), descriptor, bundle));
  const other = await C.wrapPasskey(prf, descriptor, bundle);
  assert.notEqual(wrapped.iv, other.iv);
});

function mockAuthenticator({ wrongOrigin = false, wrongId = false, noPRF = false, noUV = false, noUP = false, wrongRP = false, crossOrigin = false, unsupportedAtCreate = false } = {}) {
  const id = Buffer.from(randomBytes(40));
  const prf = randomBytes(32);
  const origin = 'https://vault.example.test', rpId = 'vault.example.test';
  let registrationSalt;
  const env = {
    origin, rpId,
    credentials: {
      async create({ publicKey }) {
        assert.equal(publicKey.authenticatorSelection.authenticatorAttachment, 'platform');
        assert.equal(publicKey.authenticatorSelection.userVerification, 'required');
        assert.equal(publicKey.authenticatorSelection.residentKey, 'required');
        registrationSalt = Buffer.from(publicKey.extensions.prf.eval.first);
        return { type: 'public-key', rawId: id, authenticatorAttachment: 'platform',
          response: { clientDataJSON: Buffer.from(JSON.stringify({ type: 'webauthn.create', origin, challenge: Buffer.from(publicKey.challenge).toString('base64url') })) },
          getClientExtensionResults: () => ({ prf: { enabled: !unsupportedAtCreate } }) };
      },
      async get({ publicKey }) {
        assert.equal(publicKey.userVerification, 'required');
        assert.equal(publicKey.rpId, rpId);
        assert.deepEqual(Buffer.from(publicKey.allowCredentials[0].id), id);
        assert.deepEqual(Buffer.from(publicKey.extensions.prf.eval.first), registrationSalt);
        const authenticatorData = Buffer.alloc(37);
        createHash('sha256').update(wrongRP ? 'other.example.test' : rpId).digest().copy(authenticatorData);
        authenticatorData[32] = (noUP ? 0 : 1) | (noUV ? 0 : 4);
        return { type: 'public-key', rawId: wrongId ? randomBytes(40) : id, authenticatorAttachment: 'platform',
          response: {
            clientDataJSON: Buffer.from(JSON.stringify({ type: 'webauthn.get', origin: wrongOrigin ? 'https://other.example.test' : origin, crossOrigin, challenge: Buffer.from(publicKey.challenge).toString('base64url') })),
            authenticatorData
          },
          getClientExtensionResults: () => noPRF ? {} : ({ prf: { results: { first: new Uint8Array(prf) } } }) };
      }
    }
  };
  return { env, prf };
}

test('enrolled passkey yields the same key only through required user verification', async () => {
  const { env, prf } = mockAuthenticator();
  const record = await C.createPasskey('ariel', undefined, env);
  assert.equal(Buffer.from(record.salt, 'base64url').length, 32);
  const output = await C.getPasskeySecret(record, undefined, env);
  assert.deepEqual(Buffer.from(output), prf);
  assert.deepEqual(Buffer.from(await C.getPasskeySecret(record, undefined, env)), prf);
});

test('passkey unlock fails closed without PRF, verification, matching credential, RP or origin', async () => {
  for (const fault of ['noPRF', 'noUV', 'noUP', 'wrongId', 'wrongOrigin', 'wrongRP', 'crossOrigin']) {
    const { env } = mockAuthenticator({ [fault]: true });
    const record = await C.createPasskey('louie', undefined, env);
    await assert.rejects(C.getPasskeySecret(record, undefined, env), fault);
  }
  const { env } = mockAuthenticator({ unsupportedAtCreate: true });
  await assert.rejects(C.createPasskey('louie', undefined, env), /cannot securely protect/);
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
  assert.match(ui, /C\.getPasskeySecret\(stored, controller\.signal\)/);
  assert.match(ui, /C\.unwrapPasskey\(prf, stored\)/);
  assert.doesNotMatch(ui, /C\.unwrap\(password/);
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
