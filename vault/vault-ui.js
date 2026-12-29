(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const C = window.VaultCrypto;
  const STORAGE = 'dobble-vault-device-v2';
  const OLD_STORAGE = 'dobble-vault-device-v1';
  const idleMs = 90000, setupIdleMs = 600000;
  let active = null, generation = 0, pending = false, timer = null, poll = null, busy = false, last = null, controller = null;
  let enrolment = null, lastDay = null, provisioning = false, setupDeadline = 0, setupCovered = false, incomingLink = null;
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
    active = null; enrolment = null; controller = null; pending = false; busy = false; last = null; lastDay = null; seen.clear();
    $('messages').replaceChildren(); $('message').value = ''; $('message').style.height = '';
    setupDeadline = 0; setupCovered = false; incomingLink = null;
    $('setupForm').reset(); setInputMode(false); $('compose').reset();
    clearProvision();
    $('enrolPasskey').hidden = true; $('createPasskey').hidden = false; $('confirmPasskey').hidden = true;
    $('createPasskey').disabled = false; $('confirmPasskey').disabled = false;
    $('identity').textContent = ''; $('partnerName').textContent = ''; $('partnerInitial').textContent = ''; chatStatus('');
    $('welcomePanel').hidden = true; $('linkPanel').hidden = true;
    $('inviteTools').hidden = true; $('chatCopyFallback').hidden = true; $('chatCopyFallback').value = ''; $('chatCopyStatus').textContent = '';
    $('startLink').disabled = false;
    for (const btn of document.querySelectorAll('form button')) btn.disabled = false;
    $('send').disabled = true;
    $('conversation').hidden = true; $('lock').hidden = true; $('locked').hidden = false;
    if (!window.isSecureContext || !C || !window.PublicKeyCredential || !navigator.credentials?.create || !navigator.credentials?.get) {
      $('setupForm').hidden = true; $('unlockForm').hidden = true;
      $('intro').textContent = 'This vault requires HTTPS and a device with passkey support.';
      status('No password fallback is available.'); return;
    }
    try {
      const configured = !!record();
      $('intro').textContent = configured ? 'Unlock your private conversation.' : 'Set up your private conversation on this device.';
      $('setupForm').hidden = true; $('welcomePanel').hidden = configured; $('unlockForm').hidden = !configured;
      status(message || (!configured && localStorage.getItem(OLD_STORAGE) ? 'Re-enrol using your offline setup codes to upgrade to passkey protection.' : ''));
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
      if (route.startsWith('claim-')) throw new Error(response.status === 503 ? 'Setup is temporarily unavailable. Unlock again to retry.' : 'This invitation has expired, been used or is not valid.');
      if (response.status === 503) throw new Error('Vault unavailable or not yet provisioned.');
      if (response.status === 401) throw new Error('Access code denied.');
      if (response.status === 507) throw new Error('Vault storage is full. Nothing was deleted.');
      throw new Error('Vault request failed. Try again.');
    }
    return response.json();
  }
  function setupHasDraft() {
    return !active && !enrolment && (incomingLink || provisioning || (!$('setupForm').hidden &&
      !!($('setupCode').value || $('token').value || $('secret').value)));
  }
  function setInputMode(separate) {
    $('individualInputs').hidden = !separate; $('combinedInput').hidden = separate;
    $('toggleSetup').textContent = separate ? 'I have one complete setup code' : 'I have two separate codes';
  }
  function expireSetup() {
    showLocked('For your privacy, setup codes were cleared after 10 minutes. Use your saved codes to continue.');
  }
  function renewIdle() {
    if (active || enrolment) {
      setupDeadline = 0;
      clearTimeout(timer); timer = setTimeout(() => showLocked('Locked after inactivity.'), idleMs);
    } else if (setupHasDraft()) {
      if (!setupDeadline) {
        setupDeadline = Date.now() + setupIdleMs;
        clearTimeout(timer); timer = setTimeout(expireSetup, setupIdleMs);
      }
      if (Date.now() >= setupDeadline) expireSetup();
    }
  }
  function render(row, content) {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    $('messages').querySelector('.empty')?.remove();
    const date = new Date(content.sentAt);
    const day = date.toDateString();
    if (day !== lastDay) {
      const label = document.createElement('div'); label.className = 'day-label';
      label.textContent = day === new Date().toDateString() ? 'Today' : date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      $('messages').append(label); lastDay = day;
    }
    const bubble = document.createElement('article');
    bubble.className = 'bubble' + (row.role === active.role ? ' mine' : '');
    const text = document.createElement('p'); text.textContent = content.text;
    const meta = document.createElement('small');
    meta.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    bubble.append(text, meta); $('messages').append(bubble);
  }
  async function readRows(rows, key, ticket) {
    let failures = 0;
    const messages = $('messages'), wasNearBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 120;
    const before = seen.size;
    for (const row of rows) {
      check(ticket);
      try { const msg = await C.decrypt(key, row); check(ticket); render(row, msg); }
      catch { check(ticket); failures++; }
      last = row.id;
    }
    if (failures) chatStatus('Some messages could not be authenticated and were not displayed.');
    if (!$('messages').childElementCount) {
      const empty = document.createElement('div'); empty.className = 'empty';
      const title = document.createElement('strong'); title.textContent = failures ? 'No authenticated messages' : 'It starts with you.';
      const description = document.createElement('span'); description.textContent = failures ? 'Unauthenticated content is never shown.' : 'Leave a message for them to find whenever they open their vault.';
      empty.append(title, description); $('messages').append(empty);
    }
    if (seen.size !== before && (wasNearBottom || before === 0)) messages.scrollTop = messages.scrollHeight;
  }
  async function refresh(ticket) {
    if (!active || pending) return;
    pending = true;
    const state = active;
    try {
      const data = await request('history', state.token, { after: last }, controller.signal);
      check(ticket);
      if (data.role !== state.role) throw new Error('Identity changed');
      if (data.paired) { state.invite = null; $('inviteTools').hidden = true; }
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
    active = { token: bundle.token, role: bundle.role, key,
      recovery: C.packSetupCode(bundle.token, bundle.secret),
      invite: bundle.role === 'louie' && bundle.inviteToken && !data.paired ?
        C.packSetupCode(bundle.inviteToken, bundle.secret) : null };
    $('inviteTools').hidden = !active.invite;
    $('locked').hidden = true; $('conversation').hidden = false; $('lock').hidden = false;
    const partner = bundle.role === 'louie' ? 'Ariel' : 'Louie';
    $('partnerName').textContent = partner; $('partnerInitial').textContent = partner[0];
    $('identity').textContent = 'End-to-end encrypted'; updateComposer();
    status(''); renewIdle();
    await readRows(data.messages, key, ticket); check(ticket);
    poll = setInterval(() => refresh(ticket), 5000);
  }
  function clearProvision() {
    provisioning = false;
    $('provisionPanel').hidden = true;
    $('generatedCodes').hidden = true;
    $('generateCodes').disabled = false;
    for (const id of ['generatedLouie', 'generatedAriel', 'generatedShared', 'generatedHashes', 'copyFallback']) $(id).value = '';
    $('copyFallback').hidden = true;
    $('provisionPanel').querySelector('details').open = false;
    $('copyStatus').textContent = ''; $('hashCopyStatus').textContent = '';
  }
  $('openRecovery').addEventListener('click', () => {
    $('welcomePanel').hidden = true; $('setupForm').hidden = false; status('');
  });
  $('closeRecovery').addEventListener('click', () => showLocked());
  $('cancelLink').addEventListener('click', () => showLocked());
  function readIncomingLink() {
    const hash = window.location?.hash;
    if (!hash) return;
    // A fragment is never in an HTTP URL; remove it immediately from browser
    // history, and never store plaintext pairing codes in storage.
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    try {
      if (record()) { status('This phone already has a vault. Unlock it instead.'); return; }
      if (hash.startsWith('#activate=')) {
        const activation = hash.slice(10);
        if (!C.validSecret(activation)) throw new Error('This setup invitation is invalid.');
        incomingLink = { role: 'louie', activation };
      } else if (hash.startsWith('#invite=')) {
        const code = C.unpackSetupCode(hash.slice(8));
        incomingLink = { role: 'ariel', activation: code.token, secret: code.secret };
      } else return;
      $('welcomePanel').hidden = true; $('setupForm').hidden = true; $('linkPanel').hidden = false;
      $('linkTitle').textContent = incomingLink.role === 'louie' ? 'Hello, Louie.' : 'Hello, Ariel.';
      $('linkHint').textContent = incomingLink.role === 'louie' ? 'Create your private vault. Then invite Ariel directly from the conversation.' : "Louie has invited you to your private conversation. Set up your passkey to join.";
      status(''); renewIdle();
    } catch (error) { showLocked(error.message); }
  }
  // The enrolment is stored encrypted FIRST. If a network request is lost,
  // unlocking with the passkey can safely resume the same one-time claim.
  async function finishPairing(bundle, prf, descriptor, ticket) {
    if (!bundle.claimToken) return request('history', bundle.token, {}, controller.signal);
    let claimError;
    try {
      const body = bundle.role === 'louie' ?
        { louieHash: await C.hashToken(bundle.token), inviteHash: await C.hashToken(bundle.inviteToken) } :
        { arielHash: await C.hashToken(bundle.token) };
      check(ticket);
      await request(bundle.role === 'louie' ? 'claim-owner' : 'claim-ariel', bundle.claimToken, body, controller.signal);
    } catch (error) { check(ticket); claimError = error; }
    let data;
    try { data = await request('history', bundle.token, {}, controller.signal); }
    catch (error) { throw claimError || error; }
    check(ticket);
    if (data.role !== bundle.role) throw new Error('Access identity does not match.');
    delete bundle.claimToken;
    const wrapped = await C.wrapPasskey(prf, descriptor, bundle); check(ticket);
    localStorage.setItem(STORAGE, JSON.stringify(wrapped));
    return data;
  }
  $('startLink').addEventListener('click', () => {
    if (!incomingLink || busy || Date.now() >= setupDeadline) return;
    const link = incomingLink; incomingLink = null;
    const bundle = { role: link.role, token: C.generateSecret(), secret: link.secret || C.generateSecret(), claimToken: link.activation };
    if (link.role === 'louie') bundle.inviteToken = C.generateSecret();
    setupDeadline = 0; controller = new AbortController();
    enrolment = { bundle, data: null, descriptor: null };
    $('linkPanel').hidden = true; $('enrolPasskey').hidden = false;
    $('enrolHint').textContent = 'Your device will ask you to create a passkey.';
    beginPasskey(); // Native prompt directly in this click, not after a network await.
  });
  $('openProvision').addEventListener('click', () => {
    $('setupForm').reset(); setInputMode(false); $('setupForm').hidden = true; $('welcomePanel').hidden = true;
    $('provisionPanel').hidden = false; provisioning = true;
    status(''); renewIdle();
  });
  $('closeProvision').addEventListener('click', () => {
    if (!$('generatedCodes').hidden && !confirm('Have you securely saved all three private codes? This screen will clear them.')) return;
    showLocked();
  });
  $('generateCodes').addEventListener('click', async () => {
    if (!provisioning || !$('generatedCodes').hidden) return;
    const ticket = generation;
    $('generateCodes').disabled = true;
    try {
      const value = await C.generateSetupCodes(); check(ticket);
      if (!provisioning) return;
      $('generatedLouie').value = value.louie;
      $('generatedAriel').value = value.ariel;
      $('generatedShared').value = value.shared;
      $('generatedHashes').value = 'VAULT_LOUIE_TOKEN_SHA256=' + value.louieHash + '\nVAULT_ARIEL_TOKEN_SHA256=' + value.arielHash;
      $('generatedCodes').hidden = false; renewIdle();
    } catch (error) {
      if (ticket === generation) { $('generateCodes').disabled = false; status('Could not generate codes securely. Try again.'); }
    }
  });
  function generatedPair(role) {
    return C.packSetupCode($(role === 'louie' ? 'generatedLouie' : 'generatedAriel').value, $('generatedShared').value);
  }
  async function copyValue(value, message, privateValue = false) {
    if (!provisioning || $('generatedCodes').hidden || Date.now() >= setupDeadline) return;
    const ticket = generation, feedback = privateValue ? $('copyStatus') : $('hashCopyStatus');
    feedback.textContent = '';
    $('copyFallback').value = ''; $('copyFallback').hidden = true;
    try {
      await navigator.clipboard.writeText(value);
      if (ticket === generation) feedback.textContent = message;
    } catch {
      if (ticket !== generation) return;
      const fallback = $('copyFallback');
      const field = privateValue ? fallback : $('generatedHashes');
      if (privateValue) { fallback.value = value; fallback.hidden = false; }
      field.focus(); field.select(); field.setSelectionRange(0, field.value.length);
      feedback.textContent = privateValue ? 'Select and copy this private code manually. Keep it in your password manager.' : 'Select and copy only these two hosting hashes.';
    }
  }
  $('copyLouieSetup').addEventListener('click', () => copyValue(generatedPair('louie'), "Louie's complete setup code copied. Save it privately.", true));
  $('copyArielSetup').addEventListener('click', () => copyValue(generatedPair('ariel'), "Ariel's complete setup code copied. Give it to her privately.", true));
  $('copyRecovery').addEventListener('click', () => copyValue(
    "Louie's access code: " + $('generatedLouie').value + "\nAriel's access code: " + $('generatedAriel').value + "\nShared encryption key: " + $('generatedShared').value,
    'All three private recovery codes copied. Save them in a password manager, not in chat.', true));
  $('copyHashes').addEventListener('click', () => copyValue($('generatedHashes').value, 'Hosting hashes copied. No private codes were copied.'));
  $('useLouieSetup').addEventListener('click', () => {
    if (!provisioning || Date.now() >= setupDeadline) return;
    if (!confirm('Have you saved both private setup codes and copied the hosting hashes? The generation screen will close.')) return;
    const packed = generatedPair('louie');
    clearProvision(); setInputMode(false); $('setupCode').value = packed; $('setupForm').hidden = false;
    status('Your setup code is ready. Continue once hosting has been activated.'); renewIdle();
  });
  $('toggleSetup').addEventListener('click', () => {
    const separate = $('individualInputs').hidden;
    try {
      if (separate && $('setupCode').value) {
        const pair = C.unpackSetupCode($('setupCode').value);
        $('token').value = pair.token; $('secret').value = pair.secret; $('setupCode').value = '';
      } else if (!separate && $('token').value && $('secret').value) {
        $('setupCode').value = C.packSetupCode($('token').value.trim(), $('secret').value.trim());
        $('token').value = ''; $('secret').value = '';
      }
    } catch {}
    setInputMode(separate);
  });
  $('setupForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    let token, secret;
    try {
      if ($('individualInputs').hidden) ({ token, secret } = C.unpackSetupCode($('setupCode').value));
      else { token = $('token').value.trim(); secret = $('secret').value.trim(); C.packSetupCode(token, secret); }
    } catch (error) { status(error.message); return; }
    renewIdle();
    if (!setupHasDraft()) return;
    const ticket = generation; busy = true; controller = new AbortController();
    $('continueSetup').disabled = true; status('Checking setup…');
    try {
      const data = await request('history', token, {}, controller.signal); check(ticket);
      const bundle = { token, secret, role: data.role };
      if (!['louie', 'ariel'].includes(bundle.role)) throw new Error('Access identity does not match.');
      if (data.messages.length) {
        const candidate = await C.importMessageKey(secret);
        let valid = false;
        for (const row of data.messages) { try { await C.decrypt(candidate, row); valid = true; break; } catch {} check(ticket); }
        if (!valid) throw new Error('The shared encryption key does not match this conversation.');
      }
      check(ticket);
      enrolment = { bundle, data, descriptor: null };
      $('setupForm').reset(); clearProvision(); setupDeadline = 0;
      $('setupForm').hidden = true; $('enrolPasskey').hidden = false;
      $('enrolHint').textContent = 'Create a passkey for your private vault. Your device will ask you to verify yourself.';
      status(''); renewIdle();
    } catch (error) {
      if (ticket === generation) {
        if (error.message === 'Locked') showLocked();
        else status(error.message);
      }
    } finally { if (ticket === generation) { busy = false; $('continueSetup').disabled = false; } }
  });
  async function beginPasskey() {
    if (busy || !enrolment) return;
    const ticket = generation; busy = true;
    $('createPasskey').disabled = true; status('Creating passkey…'); renewIdle();
    try {
      // Invoke WebAuthn immediately inside a user gesture for Safari.
      const value = await C.createPasskey(enrolment.bundle.role, controller.signal); check(ticket);
      enrolment.descriptor = value;
      $('createPasskey').hidden = true; $('confirmPasskey').hidden = false;
      $('enrolHint').textContent = 'Confirm that your passkey can unlock the encryption keys.';
      status('');
    } catch (error) {
      if (ticket === generation) status(error.name === 'NotAllowedError' ? 'Passkey creation was cancelled. Try again.' : error.message);
    } finally { if (ticket === generation) { busy = false; $('createPasskey').disabled = false; } }
  }
  $('createPasskey').addEventListener('click', beginPasskey);
  $('confirmPasskey').addEventListener('click', async () => {
    if (busy || !enrolment?.descriptor) return;
    const ticket = generation; busy = true; let prf = null, storedSuccessfully = false;
    $('confirmPasskey').disabled = true; status('Confirming passkey…'); renewIdle();
    try {
      prf = await C.getPasskeySecret(enrolment.descriptor, controller.signal); check(ticket);
      const stored = await C.wrapPasskey(prf, enrolment.descriptor, enrolment.bundle); check(ticket);
      // A real PRF-backed key is required. No password or UI-only fallback.
      const confirmed = await C.unwrapPasskey(prf, stored); check(ticket);
      localStorage.setItem(STORAGE, JSON.stringify(stored));
      storedSuccessfully = true;
      localStorage.removeItem(OLD_STORAGE);
      const data = confirmed.claimToken ? await finishPairing(confirmed, prf, enrolment.descriptor, ticket) : enrolment.data;
      prf.fill(0); prf = null;
      enrolment = null;
      await enter(confirmed, ticket, data);
    } catch (error) {
      if (ticket === generation) {
        // Never persist a configuration if secure PRF confirmation fails.
        if (storedSuccessfully) { showLocked('Passkey saved. ' + error.message + ' Unlock again to retry.'); return; }
        status(error.name === 'NotAllowedError' ? 'Verification was cancelled. Try again.' : error.message);
      }
    } finally {
      prf?.fill(0);
      if (ticket === generation) { busy = false; $('confirmPasskey').disabled = false; }
    }
  });
  $('cancelEnrol').addEventListener('click', () => showLocked());
  $('unlockForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const ticket = generation; busy = true; controller = new AbortController();
    $('unlockForm').querySelector('button[type=submit]').disabled = true; status('Waiting for your passkey…');
    let prf = null;
    try {
      const stored = record();
      // No server request or password prompt comes before the passkey.
      prf = await C.getPasskeySecret(stored, controller.signal); check(ticket);
      const bundle = await C.unwrapPasskey(prf, stored); check(ticket);
      const data = await finishPairing(bundle, prf, stored, ticket); check(ticket);
      prf.fill(0); prf = null;
      await enter(bundle, ticket, data);
    } catch (error) {
      if (ticket === generation) showLocked(error.name === 'NotAllowedError' ? 'Passkey verification was cancelled.' : error.message === 'Locked' ? '' : error.message);
    } finally {
      prf?.fill(0);
      if (ticket === generation) { busy = false; $('unlockForm').querySelector('button[type=submit]').disabled = false; }
    }
  });
  function updateComposer() {
    const input = $('message');
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    $('send').disabled = !active || busy || !input.value.trim();
  }
  $('message').addEventListener('input', updateComposer);
  $('compose').addEventListener('submit', async e => {
    e.preventDefault();
    if (!active || busy) return;
    const text = $('message').value;
    if (!text.trim()) return;
    const ticket = generation, state = active;
    busy = true; updateComposer(); chatStatus('');
    try {
      const encrypted = await C.encrypt(state.key, state.role, text); check(ticket);
      await request('send', state.token, encrypted, controller.signal); check(ticket);
      if ($('message').value === text) $('message').value = '';
      updateComposer(); renewIdle(); await refresh(ticket);
      if (ticket === generation) $('messages').scrollTop = $('messages').scrollHeight;
    } catch (error) { if (ticket === generation) chatStatus(error.message); }
    finally { if (ticket === generation) { busy = false; updateComposer(); } }
  });
  async function copyChatPrivate(value, message) {
    if (!active) return;
    const ticket = generation;
    $('chatCopyFallback').hidden = true; $('chatCopyFallback').value = '';
    try {
      await navigator.clipboard.writeText(value);
      if (ticket === generation) $('chatCopyStatus').textContent = message;
    } catch {
      if (ticket !== generation) return;
      const field = $('chatCopyFallback');
      field.value = value; field.hidden = false; field.focus(); field.select();
      $('chatCopyStatus').textContent = 'Copy this privately. Never share it in a public chat.';
    }
  }
  $('copyInvite').addEventListener('click', () => {
    if (!active?.invite) return;
    copyChatPrivate(window.location.origin + '/private-vault#invite=' + active.invite, 'Invite copied. Give it only to Ariel.');
  });
  $('copyOwnRecovery').addEventListener('click', () => {
    if (!active?.recovery) return;
    copyChatPrivate(active.recovery, 'Recovery code copied. Save it securely in your password manager.');
  });
  $('lock').addEventListener('click', () => showLocked());
  $('forget').addEventListener('click', () => {
    if (!confirm('Remove the encrypted setup from this device? You will need your setup codes again. Messages remain on the server, encrypted.')) return;
    localStorage.removeItem(STORAGE); localStorage.removeItem(OLD_STORAGE); showLocked();
  });
  for (const event of ['pointerdown', 'keydown', 'input']) document.addEventListener(event, renewIdle, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // Only pre-authentication setup drafts get a short, memory-only grace
      // period. The conversation and enrolled credentials still lock immediately.
      if (setupHasDraft() && !busy && setupDeadline > Date.now()) {
        setupCovered = true; $('locked').hidden = true;
      } else showLocked();
    } else if (setupCovered) {
      if (Date.now() >= setupDeadline) expireSetup();
      else { setupCovered = false; $('locked').hidden = false; }
    }
  });
  window.addEventListener('pagehide', () => showLocked());
  window.addEventListener('pageshow', e => { if (e.persisted) showLocked(); });
  showLocked();
  readIncomingLink();
})();
