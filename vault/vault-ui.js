(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const C = window.VaultCrypto;
  const STORAGE = 'dobble-vault-device-v1';
  const idleMs = 90000;
  let active = null, generation = 0, pending = false, timer = null, poll = null, busy = false, last = null, controller = null;
  let unlockFailures = 0, nextAttempt = 0;
  const seen = new Set();
  function record() {
    const value = localStorage.getItem(STORAGE);
    return value ? JSON.parse(value) : null;
  }
  function status(text) { $('status').textContent = text; }
  function chatStatus(text) { $('chatStatus').textContent = text; }
  function showLocked(message = '') {
    generation++;
    if (controller) controller.abort();
    clearInterval(poll); clearTimeout(timer);
    active = null; controller = null; pending = false; busy = false; last = null; seen.clear();
    $('messages').replaceChildren(); $('message').value = '';
    $('password').value = ''; $('setupForm').reset(); $('compose').reset();
    $('identity').textContent = ''; chatStatus('');
    for (const btn of document.querySelectorAll('form button')) btn.disabled = false;
    $('conversation').hidden = true; $('lock').hidden = true; $('locked').hidden = false;
    try {
      const configured = !!record();
      $('intro').textContent = configured ? 'Unlock your private conversation.' : 'Set up your private conversation on this device.';
      $('setupForm').hidden = configured; $('unlockForm').hidden = !configured;
      status(message);
    } catch {
      $('setupForm').hidden = true; $('unlockForm').hidden = true;
      status('This browser cannot access the encrypted local vault.');
    }
  }
  function check(ticket) {
    if (ticket !== generation || document.hidden) throw new Error('Locked');
  }
  async function request(route, token, body = {}, signal) {
    const response = await fetch('/api/private-vault/' + route, {
      method: 'POST', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body), signal
    });
    if (!response.ok) {
      if (response.status === 503) throw new Error('Vault unavailable or not yet provisioned.');
      if (response.status === 401) throw new Error('Access code denied.');
      if (response.status === 507) throw new Error('Vault storage is full. Nothing was deleted.');
      throw new Error('Vault request failed. Try again.');
    }
    return response.json();
  }
  function renewIdle() {
    if (!active) return;
    clearTimeout(timer);
    timer = setTimeout(() => showLocked('Locked after inactivity.'), idleMs);
  }
  function render(row, content) {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    $('messages').querySelector('.empty')?.remove();
    const bubble = document.createElement('article');
    bubble.className = 'bubble' + (row.role === active.role ? ' mine' : '');
    const text = document.createElement('p'); text.textContent = content.text;
    const meta = document.createElement('small');
    meta.textContent = (row.role === active.role ? 'You' : row.role === 'louie' ? 'Louie' : 'Ariel') + ' · ' + new Date(content.sentAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
    bubble.append(text, meta); $('messages').append(bubble);
  }
  async function readRows(rows, key, ticket) {
    let failures = 0;
    for (const row of rows) {
      check(ticket);
      try { const msg = await C.decrypt(key, row); check(ticket); render(row, msg); }
      catch { check(ticket); failures++; }
      last = row.id;
    }
    if (failures) chatStatus('Some messages could not be authenticated and were not displayed.');
    if (!$('messages').childElementCount) {
      const empty = document.createElement('div'); empty.className = 'empty'; empty.textContent = failures ? 'No authenticated messages to display.' : 'No messages yet.';
      $('messages').append(empty);
    }
    $('messages').scrollTop = $('messages').scrollHeight;
  }
  async function refresh(ticket) {
    if (!active || pending) return;
    pending = true;
    const state = active;
    try {
      const data = await request('history', state.token, { after: last }, controller.signal);
      check(ticket);
      if (data.role !== state.role) throw new Error('Identity changed');
      await readRows(data.messages, state.key, ticket);
    } catch (error) {
      if (ticket === generation) {
        if (error.message === 'Access code denied.' || error.message === 'Identity changed') showLocked(error.message);
        else chatStatus('Could not refresh. Check your connection.');
      }
    } finally { if (ticket === generation) pending = false; }
  }
  async function enter(bundle, ticket, data) {
    const key = await C.importMessageKey(bundle.secret);
    check(ticket);
    if (data.role !== bundle.role) throw new Error('Access identity does not match.');
    // Avoid entering an existing conversation with a mistyped pairing secret.
    if (data.messages.length) {
      let valid = false;
      for (const row of data.messages) {
        try { await C.decrypt(key, row); valid = true; break; } catch {}
        check(ticket);
      }
      if (!valid) throw new Error('The shared encryption key does not match this conversation.');
    }
    check(ticket);
    active = { token: bundle.token, role: bundle.role, key };
    $('locked').hidden = true; $('conversation').hidden = false; $('lock').hidden = false;
    $('identity').textContent = 'Louie & Ariel · ' + (bundle.role === 'louie' ? 'Louie' : 'Ariel');
    status(''); renewIdle();
    await readRows(data.messages, key, ticket); check(ticket);
    poll = setInterval(() => refresh(ticket), 5000);
  }
  $('setupForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const token = $('token').value.trim(), secret = $('secret').value.trim();
    const password = $('newPassword').value, confirm = $('confirmPassword').value;
    if (!C.validSecret(token) || !C.validSecret(secret) || token === secret) { status('Enter the two distinct 43-character setup codes.'); return; }
    if (password !== confirm || password.length < 16) { status('Use matching passwords of at least 16 characters.'); return; }
    const ticket = generation; busy = true; controller = new AbortController();
    $('setupForm').reset(); $('setupForm').querySelector('button').disabled = true; status('Securing this device…');
    try {
      const data = await request('history', token, {}, controller.signal); check(ticket);
      const bundle = { token, secret, role: data.role };
      const stored = await C.wrap(password, bundle); check(ticket);
      // Validate the shared key before saving the device configuration.
      if (data.messages.length) {
        const candidate = await C.importMessageKey(secret);
        let valid = false;
        for (const row of data.messages) { try { await C.decrypt(candidate, row); valid = true; break; } catch {} check(ticket); }
        if (!valid) throw new Error('The shared encryption key does not match this conversation.');
      }
      check(ticket); localStorage.setItem(STORAGE, JSON.stringify(stored));
      await enter(bundle, ticket, data);
    } catch (error) {
      if (ticket === generation) showLocked(error.message === 'Locked' ? '' : error.message);
    } finally { if (ticket === generation) { busy = false; $('setupForm').querySelector('button').disabled = false; } }
  });
  $('unlockForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    if (Date.now() < nextAttempt) { status('Please wait before trying again.'); return; }
    const password = $('password').value; $('password').value = '';
    const ticket = generation; busy = true; controller = new AbortController();
    $('unlockForm').querySelector('button[type=submit]').disabled = true; status('Unlocking…');
    try {
      let bundle;
      try { bundle = await C.unwrap(password, record()); }
      catch { unlockFailures++; nextAttempt = Date.now() + Math.min(30000, 500 * 2 ** Math.min(6, unlockFailures)); throw new Error('Incorrect password or damaged vault.'); }
      check(ticket); unlockFailures = 0; nextAttempt = 0;
      const data = await request('history', bundle.token, {}, controller.signal); check(ticket);
      await enter(bundle, ticket, data);
    } catch (error) {
      if (ticket === generation) showLocked(error.message === 'Locked' ? '' : error.message);
    } finally { if (ticket === generation) { busy = false; $('unlockForm').querySelector('button[type=submit]').disabled = false; } }
  });
  $('compose').addEventListener('submit', async e => {
    e.preventDefault();
    if (!active || busy) return;
    const text = $('message').value;
    if (!text.trim()) return;
    const ticket = generation, state = active;
    busy = true; $('send').disabled = true; chatStatus('');
    try {
      const encrypted = await C.encrypt(state.key, state.role, text); check(ticket);
      await request('send', state.token, encrypted, controller.signal); check(ticket);
      if ($('message').value === text) $('message').value = '';
      renewIdle(); await refresh(ticket);
    } catch (error) { if (ticket === generation) chatStatus(error.message); }
    finally { if (ticket === generation) { busy = false; $('send').disabled = false; } }
  });
  $('lock').addEventListener('click', () => showLocked());
  $('forget').addEventListener('click', () => {
    if (!confirm('Remove the encrypted setup from this device? You will need your setup codes again. Messages remain on the server, encrypted.')) return;
    localStorage.removeItem(STORAGE); showLocked();
  });
  for (const event of ['pointerdown', 'keydown', 'input']) document.addEventListener(event, renewIdle, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) showLocked(); });
  window.addEventListener('pagehide', () => showLocked());
  window.addEventListener('pageshow', e => { if (e.persisted) showLocked(); });
  if (!window.isSecureContext || !C) {
    $('intro').textContent = 'This vault requires a secure HTTPS connection.';
    status('No secrets can be entered on an insecure page.');
  } else showLocked();
})();
