(() => {
  'use strict';
  const J = window.Jinx, names = J.names;
  const $ = selector => document.querySelector(selector);
  const main = $('main');
  const offline = !!window.jinxDeck;
  let packs, socket, game, state, rounds, seat, daily = true, ticket, screen;
  const escape = value => String(value).replace(/[&<>"']/g, c => '&#'+c.charCodeAt(0)+';');
  const status = msg => $('#status').textContent = msg;
  const art = '<img src="/jinx.svg" class="stamp" alt="">';
  const primary = label => '<button class="primary" id="action">'+label+'</button>';
  const other = () => names[1-seat];
  const totals = () => names.map((_,i) => state.history.reduce((a,r) => a+r.plays[i].score,0));
  function show(html,action) {
    main.innerHTML = html;
    window.scrollTo(0,0);
    if (action) $('#action').onclick = action;
  }
  $('#help').onclick = () => $('dialog').showModal();
  if (offline) {
    $('#home').textContent = '‹ Start over';
    $('#home').onclick = e => {
      e.preventDefault();
      if (!game || confirm('Leave this game?')) { game = null; menu(); }
    };
  }
  function memory(value) {
    try {
      if (value === undefined) return JSON.parse(sessionStorage.getItem('jinx-room'));
      if (value) sessionStorage.setItem('jinx-room',JSON.stringify(value));
      else sessionStorage.removeItem('jinx-room');
    } catch { /* Session storage is optional. */ }
  }
  function menu() {
    socket?.disconnect();
    socket = null;
    ticket = null;
    memory(null);
    screen = '';
    if (!offline && location.hash) history.replaceState(null,'',location.pathname);
    status('');
    show(`<div class="hero"><h1>Jinx!</h1><img src="/jinx.svg" alt=""></div>
      <div class="kicker">Louie × Ariel · 5 rounds</div>
      <h2>Think alike or play it rare?</h2>
      <p>Find a rare word. Guess if you’ll match. Finish with the things only you two know.</p>
      <div class="card">
        <div class="kicker">Choose your deck</div>
        <div class="toggle"><button id="today">Today’s five</button><button id="random">Shuffle</button></div>
        ${primary('Pass one phone')}
        ${offline ? '' : '<button class="secondary" id="pair">Play on two phones</button>'}
      </div>
      ${offline ? '<small>One phone · Works offline</small>' : '<button class="link" id="join">Got a room code? Join →</button>'}
      <details><summary>How does scoring work?</summary><p>Try a rare initial for 5 points. Different answers score their value. Matching answers score zero unless you called Jinx, worth 9. A correct Split adds 2.</p></details>`, () => local(true));
    const set = value => {
      daily = value;
      $('#today').setAttribute('aria-pressed',value);
      $('#random').setAttribute('aria-pressed',!value);
    };
    set(daily);
    $('#today').onclick = () => set(true);
    $('#random').onclick = () => set(false);
    if (!offline) {
      $('#pair').onclick = () => {
        show(`<div class="center">${art}<h2>Who’s hosting?</h2><p>Choose your name and send the other player a code.</p>
          <div class="line"><button class="pink">Louie</button><button class="gold">Ariel</button></div>
          <button class="link" id="back">Cancel</button></div>`);
        main.querySelectorAll('.line button').forEach((b,i) => b.onclick = () => connect({create:true,seat:i,daily}));
        $('#back').onclick = menu;
      };
      $('#join').onclick = () => join('');
    }
  }
  function join(code) {
    show(`<div class="center">${art}<h2>Join a game</h2>
      <form><input id="code" aria-label="Room code" autocomplete="off" autocapitalize="characters" required pattern="[a-zA-Z0-9]{6}" maxlength="6" placeholder="6 letters or digits">
      ${primary('Join room')}</form><button class="link" id="back">Back</button></div>`);
    $('#code').value = code;
    $('main form').onsubmit = e => { e.preventDefault(); connect({code:$('#code').value.toUpperCase()}); };
    $('#back').onclick = menu;
  }
  function local(first) {
    const seed = first && daily ? Math.floor(Date.now()/86400000) : Math.floor(Math.random()*2**32);
    game = J.newGame(packs,seed);
    rounds = game.rounds;
    state = J.view(game);
    seat = first ? 0 : 1-seat;
    pass();
  }
  function pass() {
    show(`<div class="center">${art}<div class="kicker">Round ${state.history.length+1} of 5</div>
      <h2>Pass to ${names[seat]}</h2><p>${other()}, look away until the phone comes back.</p>
      ${primary('I’m '+names[seat]+' · Show me')}</div>`, choose);
  }
  function connect(request) {
    if (!window.io || !navigator.onLine) { menu(); status('Two phones need a connection. You can still share one.'); return; }
    show('<h2 class="center">Finding your room…</h2><button class="link" id="back">Cancel</button>');
    $('#back').onclick = menu;
    const s = socket = window.io('/jinx',{forceNew:true});
    s.on('connect', () => s.emit('enter',ticket || request));
    s.on('connect_error', () => status('Can’t reach the game server. Retrying…'));
    s.on('disconnect', () => status('Reconnecting…'));
    s.on('ticket', value => {
      ticket = value;
      memory(value);
      history.replaceState(null,'','#'+value.code);
    });
    s.on('closed', () => { menu(); status('Room closed or opened in another tab.'); });
    s.on('notice', msg => {
      if (!ticket) menu();
      else { screen = ''; render(); }
      status(msg);
    });
    s.on('state', value => {
      if (socket !== s) return;
      if (!state || state.seed !== value.seed) rounds = J.deal(packs,value.seed);
      state = value;
      seat = value.seat;
      render();
    });
  }
  function render() {
    status(state.started && !state.online[1-seat] ? other()+' is reconnecting. Your room is still here.' : '');
    const revealed = state.locked.every(Boolean);
    const key = [state.code,state.seed,state.history.length,state.started,revealed,state.locked[seat],state.ready[seat]].join('/');
    if (screen === key) {
      if ($('#action') && !state.ready[seat] && !$('#answer')) $('#action').disabled = false;
      return;
    }
    screen = key;
    if (!state.started) {
      show(`${art}<h2>Waiting for ${other()}</h2><p>Share this room code or copy the link.</p>
        <div class="card"><div class="room">${state.code}</div></div>${primary('Copy room link')}
        <button class="link" id="back">Leave room</button>`, async () => {
          try { await navigator.clipboard.writeText(location.href); $('#action').textContent = 'Copied!'; }
          catch { status('Share the six-character code instead.'); }
        });
      $('#back').onclick = menu;
    } else if (revealed) reveal();
    else if (state.locked[seat]) show(`${scoreboard()}${art}<h2>Locked in!</h2><p>Waiting for ${other()} to pick.</p><small>Room ${state.code}</small>`);
    else choose();
  }
  function scoreboard() {
    const points = totals();
    return `<div class="score"><span class="pink">Louie <strong>${points[0]}</strong></span><b class="kicker">${Math.min(5,state.history.length+(state.locked.every(Boolean)?0:1))} / 5</b><span class="gold">Ariel <strong>${points[1]}</strong></span></div>`;
  }
  function move(data) {
    if (!socket.connected) { status('Wait for the connection to return, then try again.'); return; }
    $('#action').disabled = true;
    socket.emit('move',{...data,turn:state.history.length,seed:state.seed});
  }
  function choose() {
    const round = rounds[state.history.length];
    let call, open = -1;
    show(`${scoreboard()}<div class="kicker">${names[seat]}’s pick ${state.history.length === 4 ? '· Just us' : ''}</div>
      <h2>${escape(round.title)}</h2>
      <p>Type an answer starting with one of these letters or tap a letter to see its cards.</p>
      <div class="line" id="slots">${round.slots.map((s,i) => `<button class="slot ${['mint','purple','gold'][i]}" aria-pressed="false">
        <b>${s.letter}</b>${s.points} pt${s.points===1?'':'s'}<small>${s.words.length} card${s.words.length===1?'':'s'}</small></button>`).join('')}</div>
      <div id="choices"></div>
      <input id="answer" aria-label="Your answer" placeholder="Your secret answer" maxlength="100" autocomplete="off" autocorrect="off" spellcheck="false">
      <div id="answerNote" role="status"></div>
      <h3>Will ${other()} pick the same?</h3>
      <div id="call" class="line"><button aria-pressed="false">Split<small>Different · +2</small></button><button aria-pressed="false" class="pink">Jinx!<small>Same · 9 instead</small></button></div>
      ${J.doubled(state,seat) ? '<small>Double already played</small>' : '<label><input id="double" type="checkbox"> Double my points · once per game</label>'}
      ${primary('Lock in')}${socket ? '<p><small>Room '+state.code+'</small></p>' : ''}`, () => {
        const match = J.resolve(round,input.value);
        if (!match || !call) return;
        const data = {answer:match.answer,call,double:!!$('#double')?.checked};
        if (socket) return move(data);
        if (!J.lock(game,seat,data)) return;
        state = J.view(game);
        if (state.locked.every(Boolean)) reveal();
        else { seat = 1-seat; pass(); }
      });
    const input = $('#answer');
    const update = () => {
      const hit = J.resolve(round,input.value);
      $('#answerNote').textContent = hit ? hit.answer+' · '+hit.points+' base points' :
        input.value ? 'No card found. Tap a letter to browse the deck.' : '';
      $('#action').disabled = !hit || !call;
    };
    input.oninput = update;
    input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
    const slots = main.querySelectorAll('#slots button');
    slots.forEach((b,i) => b.onclick = () => {
      open = open === i ? -1 : i;
      slots.forEach((el,k) => el.setAttribute('aria-pressed',k===open));
      $('#choices').replaceChildren();
      for (const word of round.slots[open]?.words || []) {
        const option = document.createElement('button');
        option.textContent = word.name;
        option.onclick = () => { input.value = word.name; b.click(); update(); };
        $('#choices').append(option);
      }
    });
    const calls = main.querySelectorAll('#call button');
    calls.forEach((b,i) => b.onclick = () => {
      call = i ? 'jinx' : 'split';
      calls.forEach(el => el.setAttribute('aria-pressed',el === b));
      update();
    });
    update();
  }
  function reveal() {
    const final = state.history.length === rounds.length;
    const last = state.history.at(-1), [a,b] = totals();
    const winner = a === b ? 'It’s a draw!' : names[a>b ? 0 : 1]+' wins!';
    const waiting = socket && state.ready[seat];
    const summary = state.history.map(r => `<div class="between">${r.plays.map(p => '<span>'+escape(p.answer)+' <b>+'+p.score+'</b></span>').join(r.same?'♥':'·')}</div>`).join('');
    const rare = rounds[state.history.length-1].slots[2].words[0].name;
    show(`${scoreboard()}
      <div class="kicker">${last.same ? 'Jinx! · No base points' : 'Split · Base points kept'}</div>
      <h2>${final ? winner : last.same ? 'Same brain!' : 'Two different picks'}</h2>
      <div class="line">${last.plays.map((p,i) => `<div class="result ${i?'gold':'pink'}">
        <small>${names[i]} called ${p.call==='jinx'?'Jinx':'Split'}</small><h3>${escape(p.answer)}</h3>
        <small>${p.base} base + ${p.bonus} call${p.double?' · ×2':''}</small><strong>+${p.score}</strong></div>`).join('')}</div>
      <p>Only one 5-point card · <b>${escape(rare)}</b></p>
      ${final ? `<div class="recap"><h3>You matched ${state.history.filter(r=>r.same).length} out of 5 times</h3>${summary}</div>` : ''}
      ${primary(waiting ? 'Waiting for '+other()+'…' : final ? 'Rematch · Fresh deck' : 'Next round')}
      ${final ? '<button id="back" class="link">Back to Jinx</button>' : ''}`, () => {
        if (socket) return move({next:true});
        if (final) return local(false);
        J.advance(game,0);
        J.advance(game,1);
        state = J.view(game);
        pass();
      });
    if (waiting) $('#action').disabled = true;
    if (final) $('#back').onclick = menu;
  }
  async function boot() {
    if (!offline && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
    try {
      packs = window.jinxDeck || await (await fetch('/api/jinx-deck')).json();
      const code = location.hash.slice(1).toUpperCase();
      if (!offline && /^[A-Z0-9]{6}$/.test(code)) {
        const saved = memory();
        if (saved?.code === code) connect(saved);
        else join(code);
      } else menu();
    } catch {
      show('<h2>Couldn’t load the cards</h2><p>Connect once to save this deck for offline play.</p>'+primary('Try again'),boot);
    }
  }
  boot();
})();
