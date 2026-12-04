// DRIFTLINE — main.js
// The loop and the state machine: title, survey, end. All player actions —
// thrust, scan, jump, dock, upgrade, decide — live here, on top of the modules.
import { VIEW, CHART, ECON } from './config.js';
import { makeRng } from './random.js';
import { generateSector, nextWindDay, siteById } from './chart.js';
import { stepShip, jumpCost, inDockRange } from './physics.js';
import { scanSite } from './scan.js';
import { logDiscovery, discoveryCount } from './discoveries.js';
import { openDecision, chooseDecision } from './events.js';
import { buyUpgrade, finalScore } from './economy.js';
import { loadSprites } from './sprites.js';
import { drawGame, beginUi } from './render.js';
import { drawTitle, drawEnd, saveRecord } from './menu.js';
import { stageShot, runSelfTest } from './shots.js';

const DEFAULT_SEED = 20261204;
const SAVE_KEY = 'driftline-save-v1';

export function newState(seed = DEFAULT_SEED) {
  const sector = generateSector(seed);
  const start = sector.sites[0];
  return {
    screen: 'title',
    seed,
    rng: makeRng(seed * 7919 + 13),
    sector,
    chart: CHART,
    ship: { x: start.x - 70, y: start.y + 40, vx: 0, vy: 0, angle: 0 },
    fuel: ECON.fuelStart,
    fuelCap: ECON.fuelCap,
    science: 0,
    day: 1,
    scanRange: ECON.scanRange,
    windFactor: 1,
    freeScans: 0,
    shopUnlocked: false,
    holdDouble: false,
    upgrades: {},
    discoveries: [],
    log: [`DAY 1 — The Kestrel leaves the gate. The sector is uncharted.`],
    selected: start.id,
    decision: null,
    lastSiteName: '',
    message: 'Welcome, surveyor. Click a site, then SCAN or JUMP.',
    trail: [],
    particles: [],
    scanRings: [],
    plume: 0,
    flash: 0,
    time: 0,
    over: null,
    atCradle: false,
    sound: true,
    howto: false,
    showRecords: false,
    saved: false,
    ui: [],
    hover: null,
    keys: {},
  };
}

// ---- sound: tiny WebAudio blips, created only on a user gesture ------------
let audioCtx = null;
export function beep(state, freq = 660, dur = 0.09, type = 'sine') {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur);
  } catch { /* silence is fine */ }
}

// ---- actions ----------------------------------------------------------------
export function selectSite(state, id) {
  const site = siteById(state.sector, id);
  if (!site) return;
  state.selected = id;
  state.message = site.scanned
    ? `${site.name} — ${site.label}. ${site.value} SCIENCE on the far side.`
    : `${site.name} — an unscanned silhouette. SCAN to reveal it.`;
}

export function jumpTo(state, site) {
  if (!site) return { ok: false, reason: 'NO SITE SELECTED' };
  const cost = jumpCost(state.ship, site);
  if (state.fuel < cost) return { ok: false, reason: `NEED ${cost} FUEL TO JUMP` };
  state.fuel -= cost;
  state.day += 1;
  nextWindDay(state.sector, state.rng);
  state.ship.x = site.x - site.radius - 30;
  state.ship.y = site.y;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = 0;
  state.trail = [];
  state.selected = site.id;
  state.message = `JUMP COMPLETE — ${site.name}. Day ${state.day}. The wind has turned.`;
  beep(state, 520, 0.12, 'triangle');
  saveGame(state);
  return { ok: true };
}

export function dockAt(state, site) {
  if (!site) return { ok: false, reason: 'NO SITE SELECTED' };
  if (!inDockRange(state.ship, site)) return { ok: false, reason: 'FLY INTO DOCK RANGE FIRST' };
  if (site.landed && site.type !== 'cradle') return { ok: false, reason: 'ALREADY SURVEYED' };
  site.landed = true;
  state.flash = 1;
  if (site.scanned) {
    state.science += site.value;
    state.log.push(`DAY ${state.day} — Landed at ${site.name}: +${site.value} SCIENCE`);
  } else {
    state.log.push(`DAY ${state.day} — Landed blind at ${site.name}`);
  }
  const found = logDiscovery(state, site);
  if (site.type === 'wreck') openDecision(state, site);
  if (site.type === 'cradle') {
    if (discoveryCount(state) >= ECON.targetDiscoveries) {
      state.atCradle = true;
      state.message = 'THE CRADLE. The survey is complete.';
    } else {
      state.message = `THE CRADLE DEMANDS ${ECON.targetDiscoveries} DISCOVERIES — ${discoveryCount(state)} LOGGED. Chart more of the sector first.`;
    }
  } else if (found) {
    state.message = `DISCOVERY — ${found.name}. ${found.text}`;
  }
  beep(state, 880, 0.16);
  setTimeout(() => beep(state, 1174, 0.16), 140);
  saveGame(state);
  return { ok: true };
}

export function saveGame(state) {
  if (state.screen !== 'play' || state.over) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      seed: state.seed, fuel: state.fuel, fuelCap: state.fuelCap, science: state.science,
      day: state.day, scanRange: state.scanRange, windFactor: state.windFactor,
      freeScans: state.freeScans, shopUnlocked: state.shopUnlocked, holdDouble: state.holdDouble,
      upgrades: state.upgrades, discoveries: state.discoveries, log: state.log,
      ship: state.ship, scanned: state.sector.sites.map((s) => s.scanned),
      landed: state.sector.sites.map((s) => s.landed),
      discovered: state.sector.sites.map((s) => !!s.discovered),
      wind: state.sector.wind, windDay: state.sector.windDay,
    }));
    state.saved = true;
  } catch { /* save is a nicety */ }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    const state = newState(d.seed);
    Object.assign(state, {
      fuel: d.fuel, fuelCap: d.fuelCap, science: d.science, day: d.day,
      scanRange: d.scanRange, windFactor: d.windFactor, freeScans: d.freeScans,
      shopUnlocked: d.shopUnlocked, holdDouble: d.holdDouble, upgrades: d.upgrades,
      discoveries: d.discoveries, log: d.log, ship: d.ship, saved: true,
    });
    state.sector.sites.forEach((s, i) => {
      s.scanned = d.scanned[i]; s.landed = d.landed[i]; s.discovered = d.discovered[i];
    });
    state.sector.wind = d.wind;
    state.sector.windDay = d.windDay;
    return state;
  } catch { return null; }
}

// ---- end of survey ----------------------------------------------------------
function finish(state, kind) {
  state.over = { kind, score: finalScore(state) };
  state.screen = 'end';
  saveRecord(state);
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  state.saved = false;
  beep(state, kind === 'win' ? 1046 : 220, 0.4, 'triangle');
}

// ---- boot -------------------------------------------------------------------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedParam = parseInt(params.get('seed') || '', 10);
let state = newState(Number.isFinite(seedParam) ? seedParam : DEFAULT_SEED);
window.__driftline = state;
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e.error)));

const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  if (state.decision && (e.key === '1' || e.key === '2')) chooseDecision(state, parseInt(e.key, 10));
  if (e.key.toLowerCase() === 'q') tryScan();
  if (e.key.toLowerCase() === 'e') tryJump();
  if (e.key.toLowerCase() === 'f') tryDock();
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

function tryScan() {
  if (state.screen !== 'play' || state.decision) return;
  const site = siteById(state.sector, state.selected);
  const r = scanSite(state, site);
  if (r.ok) beep(state, 740, 0.1);
  else state.message = r.reason;
}
function tryJump() {
  if (state.screen !== 'play' || state.decision) return;
  const site = siteById(state.sector, state.selected);
  const r = jumpTo(state, site);
  if (!r.ok) state.message = r.reason;
}
function tryDock() {
  if (state.screen !== 'play' || state.decision) return;
  const site = siteById(state.sector, state.selected);
  const r = dockAt(state, site);
  if (!r.ok) state.message = r.reason;
}

function hitAt(x, y) {
  for (let i = state.ui.length - 1; i >= 0; i -= 1) {
    const r = state.ui[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}

canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
  const y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
  const hit = hitAt(x, y);
  if (!hit) return;
  handleAction(hit);
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  state.hover = {
    x: ((e.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((e.clientY - rect.top) / rect.height) * VIEW.height,
  };
});

function handleAction(hit) {
  const id = hit.id;
  const data = hit.data || {};
  if (id === 'site') { if (state.screen === 'play') selectSite(state, data.siteId); return; }
  if (id === 'scan') { tryScan(); return; }
  if (id === 'jump') { tryJump(); return; }
  if (id === 'dock') { tryDock(); return; }
  if (id === 'upgrade') {
    const r = buyUpgrade(state, data.upgradeId);
    if (!r.ok) state.message = r.reason;
    else beep(state, 990, 0.12);
    return;
  }
  if (id === 'decision') { chooseDecision(state, data.choice); beep(state, 880, 0.1); return; }
  if (id === 'sound') { state.sound = !state.sound; return; }
  if (id === 'menu') { state.screen = 'title'; return; }
  if (id === 'new') { state = newState(state.seed); window.__driftline = state; state.screen = 'play'; return; }
  if (id === 'continue') {
    const saved = loadGame();
    if (saved) { state = saved; window.__driftline = state; state.screen = 'play'; }
    else state.message = 'No survey in progress yet.';
    return;
  }
  if (id === 'howto') { state.howto = true; return; }
  if (id === 'close-howto') { state.howto = false; return; }
  if (id === 'records') { state.showRecords = true; return; }
  if (id === 'close-records') { state.showRecords = false; return; }
  if (id === 'seed') { state.seed = 100000 + Math.floor(Math.random() * 899999); return; }
  if (id === 'again') { state = newState(state.seed); window.__driftline = state; state.screen = 'play'; return; }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.5);
  if (state.screen === 'play' && !state.over && !state.decision) {
    const input = {
      up: !!(keys.w || keys.arrowup),
      down: !!(keys.s || keys.arrowdown),
      left: !!(keys.a || keys.arrowleft),
      right: !!(keys.d || keys.arrowright),
    };
    stepShip(state, input, dt);
    // Scan rings expand and fade; particles burst and fade.
    for (const ring of state.scanRings) { ring.r += dt * 260; ring.a = Math.max(0, 1 - ring.r / ring.max); }
    state.scanRings = state.scanRings.filter((r) => r.a > 0);
    for (const p of state.particles) p.t += dt;
    state.particles = state.particles.filter((p) => p.t < 1);
    // Adrift: the tank ran dry between sites.
    const nearSite = state.sector.sites.some((s) => Math.hypot(state.ship.x - s.x, state.ship.y - s.y) < s.radius + ECON.dockRadius);
    if (state.atCradle) finish(state, 'win');
    else if (state.fuel <= 0 && !nearSite) finish(state, 'adrift');
    else if (state.day >= ECON.dayLimit) finish(state, 'time');
  }
  beginUi(state);
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'end') drawEnd(ctx, state);
  else drawGame(ctx, state);
  requestAnimationFrame(frame);
}

loadSprites().then((info) => {
  window.__sprites = info;
  const shot = params.get('shot');
  const selftest = params.get('selftest');
  if (selftest) {
    const result = runSelfTest(state, selftest);
    document.title = result;
    window.__selftest = result;
  } else if (shot) {
    stageShot(state, shot);
  }
  window.__ready = true;
  requestAnimationFrame(frame);
  // First frame marker for the screenshot harness.
  setTimeout(() => { window.__ready = true; }, 500);
});
