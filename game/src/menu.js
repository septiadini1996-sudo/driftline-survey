// DRIFTLINE — menu.js
// The main menu (never skipped) and the end-of-survey screen: the commercial shell
// around the game — title, records, how to fly, and the full survey ledger.
import { VIEW, PALETTE, ECON, BANNER } from './config.js';
import { drawSprite, sprite } from './sprites.js';
import { discoveryCount } from './discoveries.js';
import { finalScore, endTitle, endText, ledgerLines } from './economy.js';
import { reg } from './render.js';

const FONT = (px, bold = true) => `${bold ? '700 ' : ''}${px}px Georgia, 'Times New Roman', serif`;
const SANS = (px, bold = true) => `${bold ? '700 ' : ''}${px}px Verdana, Geneva, sans-serif`;

export function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem('driftline-records') || '[]');
  } catch { return []; }
}

export function saveRecord(state) {
  try {
    const recs = loadRecords();
    recs.push({
      score: finalScore(state),
      discoveries: discoveryCount(state),
      science: state.science,
      day: state.day,
      kind: state.over.kind,
      seed: state.seed,
      when: new Date().toISOString().slice(0, 10),
    });
    recs.sort((a, b) => b.score - a.score);
    localStorage.setItem('driftline-records', JSON.stringify(recs.slice(0, 5)));
  } catch { /* records are a nicety, never a crash */ }
}

function menuButton(ctx, state, id, x, y, w, h, label, sub = '') {
  const hot = state.hover && state.hover.x >= x && state.hover.x <= x + w && state.hover.y >= y && state.hover.y <= y + h;
  // Painted panel: a darkened cut of the nebula backdrop inside the button,
  // so the brush texture shows through, trimmed with a double gold edge.
  const neb = sprite('nebula');
  if (neb) ctx.drawImage(neb, x, y, w, h, x, y, w, h);
  else { ctx.fillStyle = PALETTE.ink; ctx.fillRect(x, y, w, h); }
  ctx.fillStyle = hot ? 'rgba(6, 37, 78, 0.40)' : 'rgba(4, 26, 56, 0.62)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(245, 198, 29, 0.35)';
  ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;
  ctx.font = SANS(15);
  ctx.fillStyle = PALETTE.cream;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + (sub ? 26 : h / 2 + 5));
  if (sub) {
    ctx.font = SANS(10, false);
    ctx.fillStyle = 'rgba(217, 242, 251, 0.88)';
    ctx.fillText(sub, x + w / 2, y + 44);
  }
  ctx.restore();
  reg(state, id, x, y, w, h);
}

export function drawTitle(ctx, state) {
  const neb = sprite('nebula');
  if (neb) ctx.drawImage(neb, 0, 0, VIEW.width, VIEW.height);
  else { ctx.fillStyle = PALETTE.deep; ctx.fillRect(0, 0, VIEW.width, VIEW.height); }
  const vg = ctx.createRadialGradient(640, 400, 200, 640, 400, 760);
  vg.addColorStop(0, 'rgba(4,26,56,0)');
  vg.addColorStop(1, 'rgba(4,26,56,0.6)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // The Kestrel, large, above the title.
  drawSprite(ctx, 'kestrel', 640, 150, 420, -0.06);
  ctx.textAlign = 'center';
  ctx.font = FONT(84);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('DRIFTLINE', 640, 320);
  ctx.font = SANS(16, false);
  ctx.fillStyle = PALETTE.pale;
  ctx.fillText('A PAINTED STAR-CHART SURVEY  ·  SURVEY SHIP KESTREL  ·  SECTOR 7G', 640, 352);
  ctx.font = FONT(18);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(BANNER.headline, 640, 392);

  const bx = 440, bw = 400;
  let by = 424;
  menuButton(ctx, state, 'new', bx, by, bw, 52, 'NEW SURVEY', 'Chart a fresh sector — seed ' + state.seed);
  by += 62;
  menuButton(ctx, state, 'continue', bx, by, bw, 52, 'CONTINUE', state.saved ? 'Resume the survey in progress' : 'No survey in progress yet');
  by += 62;
  menuButton(ctx, state, 'howto', bx, by, bw, 52, 'HOW TO FLY', 'Thrust, drift, scan, dock — the whole survey in one page');
  by += 62;
  menuButton(ctx, state, 'records', bx, by, bw, 52, 'SECTOR RECORDS', 'Best survey ledgers');
  by += 62;
  menuButton(ctx, state, 'seed', bx, by, bw, 52, 'NEW SECTOR SEED', 'Current seed ' + state.seed);
  menuButton(ctx, state, 'sound', 1180, 16, 48, 32, state.sound ? 'SND' : 'MUTE');

  // Best ledger on the title screen.
  const recs = loadRecords();
  if (recs.length > 0) {
    ctx.textAlign = 'left';
    ctx.font = SANS(12);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('BEST SURVEY', 60, 700);
    recs.slice(0, 3).forEach((r, i) => {
      ctx.font = SANS(12, false);
      ctx.fillStyle = PALETTE.pale;
      ctx.fillText(`${i + 1}. ${r.score} PTS — ${r.discoveries} discoveries · day ${r.day} · ${r.kind.toUpperCase()}`, 60, 722 + i * 20);
    });
  }
  ctx.textAlign = 'left';
  ctx.font = SANS(11, false);
  ctx.fillStyle = PALETTE.road;
  ctx.fillText('WASD / ARROWS thrust · CLICK a site to select · SCAN reveals · JUMP spends fuel · DOCK to land', 60, 772);
  if (state.howto) drawHowTo(ctx, state);
  if (state.showRecords) drawRecords(ctx, state);
}

function drawHowTo(ctx, state) {
  ctx.fillStyle = 'rgba(4, 26, 56, 0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 680, h = 520, x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textAlign = 'left';
  ctx.font = FONT(26);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('HOW TO FLY', x + 28, y + 48);
  const lines = [
    ['THRUST', 'WASD or arrow keys. Burning costs 3 FUEL per second.'],
    ['DRIFT', 'Release the keys and drift free — but the SOLAR WIND bends you.'],
    ['SCAN', 'Click a site in scanner range, then SCAN (2 FUEL) to reveal it.'],
    ['JUMP', 'Jump to a selected site. Fuel cost grows with distance. Each jump is 1 DAY.'],
    ['DOCK', 'Fly close, then DOCK to land and take what the site holds.'],
    ['DISCOVER', 'Log 5 discoveries, then reach THE CRADLE at the far edge before DAY 30.'],
    ['UPGRADES', 'Spend SCIENCE in the shop. Find a RELIC STATION to unlock it.'],
    ['LOSE', 'Fuel 0 between sites and the Kestrel is ADRIFT. The survey freezes.'],
  ];
  let cy = y + 92;
  for (const [head, body] of lines) {
    ctx.font = SANS(13);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(head, x + 28, cy);
    ctx.font = SANS(13, false);
    ctx.fillStyle = PALETTE.pale;
    ctx.fillText(body, x + 150, cy);
    cy += 34;
  }
  ctx.font = SANS(12, false);
  ctx.fillStyle = PALETTE.road;
  ctx.fillText('Score = SCIENCE + leftover FUEL × 2 + discoveries × 50.', x + 28, y + h - 70);
  menuButton(ctx, state, 'close-howto', x + w - 140, y + h - 56, 112, 36, 'CLOSE');
}

function drawRecords(ctx, state) {
  ctx.fillStyle = 'rgba(4, 26, 56, 0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620, h = 380, x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textAlign = 'left';
  ctx.font = FONT(26);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('SECTOR RECORDS', x + 28, y + 48);
  const recs = loadRecords();
  if (recs.length === 0) {
    ctx.font = SANS(14, false);
    ctx.fillStyle = PALETTE.road;
    ctx.fillText('No surveys flown yet. The chart is waiting.', x + 28, y + 100);
  } else {
    let cy = y + 96;
    recs.forEach((r, i) => {
      ctx.font = SANS(14);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillText(`${i + 1}. ${r.score} PTS`, x + 28, cy);
      ctx.font = SANS(12, false);
      ctx.fillStyle = PALETTE.road;
      ctx.fillText(`${r.discoveries} discoveries · ${r.science} science · day ${r.day} · ${r.kind.toUpperCase()} · ${r.when}`, x + 180, cy);
      cy += 30;
    });
  }
  menuButton(ctx, state, 'close-records', x + w - 140, y + h - 56, 112, 36, 'CLOSE');
}

export function drawEnd(ctx, state) {
  const neb = sprite('nebula');
  if (neb) ctx.drawImage(neb, 0, 0, VIEW.width, VIEW.height);
  else { ctx.fillStyle = PALETTE.deep; ctx.fillRect(0, 0, VIEW.width, VIEW.height); }
  ctx.fillStyle = 'rgba(4, 26, 56, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 720, h = 540, x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = state.over.kind === 'win' ? PALETTE.gold : PALETTE.red;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.textAlign = 'center';
  ctx.font = FONT(44);
  ctx.fillStyle = state.over.kind === 'win' ? PALETTE.gold : PALETTE.red;
  ctx.fillText(endTitle(state.over.kind), 640, y + 76);
  ctx.font = SANS(14, false);
  ctx.fillStyle = PALETTE.pale;
  const words = endText(state.over.kind, state).split(' ');
  let line = '';
  let cy = y + 116;
  ctx.textAlign = 'left';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 80 && line) { ctx.fillText(line, x + 40, cy); line = word; cy += 22; } else line = test;
  }
  if (line) ctx.fillText(line, x + 40, cy);
  cy += 44;
  ctx.textAlign = 'left';
  ctx.font = FONT(18);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('SURVEY LEDGER', x + 40, cy);
  cy += 30;
  for (const l of ledgerLines(state)) {
    ctx.font = SANS(14);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(l, x + 40, cy);
    cy += 24;
  }
  cy += 8;
  ctx.font = FONT(22);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`FINAL SCORE — ${finalScore(state)}`, x + 40, cy);
  cy += 36;
  ctx.font = SANS(13, false);
  ctx.fillStyle = PALETTE.pale;
  if (state.discoveries.length > 0) {
    ctx.fillText('DISCOVERIES LOGGED:', x + 40, cy);
    cy += 22;
    for (const d of state.discoveries) {
      ctx.fillText(`★ ${d.name} — ${d.site}`, x + 40, cy);
      cy += 20;
    }
  } else {
    ctx.fillText('No discoveries logged. The sector keeps its secrets.', x + 40, cy);
  }
  menuButton(ctx, state, 'again', x + 40, y + h - 66, 200, 44, 'FLY AGAIN');
  menuButton(ctx, state, 'menu', x + w - 240, y + h - 66, 200, 44, 'MAIN MENU');
}
