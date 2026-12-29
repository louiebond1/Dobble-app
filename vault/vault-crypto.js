/* Browser Web Crypto only; no third-party scripts or custom cipher. */
(function (root) {
  'use strict';
  const subtle = root.crypto.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8', { fatal: true });
  const ITERATIONS = 600000;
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
  async function passwordKey(password, salt) {
    const material = await subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, material,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function wrap(password, bundle) {
    if (typeof password !== 'string' || password.length < 16 || password.length > 256) throw new Error('Use a long, unique password (16+ characters).');
    const salt = random(16), iv = random(12);
    const key = await passwordKey(password, salt);
    const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('dobble-vault-local-v1') },
      key, enc.encode(JSON.stringify(bundle)));
    return { v: 1, salt: b64(salt), iv: b64(iv), ciphertext: b64(ciphertext) };
  }
  async function unwrap(password, record) {
    if (!record || record.v !== 1 || password.length > 256) throw new Error('Invalid local vault');
    const key = await passwordKey(password, unb64(record.salt, 16));
    const data = await subtle.decrypt({ name: 'AES-GCM', iv: unb64(record.iv, 12), additionalData: enc.encode('dobble-vault-local-v1') },
      key, unb64(record.ciphertext));
    const bundle = JSON.parse(dec.decode(data));
    if (!['louie', 'ariel'].includes(bundle.role) || !validSecret(bundle.token) || !validSecret(bundle.secret) || bundle.token === bundle.secret) throw new Error('Invalid local vault');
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
  const api = { validSecret, generateSecret: () => b64(random(32)), wrap, unwrap, importMessageKey, encrypt, decrypt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VaultCrypto = api;
})(globalThis);
