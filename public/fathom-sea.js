'use strict';

// Camera math for the Fathom ocean. Depth bands match lib/krillion/engine.js zone().
const PX_PER_METRE = 0.85;
const MAX_METRES = 7200;
const DROP_MS = { foam: 2200, clever: 2600, school: 3000, rare: 3400, deep: 3700, gem: 4000, miss: 1400 };

function zoneName(depth) {
  const metres = Number(depth) || 0;
  if (metres <= 0) return 'Surface';
  if (metres < 1000) return 'Sunlight';
  if (metres < 2500) return 'Twilight';
  if (metres < 4500) return 'Midnight';
  if (metres < 6500) return 'The Abyss';
  return 'The Trench';
}

function easeOutCubic(t) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

function easeSettle(t) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 2;
}

function dropPlan(tierId, points) {
  const id = DROP_MS[tierId] ? tierId : 'miss';
  const metres = id === 'miss' ? 0 : Math.max(0, Number(points) || 0) * 10;
  return { tierId: id, metres, ms: DROP_MS[id], bob: id === 'miss' || metres === 0 };
}

function cameraOffset(depthMetres) {
  return (Number(depthMetres) || 0) * PX_PER_METRE;
}

const TIER_STOPS = [
  { id: 'foam', name: 'Foam', points: 10, metres: 100 },
  { id: 'clever', name: 'Clever', points: 15, metres: 150 },
  { id: 'school', name: 'School', points: 30, metres: 300 },
  { id: 'rare', name: 'Rare', points: 60, metres: 600 },
  { id: 'deep', name: 'Deep', points: 85, metres: 850 },
  { id: 'gem', name: 'Gem', points: 100, metres: 1000 },
];

const FACTS = [
  [200, 'the easy light starts to thin'],
  [332, 'the deepest scuba dive on record'],
  [1000, 'sunlight gives out'],
  [2500, 'the midnight zone'],
  [3800, 'a famous wreck rests around here'],
  [6000, 'the hadal dark'],
  [7000, 'the trench floor'],
];

function linesForDrop(fromMetres, plan) {
  const from = Math.max(0, Number(fromMetres) || 0);
  if (!plan || plan.bob) return [];
  return TIER_STOPS.filter((stop) => stop.metres <= plan.metres).map((stop) => ({
    ...stop,
    depth: from + stop.metres,
    hit: stop.id === plan.tierId,
  }));
}

const LIFE = [
  { kind: 'fish', depth: 180, x: 18 },
  { kind: 'fish', depth: 420, x: 62 },
  { kind: 'fish', depth: 760, x: 34 },
  { kind: 'school', depth: 560, x: 46 },
  { kind: 'jelly', depth: 1400, x: 70 },
  { kind: 'fish', depth: 1900, x: 22 },
  { kind: 'jelly', depth: 2600, x: 48 },
  { kind: 'jelly', depth: 3400, x: 28 },
  { kind: 'angler', depth: 5100, x: 58 },
  { kind: 'angler', depth: 6400, x: 30 },
];

function creatureSvg(kind) {
  if (kind === 'jelly') {
    return '<svg viewBox="0 0 80 110" aria-hidden="true"><path fill="currentColor" d="M10 36c0-18 14-32 30-32s30 14 30 32c0 10-6 16-14 18H24C16 52 10 46 10 36z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M24 54c4 16-2 28 2 40M40 56c0 18 6 28 0 42M56 54c-4 16 2 28-2 40"/></svg>';
  }
  if (kind === 'school') {
    return '<svg viewBox="0 0 140 50" aria-hidden="true"><path fill="currentColor" d="M4 16c10-8 26-8 36 0 4 3 8 2 12 0-4 4-4 7 0 9-5 0-8 0-12 2C28 34 12 30 4 22c-2-2-2-4 0-6z"/><path fill="currentColor" d="M48 30c10-8 24-8 34 0 4 3 8 2 11 0-4 4-4 7 0 9-4 0-8 0-11 2-10 6-24 4-34-4-2-2-2-4 0-7z"/><path fill="currentColor" d="M90 14c9-7 22-7 32 0 4 3 7 2 10 0-3 3-3 6 0 8-4 0-7 0-10 2-9 5-22 3-32-4-2-2-2-4 0-6z"/></svg>';
  }
  if (kind === 'angler') {
    return '<svg viewBox="0 0 120 70" aria-hidden="true"><path fill="currentColor" d="M18 36c8-18 36-24 58-12 10 6 18 8 28 4-8 8-8 18 0 26-12-2-20 2-30 8C52 70 28 62 16 48 8 38 8 32 18 36z"/><circle cx="78" cy="30" r="3" fill="#ffe08a"/><path fill="none" stroke="currentColor" stroke-width="2" d="M70 18c8-14 18-16 22-8"/><circle cx="94" cy="8" r="3" fill="#ffe08a"/></svg>';
  }
  return '<svg viewBox="0 0 100 46" aria-hidden="true"><path fill="currentColor" d="M8 24c16-16 48-16 70-2 8 6 16 4 22 0-8 6-8 12 0 16-8-2-14-2-22 2-20 10-52 8-70-4 6-4 6-8 0-12z"/><circle cx="68" cy="18" r="2.4" fill="#041018"/></svg>';
}

const api = {
  PX_PER_METRE, MAX_METRES, DROP_MS, TIER_STOPS, FACTS, zoneName, easeOutCubic, easeSettle, dropPlan, linesForDrop, cameraOffset, LIFE, creatureSvg,
};

if (typeof module === 'object' && module.exports) module.exports = api;

function bootSea() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ocean = document.createElement('div');
  ocean.id = 'ocean';
  const shift = document.createElement('div');
  shift.id = 'ocean-shift';
  const column = document.createElement('div');
  column.id = 'ocean-column';
  const cap = document.createElement('div');
  cap.className = 'sky-cap';
  column.appendChild(cap);
  const placed = [];
  const pad = () => window.innerHeight * 0.32;
  function place(el, metres) {
    placed.push({ el, metres });
    el.style.top = `${pad() + metres * PX_PER_METRE}px`;
  }
  const bands = [
    ['sun', 0, 1000],
    ['twilight', 1000, 2500],
    ['midnight', 2500, 4500],
    ['abyss', 4500, 6500],
    ['trench', 6500, MAX_METRES],
  ];
  for (const [id, from, to] of bands) {
    const band = document.createElement('div');
    band.className = `zone zone-${id}`;
    band.style.height = `${(to - from) * PX_PER_METRE}px`;
    if (id === 'sun') {
      const rays = document.createElement('div');
      rays.className = 'rays';
      band.appendChild(rays);
    }
    column.appendChild(band);
  }
  for (const life of LIFE) {
    const el = document.createElement('div');
    el.className = `life life-${life.kind}`;
    place(el, life.depth);
    el.style.left = `${life.x}%`;
    el.innerHTML = creatureSvg(life.kind);
    column.appendChild(el);
  }
  for (const [depth, text] of FACTS) {
    const fact = document.createElement('p');
    fact.className = 'fact';
    place(fact, depth);
    fact.textContent = text;
    column.appendChild(fact);
  }
  const tierLines = document.createElement('div');
  tierLines.id = 'tier-lines';
  column.appendChild(tierLines);
  const ruler = document.createElement('div');
  ruler.id = 'ocean-ruler';
  for (let metres = 0; metres <= 7000; metres += 100) {
    const mark = document.createElement('div');
    mark.className = metres % 500 === 0 ? 'mark major' : 'mark';
    place(mark, metres);
    if (metres % 200 === 0) mark.dataset.m = `${metres.toLocaleString('en-GB')} m`;
    ruler.appendChild(mark);
  }
  shift.appendChild(column);
  shift.appendChild(ruler);
  const canvas = document.createElement('canvas');
  canvas.id = 'ocean-snow';
  const needle = document.createElement('div');
  needle.id = 'ocean-needle';
  const readout = document.createElement('div');
  readout.id = 'ocean-readout';
  ocean.append(shift, canvas, needle, readout);
  document.body.prepend(ocean);

  const ctx = canvas.getContext('2d', { alpha: true });
  const specks = [];
  for (let i = 0; i < 42; i += 1) {
    specks.push({
      bubble: i < 18,
      x: Math.random(),
      y: Math.random(),
      r: i < 18 ? 1.5 + Math.random() * 3.2 : 0.6 + Math.random() * 1.4,
      v: i < 18 ? 0.15 + Math.random() * 0.35 : 0.04 + Math.random() * 0.08,
      drift: (Math.random() - 0.5) * 0.12,
    });
  }

  let shown = 0;
  let target = 0;
  let smooth = false;
  let anim = null;
  let looping = false;

  function format(metres) {
    return String(Math.max(0, Math.round(metres))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function apply(metres, bobPx) {
    const y = cameraOffset(metres, window.innerHeight) + (bobPx || 0);
    shift.style.transform = `translate3d(0, ${-y}px, 0)`;
    const ray = Math.max(0, 1 - metres / 1400);
    document.documentElement.style.setProperty('--ray', ray.toFixed(3));
    document.documentElement.style.setProperty('--deep', Math.min(1, metres / 7000).toFixed(3));
    readout.textContent = `${format(metres)} m`;
    const hud = document.getElementById('depth');
    if (hud) hud.textContent = format(metres);
  }

  function resize() {
    cap.style.height = `${pad()}px`;
    for (const item of placed) item.el.style.top = `${pad() + item.metres * PX_PER_METRE}px`;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    apply(shown, 0);
  }

  function drawSpecks() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dim = Math.max(0.25, 1 - shown / 5000);
    ctx.clearRect(0, 0, w, h);
    for (const speck of specks) {
      if (!reduced && !document.hidden) {
        speck.y += speck.bubble ? -speck.v / h * 8 : speck.v / h * 4;
        speck.x += speck.drift / w * 6;
        if (speck.y < -0.02) speck.y = 1.02;
        if (speck.y > 1.02) speck.y = -0.02;
        if (speck.x < -0.02) speck.x = 1.02;
        if (speck.x > 1.02) speck.x = -0.02;
      }
      ctx.beginPath();
      ctx.fillStyle = speck.bubble ? `rgba(232,244,255,${0.28 * dim})` : `rgba(210,220,230,${0.35 * dim})`;
      ctx.arc(speck.x * w, speck.y * h, speck.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function frame(now) {
    if (anim) {
      const t = Math.min(1, (now - anim.start) / anim.ms);
      const eased = easeSettle(t);
      if (anim.bob) apply(anim.from, Math.sin(eased * Math.PI) * 26);
      else {
        shown = anim.from + (anim.to - anim.from) * eased;
        apply(shown, 0);
      }
      if (t >= 1) {
        shown = anim.to;
        apply(shown, 0);
        anim = null;
        shift.style.willChange = 'auto';
      }
    } else if (smooth && Math.abs(target - shown) > 0.4) {
      shown += (target - shown) * 0.08;
      apply(shown, 0);
    }
    if (!document.hidden) drawSpecks();
    if (!reduced || anim || (smooth && Math.abs(target - shown) > 0.4)) requestAnimationFrame(frame);
    else looping = false;
  }

  function wake() {
    if (looping) return;
    if (reduced && !anim) return;
    looping = true;
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  if (!reduced) wake();
  else drawSpecks();

  window.FathomSea = Object.assign(api, {
    setDepth(metres, options = {}) {
      target = Math.max(0, Math.min(MAX_METRES, Number(metres) || 0));
      smooth = !!options.smooth && !reduced;
      if (!smooth) {
        anim = null;
        shown = target;
        tierLines.replaceChildren();
        apply(shown, 0);
      } else wake();
    },
    descend(fromMetres, plan) {
      const from = Math.max(0, Number(fromMetres) || 0);
      const to = Math.min(MAX_METRES, from + plan.metres);
      tierLines.replaceChildren();
      for (const stop of linesForDrop(from, plan)) {
        const line = document.createElement('div');
        line.className = `tier-line${stop.hit ? ' hit' : ''}`;
        line.style.top = `${pad() + stop.depth * PX_PER_METRE}px`;
        const label = document.createElement('span');
        label.textContent = `${stop.name} ${stop.points}`;
        line.appendChild(label);
        tierLines.appendChild(line);
      }
      if (reduced) {
        shown = to;
        target = to;
        apply(shown, 0);
        return 0;
      }
      shift.style.willChange = 'transform';
      anim = { from, to, ms: plan.ms, bob: plan.bob, start: performance.now() };
      shown = from;
      target = to;
      smooth = false;
      wake();
      return plan.ms;
    },
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootSea);
  else bootSea();
}
