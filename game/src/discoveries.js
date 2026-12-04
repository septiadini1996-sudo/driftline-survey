// DRIFTLINE — discoveries.js
// The eight discoveries. Each one lands in the DISCOVERY LOG, pays its bonus in
// numbers, and rewrites the route: relics open upgrades, gardens shield the wind,
// the ice choir pays for scans.
export const DISCOVERIES = {
  terran: { name: 'The Glass Reef', text: 'A reef of glass coral, singing in the tide. +80 SCIENCE.', science: 80, fuel: 0 },
  ember: { name: 'The Ember Litany', text: 'The lava speaks in numbers. The route listens. +60 SCIENCE.', science: 60, fuel: 0 },
  ice: { name: 'A Choir of Ice', text: 'Voices under the ice, harmonising. The crew hums along. 3 FREE SCANS.', science: 40, fuel: 0, freeScans: 3 },
  garden: { name: "The Garden's Answer", text: 'The garden grows a sail of leaves. SOLAR WIND -50%.', science: 60, fuel: 0, windShield: true },
  relic: { name: "The Cartographer's Ghost", text: 'An old chart, still true. UPGRADES UNLOCKED at the shop.', science: 100, fuel: 0, unlockShop: true },
  wreck: { name: 'The Last Manifest', text: 'Names of the dead, logged with honour. +120 SCIENCE.', science: 120, fuel: 0 },
  cache: { name: 'The Cold Pantry', text: 'Fuel, sealed against the dark. +30 FUEL.', science: 0, fuel: 30 },
  cradle: { name: "The Cradle's Heart", text: 'The far edge answers back. +150 SCIENCE.', science: 150, fuel: 0 },
};

/** Log a discovery for a landed site. Returns the discovery or null if already logged. */
export function logDiscovery(state, site) {
  if (site.discovered) return null;
  site.discovered = true;
  const d = DISCOVERIES[site.type];
  const entry = { name: d.name, text: d.text, site: site.name, day: state.day };
  state.discoveries.push(entry);
  state.log.push(`DAY ${state.day} — ${d.name} at ${site.name}`);
  state.science += d.science;
  if (d.fuel) state.fuel = Math.min(state.fuelCap, state.fuel + d.fuel);
  if (d.freeScans) state.freeScans += d.freeScans;
  if (d.windShield) state.windFactor *= 0.5;
  if (d.unlockShop) state.shopUnlocked = true;
  state.particles.push({ x: site.x, y: site.y, n: 26, t: 0, kind: 'discovery' });
  state.message = `DISCOVERY — ${d.name}. ${d.text}`;
  return entry;
}

/** Discoveries counted toward the Cradle's demand (HOLD doubles the count). */
export function discoveryCount(state) {
  return state.holdDouble ? state.discoveries.length * 2 : state.discoveries.length;
}
