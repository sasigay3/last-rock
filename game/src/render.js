// Drawing the rink: pebbled ice, painted house, granite stones with team
// handles, sweepers and their brush trail, the scoreboard, and every screen
// around the match. One canvas, logical 1280x720, scaled to fit the window.

import { FIELD, SHEET, RINGS, TEAMS, weightForStopX } from './config.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
let iceCanvas = null;

// ---- the ice, painted once -------------------------------------------------

function paintIce() {
  const c = document.createElement('canvas');
  c.width = FIELD.width;
  c.height = FIELD.height;
  const g = c.getContext('2d');

  // Arena darkness around the sheet.
  const arena = g.createRadialGradient(640, 340, 200, 640, 360, 900);
  arena.addColorStop(0, '#1b2635');
  arena.addColorStop(1, '#0a0f16');
  g.fillStyle = arena;
  g.fillRect(0, 0, FIELD.width, FIELD.height);

  // Boards with painted banners, top and bottom.
  drawBoards(g, 104, true);
  drawBoards(g, 584, false);

  // The sheet itself.
  const ice = g.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  ice.addColorStop(0, '#dfeaf2');
  ice.addColorStop(0.5, '#f4f9fc');
  ice.addColorStop(1, '#d8e6f0');
  g.fillStyle = ice;
  g.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // Pebble: thousands of frozen droplets catching the light.
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,180,205,0.35)';
    g.beginPath();
    g.arc(x, y, 0.8 + rnd() * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  // Skate scratches and old slide paths.
  g.strokeStyle = 'rgba(160,190,215,0.25)';
  g.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    g.beginPath();
    g.moveTo(SHEET.left + rnd() * 300, y);
    g.bezierCurveTo(500, y + (rnd() - 0.5) * 30, 850, y + (rnd() - 0.5) * 30, SHEET.right - rnd() * 160, y + (rnd() - 0.5) * 18);
    g.stroke();
  }
  // Club name frozen under the ice, centre sheet.
  g.save();
  g.translate(470, SHEET.centreY + 64);
  g.font = `800 30px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(46,111,183,0.16)';
  g.fillText('LAST ROCK CURLING CLUB', 0, 0);
  g.restore();

  // The near house at the delivery end, faded under the ice — a real sheet
  // has a house at both ends; this end is only where stones are thrown from.
  g.save();
  g.globalAlpha = 0.32;
  for (const ring of RINGS) {
    g.beginPath();
    g.arc(216, SHEET.centreY, SHEET.houseR * ring.frac, 0, Math.PI * 2);
    g.fillStyle = ring.colour;
    g.fill();
  }
  g.restore();

  // House rings, outside in.
  for (const ring of RINGS) {
    g.beginPath();
    g.arc(SHEET.teeX, SHEET.centreY, SHEET.houseR * ring.frac, 0, Math.PI * 2);
    g.fillStyle = ring.colour;
    g.fill();
    g.strokeStyle = 'rgba(20,40,60,0.35)';
    g.lineWidth = 1.5;
    g.stroke();
  }
  // Button cross.
  g.strokeStyle = 'rgba(20,40,60,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(SHEET.teeX - 9, SHEET.centreY); g.lineTo(SHEET.teeX + 9, SHEET.centreY);
  g.moveTo(SHEET.teeX, SHEET.centreY - 9); g.lineTo(SHEET.teeX, SHEET.centreY + 9);
  g.stroke();

  // Lines: centre, tee, hog (red), back, sides.
  line(g, SHEET.left, SHEET.centreY, SHEET.right, SHEET.centreY, 'rgba(90,130,170,0.55)', 2);
  line(g, SHEET.teeX, SHEET.top, SHEET.teeX, SHEET.bottom, 'rgba(90,130,170,0.55)', 2);
  line(g, SHEET.hogX, SHEET.top, SHEET.hogX, SHEET.bottom, '#c73e3a', 5);
  line(g, SHEET.backX, SHEET.top, SHEET.backX, SHEET.bottom, 'rgba(60,90,120,0.8)', 3);
  line(g, SHEET.left, SHEET.top, SHEET.right, SHEET.top, '#33506e', 3);
  line(g, SHEET.left, SHEET.bottom, SHEET.right, SHEET.bottom, '#33506e', 3);
  g.font = `700 13px ${FONT}`;
  g.fillStyle = 'rgba(160,40,36,0.85)';
  g.textAlign = 'center';
  g.save();
  g.translate(SHEET.hogX - 12, SHEET.centreY);
  g.rotate(-Math.PI / 2);
  g.fillText('HOG LINE', 0, 0);
  g.restore();

  // The hack: two footholds at the delivery end.
  g.fillStyle = '#33506e';
  roundRect(g, SHEET.hackX - 26, SHEET.centreY - 34, 34, 16, 4); g.fill();
  roundRect(g, SHEET.hackX - 26, SHEET.centreY + 18, 34, 16, 4); g.fill();
  g.fillStyle = 'rgba(51,80,110,0.75)';
  g.font = `700 12px ${FONT}`;
  g.fillText('HACK', SHEET.hackX - 9, SHEET.centreY + 56);

  // Sheet edge shading.
  g.strokeStyle = 'rgba(10,20,32,0.55)';
  g.lineWidth = 3;
  g.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  return c;
}

function drawBoards(g, y, top) {
  const banners = [
    ['LAST ROCK', '#2e6fb7'], ['EST. 2026', '#8e2723'], ['SWEEP HARD', '#1f6f5b'],
    ['BUTTON OR BUST', '#7a4fa3'], ['HAMMER TIME', '#a97e14'],
  ];
  const w = (SHEET.right - SHEET.left) / banners.length;
  banners.forEach(([text, colour], i) => {
    const x = SHEET.left + i * w;
    g.fillStyle = colour;
    g.fillRect(x, y, w - 4, 34);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = `800 17px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(text, x + w / 2 - 2, y + 23);
  });
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(SHEET.left, top ? y + 34 : y - 6, SHEET.right - SHEET.left, 6);
}

function line(g, x1, y1, x2, y2, colour, width) {
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---- stones, sweepers, trails ----------------------------------------------

export function drawStone(g, s, opts = {}) {
  const r = SHEET.stoneR * (opts.scale ?? 1);
  const team = TEAMS[s.team];
  // Shadow.
  g.beginPath();
  g.ellipse(s.x + 3, s.y + 5, r * 1.02, r * 0.9, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(25,45,70,0.30)';
  g.fill();
  // Granite body.
  const body = g.createRadialGradient(s.x - r * 0.35, s.y - r * 0.4, r * 0.2, s.x, s.y, r);
  body.addColorStop(0, '#8d97a3');
  body.addColorStop(0.65, '#5d6773');
  body.addColorStop(1, '#3c454f');
  g.beginPath();
  g.arc(s.x, s.y, r, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = 'rgba(15,22,30,0.65)';
  g.lineWidth = 1.4;
  g.stroke();
  // Running band highlight.
  g.beginPath();
  g.arc(s.x, s.y, r * 0.78, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(255,255,255,0.20)';
  g.lineWidth = r * 0.16;
  g.stroke();
  // Handle, turned by the stone's rotation.
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  g.fillStyle = team.dark;
  roundRect(g, -r * 0.62, -r * 0.30, r * 1.24, r * 0.6, r * 0.28);
  g.fill();
  g.fillStyle = team.handle;
  roundRect(g, -r * 0.56, -r * 0.24, r * 1.12, r * 0.48, r * 0.24);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(g, -r * 0.5, -r * 0.2, r * 1.0, r * 0.16, r * 0.08);
  g.fill();
  g.restore();
}

function drawSweeper(g, x, y, team, phase, flip) {
  const scrub = Math.sin(phase) * 5;
  g.save();
  g.translate(x, y);
  g.scale(1.4, 1.4 * flip);
  // Legs in a skating stride.
  g.strokeStyle = '#22303f';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 6); g.lineTo(-11, 17);
  g.moveTo(0, 6); g.lineTo(9, 16);
  g.stroke();
  // Body leaning into the brush.
  g.strokeStyle = TEAMS[team].handle;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-2, 7);
  g.lineTo(7, -9);
  g.stroke();
  // Head with team cap.
  g.beginPath();
  g.arc(10, -14, 6, 0, Math.PI * 2);
  g.fillStyle = '#e8b98d';
  g.fill();
  g.beginPath();
  g.arc(10, -16, 6, Math.PI, Math.PI * 2);
  g.fillStyle = TEAMS[team].dark;
  g.fill();
  // Arms and broom, scrubbing ahead of the stone.
  g.strokeStyle = '#22303f';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(6, -6);
  g.lineTo(20 + scrub, 12);
  g.stroke();
  g.strokeStyle = '#7a5a34';
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(14 + scrub, -2);
  g.lineTo(26 + scrub, 20);
  g.stroke();
  g.fillStyle = '#2e6fb7';
  roundRect(g, 18 + scrub, 18, 17, 6, 3);
  g.fill();
  g.restore();
}

// Brush marks left on the ice where the sweepers worked.
function drawBrushTrail(g, trail) {
  for (const mark of trail) {
    g.save();
    g.translate(mark.x, mark.y);
    g.rotate(mark.angle);
    g.fillStyle = `rgba(120,175,220,${0.20 * mark.alpha})`;
    g.beginPath();
    g.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = `rgba(255,255,255,${0.5 * mark.alpha})`;
    g.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(-16, i * 3.4);
      g.lineTo(16, i * 3.4 + (i % 2 ? 2 : -2));
      g.stroke();
    }
    g.restore();
  }
}

// ---- HUD --------------------------------------------------------------------

function drawScoreboard(g, state) {
  const { scores, endIndex, endsTotal, hammer, stonesLeft, turnTeam } = state;
  g.fillStyle = 'rgba(10,17,26,0.92)';
  g.fillRect(0, 0, FIELD.width, 96);
  g.fillStyle = '#2e6fb7';
  g.fillRect(0, 96, FIELD.width, 3);

  for (const team of TEAMS) {
    const left = team.id === 0;
    const x = left ? 34 : FIELD.width - 34;
    g.textAlign = left ? 'left' : 'right';
    g.font = `800 21px ${FONT}`;
    g.fillStyle = team.light;
    const label = team.id === 0 && state.mode === 'ai' ? 'RED · YOU' :
      team.id === 1 && state.mode === 'ai' ? `YELLOW · ${state.difficultyLabel}` : team.name;
    g.fillText(label, x, 32);
    g.font = `900 40px ${FONT}`;
    g.fillStyle = '#f4f9fc';
    g.fillText(String(scores[team.id].reduce((a, b) => a + b, 0)), x, 72);
    // Hammer badge: last stone of the end.
    if (hammer === team.id) {
      const hx = left ? 196 : FIELD.width - 196;
      g.save();
      g.translate(hx, 58);
      g.fillStyle = '#e8b93c';
      roundRect(g, -52, -17, 104, 34, 17);
      g.fill();
      g.fillStyle = '#3a2c05';
      g.font = `900 16px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('⚒ HAMMER', 0, 6);
      g.restore();
    }
    // Stones still to throw, as handle-coloured pips.
    const pipY = 90;
    for (let i = 0; i < stonesLeft[team.id]; i++) {
      const px = left ? 40 + i * 19 : FIELD.width - 40 - i * 19;
      g.beginPath();
      g.arc(px, pipY - 4, 6, 0, Math.PI * 2);
      g.fillStyle = team.handle;
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 1;
      g.stroke();
    }
    if (turnTeam === team.id && (state.phase === 'aim' || state.phase === 'charge' || state.phase === 'aiAim')) {
      g.font = `800 14px ${FONT}`;
      g.fillStyle = '#9fd0ff';
      g.textAlign = left ? 'left' : 'right';
      g.fillText('● TO THROW', left ? 92 : FIELD.width - 92, 78);
    }
  }

  // Per-end table, centre.
  const cols = Math.max(endsTotal, scores[0].length);
  const cw = Math.min(44, 460 / cols);
  const tableX = 640 - (cols * cw) / 2;
  g.textAlign = 'center';
  g.font = `800 14px ${FONT}`;
  g.fillStyle = '#9fb6c9';
  g.fillText(state.extraEnd ? 'EXTRA END' : `END ${Math.min(endIndex + 1, endsTotal)} OF ${endsTotal}`, 640, 24);
  for (let e = 0; e < cols; e++) {
    const x = tableX + e * cw + cw / 2;
    g.font = `700 13px ${FONT}`;
    g.fillStyle = e === endIndex ? '#ffffff' : '#7e97ab';
    g.fillText(String(e + 1), x, 44);
    for (const team of TEAMS) {
      const v = scores[team.id][e];
      g.font = `800 19px ${FONT}`;
      g.fillStyle = v === undefined ? '#43586c' : v > 0 ? team.light : '#7e97ab';
      g.fillText(v === undefined ? '·' : String(v), x, team.id === 0 ? 68 : 90);
    }
    if (e === endIndex) {
      g.strokeStyle = 'rgba(159,208,255,0.65)';
      g.lineWidth = 1.5;
      roundRect(g, tableX + e * cw + 2, 30, cw - 4, 60, 6);
      g.stroke();
    }
  }
}

function drawWeightMeter(g, state) {
  const { aim } = state;
  const x = 330, y = 648, w = 620, h = 22;
  g.fillStyle = 'rgba(10,17,26,0.92)';
  g.fillRect(0, 618, FIELD.width, FIELD.height - 618);
  g.fillStyle = '#2e6fb7';
  g.fillRect(0, 618, FIELD.width, 3);

  g.textAlign = 'left';
  g.font = `800 15px ${FONT}`;
  g.fillStyle = '#9fb6c9';
  g.fillText('WEIGHT', x, y - 10);

  // Track with named zones: where a straight stone stops.
  const zones = [
    { label: 'GUARD', at: weightForStopX(SHEET.hogX + 105), colour: '#1f6f5b' },
    { label: 'DRAW', at: weightForStopX(SHEET.teeX), colour: '#2e6fb7' },
    { label: 'HIT', at: weightForStopX(SHEET.teeX + 700), colour: '#c73e3a' },
  ];
  const grad = g.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#274b63');
  grad.addColorStop(0.35, '#2e6fb7');
  grad.addColorStop(0.7, '#e8b93c');
  grad.addColorStop(1, '#c73e3a');
  g.fillStyle = grad;
  roundRect(g, x, y, w, h, 8);
  g.fill();
  for (const zone of zones) {
    const zx = x + (zone.at / 100) * w;
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillRect(zx - 1.5, y - 4, 3, h + 8);
    g.font = `800 13px ${FONT}`;
    g.textAlign = 'center';
    g.fillStyle = '#dbe9f4';
    const labelShift = zone.label === 'GUARD' ? -16 : zone.label === 'DRAW' ? 16 : 0;
    g.fillText(zone.label, zx + labelShift, y + h + 19);
  }
  // Fill up to current weight, needle on top.
  const wx = x + (aim.weight / 100) * w;
  g.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(g, x, y, Math.max(0, wx - x), h, 8);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(wx, y - 9);
  g.lineTo(wx - 8, y - 20);
  g.lineTo(wx + 8, y - 20);
  g.closePath();
  g.fill();
  g.font = `900 17px ${FONT}`;
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.fillText(weightName(aim.weight), x + w + 18, y + 17);

  // Spin selector, right of the meter.
  const sx = 1064, sy = 648;
  g.font = `800 13px ${FONT}`;
  g.fillStyle = '#9fb6c9';
  g.textAlign = 'center';
  g.fillText('CURL  A / D', sx + 60, sy - 12);
  for (const [i, spin] of [-1, 0, 1].entries()) {
    const bx = sx + i * 44;
    g.fillStyle = aim.spin === spin ? '#2e6fb7' : '#22303f';
    roundRect(g, bx, sy, 38, 30, 7);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 17px ${FONT}`;
    g.fillText(spin < 0 ? '↺' : spin > 0 ? '↻' : '—', bx + 19, sy + 21);
    state.buttons.push({ id: `spin-${spin}`, x: bx, y: sy, w: 38, h: 30 });
  }
}

export function weightName(weight) {
  const guard = weightForStopX(SHEET.hogX + 105);
  const draw = weightForStopX(SHEET.teeX);
  const hit = weightForStopX(SHEET.teeX + 700);
  if (weight < guard - 4) return 'SHORT';
  if (weight < (guard + draw) / 2) return 'GUARD';
  if (weight < draw + 5) return 'DRAW';
  if (weight < (draw + hit) / 2) return 'FIRM';
  return 'TAKE-OUT';
}

// Magnified house inset, bottom left: read the counting stones up close.
function drawHouseInset(g, state) {
  const cx = 112, cy = 656, r = 46;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = '#eef5fa';
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / (SHEET.houseR * 1.12);
  for (const ring of RINGS) {
    g.beginPath();
    g.arc(cx, cy, SHEET.houseR * ring.frac * scale, 0, Math.PI * 2);
    g.fillStyle = ring.colour;
    g.fill();
  }
  for (const s of state.stones) {
    if (!s.inPlay) continue;
    const ix = cx + (s.x - SHEET.teeX) * scale;
    const iy = cy + (s.y - SHEET.centreY) * scale;
    if (Math.hypot(ix - cx, iy - cy) > r + 8) continue;
    drawStone(g, { ...s, x: ix, y: iy }, { scale: scale * 1.15 });
  }
  g.restore();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.strokeStyle = '#2e6fb7';
  g.lineWidth = 3;
  g.stroke();
  g.font = `800 12px ${FONT}`;
  g.fillStyle = '#9fb6c9';
  g.textAlign = 'center';
  g.fillText('HOUSE', cx, cy + r + 15);
}

// ---- screens ----------------------------------------------------------------

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(10,17,26,0.88)';
  roundRect(g, x, y, w, h, 18);
  g.fill();
  g.strokeStyle = 'rgba(120,180,230,0.45)';
  g.lineWidth = 2;
  g.stroke();
}

function button(g, state, id, x, y, w, h, label, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  g.fillStyle = opts.primary ? (hover ? '#3d84cc' : '#2e6fb7') : hover ? '#2c4258' : '#1d2c3d';
  roundRect(g, x, y, w, h, 10);
  g.fill();
  g.strokeStyle = 'rgba(159,208,255,0.4)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = '#f4f9fc';
  g.font = `800 ${opts.fontSize ?? 18}px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(label, x + w / 2, y + h / 2 + 7);
  state.buttons.push({ id, x, y, w, h });
}

function drawMenu(g, state) {
  g.fillStyle = 'rgba(6,10,16,0.30)';
  g.fillRect(0, 96, FIELD.width, FIELD.height - 96);
  panel(g, 70, 150, 470, 440);
  g.textAlign = 'left';
  g.font = `900 58px ${FONT}`;
  g.fillStyle = '#f4f9fc';
  g.fillText('LAST ROCK', 104, 222);
  g.font = `700 19px ${FONT}`;
  g.fillStyle = '#9fd0ff';
  g.fillText('A curling duel — draw, guard, take out,', 106, 254);
  g.fillText('and mind the hammer.', 106, 280);

  const o = state.options;
  const rows = [
    ['mode', 'OPPONENT', o.mode === 'ai' ? 'AI skip' : '2 players, one mouse'],
    ['ends', 'ENDS', String(o.ends)],
    ['stones', 'STONES / END', String(o.stonesPerEnd)],
    ['difficulty', 'AI LEVEL', o.difficultyLabel],
  ];
  rows.forEach(([id, label, value], i) => {
    const y = 308 + i * 52;
    g.font = `800 15px ${FONT}`;
    g.fillStyle = '#9fb6c9';
    g.textAlign = 'left';
    g.fillText(label, 106, y + 24);
    button(g, state, `opt-${id}`, 300, y, 206, 38, value, { fontSize: 17 });
  });
  button(g, state, 'start', 104, 524, 240, 50, '▶  THROW FIRST STONE', { primary: true, fontSize: 18 });
  button(g, state, 'help', 358, 524, 148, 50, 'HOW TO PLAY', { fontSize: 16 });
}

function drawHelp(g, state) {
  g.fillStyle = 'rgba(6,10,16,0.72)';
  g.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(g, 240, 92, 800, 540);
  g.textAlign = 'left';
  g.font = `900 34px ${FONT}`;
  g.fillStyle = '#f4f9fc';
  g.fillText('HOW TO PLAY', 284, 146);
  const lines = [
    ['AIM', 'Move the mouse — the broom is where you are aiming.'],
    ['CURL', 'A / D set the turn. The stone bends late, so aim wide.'],
    ['WEIGHT', 'Hold mouse or SPACE: the meter sweeps. Release to throw.'],
    ['SWEEP', 'While it slides, hold mouse / SPACE. Sweeping carries'],
    ['', 'the stone farther and holds its line straighter.'],
    ['SCORE', 'Closest stone to the button counts, plus every team-mate'],
    ['', 'nearer than the other side’s best. Only one team scores.'],
    ['HAMMER', 'Last stone of the end. Score and you give it up; blank'],
    ['', 'the end and you keep it. That is the whole chess game.'],
    ['RULES', 'Short of the hog line untouched: removed. Guards in the'],
    ['', 'free guard zone are protected for the first five stones.'],
    ['KEYS', 'P preview · M sound · Esc pause · R restart match'],
  ];
  lines.forEach(([head, text], i) => {
    const y = 188 + i * 31;
    g.font = `800 16px ${FONT}`;
    g.fillStyle = '#9fd0ff';
    g.fillText(head, 284, y);
    g.font = `600 17px ${FONT}`;
    g.fillStyle = '#e6f0f8';
    g.fillText(text, 392, y);
  });
  button(g, state, 'help-close', 540, 566, 200, 44, 'BACK', { primary: true });
}

function drawBanner(g, state) {
  const b = state.banner;
  if (!b) return;
  const alpha = Math.min(1, b.t * 3, Math.max(0, (b.duration - b.t) * 2));
  g.save();
  g.globalAlpha = alpha;
  panel(g, 390, 268, 500, 128);
  g.textAlign = 'center';
  g.font = `900 40px ${FONT}`;
  g.fillStyle = b.colour ?? '#f4f9fc';
  g.fillText(b.title, 640, 322);
  if (b.sub) {
    g.font = `700 19px ${FONT}`;
    g.fillStyle = '#c9dcee';
    g.fillText(b.sub, 640, 356);
  }
  g.restore();
}

function drawFinal(g, state) {
  g.fillStyle = 'rgba(6,10,16,0.62)';
  g.fillRect(0, 96, FIELD.width, FIELD.height - 96);
  panel(g, 330, 176, 620, 368);
  const [red, yellow] = state.scores.map((s) => s.reduce((a, b) => a + b, 0));
  const winner = red === yellow ? -1 : red > yellow ? 0 : 1;
  g.textAlign = 'center';
  g.font = `900 46px ${FONT}`;
  g.fillStyle = winner === -1 ? '#f4f9fc' : TEAMS[winner].light;
  g.fillText(winner === -1 ? 'PEELED — A DRAW' : `${TEAMS[winner].name} WINS`, 640, 248);
  g.font = `900 64px ${FONT}`;
  g.fillStyle = '#f4f9fc';
  g.fillText(`${red} — ${yellow}`, 640, 326);
  g.font = `700 19px ${FONT}`;
  g.fillStyle = '#c9dcee';
  const endsLine = state.scores[0].map((v, i) => `${v}:${state.scores[1][i]}`).join('   ');
  g.fillText(`Ends  ${endsLine}`, 640, 372);
  g.fillText(state.finalNote ?? '', 640, 406);
  button(g, state, 'rematch', 440, 446, 190, 50, 'REMATCH', { primary: true });
  button(g, state, 'menu', 650, 446, 190, 50, 'MAIN MENU');
}

// ---- the whole frame ---------------------------------------------------------

export function drawFrame(g, state, timeMs) {
  state.buttons = [];
  if (!iceCanvas) iceCanvas = paintIce();
  g.drawImage(iceCanvas, 0, 0);

  drawBrushTrail(g, state.brushTrail);

  // Aim line and dotted preview of the called shot.
  if (state.phase === 'aim' || state.phase === 'charge') {
    const aim = state.aim;
    g.save();
    g.strokeStyle = 'rgba(46,111,183,0.55)';
    g.lineWidth = 2;
    g.setLineDash([7, 7]);
    g.beginPath();
    g.moveTo(SHEET.hackX, SHEET.centreY);
    g.lineTo(aim.targetX, aim.targetY);
    g.stroke();
    g.setLineDash([]);
    // The skip's broom at the target.
    g.strokeStyle = '#33506e';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(aim.targetX, aim.targetY - 26);
    g.lineTo(aim.targetX, aim.targetY + 8);
    g.stroke();
    g.fillStyle = '#2e6fb7';
    roundRect(g, aim.targetX - 13, aim.targetY + 6, 26, 8, 4);
    g.fill();
    g.restore();

    if (state.previewOn && state.previewPath) {
      // The preview reads the line, not the result: dots fade out past the
      // hog line, so weight is still the thrower's to judge.
      state.previewPath.forEach((p, i) => {
        if (i % 2 || p.x > SHEET.hogX + 150) return;
        g.beginPath();
        g.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
        g.fillStyle = p.touched ? 'rgba(199,62,58,0.75)' : 'rgba(46,111,183,0.55)';
        g.fill();
      });
    }
    // The stone in the hack, ready.
    drawStone(g, { team: state.turnTeam, x: SHEET.hackX, y: SHEET.centreY, angle: aim.spin * 0.6 });
  }

  // Stones at rest and sliding, far ones first for a hint of depth.
  const sorted = [...state.stones].filter((s) => s.inPlay).sort((a, b) => a.y - b.y);
  for (const s of sorted) {
    if (state.countingIds?.includes(s.id)) {
      const pulse = 1 + Math.sin(timeMs / 220) * 0.12;
      g.beginPath();
      g.arc(s.x, s.y, SHEET.stoneR * 1.55 * pulse, 0, Math.PI * 2);
      g.strokeStyle = TEAMS[s.team].light;
      g.lineWidth = 3.5;
      g.stroke();
    }
    drawStone(g, s);
    if (state.shotStoneId === s.id && state.phase !== 'menu') {
      g.font = `900 12px ${FONT}`;
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.strokeStyle = 'rgba(10,20,32,0.8)';
      g.lineWidth = 3;
      g.strokeText('SHOT', s.x, s.y - SHEET.stoneR - 7);
      g.fillText('SHOT', s.x, s.y - SHEET.stoneR - 7);
    }
  }

  // Sweepers working the sliding stone.
  const active = state.stones.find((s) => s.id === state.activeStoneId && s.inPlay);
  if (active && state.phase === 'slide') {
    const phase = timeMs / 46;
    drawSweeper(g, active.x + 6, active.y - 44, active.team, phase, 1);
    drawSweeper(g, active.x + 6, active.y + 44, active.team, phase + 2.4, -1);
    if (state.sweeping) {
      g.font = `900 21px ${FONT}`;
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.strokeStyle = 'rgba(20,60,100,0.85)';
      g.lineWidth = 5;
      const label = state.sweepCall ?? 'SWEEP!';
      g.strokeText(label, active.x + 30, active.y - 62);
      g.fillText(label, active.x + 30, active.y - 62);
    }
  }

  drawScoreboard(g, state);
  if (state.phase !== 'menu' && state.phase !== 'final') {
    drawWeightMeter(g, state);
    drawHouseInset(g, state);
  } else if (state.phase === 'final') {
    g.fillStyle = 'rgba(10,17,26,0.92)';
    g.fillRect(0, 618, FIELD.width, FIELD.height - 618);
    g.fillStyle = '#2e6fb7';
    g.fillRect(0, 618, FIELD.width, 3);
    g.font = `700 17px ${FONT}`;
    g.textAlign = 'center';
    g.fillStyle = '#9fb6c9';
    g.fillText('Draws, guards, take-outs and the hammer — that was the match.', 640, 676);
  }

  // Message line above the weight meter.
  if (state.message) {
    g.font = `700 19px ${FONT}`;
    g.textAlign = 'center';
    const w = g.measureText(state.message).width + 36;
    g.fillStyle = 'rgba(10,17,26,0.82)';
    roundRect(g, 640 - w / 2, 574, w, 34, 17);
    g.fill();
    g.fillStyle = '#eaf3fb';
    g.fillText(state.message, 640, 597);
  }

  if (state.phase === 'menu') drawMenu(g, state);
  if (state.phase === 'final') drawFinal(g, state);
  if (state.showHelp) drawHelp(g, state);
  if (state.paused && state.phase !== 'menu') {
    g.fillStyle = 'rgba(6,10,16,0.6)';
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(g, 470, 262, 340, 190);
    g.textAlign = 'center';
    g.font = `900 36px ${FONT}`;
    g.fillStyle = '#f4f9fc';
    g.fillText('PAUSED', 640, 326);
    button(g, state, 'resume', 540, 352, 200, 46, 'RESUME', { primary: true });
    button(g, state, 'quit-menu', 540, 408, 200, 40, 'MAIN MENU', { fontSize: 16 });
  }
  drawBanner(g, state);
}
