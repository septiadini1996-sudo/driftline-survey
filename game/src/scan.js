// DRIFTLINE — scan.js
// The scanner: spend 2 fuel to open a site's card — what it holds, what it is worth,
// what it threatens. Unscanned sites stay silhouettes marked "?".
import { ECON } from './config.js';
import { inScanRange } from './physics.js';

export const SCAN_TEXT = {
  terran: 'A blue world with weather. Old oceans, older ruins.',
  ember: 'A cracked world, glowing from inside. Landing is hot work.',
  ice: 'A frozen ocean under a thin sky. Something sings below the ice.',
  garden: 'A green world that answers scans with birdsong static.',
  relic: 'A station older than the sector charts. Its doors still open.',
  wreck: 'A dead ship, still warm in places. Its manifest is intact.',
  cache: 'A fuel depot, sealed and full. Someone left it for you.',
  cradle: 'THE CRADLE. The far edge of the chart. Log 5 discoveries here.',
};

/** Try to scan a site. Returns {ok, reason} — the card opens on ok. */
export function scanSite(state, site) {
  if (!site) return { ok: false, reason: 'NO SITE SELECTED' };
  if (site.scanned) return { ok: false, reason: 'ALREADY SCANNED' };
  if (!inScanRange(state, site)) return { ok: false, reason: 'OUT OF SCANNER RANGE — JUMP CLOSER' };
  const free = state.freeScans > 0;
  if (!free && state.fuel < ECON.scanCost) return { ok: false, reason: 'NOT ENOUGH FUEL TO SCAN' };
  if (free) state.freeScans -= 1;
  else state.fuel -= ECON.scanCost;
  site.scanned = true;
  state.scanRings.push({ x: site.x, y: site.y, r: 6, max: site.radius + 90, a: 1 });
  state.message = `SCAN COMPLETE — ${site.name}: ${SCAN_TEXT[site.type]}`;
  return { ok: true, free };
}

/** The card data a scanned site shows: contents, value, hazard, dock cost. */
export function siteCard(state, site) {
  if (!site) return null;
  const dist = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
  return {
    name: site.name,
    label: site.label,
    scanned: site.scanned,
    value: site.value,
    hazard: site.hazard,
    distance: Math.round(dist),
    jumpFuel: Math.max(4, Math.ceil(dist / ECON.jumpDiv)),
    inRange: inScanRange(state, site),
    docked: Math.hypot(state.ship.x - site.x, state.ship.y - site.y) < site.radius + ECON.dockRadius,
    text: site.scanned ? SCAN_TEXT[site.type] : 'Unscanned silhouette. Scan to reveal what it holds.',
  };
}
