/* Browser Web Crypto only; no third-party scripts or custom cipher. */
(function (root) {
  'use strict';
  const subtle = root.crypto.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8', { fatal: true });
  const random = n => root.crypto.getRandomValues(new Uint8Array(n));
  const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function unb64(value, length) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid key or ciphertext');
    const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (b64(bytes) !== value || (length != null && bytes.length !== length)) throw new Error('Invalid key or ciphertext');
    return bytes;
  }
  const aad = (role, id) => enc.encode('dobble-private-vault-v1:' + role + ':' + id);
  const validSecret = s => { try { unb64(s, 32); return true; } catch { return false; } };
  // PRF is a WebAuthn authenticator extension, not a biometric API. The
  // system (e.g. Face ID) verifies the user and a high-entropy secret is
  // returned only for the enrolled credential. Nothing biometric is stored.
  function validBundle(bundle) {
    return bundle && ['louie', 'ariel'].includes(bundle.role) &&
      validSecret(bundle.token) && validSecret(bundle.secret) && bundle.token !== bundle.secret &&
      (bundle.claimToken === undefined || (validSecret(bundle.claimToken) && bundle.claimToken !== bundle.token && bundle.claimToken !== bundle.secret)) &&
      (bundle.inviteToken === undefined || (bundle.role === 'louie' && validSecret(bundle.inviteToken) &&
        ![bundle.token, bundle.secret, bundle.claimToken].includes(bundle.inviteToken))) &&
      !(bundle.role === 'louie' && bundle.claimToken !== undefined && bundle.inviteToken === undefined);
  }
  function descriptor(value) {
    if (!value || typeof value.credentialId !== 'string' || value.credentialId.length > 1400) throw new Error('Invalid passkey record.');
    const id = unb64(value.credentialId);
    if (!id.length || id.length > 1024) throw new Error('Invalid passkey record.');
    return { id, salt: unb64(value.salt, 32) };
  }
  function validateClientData(credential, challenge, kind, origin) {
    if (!credential || credential.type !== 'public-key' || !credential.rawId || !credential.response) throw new Error('No usable passkey was returned.');
    const data = JSON.parse(dec.decode(credential.response.clientDataJSON));
    if (data.type !== kind || data.challenge !== b64(challenge) || data.origin !== origin ||
        data.crossOrigin === true || (data.topOrigin && data.topOrigin !== origin)) throw new Error('Passkey verification failed.');
  }
  function platform() {
    if (!root.isSecureContext || !root.PublicKeyCredential || !root.navigator?.credentials?.create ||
        !root.navigator?.credentials?.get || !root.location?.hostname) throw new Error('A secure browser with passkey support is required.');
    return { credentials: root.navigator.credentials, origin: root.location.origin, rpId: root.location.hostname };
  }
  // Optional environment argument makes authenticator behavior testable
  // without pretending that a real device or Face ID was exercised.
  async function createPasskey(role, signal, env = platform()) {
    if (!['louie', 'ariel'].includes(role)) throw new Error('Invalid identity.');
    const challenge = random(32), salt = random(32);
    const cred = await env.credentials.create({ signal, publicKey: {
      challenge,
      rp: { id: env.rpId, name: 'Our Favourite Things' },
      user: { id: random(32), name: role + '-private-vault', displayName: role === 'louie' ? 'Louie' : 'Ariel' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
      attestation: 'none', timeout: 60000, extensions: { prf: { eval: { first: salt } } }
    } });
    validateClientData(cred, challenge, 'webauthn.create', env.origin);
    if (cred.authenticatorAttachment && cred.authenticatorAttachment !== 'platform') throw new Error('Use a passkey on this device.');
    if (cred.getClientExtensionResults()?.prf?.enabled === false) throw new Error('This passkey cannot securely protect vault data.');
    const result = { credentialId: b64(cred.rawId), salt: b64(salt) };
    descriptor(result);
    return result;
  }
  async function getPasskeySecret(value, signal, env = platform()) {
    const { id, salt } = descriptor(value);
    const challenge = random(32);
    const cred = await env.credentials.get({ signal, publicKey: {
      challenge, rpId: env.rpId,
      allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }],
      userVerification: 'required', timeout: 60000,
      extensions: { prf: { eval: { first: salt } } }
    } });
    validateClientData(cred, challenge, 'webauthn.get', env.origin);
    if (b64(cred.rawId) !== value.credentialId) throw new Error('This is not the enrolled passkey.');
    if (cred.authenticatorAttachment && cred.authenticatorAttachment !== 'platform') throw new Error('Use the enrolled platform passkey.');
    const auth = new Uint8Array(cred.response.authenticatorData);
    const rpHash = new Uint8Array(await subtle.digest('SHA-256', enc.encode(env.rpId)));
    if (auth.length < 37 || rpHash.some((byte, i) => byte !== auth[i]) ||
        (auth[32] & 0x05) !== 0x05) throw new Error('Passkey user verification failed.');
    const result = cred.getClientExtensionResults()?.prf?.results?.first;
    if (!result || result.byteLength !== 32) throw new Error('This device does not support secure passkey encryption. The vault remains locked.');
    return new Uint8Array(result);
  }
  async function localKey(prf, salt) {
    if (!(prf instanceof Uint8Array) || prf.length !== 32) throw new Error('Invalid passkey secret.');
    const material = await subtle.importKey('raw', prf, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'HKDF', salt, hash: 'SHA-256', info: enc.encode('dobble-vault-local-wrap-v2') },
      material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const localAAD = value => enc.encode('dobble-vault-local-v2:' + value.credentialId + ':' + value.salt);
  async function wrapPasskey(prf, value, bundle) {
    if (!validBundle(bundle)) throw new Error('Invalid local vault credentials.');
    const { salt } = descriptor(value), iv = random(12), key = await localKey(prf, salt);
    const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: localAAD(value) },
      key, enc.encode(JSON.stringify(bundle)));
    return { v: 2, credentialId: value.credentialId, salt: value.salt, iv: b64(iv), ciphertext: b64(ciphertext) };
  }
  async function unwrapPasskey(prf, record) {
    if (!record || record.v !== 2) throw new Error('Invalid local vault. Re-enrol with your offline setup codes.');
    const { salt } = descriptor(record);
    const key = await localKey(prf, salt);
    const plaintext = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(record.iv, 12), additionalData: localAAD(record) },
      key, unb64(record.ciphertext));
    const bundle = JSON.parse(dec.decode(plaintext));
    if (!validBundle(bundle)) throw new Error('Invalid local vault credentials.');
    return bundle;
  }
  async function importMessageKey(secret) {
    return subtle.importKey('raw', unb64(secret, 32), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }
  async function encrypt(key, role, text) {
    if (!['louie', 'ariel'].includes(role) || !text.trim() || enc.encode(text).length > 3800) throw new Error('Message is empty or too long.');
    const id = b64(random(16)), iv = random(12);
    const content = enc.encode(JSON.stringify({ text, sentAt: new Date().toISOString() }));
    if (content.length > 4100) throw new Error('Message is too long.');
    const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(role, id) }, key, content);
    return { id, iv: b64(iv), ciphertext: b64(ciphertext) };
  }
  async function decrypt(key, row) {
    if (!['louie', 'ariel'].includes(row.role)) throw new Error('Invalid sender');
    unb64(row.id, 16);
    const plaintext = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(row.iv, 12), additionalData: aad(row.role, row.id) }, key, unb64(row.ciphertext));
    const obj = JSON.parse(dec.decode(plaintext));
    if (typeof obj.text !== 'string' || typeof obj.sentAt !== 'string' || !Number.isFinite(Date.parse(obj.sentAt))) throw new Error('Invalid message');
    return obj;
  }
  // Local-only provisioning helper: generated secret values never leave
  // this browser; only their access-token SHA-256 hashes go to the host.
  async function hashToken(value) {
    if (!validSecret(value)) throw new Error('Invalid private code.');
    return Array.from(new Uint8Array(await subtle.digest('SHA-256', enc.encode(value))), x => x.toString(16).padStart(2, '0')).join('');
  }
  async function generateSetupCodes() {
    const louie = b64(random(32)), ariel = b64(random(32)), shared = b64(random(32));
    return { louie, ariel, shared, louieHash: await hashToken(louie), arielHash: await hashToken(ariel) };
  }
  function packSetupCode(token, secret) {
    if (!validSecret(token) || !validSecret(secret) || token === secret) throw new Error('Invalid setup codes.');
    return 'DOBBLE1.' + token + '.' + secret;
  }
  function unpackSetupCode(value) {
    if (typeof value !== 'string') throw new Error('Invalid setup code.');
    const parts = value.trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'DOBBLE1' || !validSecret(parts[1]) || !validSecret(parts[2]) || parts[1] === parts[2]) throw new Error('Paste the complete private setup code.');
    return { token: parts[1], secret: parts[2] };
  }
  const api = { hashToken, packSetupCode, unpackSetupCode, generateSetupCodes, validSecret, generateSecret: () => b64(random(32)), createPasskey, getPasskeySecret, wrapPasskey, unwrapPasskey, importMessageKey, encrypt, decrypt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VaultCrypto = api;
})(globalThis);
