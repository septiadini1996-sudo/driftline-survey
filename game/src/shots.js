// DRIFTLINE — shots.js
// Staging for the four screenshots (?shot=cover|title|decision|cradle) and the
// headless self-test (?selftest=win|adrift). Every staged frame is built with the
// game's own actions — scan, jump, dock, decide — from a fixed seed, so the frame
// is what a real survey looks like at that moment, with only the fuel/day numbers
// set to the dossier's staged values.
import { ECON } from './config.js';
import { siteById } from './chart.js';
import { stepShip, jumpCost, inDockRange, inScanRange } from './physics.js';
import { scanSite } from './scan.js';
import { logDiscovery, discoveryCount } from './discoveries.js';
import { chooseDecision } from './events.js';
import { finalScore, checkEnd } from './economy.js';
import { jumpTo, dockAt, selectSite } from './main.js';

function nearestUnlanded(state) {
  const list = state.sector.sites.filter((s) => !s.landed && s.type !== 'cradle');
  if (list.length === 0) return null;
  return list
    .map((s) => ({ s, d: Math.hypot(s.x - state.ship.x, s.y - state.ship.y) }))
    .sort((a, b) => a.d - b.d)[0].s;
}

function surveyStep(state) {
  if (state.decision) { chooseDecision(state, 2); return true; }
  const cradle = state.sector.sites.find((s) => s.type === 'cradle');
  let target = discoveryCount(state) >= ECON.targetDiscoveries ? cradle : nearestUnlanded(state);
  if (!target) target = cradle;
  if (!target.scanned && inScanRange(state, target)) scanSite(state, target);
  if (!inDockRange(state.ship, target)) {
    const r = jumpTo(state, target);
    if (!r.ok) return false;
  }
  dockAt(state, target);
  return true;
}

export function runSelfTest(state, kind) {
  try {
    state.screen = 'play';
    if (kind === 'win') {
      for (let step = 0; step < 400; step += 1) {
        if (state.atCradle) break;
        if (!surveyStep(state)) return `SELFTEST FAIL win: stuck at step ${step} fuel=${Math.floor(state.fuel)} day=${state.day} discoveries=${discoveryCount(state)}`;
        if (state.fuel <= 0) return `SELFTEST FAIL win: fuel 0 at step ${step}`;
        if (state.day >= ECON.dayLimit && !state.atCradle) return `SELFTEST FAIL win: day limit at step ${step} discoveries=${discoveryCount(state)}`;
      }
      if (!state.atCradle) return `SELFTEST FAIL win: never reached the Cradle discoveries=${discoveryCount(state)} day=${state.day} fuel=${Math.floor(state.fuel)}`;
      return `SELFTEST PASS win score=${finalScore(state)} discoveries=${discoveryCount(state)} day=${state.day} fuel=${Math.floor(state.fuel)} science=${state.science}`;
    }
    if (kind === 'adrift') {
      // Burn the tank: jump to the farthest site again and again, then thrust dry.
      for (let step = 0; step < 60; step += 1) {
        const far = state.sector.sites
          .map((s) => ({ s, d: Math.hypot(s.x - state.ship.x, s.y - state.ship.y) }))
          .sort((a, b) => b.d - a.d)[0].s;
        const cost = jumpCost(state.ship, far);
        if (state.fuel < cost) break;
        jumpTo(state, far);
      }
      for (let i = 0; i < 600 && state.fuel > 0; i += 1) {
        stepShip(state, { up: true, down: false, left: false, right: false }, 0.1);
      }
      const nearSite = state.sector.sites.some((s) => Math.hypot(state.ship.x - s.x, state.ship.y - s.y) < s.radius + ECON.dockRadius);
      if (state.fuel <= 0 && !nearSite) return `SELFTEST PASS adrift fuel=0 day=${state.day} discoveries=${discoveryCount(state)} score=${finalScore(state)}`;
      return `SELFTEST FAIL adrift: fuel=${Math.floor(state.fuel)} nearSite=${nearSite}`;
    }
    return `SELFTEST FAIL unknown kind ${kind}`;
  } catch (err) {
    return `SELFTEST FAIL exception ${err && err.message ? err.message : err}`;
  }
}

/**
 * Staging for the "chart nearly surveyed" frames: scan every site except one,
 * so the dossier shows the painted worlds in their richness and a single veiled
 * "?" world remains to teach the scan mechanic. Scan only — no extra docks, so
 * discoveries, science and the log stay exactly what the frame's own survey
 * earned. The tank is topped up before each jump; fuel/day are staged after.
 */
function scanAllBut(state, keepId) {
  for (const site of state.sector.sites) {
    if (site.id === keepId || site.scanned) continue;
    state.fuel = state.fuelCap;
    if (!inScanRange(state, site)) jumpTo(state, site);
    scanSite(state, site);
  }
}

export function stageShot(state, name) {
  state.screen = 'play';
  if (name === 'title') { state.screen = 'title'; return; }
  if (name === 'decision') {
    // A real mid-survey: three discoveries logged, then the wreck's card opens.
    // The chart behind the card is nearly surveyed — only CINDRA stays veiled.
    const ember = state.sector.sites.find((s) => s.type === 'ember');
    scanAllBut(state, ember.id);
    const terran = state.sector.sites.find((s) => s.type === 'terran');
    const ice = state.sector.sites.find((s) => s.type === 'ice');
    const wreck = state.sector.sites.find((s) => s.type === 'wreck');
    for (const site of [terran, ice]) {
      if (!inScanRange(state, site)) jumpTo(state, site);
      scanSite(state, site);
      if (!inDockRange(state.ship, site)) jumpTo(state, site);
      dockAt(state, site);
    }
    if (!inScanRange(state, wreck)) jumpTo(state, wreck);
    scanSite(state, wreck);
    if (!inDockRange(state.ship, wreck)) jumpTo(state, wreck);
    dockAt(state, wreck); // opens the decision card
    selectSite(state, wreck.id);
    state.fuel = 71;
    state.day = 12;
    state.sector.windDay = 4;
    return;
  }
  if (name === 'cradle') {
    // The far run: four discoveries, the Cradle in range, the tank in the red.
    // Every world on the chart is revealed except FROSTBITE, still veiled.
    const frostbite = state.sector.sites.filter((s) => s.type === 'ice')[1];
    scanAllBut(state, frostbite.id);
    const order = ['terran', 'garden', 'ice', 'ember'].map((t) => state.sector.sites.find((s) => s.type === t));
    for (const site of order) {
      if (!inScanRange(state, site)) jumpTo(state, site);
      scanSite(state, site);
      if (!inDockRange(state.ship, site)) jumpTo(state, site);
      dockAt(state, site);
      if (state.decision) chooseDecision(state, 2);
    }
    const cradle = state.sector.sites.find((s) => s.type === 'cradle');
    state.fuel = state.fuelCap; // staging top-up: the run must reach the Cradle
    jumpTo(state, cradle);
    scanSite(state, cradle);
    selectSite(state, cradle.id);
    state.fuel = 14;
    state.day = 24;
    state.sector.windDay = 6;
    state.bannerOverride = {
      headline: 'STRANDING IN 2 JUMPS — THE CRADLE RUN NEEDS 3',
      chain1: 'THE CACHE AT VEY IS THE WAY BACK',
      chain2: `FUEL 14 · DISCOVERIES ${discoveryCount(state)}/5 · DAY 24/30`,
    };
    return;
  }
  // Default: the cover — mid-survey, mid-drift, garden selected. The sector is
  // nearly surveyed: only DEPOT NINE still hides behind its veil.
  const depot = state.sector.sites.find((s) => s.type === 'cache');
  scanAllBut(state, depot.id);
  const garden = state.sector.sites.find((s) => s.type === 'garden');
  const terran = state.sector.sites.find((s) => s.type === 'terran');
  if (!inScanRange(state, terran)) jumpTo(state, terran);
  scanSite(state, terran);
  if (!inDockRange(state.ship, terran)) jumpTo(state, terran);
  dockAt(state, terran);
  if (!inScanRange(state, garden)) jumpTo(state, garden);
  scanSite(state, garden);
  if (!inDockRange(state.ship, garden)) jumpTo(state, garden);
  dockAt(state, garden);
  selectSite(state, garden.id);
  // Real drift: burn toward the next site so the trail and plume are genuine.
  for (let i = 0; i < 45; i += 1) {
    stepShip(state, { up: false, down: false, left: false, right: true }, 1 / 30);
  }
  state.fuel = 57;
  state.day = 9;
  state.sector.windDay = 3;
  state.shotRing = { x: garden.x, y: garden.y, r: garden.radius };
}
