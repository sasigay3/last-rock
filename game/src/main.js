// Last Rock — match flow and input. The state machine: menu → aim → charge
// (weight meter sweeping) → slide (sweep!) → next stone or end scoring,
// with the AI skip taking its turns through the same physics. Rules live in
// rules.js, the ice in physics.js, the opponent in ai.js, drawing in
// render.js; this file only conducts.

import { FIELD, SHEET, TEAMS, ICE, DIFFICULTIES, MATCH_DEFAULTS, speedForWeight, weightForSpeed, weightForStopX } from './config.js';
import { makeStone, releaseStone, stepStones, simulateShot, stoneSpeed, anyMoving, cloneStones } from './physics.js';
import { scoreEnd, lyingShot, nextHammer, hogLineViolation, freeGuardViolation, throwOrder, inHouse, inFreeGuardZone } from './rules.js';
import { chooseAiShot } from './ai.js';
import { drawFrame, weightName, THROW_BUTTON } from './render.js';
import { unlockAudio, toggleMute, updateSlideSound, playClack, playRelease, playUiClick, playScore } from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('rink');
const g = canvas.getContext('2d');

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Seeded only when asked (screenshots, demos); a fresh visit gets a fresh
// hammer draw and AI error stream.
const rng = mulberry32(Number(params.get('seed') ?? Date.now() % 2147483647));

const state = {
  phase: 'menu',
  mode: MATCH_DEFAULTS.mode,
  difficulty: MATCH_DEFAULTS.difficulty,
  difficultyLabel: DIFFICULTIES[MATCH_DEFAULTS.difficulty].label,
  options: { ...MATCH_DEFAULTS, difficultyLabel: DIFFICULTIES[MATCH_DEFAULTS.difficulty].label },
  stones: [],
  scores: [[], []],
  endIndex: 0,
  endsTotal: MATCH_DEFAULTS.ends,
  extraEnd: false,
  hammer: 0,
  turnTeam: 0,
  stonesLeft: [8, 8],
  aim: { targetX: SHEET.teeX, targetY: SHEET.centreY, angle: 0, weight: weightForStopX(SHEET.teeX), spin: 1 },
  chargeDir: 1,
  activeStoneId: -1,
  delivery: null,        // { team, startMs } for the thrower's slide-out
  stats: null,           // per-team throws / in-house / takeouts / guards
  sweepIntensity: 0,     // smoothed 0..1, drives sweeper lean and scrub
  lastEndScorer: -1,
  sweeping: false,
  sweepCall: 'SWEEP!',
  brushTrail: [],
  previewOn: true,
  previewPath: null,
  countingIds: [],
  shotStoneId: -1,
  message: '',
  messageUntil: 0,
  banner: null,
  showHelp: false,
  paused: false,
  mouse: { x: 640, y: 360, down: false },
  buttons: [],
  demo: params.get('demo') === '1',
  frozen: false,
};
window.__lastRock = state; // for play-testing from the console

let order = [];
let throwIndex = 0;
let beforeThrow = [];
let aiPlan = null;
let phaseTimer = 0;
let trailAcc = 0;

function say(text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = performance.now() + seconds * 1000;
}

function banner(title, sub, colour, duration = 2.6) {
  state.banner = { title, sub, colour, t: 0, duration };
}

function isHumanTurn() {
  if (state.demo) return false;
  return state.mode === '2p' || state.turnTeam === 0;
}

function startMatch() {
  state.mode = state.options.mode;
  state.difficulty = state.options.difficulty;
  state.difficultyLabel = DIFFICULTIES[state.difficulty].label;
  state.endsTotal = state.options.ends;
  state.scores = [[], []];
  state.stats = [0, 1].map(() => ({ throws: 0, inHouse: 0, takeouts: 0, guards: 0 }));
  state.endIndex = 0;
  state.extraEnd = false;
  state.hammer = rng() < 0.5 ? 0 : 1;
  startEnd();
  banner(`${TEAMS[state.hammer].name} HAS THE HAMMER`, 'Last stone of the end — use it well', TEAMS[state.hammer].light, 2.2);
}

function startEnd() {
  state.stones = [];
  state.brushTrail = [];
  state.countingIds = [];
  state.shotStoneId = -1;
  state.lyingNote = '';
  state.ruleNote = '';
  state.delivery = null;
  updateSlideSound(0, false);
  order = throwOrder(state.hammer, state.options.stonesPerEnd);
  throwIndex = 0;
  nextThrow();
}

function nextThrow() {
  state.turnTeam = order[throwIndex];
  state.stonesLeft = [0, 0];
  for (let i = throwIndex; i < order.length; i++) state.stonesLeft[order[i]]++;
  state.aim.weight = weightForStopX(SHEET.teeX);
  state.aim.spin = state.turnTeam === 0 ? 1 : -1;
  state.aim.targetX = SHEET.teeX;
  state.aim.targetY = SHEET.centreY;
  updateAimAngle();
  if (isHumanTurn()) {
    state.phase = 'aim';
    say(`${state.ruleNote ?? ''}${state.lyingNote ?? ''}${TEAMS[state.turnTeam].name} to throw — aim with the mouse, hold to set weight`, 4.5);
    state.ruleNote = '';
  } else {
    planAiThrow();
  }
}

function planAiThrow() {
  const context = {
    iHoldHammer: state.hammer === state.turnTeam,
    myStonesLeft: state.stonesLeft[state.turnTeam] - 1,
    lastStoneOfEnd: throwIndex === order.length - 1,
    stonesThrownThisEnd: throwIndex,
    scoreDiff: state.scores[state.turnTeam].reduce((a, b) => a + b, 0) -
      state.scores[1 - state.turnTeam].reduce((a, b) => a + b, 0),
    endsLeft: state.endsTotal - state.endIndex - 1,
  };
  aiPlan = chooseAiShot(state.stones, state.turnTeam, state.difficulty, context, rng);
  state.aim.spin = Math.sign(aiPlan.spin) || 1;
  state.aim.targetX = SHEET.hackX + Math.cos(aiPlan.angle) * 900;
  state.aim.targetY = SHEET.centreY + Math.sin(aiPlan.angle) * 900;
  state.aim.angle = aiPlan.angle;
  state.aim.weight = weightForSpeed(aiPlan.speed);
  state.phase = 'aiAim';
  phaseTimer = 0;
  say(`${state.ruleNote ?? ''}${TEAMS[state.turnTeam].name} skip calls: ${shotCallName(aiPlan.kind)}`, 3);
  state.ruleNote = '';
}

function shotCallName(kind) {
  return {
    draw: 'a draw to the button',
    guard: 'a guard out front',
    takeout: 'the take-out',
    'hit-roll': 'hit and roll',
  }[kind] ?? kind;
}

// The weight meter sweeps up from light: guard, draw and hit pass in
// order, so the release timing is the shot. Ping-pongs at the top.
function beginCharge() {
  state.phase = 'charge';
  state.aim.weight = 22;
  state.chargeDir = 1;
}

function updateAimAngle() {
  state.aim.angle = Math.atan2(state.aim.targetY - SHEET.centreY, state.aim.targetX - SHEET.hackX);
}

let previewKey = '';
function refreshPreview() {
  if (!state.previewOn || (state.phase !== 'aim' && state.phase !== 'charge' && state.phase !== 'aiAim')) {
    state.previewPath = null;
    previewKey = '';
    return;
  }
  const speed = state.phase === 'aiAim' && aiPlan ? aiPlan.speed : speedForWeight(state.aim.weight);
  const spin = state.phase === 'aiAim' && aiPlan ? aiPlan.spin : state.aim.spin;
  // The preview only changes when the call changes — cache the simulation.
  const key = [state.aim.angle.toFixed(4), speed.toFixed(1), spin,
    state.stones.map((s) => `${s.id}:${s.x.toFixed(0)},${s.y.toFixed(0)},${s.inPlay ? 1 : 0}`).join(';')].join('|');
  if (key === previewKey) return;
  previewKey = key;
  const { path } = simulateShot(state.stones, state.turnTeam, state.aim.angle, speed, spin,
    { recordPath: true, dt: 1 / 120 });
  state.previewPath = path;
}

function throwStone(angle, speed, spin) {
  beforeThrow = cloneStones(state.stones);
  const stone = makeStone(state.turnTeam, SHEET.hackX, SHEET.centreY);
  releaseStone(stone, angle, speed, spin);
  state.stones.push(stone);
  state.activeStoneId = stone.id;
  state.thrownStoneId = stone.id;
  state.delivery = { team: state.turnTeam, startMs: performance.now() };
  state.phase = 'slide';
  state.sweeping = false;
  trailAcc = 0;
  playRelease();
}

function resolveThrow() {
  const thrown = state.stones.find((s) => s.id === state.thrownStoneId);
  state.activeStoneId = -1;
  state.sweeping = false;
  updateSlideSound(0, false);

  // Free guard zone: restore the guard, remove the shooter.
  const guard = freeGuardViolation(beforeThrow, state.stones, state.turnTeam, throwIndex + 1);
  state.ruleNote = '';
  if (guard) {
    // Every stone goes back to where it lay; the shooter is removed.
    for (const prev of beforeThrow) {
      const now = state.stones.find((s) => s.id === prev.id);
      if (now) Object.assign(now, { x: prev.x, y: prev.y, inPlay: prev.inPlay, vx: 0, vy: 0 });
    }
    if (thrown) thrown.inPlay = false;
    state.ruleNote = 'Free guard zone! Stones restored, shooter removed. ';
  } else if (thrown && hogLineViolation(thrown)) {
    thrown.inPlay = false;
    state.ruleNote = 'Short of the hog line untouched — stone removed. ';
  }

  // A stone knocked all the way back toward the hack leaves play, so it
  // cannot block the next delivery.
  for (const s of state.stones) {
    if (s.inPlay && s.x < SHEET.hogX - 300) s.inPlay = false;
  }

  // Match stats for the final panel: what each rink actually made.
  if (state.stats && thrown) {
    const mine = state.stats[state.turnTeam];
    mine.throws++;
    if (!guard) {
      if (thrown.inPlay && inHouse(thrown)) mine.inHouse++;
      else if (thrown.inPlay && inFreeGuardZone(thrown)) mine.guards++;
      for (const prev of beforeThrow) {
        if (prev.team === state.turnTeam || !prev.inPlay) continue;
        const now = state.stones.find((s) => s.id === prev.id);
        if (now && !now.inPlay) mine.takeouts++;
      }
    }
  }
  const lying = lyingShot(state.stones);
  state.shotStoneId = lying ? lying.stone.id : -1;
  state.lyingNote = lying ? `${TEAMS[lying.team].name} lying ${lying.points}. ` : '';
  throwIndex++;
  if (throwIndex >= order.length) {
    finishEnd();
  } else {
    nextThrow();
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.countingIds = result.counting;
  state.scores[0].push(result.team === 0 ? result.points : 0);
  state.scores[1].push(result.team === 1 ? result.points : 0);
  state.stonesLeft = [0, 0];
  playScore(result.points);
  if (result.team === -1) {
    banner('BLANK END', `${TEAMS[state.hammer].name} keeps the hammer`, '#f4f9fc', 2.8);
  } else {
    banner(`${TEAMS[result.team].name} SCORES ${result.points}`,
      result.points >= 3 ? 'A big end!' : 'Hammer changes hands', TEAMS[result.team].light, 2.8);
  }
  state.lastEndScorer = result.team;
  state.hammer = nextHammer(state.hammer, result);
  state.phase = 'endBanner';
  phaseTimer = 0;
}

function afterEndBanner() {
  const totals = state.scores.map((s) => s.reduce((a, b) => a + b, 0));
  const endsPlayed = state.scores[0].length;
  if (endsPlayed >= state.endsTotal && totals[0] !== totals[1]) {
    state.phase = 'final';
    state.finalNote = state.extraEnd ? 'Decided in the extra end.' :
      `${state.endsTotal} ends, hammer and all — good game.`;
    return;
  }
  if (endsPlayed >= state.endsTotal && totals[0] === totals[1]) {
    state.extraEnd = true;
    state.endsTotal++;
    // Extra-end law: the team that scored in the last end takes the hammer.
    if (state.lastEndScorer >= 0) state.hammer = state.lastEndScorer;
    banner('TIED — EXTRA END', 'One more end decides it', '#f4f9fc', 2.4);
  }
  state.endIndex = endsPlayed;
  startEnd();
}

// ---- input -------------------------------------------------------------------

function toFieldCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * FIELD.width,
    y: (event.clientY - rect.top) / rect.height * FIELD.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toFieldCoords(event);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
  if (state.phase === 'aim' && isHumanTurn() && !state.paused) {
    state.aim.targetX = Math.max(SHEET.hackX + 160, Math.min(SHEET.right, p.x));
    state.aim.targetY = Math.max(SHEET.top + 6, Math.min(SHEET.bottom - 6, p.y));
    updateAimAngle();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  const p = toFieldCoords(event);
  state.mouse.down = true;
  let hit = state.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  // Overlays take clicks only for themselves — nothing clicks through.
  if (state.showHelp && hit?.id !== 'help-close') hit = null;
  if (state.paused && hit && hit.id !== 'resume' && hit.id !== 'quit-menu') hit = null;
  if (hit) { handleButton(hit.id); return; }
  if (state.paused || state.showHelp) return;
  if (state.phase === 'aim' && isHumanTurn()) {
    const tb = THROW_BUTTON;
    const onThrow = p.x >= tb.x && p.x <= tb.x + tb.w && p.y >= tb.y && p.y <= tb.y + tb.h;
    if (event.pointerType === 'touch' && !onThrow) {
      // Touch drag aims; only the HOLD TO THROW button charges.
      state.touchAiming = true;
      state.aim.targetX = Math.max(SHEET.hackX + 160, Math.min(SHEET.right, p.x));
      state.aim.targetY = Math.max(SHEET.top + 6, Math.min(SHEET.bottom - 6, p.y));
      updateAimAngle();
      return;
    }
    beginCharge();
  } else if (state.phase === 'slide' && isHumanTurn()) {
    state.sweepHeld = true; // you sweep your own stones, never the opponent's
  }
});

window.addEventListener('pointerup', () => {
  if (!state.mouse.down) return;
  state.mouse.down = false;
  if (state.touchAiming) { state.touchAiming = false; return; }
  if (state.phase === 'charge' && isHumanTurn() && !state.paused) {
    throwStone(state.aim.angle, speedForWeight(state.aim.weight), state.aim.spin);
    say(`${weightName(state.aim.weight)} weight — sweep with mouse / SPACE`, 2.2);
  }
  if (state.phase === 'slide') state.sweepHeld = false;
});

window.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (key === 'm') { say(toggleMute() ? 'Sound off' : 'Sound on', 1.6); return; }
  if (key === 'p') { state.previewOn = !state.previewOn; say(`Shot preview ${state.previewOn ? 'on' : 'off'}`, 1.6); return; }
  if (key === 'escape') {
    if (state.showHelp) state.showHelp = false;
    else if (state.phase !== 'menu') {
      state.paused = !state.paused;
      if (state.paused && state.phase === 'charge') state.phase = 'aim';
    }
    return;
  }
  if (state.paused || state.showHelp) return;
  if (key === 'a') state.aim.spin = -1;
  if (key === 'd') state.aim.spin = 1;
  if (key === 's') state.aim.spin = 0;
  if (key.startsWith('arrow')) {
    event.preventDefault();
    const step = event.shiftKey ? 14 : 4;
    if (key === 'arrowup') state.aim.targetY -= step;
    if (key === 'arrowdown') state.aim.targetY += step;
    if (key === 'arrowleft') state.aim.targetX -= step;
    if (key === 'arrowright') state.aim.targetX += step;
    updateAimAngle();
  }
  if (key === ' ' || key === 'spacebar') {
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === 'aim' && isHumanTurn()) beginCharge();
    else if (state.phase === 'slide' && isHumanTurn()) state.sweepHeld = true;
    else if (state.phase === 'menu') startMatch();
  }
  if (key === 'r' && state.phase !== 'menu') startMatch();
  if (key === 'enter' && (state.phase === 'menu' || state.phase === 'final')) startMatch();
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'spacebar') {
    if (state.phase === 'charge' && isHumanTurn() && !state.paused) {
      throwStone(state.aim.angle, speedForWeight(state.aim.weight), state.aim.spin);
    }
    if (state.phase === 'slide') state.sweepHeld = false;
  }
});

function handleButton(id) {
  playUiClick();
  const o = state.options;
  const cycle = (list, value) => list[(list.indexOf(value) + 1) % list.length];
  switch (id) {
    case 'start': startMatch(); break;
    case 'help': state.showHelp = true; break;
    case 'help-close': state.showHelp = false; break;
    case 'opt-mode': o.mode = o.mode === 'ai' ? '2p' : 'ai'; break;
    case 'opt-ends': o.ends = cycle([2, 4, 6, 8, 10], o.ends); break;
    case 'opt-stones': o.stonesPerEnd = cycle([4, 6, 8], o.stonesPerEnd); break;
    case 'opt-difficulty':
      o.difficulty = cycle(['club', 'skip', 'worlds'], o.difficulty);
      o.difficultyLabel = DIFFICULTIES[o.difficulty].label;
      break;
    case 'rematch': startMatch(); break;
    case 'menu': case 'quit-menu':
      state.phase = 'menu';
      state.paused = false;
      state.banner = null;
      state.message = '';
      updateSlideSound(0, false);
      dressMenuSheet();
      break;
    case 'resume': state.paused = false; break;
    case 'spin--1': state.aim.spin = -1; break;
    case 'spin-0': state.aim.spin = 0; break;
    case 'spin-1': state.aim.spin = 1; break;
  }
}

// ---- menu dressing & screenshot scenes ----------------------------------------

function placeStone(team, x, y, angle = 0) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  s.delivered = true;
  state.stones.push(s);
  return s;
}

function brushArc(x0, y0, x1, y1, bend) {
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    state.brushTrail.push({
      x: x0 + (x1 - x0) * t,
      y: y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend,
      angle: Math.atan2(y1 - y0, x1 - x0),
      alpha: 0.55 + t * 0.45,
    });
  }
}

// The sheet behind the menu: a game already in progress, so the first thing
// anyone sees is curling — house, both teams, a brush trail.
function dressMenuSheet() {
  state.stones = [];
  state.brushTrail = [];
  state.scores = [[2, 0, 1], [0, 1, 0]];
  state.endIndex = 3;
  state.endsTotal = Math.max(4, state.options.ends);
  state.hammer = 1;
  state.turnTeam = 0;
  state.stonesLeft = [5, 5];
  state.countingIds = [];
  state.shotStoneId = -1;
  placeStone(0, SHEET.teeX - 14, SHEET.centreY - 10, 0.7);
  placeStone(1, SHEET.teeX + 54, SHEET.centreY + 42, 2.1);
  placeStone(0, SHEET.teeX - 42, SHEET.centreY + 36, 1.2);
  placeStone(1, SHEET.teeX - 96, SHEET.centreY - 52, 0.3);
  placeStone(1, SHEET.hogX + 104, SHEET.centreY - 34, 1.8);
  placeStone(0, SHEET.hogX + 150, SHEET.centreY + 58, 2.6);
  brushArc(560, SHEET.centreY + 96, SHEET.teeX - 40, SHEET.centreY + 8, -34);
}

function setupShotScene(name) {
  state.frozen = true;
  dressMenuSheet();
  if (name === 'cover') {
    state.phase = 'menu';
  } else if (name === 'play') {
    state.phase = 'slide';
    state.scores = [[2, 0], [0, 1]];
    state.endIndex = 2;
    state.hammer = 1;
    state.turnTeam = 0;
    state.stonesLeft = [4, 5];
    const sliding = placeStone(0, 806, SHEET.centreY + 30, 0.9);
    sliding.vx = 210;
    state.activeStoneId = sliding.id;
    state.sweeping = true;
    state.sweepIntensity = 1;
    state.delivery = { team: 0, startMs: performance.now() - 4000 };
    state.sweepCall = 'HURRY HARD!';
    state.aim.weight = weightForStopX(SHEET.teeX) - 3;
    state.aim.spin = 1;
    state.brushTrail = [];
    brushArc(300, SHEET.centreY + 118, 790, SHEET.centreY + 34, -52);
    state.message = 'RED lying 2 — sweep it home';
    state.messageUntil = Infinity;
    const lying = lyingShot(state.stones);
    state.shotStoneId = lying ? lying.stone.id : -1;
  } else if (name === 'house') {
    state.phase = 'endBanner';
    state.scores = [[2, 0, 2], [0, 1, 0]];
    state.endIndex = 2;
    state.hammer = 1;
    state.stonesLeft = [0, 0];
    const result = scoreEnd(state.stones);
    state.countingIds = result.counting;
    state.lastEndScorer = result.team;
    banner('RED SCORES 2', 'Hammer changes hands', TEAMS[0].light, 999);
    state.banner.t = 1;
    state.message = '';
  } else if (name === 'aim') {
    state.phase = 'aim';
    state.scores = [[2, 0], [0, 1]];
    state.endIndex = 2;
    state.hammer = 1;
    state.turnTeam = 0;
    state.stonesLeft = [4, 4];
    state.aim.targetX = SHEET.teeX - 26;
    state.aim.targetY = SHEET.centreY - 104;
    state.aim.spin = 1;
    state.aim.weight = weightForStopX(SHEET.teeX);
    updateAimAngle();
    state.message = 'RED lying 2 — draw around the guard';
    state.messageUntil = Infinity;
    const lying = lyingShot(state.stones);
    state.shotStoneId = lying ? lying.stone.id : -1;
  } else if (name === 'final') {
    state.phase = 'final';
    state.scores = [[2, 0, 2, 0], [0, 1, 0, 2]];
    state.endIndex = 3;
    state.endsTotal = 4;
    state.stonesLeft = [0, 0];
    state.finalNote = '4 ends, hammer and all — good game.';
    state.message = '';
  }
}

// ---- main loop -----------------------------------------------------------------

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${FIELD.width * scale}px`;
  canvas.style.height = `${FIELD.height * scale}px`;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let lastTime = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (state.demo) dt *= 2.6;
  if (state.message && now > state.messageUntil) state.message = '';
  if (!state.frozen && state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.duration) state.banner = null;
  }
  if (!state.frozen) {
    for (const mark of state.brushTrail) mark.alpha *= Math.pow(0.55, dt);
    state.brushTrail = state.brushTrail.filter((m) => m.alpha > 0.04);
  }
  if (state.paused) updateSlideSound(0, false);

  if (!state.paused && !state.frozen) {
    if (state.phase === 'charge') {
      state.aim.weight += state.chargeDir * dt * 25;
      if (state.aim.weight >= 100) { state.aim.weight = 100; state.chargeDir = -1; }
      if (state.aim.weight <= 4) { state.aim.weight = 4; state.chargeDir = 1; }
    } else if (state.phase === 'aiAim') {
      phaseTimer += dt;
      if (phaseTimer > 0.95) {
        throwStone(aiPlan.angle, aiPlan.speed, aiPlan.spin);
      }
    } else if (state.phase === 'slide') {
      stepSlide(dt);
    } else if (state.phase === 'endBanner') {
      phaseTimer += dt;
      if (phaseTimer > 3.0) afterEndBanner();
    }
  }
  // Sweep intensity eases in and out so the sweepers lean into the call
  // instead of snapping between jogging and scrubbing.
  const sweepTarget = state.phase === 'slide' && state.sweeping ? 1 : 0;
  const rate = state.frozen ? 1 : Math.min(1, dt * 7);
  state.sweepIntensity += (sweepTarget - state.sweepIntensity) * rate;
  refreshPreview();
  drawFrame(g, state, now);
}

function stepSlide(dt) {
  // Sweepers work the fastest moving stone of the throwing team — after a
  // hit that may be the stone that was struck, not the shooter.
  const active = state.stones
    .filter((s) => s.inPlay && s.team === state.turnTeam)
    .sort((a, b) => stoneSpeed(b) - stoneSpeed(a))[0];
  if (active) state.activeStoneId = active.id;
  // The AI sweeps its planned draws; a human sweeps with mouse or SPACE.
  const aiSweeping = !isHumanTurn() && aiPlan?.sweep && active && stoneSpeed(active) > 55;
  const sweeping = (state.sweepHeld && isHumanTurn()) || aiSweeping;
  state.sweeping = sweeping;

  const sub = Math.max(1, Math.round(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    const events = stepStones(state.stones, h,
      { sweeping, sweptStoneId: active?.id ?? -1 });
    for (const e of events) {
      if (e.impact) playClack(e.impact);
      if (e.out) say(`${TEAMS[e.out.team].name} stone out of play`, 2.2);
    }
  }

  const fastest = Math.max(0, ...state.stones.filter((s) => s.inPlay).map(stoneSpeed));
  updateSlideSound(fastest, sweeping);
  if (active && active.inPlay) {
    const speed = stoneSpeed(active);
    if (sweeping && speed > 30) {
      trailAcc += speed * dt;
      if (trailAcc > 26) {
        trailAcc = 0;
        state.brushTrail.push({
          x: active.x + 22, y: active.y,
          angle: Math.atan2(active.vy, active.vx), alpha: 1,
        });
      }
      const restX = active.x + (speed * speed) / (2 * ICE.friction);
      state.sweepCall = restX < SHEET.teeX - 46 ? 'HURRY HARD!' :
        restX > SHEET.teeX + 110 ? 'WHOA — EASY!' : 'SWEEP!';
    }
  }
  if (!anyMoving(state.stones)) resolveThrow();
}

// Boot: menu over a dressed sheet, a screenshot scene, or an AI-vs-AI demo.
const shot = params.get('shot');
if (shot) setupShotScene(shot);
else if (state.demo) startMatch();
else dressMenuSheet();
requestAnimationFrame(frame);
