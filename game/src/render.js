// DRIFTLINE — render.js
// Draws every frame: the painted nebula chart, the Kestrel, the sites with their
// callouts, the HUD, the category panels, the roster, the shop bar and the decision
// card. Every frame carries the seven mandatory frame elements (§5).
import { VIEW, CHART, LEFT, RIGHT, HUD, SHOP, PALETTE, ECON, BANNER, UPGRADES, CREW, SITE_TYPES } from './config.js';
import { drawSprite, sprite } from './sprites.js';
import { siteCard } from './scan.js';
import { discoveryCount } from './discoveries.js';
import { ledgerLines } from './economy.js';
import { jumpCost } from './physics.js';

const FONT = (px, bold = true) => `${bold ? '700 ' : ''}${px}px Georgia, 'Times New Roman', serif`;
const SANS = (px, bold = true) => `${bold ? '700 ' : ''}${px}px Verdana, Geneva, sans-serif`;

// Clickable regions registered while drawing; main.js dispatches clicks through them.
export function beginUi(state) { state.ui = []; }
export function reg(state, id, x, y, w, h, data = null) {
  state.ui.push({ id, x, y, w, h, data });
}

function panel(ctx, x, y, w, h, edge = PALETTE.panelEdge) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(245, 198, 29, 0.35)';
  ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function button(ctx, state, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hot = state.hover && state.hover.x >= x && state.hover.x <= x + w && state.hover.y >= y && state.hover.y <= y + h;
  ctx.fillStyle = enabled ? (hot ? '#0A4A8A' : PALETTE.card) : 'rgba(1, 85, 144, 0.35)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = enabled ? PALETTE.gold : 'rgba(245,198,29,0.3)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  text(ctx, label, x + w / 2, y + h / 2 + 5, SANS(opts.small ? 11 : 13), enabled ? PALETTE.cream : '#8AA8C4', 'center');
  if (enabled) reg(state, id, x, y, w, h, opts.data || null);
  return { x, y, w, h };
}

function wrapText(ctx, str, x, y, maxW, lineH, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy;
}

// ---- background ------------------------------------------------------------
function drawNebula(ctx, state) {
  const neb = sprite('nebula');
  if (neb) ctx.drawImage(neb, 0, 0, VIEW.width, VIEW.height);
  else {
    ctx.fillStyle = PALETTE.deep;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Twinkling stars, seeded so the frame is stable.
  ctx.save();
  for (let i = 0; i < 90; i += 1) {
    const sx = ((i * 137.5) % VIEW.width);
    const sy = ((i * 89.3) % VIEW.height);
    const tw = 0.35 + 0.3 * Math.sin(state.time * 1.7 + i);
    ctx.globalAlpha = Math.max(0.1, tw);
    ctx.fillStyle = i % 7 === 0 ? PALETTE.gold : PALETTE.pale;
    ctx.fillRect(sx, sy, i % 11 === 0 ? 2.5 : 1.5, i % 11 === 0 ? 2.5 : 1.5);
  }
  ctx.restore();
  // Vignette.
  const vg = ctx.createRadialGradient(640, 400, 320, 640, 400, 760);
  vg.addColorStop(0, 'rgba(4,26,56,0)');
  vg.addColorStop(1, 'rgba(4,26,56,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

// ---- HUD -------------------------------------------------------------------
function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(4, 26, 56, 0.95)';
  ctx.fillRect(0, 0, VIEW.width, HUD.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath(); ctx.moveTo(0, HUD.h + 0.5); ctx.lineTo(VIEW.width, HUD.h + 0.5); ctx.stroke();
  text(ctx, 'DRIFTLINE', 14, 35, FONT(26), PALETTE.gold);
  text(ctx, 'SURVEY SHIP KESTREL', 168, 35, SANS(11), PALETTE.road);

  // Fuel bar with a red zone.
  const fx = 340, fw = 260;
  text(ctx, 'FUEL', fx, 22, SANS(11), PALETTE.pale);
  ctx.fillStyle = '#041A38';
  ctx.fillRect(fx, 28, fw, 14);
  const frac = Math.max(0, state.fuel / state.fuelCap);
  ctx.fillStyle = frac < 0.2 ? PALETTE.red : frac < 0.45 ? PALETTE.gold : PALETTE.cyan;
  ctx.fillRect(fx, 28, fw * frac, 14);
  ctx.strokeStyle = PALETTE.red;
  ctx.strokeRect(fx + fw * 0.2, 27.5, 1, 15);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(fx + 0.5, 28.5, fw - 1, 13);
  text(ctx, `${Math.floor(state.fuel)} / ${state.fuelCap}`, fx + fw + 10, 41, SANS(13), frac < 0.2 ? PALETTE.red : PALETTE.cream);

  text(ctx, `SCIENCE ${state.science}`, 700, 35, SANS(13), PALETTE.pale);
  text(ctx, `DAY ${state.day} / ${ECON.dayLimit}`, 850, 35, SANS(13), state.day >= 26 ? PALETTE.red : PALETTE.pale);
  // Solar wind arrow.
  const wx = 1010;
  text(ctx, 'SOLAR WIND', wx, 22, SANS(10), PALETTE.road);
  const wa = state.sector.wind.angle;
  ctx.save();
  ctx.translate(wx + 66, 36);
  ctx.rotate(wa);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(12, 0); ctx.moveTo(5, -6); ctx.lineTo(13, 0); ctx.lineTo(5, 6); ctx.stroke();
  ctx.restore();
  text(ctx, `DAY ${state.sector.windDay}`, wx + 92, 41, SANS(11), PALETTE.road);
  button(ctx, state, 'sound', 1180, 12, 40, 28, state.sound ? 'SND' : 'MUTE', { small: true });
  button(ctx, state, 'menu', 1224, 12, 44, 28, 'MENU', { small: true });
}

function drawBanner(ctx, state) {
  // The mechanic banner: a gold-framed bar on solid navy — the loudest element
  // on the frame after the game title. Headline big and bold; the cause chains
  // beneath it in cream at a size the jury's contact sheet can still read.
  const y = 53;
  const b = state.bannerOverride || BANNER;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, y, VIEW.width, 40);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.5, y + 0.5, VIEW.width - 1, 39);
  ctx.strokeStyle = 'rgba(245, 198, 29, 0.35)';
  ctx.strokeRect(3.5, y + 3.5, VIEW.width - 7, 33);
  text(ctx, b.headline, 640, y + 19, FONT(19), PALETTE.gold, 'center');
  text(ctx, `${b.chain1}   ·   ${b.chain2}`, 640, y + 34, SANS(11), PALETTE.cream, 'center');
}

// ---- chart -----------------------------------------------------------------
// ---- veiled (unscanned) sites ------------------------------------------------
// An unscanned site is a painted world lost in shadow and nebula mist — one of
// four veiled variants, chosen by site id so neighbours never look cloned. The
// dashed ring, the name label and a small gold "?" badge on the planet's lower
// edge keep "unscanned — scan to reveal" readable at a glance.
const VEILED_KEYS = ['veiled1', 'veiled2', 'veiled3', 'veiled4'];
export function veiledKey(site) { return VEILED_KEYS[site.id % VEILED_KEYS.length]; }

export function drawVeiled(ctx, site, x, y, r) {
  drawSprite(ctx, veiledKey(site), x, y, r * 2.15, 0);
  ctx.strokeStyle = 'rgba(217, 242, 251, 0.6)';
  ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Gold "?" badge straddling the planet's lower edge.
  const br = Math.max(7, Math.min(11, r * 0.26));
  const by = y + r - br * 0.35;
  ctx.fillStyle = 'rgba(4, 26, 56, 0.92)';
  ctx.beginPath(); ctx.arc(x, by, br, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, by, br, 0, Math.PI * 2); ctx.stroke();
  text(ctx, '?', x, by + br * 0.38, SANS(Math.round(br * 1.15)), PALETTE.gold, 'center');
}

function drawChart(ctx, state) {
  const neb = sprite('nebula');
  ctx.save();
  ctx.beginPath();
  ctx.rect(CHART.x, CHART.y, CHART.w, CHART.h);
  ctx.clip();
  if (neb) ctx.drawImage(neb, 0, 0, VIEW.width, VIEW.height);
  else { ctx.fillStyle = PALETTE.deep; ctx.fillRect(CHART.x, CHART.y, CHART.w, CHART.h); }

  // Visited route line.
  ctx.strokeStyle = 'rgba(46, 143, 232, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  const visited = state.sector.sites.filter((s) => s.landed);
  if (visited.length > 1) {
    ctx.moveTo(visited[0].x, visited[0].y);
    for (const s of visited.slice(1)) ctx.lineTo(s.x, s.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Drift trail, curved by the wind.
  if (state.trail.length > 1) {
    ctx.strokeStyle = 'rgba(217, 242, 251, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.trail[0].x, state.trail[0].y);
    for (const p of state.trail) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  // Sites.
  for (const site of state.sector.sites) {
    const selected = state.selected === site.id;
    // Glow ring for the selected site and the Cradle.
    if (selected || site.type === 'cradle') {
      ctx.strokeStyle = site.type === 'cradle' ? PALETTE.gold : PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(site.x, site.y, site.radius + 10 + Math.sin(state.time * 2) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    if (site.scanned) {
      drawSprite(ctx, SITE_TYPES[site.type].sprite, site.x, site.y, site.radius * 2.1, 0);
    } else {
      // Unscanned: a painted world veiled in shadow and nebula mist.
      drawVeiled(ctx, site, site.x, site.y, site.radius);
    }
    // Name label under every site.
    text(ctx, site.name, site.x, site.y + site.radius + 14, SANS(10), site.scanned ? PALETTE.cream : PALETTE.road, 'center');
    if (site.landed) {
      ctx.fillStyle = PALETTE.green;
      ctx.beginPath(); ctx.arc(site.x + site.radius - 4, site.y - site.radius + 4, 6, 0, Math.PI * 2); ctx.fill();
      text(ctx, '✓', site.x + site.radius - 4, site.y - site.radius + 8, SANS(9), '#041A38', 'center');
    }
    reg(state, 'site', site.x - site.radius - 8, site.y - site.radius - 8, (site.radius + 8) * 2, (site.radius + 8) * 2, { siteId: site.id });
  }

  // Scan rings that answer.
  for (const ring of state.scanRings) {
    ctx.strokeStyle = `rgba(18, 181, 229, ${ring.a})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.stroke();
  }
  // Staged frames keep one answered scan ring glowing on the selected site.
  if (state.shotRing) {
    const pulse = 8 + Math.sin(state.time * 2.5) * 4;
    ctx.strokeStyle = 'rgba(18, 181, 229, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(state.shotRing.x, state.shotRing.y, state.shotRing.r + 26 + pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(217, 242, 251, 0.5)';
    ctx.beginPath(); ctx.arc(state.shotRing.x, state.shotRing.y, state.shotRing.r + 14 + pulse, 0, Math.PI * 2); ctx.stroke();
  }
  // Discovery particles.
  for (const p of state.particles) {
    for (let i = 0; i < p.n; i += 1) {
      const a = (i / p.n) * Math.PI * 2;
      const d = 14 + p.t * 46;
      ctx.globalAlpha = Math.max(0, 1 - p.t);
      ctx.fillStyle = i % 3 === 0 ? PALETTE.gold : PALETTE.pale;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // The Kestrel, with its thrust plume.
  const ship = state.ship;
  if (state.plume > 0) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    const fl = 26 + Math.sin(state.time * 31) * 8;
    const grad = ctx.createLinearGradient(-34, 0, -34 - fl, 0);
    grad.addColorStop(0, 'rgba(255, 243, 214, 0.95)');
    grad.addColorStop(0.4, 'rgba(249, 122, 30, 0.85)');
    grad.addColorStop(1, 'rgba(249, 122, 30, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-30, -9); ctx.lineTo(-34 - fl, 0); ctx.lineTo(-30, 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawSprite(ctx, 'kestrel', ship.x, ship.y, 110, ship.angle);

  // Wind direction arrow inside the chart.
  const wa = state.sector.wind.angle;
  ctx.save();
  ctx.translate(CHART.x + 34, CHART.y + CHART.h - 30);
  ctx.rotate(wa);
  ctx.strokeStyle = 'rgba(245, 198, 29, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(16, 0); ctx.moveTo(8, -8); ctx.lineTo(17, 0); ctx.lineTo(8, 8); ctx.stroke();
  ctx.restore();
  text(ctx, 'WIND', CHART.x + 34, CHART.y + CHART.h - 44, SANS(9), PALETTE.gold, 'center');

  // Minimap: the whole sector's progress, bottom-right of the chart.
  const mm = { x: CHART.x + CHART.w - 132, y: CHART.y + CHART.h - 96, w: 124, h: 88 };
  ctx.fillStyle = 'rgba(4, 26, 56, 0.85)';
  ctx.fillRect(mm.x, mm.y, mm.w, mm.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(mm.x + 0.5, mm.y + 0.5, mm.w - 1, mm.h - 1);
  text(ctx, 'SECTOR', mm.x + 6, mm.y + 13, SANS(9), PALETTE.road);
  for (const site of state.sector.sites) {
    const mx = mm.x + 8 + ((site.x - CHART.x) / CHART.w) * (mm.w - 16);
    const my = mm.y + 18 + ((site.y - CHART.y) / CHART.h) * (mm.h - 26);
    ctx.fillStyle = site.landed ? PALETTE.green : site.scanned ? PALETTE.cyan : site.type === 'cradle' ? PALETTE.gold : PALETTE.road;
    ctx.beginPath(); ctx.arc(mx, my, site.type === 'cradle' ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
  }
  const sx = mm.x + 8 + ((ship.x - CHART.x) / CHART.w) * (mm.w - 16);
  const sy = mm.y + 18 + ((ship.y - CHART.y) / CHART.h) * (mm.h - 26);
  ctx.fillStyle = PALETTE.hero;
  ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Callout cards on the 3 nearest sites — staggered so they never overlap.
  const near = state.sector.sites
    .filter((s) => s.id !== state.selected)
    .map((s) => ({ s, d: Math.hypot(s.x - ship.x, s.y - ship.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);
  const placed = [];
  for (const { s } of near) {
    const cw = 168;
    let cx = Math.min(Math.max(s.x - cw / 2, CHART.x + 4), CHART.x + CHART.w - cw - 4);
    let cy = s.y - s.radius - 58;
    if (cy < CHART.y + 4) cy = s.y + s.radius + 8;
    const overlaps = () => placed.some((r) => cx < r.x + r.w && cx + cw > r.x && cy < r.y + r.h && cy + 50 > r.y);
    if (overlaps()) cy = s.y + s.radius + 8;
    if (overlaps()) cy = Math.min(s.y - s.radius - 58 + 56, CHART.y + CHART.h - 54);
    placed.push({ x: cx, y: cy, w: cw, h: 50 });
    ctx.fillStyle = 'rgba(1, 85, 144, 0.92)';
    ctx.fillRect(cx, cy, cw, 50);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, 49);
    ctx.font = SANS(10);
    let title = `${s.name} — ${s.label}`;
    while (ctx.measureText(title).width > cw - 16 && title.length > 4) title = title.slice(0, -4) + '…';
    text(ctx, title, cx + 8, cy + 15, SANS(10), PALETTE.cream);
    const val = s.scanned ? `VALUE ${s.value} · ${s.hazard ? `HAZARD ${s.hazard}` : 'SAFE'}` : 'UNSCANNED — SCAN TO REVEAL';
    text(ctx, val, cx + 8, cy + 30, SANS(9), s.scanned ? PALETTE.pale : PALETTE.road);
    text(ctx, `DOCK ${jumpCost(ship, s)} FUEL`, cx + 8, cy + 44, SANS(9), PALETTE.gold);
  }
}

// ---- left panel: category action cards -------------------------------------
function drawLeftPanel(ctx, state) {
  panel(ctx, LEFT.x, LEFT.y, LEFT.w, LEFT.h);
  let y = LEFT.y + 10;
  text(ctx, 'NAVIGATE', LEFT.x + 12, y + 12, SANS(12), PALETTE.gold);
  y += 30;
  // Nearest sites as action cards.
  const ship = state.ship;
  const near = state.sector.sites
    .map((s) => ({ s, d: Math.hypot(s.x - ship.x, s.y - ship.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  for (const { s, d } of near) {
    const h = 52;
    const sel = state.selected === s.id;
    ctx.fillStyle = sel ? 'rgba(46, 143, 232, 0.4)' : 'rgba(1, 85, 144, 0.55)';
    ctx.fillRect(LEFT.x + 8, y, LEFT.w - 16, h);
    ctx.strokeStyle = sel ? PALETTE.gold : 'rgba(46,143,232,0.6)';
    ctx.strokeRect(LEFT.x + 8.5, y + 0.5, LEFT.w - 17, h - 1);
    text(ctx, `${s.scanned ? '●' : '?'} ${s.name}`, LEFT.x + 18, y + 19, SANS(12), PALETTE.cream);
    text(ctx, `${s.label} · ${Math.round(d)} KM`, LEFT.x + 18, y + 35, SANS(10), PALETTE.road);
    text(ctx, `JUMP ${jumpCost(ship, s)} F`, LEFT.x + LEFT.w - 18, y + 35, SANS(10), PALETTE.gold, 'right');
    reg(state, 'site', LEFT.x + 8, y, LEFT.w - 16, h, { siteId: s.id });
    y += h + 6;
  }
  y += 6;
  text(ctx, 'SURVEY', LEFT.x + 12, y + 12, SANS(12), PALETTE.gold);
  y += 30;
  const sel = state.sector.sites.find((s) => s.id === state.selected);
  const card = sel ? siteCard(state, sel) : null;
  // Big action card: HOLD W TO BURN — the instruction the frame teaches.
  ctx.fillStyle = 'rgba(1, 85, 144, 0.55)';
  ctx.fillRect(LEFT.x + 8, y, LEFT.w - 16, 74);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(LEFT.x + 8.5, y + 0.5, LEFT.w - 17, 73);
  text(ctx, 'HOLD W TO BURN — 3 FUEL / SEC', LEFT.x + 18, y + 20, SANS(11), PALETTE.cream);
  text(ctx, 'DRIFT IS FREE · WIND BENDS YOU', LEFT.x + 18, y + 37, SANS(10), PALETTE.road);
  text(ctx, 'CLICK A SITE, THEN SCAN OR JUMP', LEFT.x + 18, y + 54, SANS(10), PALETTE.road);
  y += 82;
  button(ctx, state, 'scan', LEFT.x + 8, y, (LEFT.w - 24) / 2, 34, state.freeScans ? `SCAN — FREE x${state.freeScans}` : 'SCAN — 2 FUEL', { enabled: !!card && !card.scanned, small: true });
  button(ctx, state, 'jump', LEFT.x + 16 + (LEFT.w - 24) / 2, y, (LEFT.w - 24) / 2, 34, card ? `JUMP — ${card.jumpFuel} FUEL` : 'JUMP', { enabled: !!card, small: true });
  y += 44;
  button(ctx, state, 'dock', LEFT.x + 8, y, LEFT.w - 16, 34, card && card.docked ? `DOCK AT ${card.name}` : 'DOCK — FLY INTO RANGE', { enabled: !!card && card.docked, small: true });
  y += 52;
  text(ctx, 'UPGRADES — SEE SHOP BELOW', LEFT.x + 12, y + 4, SANS(11), PALETTE.gold);
  y += 22;
  for (const up of UPGRADES) {
    const owned = !!state.upgrades[up.id];
    const locked = up.id !== 'tank' && !state.shopUnlocked;
    text(ctx, `${owned ? '✓' : locked ? '🔒' : '○'} ${up.name} — ${up.desc}`, LEFT.x + 14, y, SANS(10), owned ? PALETTE.green : locked ? '#5A7A99' : PALETTE.pale);
    text(ctx, `${up.cost} SCI`, LEFT.x + LEFT.w - 14, y, SANS(10), PALETTE.gold, 'right');
    y += 18;
  }
  // Message line, one line only — the panel has no room for a second.
  if (state.message) {
    ctx.font = SANS(10, false);
    let msg = state.message;
    while (ctx.measureText(msg).width > LEFT.w - 24 && msg.length > 4) msg = msg.slice(0, -4) + '…';
    text(ctx, msg, LEFT.x + 12, y + 16, SANS(10, false), PALETTE.cream);
  }
}

// ---- right panel: selected site, discovery log, crew ------------------------
function drawRightPanel(ctx, state) {
  panel(ctx, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h);
  let y = RIGHT.y + 10;
  text(ctx, 'SELECTED SITE', RIGHT.x + 12, y + 12, SANS(12), PALETTE.gold);
  y += 30;
  const sel = state.sector.sites.find((s) => s.id === state.selected);
  if (sel) {
    const card = siteCard(state, sel);
    ctx.fillStyle = 'rgba(1, 85, 144, 0.55)';
    ctx.fillRect(RIGHT.x + 8, y, RIGHT.w - 16, 208);
    ctx.strokeStyle = PALETTE.gold;
    ctx.strokeRect(RIGHT.x + 8.5, y + 0.5, RIGHT.w - 17, 207);
    if (sel.scanned) drawSprite(ctx, SITE_TYPES[sel.type].sprite, RIGHT.x + 62, y + 46, 92, 0);
    else drawVeiled(ctx, sel, RIGHT.x + 62, y + 46, 34);
    text(ctx, sel.name, RIGHT.x + 118, y + 30, FONT(17), PALETTE.cream);
    text(ctx, sel.label, RIGHT.x + 118, y + 50, SANS(10), PALETTE.road);
    text(ctx, sel.scanned ? `VALUE ${sel.value} SCIENCE` : 'VALUE UNKNOWN', RIGHT.x + 118, y + 68, SANS(10), PALETTE.gold);
    text(ctx, sel.hazard ? `HAZARD LEVEL ${sel.hazard}` : 'NO HAZARD', RIGHT.x + 118, y + 84, SANS(10), sel.hazard ? PALETTE.red : PALETTE.green);
    wrapText(ctx, card.text, RIGHT.x + 18, y + 118, RIGHT.w - 36, 15, SANS(11, false), PALETTE.pale);
    text(ctx, `DISTANCE ${card.distance} KM · WIND DRIFT ${Math.round(ECON.windBase * state.windFactor)}`, RIGHT.x + 18, y + 168, SANS(10), PALETTE.road);
    text(ctx, `SCAN ${ECON.scanCost} FUEL · JUMP ${card.jumpFuel} FUEL · DOCK IN RANGE`, RIGHT.x + 18, y + 186, SANS(10), PALETTE.gold);
    y += 218;
  } else {
    text(ctx, 'No site selected.', RIGHT.x + 14, y + 20, SANS(11, false), PALETTE.road);
    text(ctx, 'Click a site on the chart', RIGHT.x + 14, y + 38, SANS(11, false), PALETTE.road);
    text(ctx, 'or in the NAVIGATE list.', RIGHT.x + 14, y + 54, SANS(11, false), PALETTE.road);
    y += 66;
  }
  text(ctx, 'DISCOVERY LOG', RIGHT.x + 12, y + 12, SANS(12), PALETTE.gold);
  y += 30;
  if (state.discoveries.length === 0) {
    text(ctx, 'Nothing logged yet. Scan, land,', RIGHT.x + 14, y + 16, SANS(11, false), PALETTE.road);
    text(ctx, 'and the sector will answer.', RIGHT.x + 14, y + 32, SANS(11, false), PALETTE.road);
    y += 48;
  } else {
    for (const d of state.discoveries.slice(-4)) {
      text(ctx, `★ ${d.name}`, RIGHT.x + 14, y + 14, SANS(11), PALETTE.gold);
      text(ctx, `at ${d.site} · day ${d.day}`, RIGHT.x + 14, y + 29, SANS(10), PALETTE.road);
      y += 36;
    }
  }
  y += 8;
  text(ctx, 'CREW & CARGO', RIGHT.x + 12, y + 12, SANS(12), PALETTE.gold);
  y += 30;
  for (const c of CREW) {
    text(ctx, `${c.role} — ${c.name}`, RIGHT.x + 14, y + 12, SANS(11), PALETTE.cream);
    text(ctx, c.status, RIGHT.x + RIGHT.w - 14, y + 12, SANS(10), PALETTE.green, 'right');
    y += 20;
  }
  text(ctx, `CARGO: ${state.discoveries.length} discoveries · ${state.log.length} log entries`, RIGHT.x + 14, y + 14, SANS(10), PALETTE.road);
}

// ---- bottom shop bar --------------------------------------------------------
function drawShop(ctx, state) {
  ctx.fillStyle = 'rgba(4, 26, 56, 0.95)';
  ctx.fillRect(0, SHOP.y, VIEW.width, SHOP.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath(); ctx.moveTo(0, SHOP.y + 0.5); ctx.lineTo(VIEW.width, SHOP.y + 0.5); ctx.stroke();
  text(ctx, 'UPGRADES', 14, SHOP.y + 22, SANS(12), PALETTE.gold);
  let x = 110;
  UPGRADES.forEach((up, i) => {
    const owned = !!state.upgrades[up.id];
    const locked = up.id !== 'tank' && !state.shopUnlocked;
    const w = 200;
    ctx.fillStyle = owned ? 'rgba(126, 217, 87, 0.18)' : 'rgba(1, 85, 144, 0.55)';
    ctx.fillRect(x, SHOP.y + 10, w, 64);
    ctx.strokeStyle = owned ? PALETTE.green : locked ? '#5A7A99' : PALETTE.panelEdge;
    ctx.strokeRect(x + 0.5, SHOP.y + 10.5, w - 1, 63);
    text(ctx, `${i + 1} · ${up.name}`, x + 10, SHOP.y + 30, SANS(12), owned ? PALETTE.green : locked ? '#5A7A99' : PALETTE.cream);
    text(ctx, up.desc, x + 10, SHOP.y + 48, SANS(10), PALETTE.road);
    text(ctx, owned ? 'OWNED' : locked ? 'FIND A RELIC' : `${up.cost} SCIENCE`, x + w - 10, SHOP.y + 66, SANS(11), owned ? PALETTE.green : PALETTE.gold, 'right');
    if (!owned && !locked) reg(state, 'upgrade', x, SHOP.y + 10, w, 64, { upgradeId: up.id });
    x += w + 8;
  });
  // Ledger, readable at a glance.
  const lx = 968;
  const lines = ledgerLines(state);
  lines.forEach((line, i) => {
    text(ctx, line, lx, SHOP.y + 24 + i * 15, SANS(11), i === 0 && state.fuel < 20 ? PALETTE.red : PALETTE.cream);
  });
}

// ---- decision card ----------------------------------------------------------
function drawDecision(ctx, state) {
  if (!state.decision) return;
  ctx.fillStyle = 'rgba(4, 26, 56, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620, h = 330;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2 - 20;
  panel(ctx, x, y, w, h, PALETTE.gold);
  text(ctx, state.decision.title, x + 24, y + 40, FONT(22), PALETTE.gold);
  wrapText(ctx, state.decision.text, x + 24, y + 72, w - 48, 20, SANS(13, false), PALETTE.pale);
  state.decision.options.forEach((opt, i) => {
    const oy = y + 168 + i * 68;
    ctx.fillStyle = 'rgba(1, 85, 144, 0.7)';
    ctx.fillRect(x + 24, oy, w - 48, 56);
    ctx.strokeStyle = PALETTE.gold;
    ctx.strokeRect(x + 24.5, oy + 0.5, w - 49, 55);
    text(ctx, `${opt.n}`, x + 44, oy + 36, FONT(22), PALETTE.gold);
    text(ctx, opt.label, x + 76, oy + 26, SANS(14), PALETTE.cream);
    text(ctx, opt.detail, x + 76, oy + 46, SANS(12), PALETTE.gold);
    reg(state, 'decision', x + 24, oy, w - 48, 56, { choice: opt.n });
  });
}

// ---- full game frame --------------------------------------------------------
export function drawGame(ctx, state) {
  drawNebula(ctx, state);
  drawChart(ctx, state);
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state);
  drawShop(ctx, state);
  drawDecision(ctx, state);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(245, 198, 29, ${state.flash * 0.25})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
