(() => {
  'use strict';
  const app = document.querySelector('#app');
  const menu = document.querySelector('#menu');
  const seaApi = () => window.FathomSea;
  const MARKS = [[200, 'easy light thins out'], [332, 'record scuba depth'], [1000, 'sunlight stops'], [2250, 'penguins turn around above this'], [3800, 'a wreck sits here'], [6000, 'the hadal dark'], [7000, 'the trench floor']];
  const TIER = { foam: 'var(--foam-tier)', clever: 'var(--clever)', school: 'var(--school)', rare: 'var(--rare)', deep: 'var(--deep)', gem: 'var(--gem)', miss: 'var(--miss)' };
  const QUIP = {
    foam: 'Right on the surface.',
    clever: 'The crowd had that one too.',
    school: 'A solid swim.',
    rare: 'That one does not come up often.',
    deep: 'Almost nobody goes there.',
    gem: 'You found the floor.',
    miss: 'Nothing caught. You bob in place.',
  };
  let settings = loadSettings();
  let playerId = localStorage.getItem('fathom-player') || '';
  let card = { streak: 0, best: 0, dives: 0, recent: [] };
  let screen = 'boot';
  let dive = null;
  let clock = 0;
  let busy = false;
  let party = null;
  let partySig = '';
  let socket = null;
  let ticket = null;
  function partyDepth(state) {
    if (!state || state.phase === 'lobby' || state.phase === 'countdown') return 220;
    if (state.phase === 'done') return 1100;
    return 480 + (state.pressure || 0) * 280;
  }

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
  const API_TIMEOUT = 8000;
  async function api(path, body) {
    // Bound every request so a hung fetch (or a stalled body read) can never
    // leave the dive frozen. The abort also tears down res.json() below.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), API_TIMEOUT);
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body || {}),
        signal: controller.signal,
      });
      const data = await res.json().catch((err) => { if (controller.signal.aborted) throw err; return {}; });
      if (!res.ok) {
        const err = new Error(data.error || 'The surface is out of reach.');
        err.surfaced = true; // a real server reply, keep its message
        throw err;
      }
      return data;
    } catch (err) {
      if (controller.signal.aborted) throw new Error('That took too long. Start a new dive and try again.');
      if (err && err.surfaced) throw err;
      throw new Error('Lost the signal. Start a new dive when you are back.');
    } finally {
      clearTimeout(timer);
    }
  }
  function paint(html) {
    app.innerHTML = html;
  }
  // A clear dead-end screen for anything that ends a dive early: a lost session
  // ("That dive has gone."), a dropped signal, or a server hiccup. It always
  // offers a fresh dive, so the DIVE button can never leave the player stuck.
  function trouble(message) {
    screen = 'trouble';
    clearInterval(clock);
    busy = false;
    document.body.classList.remove('on-surface');
    paint(`<section class="screen center">
      <p class="note" role="alert">${esc(message || 'Something went wrong down there.')}</p>
      <button class="btn solid" id="newdive" type="button">Start a new dive</button>
      <button class="btn" id="surface" type="button">Back to the surface</button>
    </section>`);
    document.querySelector('#newdive').onclick = startDive;
    document.querySelector('#surface').onclick = intro;
  }
  function boot() {
    screen = 'boot';
    document.body.classList.add('on-surface');
    seaApi()?.setDepth(0);
    paint('<section class="screen center"><div class="boot-mark"></div><p>descending…</p></section>');
    setTimeout(() => { if (screen === 'boot') intro(); }, 900);
  }
  function intro() {
    screen = 'intro';
    clearInterval(clock);
    document.body.classList.add('on-surface');
    seaApi()?.setDepth(0);
    const letters = 'FATHOM'.split('').map((letter, i) => `<span style="animation-delay:${i * 70}ms">${letter}</span>`).join('');
    paint(`<section class="screen surface-screen pending">
      <div class="sky" aria-hidden="true">
        <svg class="boat" viewBox="0 0 120 48"><path fill="#8d5a32" d="M8 28h104l-10 14H18z"/><path stroke="#12324d" stroke-width="3" d="M34 28V8h3v20"/><path fill="#f4fbff" d="M37 10h28l-6 16H37z"/></svg>
        <svg class="mascot" viewBox="0 0 64 64"><circle cx="32" cy="30" r="18" fill="#d7e7f2" stroke="#12324d" stroke-width="3"/><circle cx="32" cy="30" r="10" fill="#16324a"/><circle cx="28" cy="28" r="2" fill="#e8f1ff"/><circle cx="36" cy="28" r="2" fill="#e8f1ff"/><path stroke="#12324d" stroke-width="3" d="M32 12v-6M24 48h16"/></svg>
        <svg class="horizon" viewBox="0 0 390 36" preserveAspectRatio="none"><path d="M0 18 Q20 4 40 18 T80 18 T120 18 T160 18 T200 18 T240 18 T280 18 T320 18 T360 18 T400 18 V36 H0Z" fill="#1a6ea8"/></svg>
      </div>
      <div class="surface-copy">
        <div class="word">${letters}</div>
        <p class="rules-line">Seven prompts. Twenty-five seconds each. Rarer answers sink deeper.</p>
        <p class="tiny">dive #${card.dives + 1} · streak ${card.streak} · best ${card.best}</p>
        <button class="btn solid" id="begin" type="button">Begin descent</button>
        <button class="btn" id="duel" type="button">Louie vs Ariel</button>
      </div>
    </section>`);
    document.querySelector('#begin').onclick = startDive;
    document.querySelector('#duel').onclick = duelHome;
    const beat = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700;
    setTimeout(() => { if (screen === 'intro') document.querySelector('.surface-screen')?.classList.remove('pending'); }, beat);
  }
  function seenIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem('fathom-seen') || '[]');
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }
  async function startDive() {
    busy = true;
    try {
      dive = await api('/api/fathom/dive', {
        playerId,
        name: localStorage.getItem('fathom-name') || '',
        seen: seenIds(),
      });
      playerId = dive.playerId;
      localStorage.setItem('fathom-player', playerId);
      const prior = dive.seenReset ? [] : seenIds();
      if (dive.promptId) localStorage.setItem('fathom-seen', JSON.stringify([...new Set([...prior, dive.promptId])]));
      document.body.classList.remove('on-surface');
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
    document.body.classList.remove('on-surface');
    seaApi()?.setDepth(dive.depth || 0);
    const squares = Array.from({ length: dive.total }, (_, i) => `<i class="${i + 1 === dive.index ? 'now' : i + 1 < dive.index ? 'done' : ''}"></i>`).join('');
    paint(`<section class="screen">
      <div class="hud"><div><span>DEPTH</span><b id="depth">${metres(dive.depth)}</b></div><div class="squares" aria-hidden="true">${squares}</div><div class="right score"><span>SCORE</span><b id="score">${dive.score}</b></div></div>
      <div class="play-card">
        <p class="tag">prompt ${dive.index} of ${dive.total}</p>
        <h1>${esc(dive.prompt)}</h1>
        <p class="hint">Rarer answers sink deeper.</p>
      </div>
      <div class="dock">
        <p class="note" id="note" role="status"></p>
        <form id="form"><div class="dock-row">
          <div class="timer-wrap" id="timer">
            <svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"></circle><circle id="ring" class="prog" cx="22" cy="22" r="18"></circle></svg>
            <span id="time" role="timer">25</span>
          </div>
          <input id="answer" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" maxlength="80" placeholder="type one answer…" aria-label="Your answer">
          <button class="dive-btn" id="go" type="submit" disabled>Dive</button>
        </div></form>
      </div>
    </section>`);
    const input = document.querySelector('#answer');
    const note = document.querySelector('#note');
    const ring = document.querySelector('#ring');
    const time = document.querySelector('#time');
    const timer = document.querySelector('#timer');
    const goBtn = document.querySelector('#go');
    input.focus();
    const arm = () => { goBtn.disabled = !input.value.trim(); note.textContent = ''; };
    input.oninput = arm;
    input.onkeydown = arm;
    const tick = () => {
      const left = remaining();
      const circ = 113.1;
      ring.style.strokeDashoffset = String(circ * (1 - left / 25000));
      time.textContent = `${Math.ceil(left / 1000)}`;
      timer.classList.toggle('low', left <= 8000);
      if (left > 0) return;
      clearInterval(clock);
      if (!busy) { sink(input.value); return; }
      // A submit is already in flight. api() bounds it, so it will resolve to a
      // result or the trouble screen on its own; show feedback meanwhile and set
      // a backstop so the round can never sit frozen at 0 for any other reason.
      note.textContent = "Time's up — surfacing…";
      const watchIndex = dive.index;
      setTimeout(() => {
        if (screen === 'round' && busy && dive.index === watchIndex) {
          trouble('That took too long. Start a new dive and try again.');
        }
      }, API_TIMEOUT + 1500);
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
          note.innerHTML = `${esc(beat.reason || 'Not on the list — try another.')}${beat.correction ? ` <button type="button" id="fix">Use ${esc(beat.correction)}</button>` : ''}`;
          input.classList.remove('shake');
          void input.offsetWidth;
          input.classList.add('shake');
          beep(180, 90);
          if (settings.clear) input.value = '';
          if (beat.correction) document.querySelector('#fix').onclick = () => { input.value = beat.correction; input.focus(); };
          goBtn.disabled = !input.value.trim();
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
        trouble(err.message);
      }
    }
    async function miss() {
      try {
        const beat = await api('/api/fathom/answer', { diveId: dive.diveId, text: '' });
        dive.score = beat.score ?? dive.score;
        dive.depth = beat.depth ?? dive.depth;
        plunge(beat.missed ? beat : { missed: true, tier: 'Miss', tierId: 'miss', points: 0, answer: null, prompt: dive.prompt, common: beat.common, trench: beat.trench, score: dive.score, depth: dive.depth });
      } catch (err) {
        trouble(err.message);
      }
    }
  }
  function plunge(beat) {
    screen = 'plunge';
    const plan = seaApi()?.dropPlan(beat.tierId, beat.points) || { tierId: beat.tierId || 'miss', metres: (beat.points || 0) * 10, ms: 1200, bob: !beat.points };
    const from = Math.max(0, (dive.depth || 0) - plan.metres);
    const ms = seaApi()?.descend(from, plan) || 0;
    const counted = beat.countedAs && !beat.corrected ? `<small>counted as ${esc(beat.countedAs)}</small>` : '';
    const pillText = beat.corrected ? `${beat.answer} (corrected)` : beat.countedAs ? (beat.typed || beat.answer) : (beat.answer || 'miss');
    paint(`<div class="pill">${esc(pillText)}${counted}</div>`);
    setTimeout(() => { if (screen === 'plunge') resultCard(beat, plan); }, ms + 280);
  }
  function resultCard(beat, plan) {
    if (screen !== 'plunge') return;
    const color = TIER[beat.tierId] || 'var(--foam)';
    const last = dive.index === dive.total;
    const squares = Array.from({ length: dive.total }, (_, i) => `<i class="${i + 1 <= dive.index ? 'done' : ''}"></i>`).join('');
    paint(`<section class="screen">
      <div class="hud"><div><span>DEPTH</span><b id="depth">${metres(dive.depth)}</b></div><div class="squares" aria-hidden="true">${squares}</div><div class="right score"><span>SCORE</span><b>${dive.score}</b></div></div>
      <div class="result-card" style="color:${color}">
      <p class="tag" style="color:${color}"><i class="tier-icon" style="background:${color}"></i>${esc(beat.skipped ? 'Skipped' : (beat.tier || 'Miss'))}</p>
      <h1>${esc(beat.skipped ? 'Skipped' : beat.answer ? (beat.corrected ? `${beat.answer} (corrected)` : beat.answer) : '—')}</h1>
      ${beat.countedAs ? `<p class="tiny">counted as ${esc(beat.countedAs)}</p>` : ''}
      <p>+${beat.points || 0} pts, sink ${metres(plan.metres)}m</p>
      <p class="hint">${esc(QUIP[beat.tierId] || QUIP.miss)}</p>
      <button class="btn solid" id="onward" type="button">${last ? 'Surface' : 'Descend'}</button>
    </div></section>`);
    document.querySelector('#onward').onclick = onward;
  }
  async function onward() {
    if (screen !== 'plunge') return;
    screen = 'wait';
    try {
      const next = await api('/api/fathom/next', { diveId: dive.diveId });
      if (next.done) return results(next);
      if (next.promptId) localStorage.setItem('fathom-seen', JSON.stringify([...new Set([...seenIds(), next.promptId])]));
      dive = { ...dive, ...next };
      busy = false;
      showRound();
    } catch (err) {
      trouble(err.message);
    }
  }
  function results(data) {
    screen = 'results';
    clearInterval(clock);
    card.streak = data.streak ?? card.streak;
    card.best = data.best ?? card.best;
    card.dives = data.dives ?? card.dives;
    seaApi()?.setDepth(data.depth || 0);
    const rounds = data.rounds || [];
    const chart = rounds.map((round) => `<i style="height:${Math.max(6, round.points || 0)}%;background:${TIER[round.tierId] || 'var(--miss)'}"></i>`).join('');
    const rows = rounds.map((round) => `<div class="log-row"><span>${esc(round.emoji || '⬛')}</span><b>${esc(round.prompt)}</b><span>${round.skipped ? 'Skipped' : `${esc(round.answer || '—')} · ${round.points}`}</span></div>`).join('');
    paint(`<section class="screen results pending">
      <p class="zone-banner">${esc(data.zone || 'Surface')}</p>
      <div class="score-xl">${data.score}</div>
      <p>${metres(data.depth)} m down</p>
      <div class="chart" aria-hidden="true">${chart}</div>
      <p class="verdict">${esc(data.verdict || '')}</p>
      <p class="tiny">${esc(data.line || '')}</p>
      <pre class="share-box">${esc(data.share || '')}</pre>
      <p class="tiny">${data.betterThan != null ? `better than ${data.betterThan}% of logged dives · ` : ''}streak ${data.streak ?? 0}</p>
      <p class="grid">${esc((data.rounds || []).map((round) => round.emoji || '⬛').join(''))}</p>
      <div>${rows}</div>
      <button class="btn solid block" id="again" type="button">Dive again</button>
      <button class="btn block" id="share" type="button">Copy result</button>
      <button class="btn block" id="pass" type="button">Puffer pass</button>
      <details><summary>Seven answers</summary>${rows}</details>
      <p class="tiny" id="shareNote"></p>
    </section>`);
    const beat = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
    setTimeout(() => { if (screen === 'results') document.querySelector('.results')?.classList.remove('pending'); }, beat);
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
  let duelSocket = null;
  let duelState = null;
  let duelSig = '';
  let duelOffset = 0;
  function duelHome() {
    if (duelSocket) { duelSocket.disconnect(); duelSocket = null; }
    if (socket) { socket.disconnect(); socket = null; }
    clearInterval(clock);
    screen = 'duel-home';
    duelSig = '';
    document.body.classList.remove('on-surface');
    seaApi()?.setDepth(220);
    history.replaceState(null, '', '?duel=1');
    paint(`<section class="screen center">
      <p class="tag">Head to head</p>
      <h1 class="prompt">Louie vs Ariel</h1>
      <p class="lede">Seven prompts. Same questions. Private answers. Reveal together.</p>
      <button class="btn solid block" id="louie" type="button">I'm Louie</button>
      <button class="btn block" id="ariel" type="button">I'm Ariel</button>
      <p class="note" id="note" role="status"></p>
      <button class="btn" id="back" type="button">Back to surface</button>
    </section>`);
    document.querySelector('#louie').onclick = () => joinDuel('Louie');
    document.querySelector('#ariel').onclick = () => joinDuel('Ariel');
    document.querySelector('#back').onclick = () => { history.replaceState(null, '', location.pathname); intro(); };
  }
  function joinDuel(name) {
    if (duelSocket) duelSocket.disconnect();
    localStorage.setItem('fathom-name', name);
    document.querySelector('#note').textContent = 'Connecting…';
    const conn = duelSocket = window.io('/fathom-duel', { forceNew: true });
    conn.on('connect', () => {
      if (conn !== duelSocket) return;
      duelSig = '';
      conn.emit('join', { name, playerId, seen: seenIds(), token: localStorage.getItem('fathom-duel-token-' + name) });
    });
    conn.on('ticket', value => {
      if (conn !== duelSocket) return;
      localStorage.setItem('fathom-duel-token-' + name, value.token);
      playerId = value.playerId;
      localStorage.setItem('fathom-player', playerId);
    });
    conn.on('state', value => {
      if (conn !== duelSocket) return;
      duelState = value;
      duelOffset = value.serverNow - Date.now();
      renderDuel();
    });
    conn.on('nope', value => {
      if (conn !== duelSocket) return;
      const note = document.querySelector('#note');
      if (note) note.textContent = value.error;
      const button = document.querySelector('#duel-submit');
      const input = document.querySelector('#duel-answer');
      if (button && input) { button.disabled = !input.value.trim(); input.disabled = false; input.focus(); }
    });
    conn.on('disconnect', () => {
      if (conn !== duelSocket) return;
      const note = document.querySelector('#note');
      if (note) note.textContent = 'Connection lost. Reconnecting…';
    });
    conn.on('booted', () => {
      if (conn !== duelSocket) return;
      duelHome();
      document.querySelector('#note').textContent = 'This seat was opened on another device.';
    });
  }
  function renderDuel() {
    const d = duelState;
    const me = d.players.find(p => p.name === d.you);
    const rival = d.players.find(p => p.name !== d.you);
    const sig = JSON.stringify([d.phase, d.matchId, d.index, d.players]);
    if (sig === duelSig) return;
    duelSig = sig;
    screen = 'duel-room';
    clearInterval(clock);
    document.body.classList.remove('on-surface');
    seaApi()?.setDepth(me.score * 10, { smooth: true });
    const scores = d.players.map(p => `<div class="person"><b>${esc(p.name)}${p.name === d.you ? ' (you)' : ''}</b><span>${p.score} pts</span></div>`).join('');
    const leave = '<button class="btn" id="duel-leave" type="button">Leave match</button>';
    const readyLabel = me.ready ? 'Waiting for ' + rival.name : d.phase === 'lobby' ? 'Ready to dive' : d.phase === 'done' ? 'Play again' : 'Next prompt';
    const ready = `<button class="btn solid block" id="duel-ready" type="button" ${me.ready || !rival.connected ? 'disabled' : ''}>${esc(readyLabel)}</button>`;
    const readyStatus = !rival.connected ? 'Waiting for ' + rival.name + ' to connect.' : rival.ready ? rival.name + ' is ready.' : '';
    if (d.phase === 'lobby') {
      paint(`<section class="screen center"><p class="tag">Head to head</p><h1 class="prompt">Louie vs Ariel</h1>
      ${d.players.map(p => `<div class="person"><b>${esc(p.name)}</b><span>${p.connected ? p.ready ? 'Ready' : 'Connected' : 'Waiting'}</span></div>`).join('')}
      <p class="note" id="note" role="status">${esc(readyStatus)}</p>${ready}${leave}</section>`);
    } else if (d.phase === 'play') {
      const oldInput = document.querySelector('#duel-answer')?.value || '';
      const waiting = me.locked ? 'Answer locked. Waiting for ' + rival.name + '…' : rival.locked ? rival.name + ' has locked in.' : 'Both answers stay hidden.';
      paint(`<section class="screen"><div class="hud"><span>HEAD TO HEAD</span><span>ROUND ${d.index} / ${d.total}</span></div>
        ${scores}<div class="play-card"><p class="tag">Shared prompt</p><h1>${esc(d.prompt)}</h1><p class="hint">Rarer answers sink deeper.</p></div>
        <p class="note" id="note" role="status">${esc(waiting)}${!rival.connected ? ' Opponent reconnecting.' : ''}</p>
        <form id="duel-form" class="dock"><div class="dock-row">
        <div class="timer-wrap"><span id="duel-time" role="timer">25</span></div>
        <input id="duel-answer" maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Your answer" placeholder="${me.locked ? 'Locked in' : 'Type one answer…'}" ${me.locked ? 'disabled' : ''}>
        <button class="dive-btn" id="duel-submit" type="submit" disabled>Dive</button></div></form>${leave}</section>`);
      const input = document.querySelector('#duel-answer');
      const submit = document.querySelector('#duel-submit');
      if (!me.locked) {
        if (document.activeElement !== input && oldInput && d.index === Number(sessionStorage.getItem('fathom-duel-index')) && d.matchId === sessionStorage.getItem('fathom-duel-match')) input.value = oldInput;
        input.oninput = () => submit.disabled = !input.value.trim();
        input.oninput();
        document.querySelector('#duel-form').onsubmit = event => {
          event.preventDefault();
          if (submit.disabled || !input.value.trim()) return;
          submit.disabled = true;
          input.disabled = true;
          duelSocket.emit('answer', { matchId: d.matchId, index: d.index, text: input.value });
        };
      }
      sessionStorage.setItem('fathom-duel-index', d.index);
      sessionStorage.setItem('fathom-duel-match', d.matchId);
      const tick = () => {
        const left = Math.max(0, d.deadline - Date.now() - duelOffset);
        const timer = document.querySelector('#duel-time');
        if (timer) timer.textContent = Math.ceil(left / 1000);
        if (!left) { input.disabled = true; submit.disabled = true; }
      };
      tick(); clock = setInterval(tick, 100);
    } else {
      const winner = d.players[0].score === d.players[1].score ? 'It’s a draw' : (d.players[0].score > d.players[1].score ? 'Louie' : 'Ariel') + ' wins';
      const reveal = d.players.map(p => `<div class="person"><div><p class="tag">${esc(p.name)}</p><b>${esc(p.result?.answer || 'Skipped')}</b><p class="tiny">${esc(p.result?.tier || 'Miss')}</p></div><b style="color:${TIER[p.result?.tierId] || 'var(--miss)'}">+${p.result?.points || 0}</b></div>`).join('');
      const log = d.phase === 'done' ? `<details><summary>All seven rounds</summary>${d.players[0].rounds.map((r,i) => `<div class="log-row"><b>${esc(r.prompt)}</b><span>Louie: ${esc(r.answer || '—')} · ${r.points}<br>Ariel: ${esc(d.players[1].rounds[i].answer || '—')} · ${d.players[1].rounds[i].points}</span></div>`).join('')}</details>` : '';
      paint(`<section class="screen results"><p class="tag">Round ${d.index} / ${d.total} · Revealed</p><h1 class="prompt">${esc(d.phase === 'done' ? winner : d.prompt)}</h1>
        ${d.phase === 'done' ? `<p class="hint">${esc(d.prompt)}</p>` : ''}${reveal}${scores}${log}
        <p class="note" id="note" role="status">${esc(readyStatus)}</p>${ready}${leave}</section>`);
      beep(me.result?.missed ? 140 : 520, 120);
    }
    document.querySelector('#duel-ready')?.addEventListener('click', () => duelSocket.emit('ready', { matchId: d.matchId, index: d.index }));
    document.querySelector('#duel-leave')?.addEventListener('click', () => {
      if (d.phase !== 'lobby' && d.phase !== 'done' && !confirm('Leave and end this match for both players?')) return;
      const conn = duelSocket;
      if (!conn.connected) return duelHome();
      conn.timeout(1500).emit('leave', () => { if (duelSocket === conn) duelHome(); });
    });
  }
  function partyHome() {
    screen = 'party';
    partySig = '';
    document.body.classList.remove('on-surface');
    clearInterval(clock);
    seaApi()?.setDepth(220, { smooth: true });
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
    const sig = [party.phase, party.code, party.prompt, party.yourTurn, party.countdown, party.winnerName, (party.used || []).join(','), party.players.map((player) => [player.id, player.hearts, player.turn, player.connected, player.alive].join(':')).join('|'), (party.log || []).at(-1) || ''].join('~');
    seaApi()?.setDepth(partyDepth(party), { smooth: true });
    if (sig === partySig && document.getElementById('form') || (sig === partySig && document.getElementById('wake'))) {
      const puff = document.querySelector('.puffer');
      if (puff) puff.style.setProperty('--p', party.pressure || 0);
      return;
    }
    partySig = sig;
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
      if (duelSocket) { duelSocket.disconnect(); duelSocket = null; }
      if (go !== 'duel' && new URLSearchParams(location.search).has('duel')) history.replaceState(null, '', location.pathname);
      if (go === 'duel') duelHome();
      else if (go === 'intro' || go === 'rules') intro();
      else if (go === 'settings') settingsScreen();
      else if (go === 'log') logScreen();
      else partyHome();
    };
  });
  saveSettings();
  fetch('/api/fathom/card?playerId=' + encodeURIComponent(playerId)).then((res) => res.json()).then((data) => { card = { ...card, ...data }; if (screen === 'intro') intro(); }).catch(() => {});
  if (new URLSearchParams(location.search).get('duel')) duelHome();
  else if (new URLSearchParams(location.search).get('room')) partyHome();
  else boot();
})();

