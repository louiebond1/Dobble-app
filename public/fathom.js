(() => {
  'use strict';
  const app = document.querySelector('#app');
  const sea = document.querySelector('#sea');
  const menu = document.querySelector('#menu');
  const MARKS = [[200, 'easy light thins out'], [332, 'record scuba depth'], [1000, 'sunlight stops'], [2250, 'penguins turn around above this'], [3800, 'a wreck sits here'], [6000, 'the hadal dark'], [7000, 'the trench floor']];
  const TIER = { foam: 'var(--foam-tier)', clever: 'var(--clever)', school: 'var(--school)', rare: 'var(--rare)', deep: 'var(--deep)', gem: 'var(--gem)', miss: 'var(--miss)' };
  let settings = loadSettings();
  let playerId = localStorage.getItem('fathom-player') || '';
  let card = { streak: 0, best: 0, dives: 0, recent: [] };
  let screen = 'boot';
  let dive = null;
  let clock = 0;
  let busy = false;
  let party = null;
  let socket = null;
  let ticket = null;

  function loadSettings() {
    try { return { clear: false, sound: true, contrast: false, ...JSON.parse(localStorage.getItem('fathom-settings') || '{}') }; }
    catch { return { clear: false, sound: true, contrast: false }; }
  }
  function saveSettings() {
    localStorage.setItem('fathom-settings', JSON.stringify(settings));
    document.body.classList.toggle('contrast', !!settings.contrast);
  }
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
  }
  function metres(depth) {
    return String(depth || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function beep(freq, ms) {
    if (!settings.sound) return;
    try {
      const ctx = beep.ctx || (beep.ctx = new AudioContext());
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.04;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + ms / 1000);
    } catch { /* sound is optional */ }
  }
  async function api(path, body) {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'The surface is out of reach.');
    return data;
  }
  function paint(html) {
    app.innerHTML = html;
    sea.style.transform = `translateY(${Math.min(220, (dive?.depth || 0) / 40)}px)`;
  }
  function boot() {
    screen = 'boot';
    paint('<section class="screen center"><div class="boot-mark"></div><p>descending…</p></section>');
    setTimeout(() => { if (screen === 'boot') intro(); }, 900);
  }
  function intro() {
    screen = 'intro';
    clearInterval(clock);
    const letters = 'FATHOM'.split('').map((letter, i) => `<span style="animation-delay:${i * 70}ms">${letter}</span>`).join('');
    paint(`<section class="screen center">
      <p class="tag">the unlimited dive</p>
      <div class="word">${letters}</div>
      <p class="lede">Seven prompts. Rare answers sink. Obvious ones barely move.</p>
      <ol class="rules">
        <li>Seven prompts. Twenty-five seconds each.</li>
        <li>Name one thing that fits. A misspelt try is not the end.</li>
        <li>Rare answers sink. Obvious ones float.</li>
        <li>The pick that feels clever is usually the crowd’s pick too.</li>
        <li>Every point is ten metres. 700 is the trench.</li>
        <li>Then dive again. Nothing here is once a day.</li>
      </ol>
      <div class="meta"><span>dive #${card.dives + 1}</span><span>streak ${card.streak}</span><span>best ${card.best}</span></div>
      <button class="btn solid" id="begin" type="button">▼ Begin descent ▼</button>
    </section>`);
    document.querySelector('#begin').onclick = startDive;
  }
  async function startDive() {
    busy = true;
    try {
      dive = await api('/api/fathom/dive', { playerId });
      playerId = dive.playerId;
      localStorage.setItem('fathom-player', playerId);
      showRound();
    } catch (err) {
      paint(`<section class="screen center"><p>${esc(err.message)}</p><button class="btn" id="retry" type="button">Try again</button></section>`);
      document.querySelector('#retry').onclick = intro;
    } finally { busy = false; }
  }
  function remaining() {
    return Math.max(0, dive.deadline - Date.now());
  }
  function showRound() {
    screen = 'round';
    clearInterval(clock);
    paint(`<section class="screen">
      <div class="hud"><div><span>DEPTH</span><b id="depth">${metres(dive.depth)}</b></div><div class="round-label">PROMPT ${dive.index} OF ${dive.total}</div><div class="right"><span>SCORE</span><b id="score">${dive.score}</b></div></div>
      <h1 class="prompt">${esc(dive.prompt)}</h1>
      <div class="dock">
        <p class="note" id="note" role="status"></p>
        <form id="form"><div class="dock-row">
          <input id="answer" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="80" placeholder="type one answer…" aria-label="Your answer">
          <button class="dive-btn" id="go" type="submit">Dive</button>
        </div></form>
        <div class="fuse" aria-hidden="true"><span id="fuse"></span></div>
        <div class="time" id="time" role="timer"></div>
      </div>
    </section>`);
    const input = document.querySelector('#answer');
    const note = document.querySelector('#note');
    const fuse = document.querySelector('#fuse');
    const time = document.querySelector('#time');
    input.focus();
    const tick = () => {
      const left = remaining();
      fuse.style.transform = `scaleX(${left / 25000})`;
      time.textContent = `${Math.ceil(left / 1000)}`;
      if (left <= 0) { clearInterval(clock); sink(input.value); }
    };
    tick();
    clock = setInterval(tick, 100);
    document.querySelector('#form').onsubmit = (event) => {
      event.preventDefault();
      sink(input.value);
    };
    async function sink(text) {
      if (busy || screen !== 'round') return;
      busy = true;
      document.querySelector('#go').disabled = true;
      try {
        const beat = await api('/api/fathom/answer', { diveId: dive.diveId, text });
        if (beat.accepted === false && !beat.missed) {
          note.innerHTML = `${esc(beat.reason || 'Not in this set.')}${beat.correction ? ` <button type="button" id="fix">Use ${esc(beat.correction)}</button>` : ''}`;
          input.classList.remove('shake');
          void input.offsetWidth;
          input.classList.add('shake');
          beep(180, 90);
          if (settings.clear) input.value = '';
          if (beat.correction) document.querySelector('#fix').onclick = () => { input.value = beat.correction; input.focus(); };
          document.querySelector('#go').disabled = false;
          busy = false;
          if (remaining() <= 0) { busy = true; return miss(); }
          return;
        }
        clearInterval(clock);
        dive.score = beat.score;
        dive.depth = beat.depth;
        beep(beat.missed ? 140 : 520, 120);
        plunge(beat);
      } catch (err) {
        note.textContent = err.message;
        document.querySelector('#go').disabled = false;
        busy = false;
      }
    }
    async function miss() {
      try {
        const beat = await api('/api/fathom/answer', { diveId: dive.diveId, text: '' });
        dive.score = beat.score ?? dive.score;
        dive.depth = beat.depth ?? dive.depth;
        plunge(beat.missed ? beat : { missed: true, tier: 'Miss', tierId: 'miss', points: 0, answer: null, prompt: dive.prompt, common: beat.common, trench: beat.trench, score: dive.score, depth: dive.depth });
      } catch (err) {
        note.textContent = err.message;
        busy = false;
      }
    }
  }
  function plunge(beat) {
    screen = 'plunge';
    const color = TIER[beat.tierId] || 'var(--foam)';
    paint(`<section class="screen plunge" style="color:${color}">
      <p class="tag">${esc(beat.prompt || dive.prompt)}</p>
      <div class="tier">${esc((beat.tier || 'Miss').toUpperCase())}</div>
      <q>${esc(beat.answer || '—')}</q>
      <p>${beat.points || 0} · ${metres((beat.points || 0) * 10)} m</p>
      <p class="tiny">${beat.common ? `most people say ${esc(beat.common)}` : ''}${beat.trench ? ` · gem: ${esc(beat.trench)}` : ''}</p>
      <p class="tiny">depth ${metres(beat.depth)} · score ${beat.score}</p>
      <button class="btn" id="onward" type="button">Sink further</button>
    </section>`);
    let moved = false;
    const go = () => { if (moved) return; moved = true; clearTimeout(wait); onward(); };
    document.querySelector('#onward').onclick = go;
    const wait = setTimeout(go, 2200);
  }
  async function onward() {
    if (screen !== 'plunge') return;
    screen = 'wait';
    try {
      const next = await api('/api/fathom/next', { diveId: dive.diveId });
      if (next.done) return results(next);
      dive = { ...dive, ...next };
      busy = false;
      showRound();
    } catch (err) {
      paint(`<section class="screen center"><p>${esc(err.message)}</p><button class="btn" id="retry" type="button">Back</button></section>`);
      document.querySelector('#retry').onclick = intro;
      busy = false;
    }
  }
  function results(data) {
    screen = 'results';
    clearInterval(clock);
    card.streak = data.streak ?? card.streak;
    card.best = data.best ?? card.best;
    card.dives = data.dives ?? card.dives;
    const rows = (data.rounds || []).map((round) => `<div class="log-row"><span>${esc(round.emoji || '⬛')}</span><b>${esc(round.prompt)}</b><span>${esc(round.answer || '—')} · ${round.points}</span></div>`).join('');
    paint(`<section class="screen results">
      <p class="verdict">${esc(data.verdict || '')}</p>
      <div class="score-xl">${data.score}</div>
      <p>${metres(data.depth)} m down · ${esc(data.zone || '')}</p>
      <p class="tiny">${data.betterThan != null ? `better than ${data.betterThan}% of logged dives` : ''} · streak ${data.streak ?? 0}</p>
      <p class="grid">${esc((data.rounds || []).map((round) => round.emoji || '⬛').join(''))}</p>
      <div>${rows}</div>
      <button class="btn solid block" id="again" type="button">Dive again</button>
      <button class="btn block" id="share" type="button">Share</button>
      <button class="btn block" id="pass" type="button">Puffer pass</button>
      <p class="tiny" id="shareNote"></p>
    </section>`);
    document.querySelector('#again').onclick = startDive;
    document.querySelector('#pass').onclick = () => partyHome();
    document.querySelector('#share').onclick = async () => {
      const text = data.share || `${data.score}`;
      try {
        if (navigator.share) await navigator.share({ text });
        else await navigator.clipboard.writeText(text);
        document.querySelector('#shareNote').textContent = 'Copied the dive log.';
      } catch { document.querySelector('#shareNote').textContent = text; }
    };
    busy = false;
  }
  function rules() {
    intro();
  }
  function settingsScreen() {
    screen = 'settings';
    paint(`<section class="screen">
      <p class="tag">settings</p>
      <h1 class="prompt" style="margin:12px 0">How the dive behaves</h1>
      <label class="check"><input id="clear" type="checkbox" ${settings.clear ? 'checked' : ''}> Clear the box after a rejected word</label>
      <label class="check"><input id="sound" type="checkbox" ${settings.sound ? 'checked' : ''}> Sound</label>
      <label class="check"><input id="contrast" type="checkbox" ${settings.contrast ? 'checked' : ''}> Higher contrast</label>
      <button class="btn" id="back" type="button">Back to the surface</button>
    </section>`);
    for (const key of ['clear', 'sound', 'contrast']) {
      document.querySelector('#' + key).onchange = (event) => { settings[key] = event.target.checked; saveSettings(); };
    }
    document.querySelector('#back').onclick = intro;
  }
  function logScreen() {
    screen = 'log';
    const rows = (card.recent || []).map((item) => `<div class="log-row"><b>${item.score}</b><span>${esc(item.band || '')}</span><span>${metres(item.depth)} m</span></div>`).join('') || '<p class="tiny">No dives logged on this phone yet.</p>';
    paint(`<section class="screen"><p class="tag">dive log</p><h1 class="prompt" style="margin:12px 0">Streak ${card.streak}</h1><p class="tiny">Best ${card.best} · ${card.dives} finished</p>${rows}<button class="btn" id="back" type="button">Back</button></section>`);
    document.querySelector('#back').onclick = intro;
  }
  function partyHome() {
    screen = 'party';
    clearInterval(clock);
    if (socket) { socket.disconnect(); socket = null; }
    paint(`<section class="screen center">
      <p class="tag">multiplayer</p>
      <h1 class="prompt">Puffer pass</h1>
      <p class="lede">Name an answer and pass the puffer before it pops. Last one floating wins.</p>
      <label class="field">Your name<input id="name" maxlength="16" autocomplete="nickname" value="${esc(localStorage.getItem('fathom-name') || '')}"></label>
      <button class="btn solid block" id="host" type="button">Host a table</button>
      <label class="check"><input id="listed" type="checkbox"> List the table for anyone here</label>
      <label class="field">Room code<input id="code" maxlength="4" autocapitalize="characters" autocomplete="off"></label>
      <button class="btn block" id="join" type="button">Join</button>
      <p class="note" id="note"></p>
      <div id="tables"></div>
    </section>`);
    const params = new URLSearchParams(location.search);
    if (params.get('room')) document.querySelector('#code').value = params.get('room');
    document.querySelector('#host').onclick = () => openTable({ create: true, listed: document.querySelector('#listed').checked });
    document.querySelector('#join').onclick = () => openTable({ code: document.querySelector('#code').value });
  }
  function openTable(request) {
    const name = document.querySelector('#name').value.trim();
    if (name.length < 2) { document.querySelector('#note').textContent = 'Add a name of at least two letters.'; return; }
    localStorage.setItem('fathom-name', name);
    socket = window.io('/fathom', { forceNew: true });
    socket.on('connect', () => socket.emit('join', { ...request, name, token: ticket && ticket.code === request.code ? ticket.token : undefined }));
    socket.on('ticket', (value) => { ticket = value; history.replaceState(null, '', `?room=${value.code}`); });
    socket.on('nope', (value) => {
      const note = document.querySelector('#note');
      if (note) note.textContent = value.correction ? `${value.error} ${value.correction}` : (value.error || 'Not this time.');
    });
    socket.on('state', (value) => { party = value; renderParty(); });
    socket.on('tables', (list) => {
      const box = document.querySelector('#tables');
      if (!box || screen !== 'party') return;
      box.innerHTML = (list || []).map((table) => `<button class="btn block" data-code="${esc(table.code)}" type="button">${esc(table.code)} · ${table.players} seated</button>`).join('');
      box.querySelectorAll('button').forEach((button) => { button.onclick = () => openTable({ code: button.dataset.code }); });
    });
    socket.on('left', partyHome);
  }
  function renderParty() {
    if (!party) return;
    screen = 'party-room';
    if (party.phase === 'lobby') {
      paint(`<section class="screen center">
        <p class="tag">${party.code ? 'table' : ''}</p>
        <div class="code">${esc(party.code)}</div>
        <div>${party.players.map((player) => `<div class="person"><b>${esc(player.name)}</b><span class="tiny">${player.connected ? 'here' : 'away'}</span></div>`).join('')}</div>
        <button class="btn solid block" id="wake" type="button">Wake the puffer</button>
        <button class="btn block" id="copy" type="button">Copy invite</button>
        <button class="btn block" id="leave" type="button">Leave</button>
        <p class="note" id="note"></p>
      </section>`);
      document.querySelector('#wake').onclick = () => socket.emit('wake');
      document.querySelector('#copy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); document.querySelector('#note').textContent = 'Invite copied.'; } catch { document.querySelector('#note').textContent = location.href; } };
      document.querySelector('#leave').onclick = () => socket.emit('leave');
      return;
    }
    if (party.phase === 'countdown') {
      paint(`<section class="screen center"><p class="tag">${esc(party.prompt || '')}</p><div class="score-xl">${party.countdown || 3}</div><p>Get ready.</p></section>`);
      return;
    }
    if (party.phase === 'done') {
      paint(`<section class="screen center"><p class="tag">table ${esc(party.code)}</p><h1 class="prompt">${party.winnerName ? esc(party.winnerName) + ' is still floating' : 'Everyone sank'}</h1><button class="btn solid" id="again" type="button">Back to the table</button><button class="btn" id="leave" type="button">Leave</button></section>`);
      document.querySelector('#again').onclick = () => socket.emit('again');
      document.querySelector('#leave').onclick = () => socket.emit('leave');
      return;
    }
    const people = party.players.map((player) => `<div class="person ${player.turn ? 'turn' : ''}"><b>${esc(player.name)}</b><span class="hearts">${'♥'.repeat(player.hearts)}${'♡'.repeat(Math.max(0, 2 - player.hearts))}</span></div>`).join('');
    paint(`<section class="screen ${party.urgent ? 'urgent' : ''}">
      <p class="tag">${party.yourTurn ? 'your go' : 'pass the puffer'}</p>
      <div class="puffer" style="--p:${party.pressure || 0}"><i></i></div>
      <h1 class="prompt">${esc(party.prompt || '')}</h1>
      <div class="used">${(party.used || []).map((word) => `<span>${esc(word)}</span>`).join('')}</div>
      <div>${people}</div>
      <form class="dock" id="form"><p class="note" id="note"></p><div class="dock-row">
        <input id="answer" ${party.yourTurn ? '' : 'disabled'} maxlength="80" placeholder="${party.yourTurn ? 'type one answer…' : 'wait for the puffer'}" aria-label="Your answer" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
        <button class="dive-btn" ${party.yourTurn ? '' : 'disabled'} type="submit">Pass</button>
      </div></form>
      <p class="tiny">${(party.log || []).slice(-3).map(esc).join(' · ')}</p>
    </section>`);
    const input = document.querySelector('#answer');
    if (party.yourTurn) input.focus();
    document.querySelector('#form').onsubmit = (event) => {
      event.preventDefault();
      if (!party.yourTurn) return;
      socket.emit('say', { text: input.value });
      if (settings.clear) input.value = '';
    };
  }
  document.querySelector('#menuBtn').onclick = () => menu.showModal();
  document.querySelector('#menuClose').onclick = () => menu.close();
  menu.querySelectorAll('[data-go]').forEach((button) => {
    button.onclick = () => {
      menu.close();
      const go = button.dataset.go;
      if (go === 'intro' || go === 'rules') intro();
      else if (go === 'settings') settingsScreen();
      else if (go === 'log') logScreen();
      else partyHome();
    };
  });
  saveSettings();
  fetch('/api/fathom/card?playerId=' + encodeURIComponent(playerId)).then((res) => res.json()).then((data) => { card = { ...card, ...data }; if (screen === 'intro') intro(); }).catch(() => {});
  if (new URLSearchParams(location.search).get('room')) partyHome();
  else boot();
})();
