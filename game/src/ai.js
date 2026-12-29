// The opposing skip. It does not follow a script: it lays out the shots a
// skip would call — draws to the button, freezes, guards, take-outs —
// simulates every one on the real physics, scores the position each leaves,
// and throws the best, with human error scaled by difficulty. Sweeping is
// part of its plan: a draw it means to sweep is thrown light on purpose.

import { SHEET, ICE, DIFFICULTIES } from './config.js';
import { simulateShot } from './physics.js';
import { scoreEnd, houseStones, distToButton, inFreeGuardZone, inHouse } from './rules.js';

// How good a resting position is for `team`. Counting points dominate; then
// shot stone quality, stones in the house, and guards standing in front of
// the house. Context matters: with the hammer and stones in hand, a blank
// is worth more than a single point against.
export function evaluatePosition(stones, team, context = {}) {
  const opp = 1 - team;
  const score = scoreEnd(stones);
  let value = 0;
  if (score.team === team) value += score.points * 11;
  else if (score.team === opp) value -= score.points * 11;

  const ranked = houseStones(stones);
  if (ranked.length > 0) {
    const shot = ranked[0];
    const quality = 1 - distToButton(shot) / (SHEET.houseR + SHEET.stoneR);
    value += (shot.team === team ? 1 : -1) * (1.5 + quality * 2.5);
  }
  for (const s of stones) {
    if (!s.inPlay) continue;
    const mine = s.team === team;
    if (inHouse(s)) {
      value += mine ? 1.1 : -1.1;
      if (s.x > SHEET.teeX + 40) value += mine ? -0.25 : 0.25; // buried behind tee: harder to use
    } else if (inFreeGuardZone(s) && Math.abs(s.y - SHEET.centreY) < 78) {
      // A centre guard protects whatever is behind it.
      const protects = score.team === s.team || score.team === -1;
      value += (mine ? 1 : -1) * (protects ? 0.9 : 0.35);
    }
  }
  // Last-stone thinking: if I still hold stones after this and the end is
  // blank or against me by one, keep the hammer alive rather than force it.
  if (context.iHoldHammer && context.myStonesLeft > 0 && score.team !== team) {
    value += 0.6;
  }
  if (context.lastStoneOfEnd && score.team === -1 && context.iHoldHammer) {
    // Blanking with the hammer keeps last stone next end — worth nearly a
    // point, and worth more than a single when ends remain to use it.
    value += context.endsLeft > 0 ? 9.5 : 2.2;
  }
  // Chasing the game late: points now outrank position later.
  if (context.scoreDiff < 0 && context.endsLeft === 0 && score.team === team) {
    value += score.points * 4;
  }
  return value;
}

function gauss(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Speed that stops a straight stone near x (before curl and collisions).
function speedToStopAt(x) {
  return Math.sqrt(2 * ICE.friction * Math.max(10, x - SHEET.hackX));
}

// Angle to aim at a target, pre-compensating the curl the spin will add.
// Curl bends the stone toward spin's side late; aim off by roughly the
// total bend over the run to the house.
function aimAngle(tx, ty, spin) {
  const base = Math.atan2(ty - SHEET.centreY, tx - SHEET.hackX);
  return base - spin * 0.058;
}

// The shot menu a skip calls from. Each candidate: {kind, angle, speed,
// spin, sweep} where sweep says the sweepers work the whole way.
export function candidateShots(stones, team, context = {}) {
  const out = [];
  const opp = 1 - team;
  const tee = { x: SHEET.teeX, y: SHEET.centreY };

  // Draws: button, front of the house, behind the tee, and freezes onto
  // my own shot stone.
  const drawTargets = [
    tee,
    { x: tee.x - 52, y: tee.y },
    { x: tee.x + 46, y: tee.y },
    { x: tee.x - 18, y: tee.y - 58 },
    { x: tee.x - 18, y: tee.y + 58 },
    { x: tee.x - 92, y: tee.y },
  ];
  const myShot = houseStones(stones).find((s) => s.team === team);
  if (myShot) drawTargets.push({ x: myShot.x - SHEET.stoneR * 2 - 2, y: myShot.y });
  for (const t of drawTargets) {
    for (const spin of [-1, 1]) {
      for (const da of [-0.014, -0.007, 0, 0.007, 0.014]) {
        for (const ds of [1.0, 1.02]) {
          out.push({
            kind: 'draw', spin, sweep: false,
            angle: aimAngle(t.x, t.y, spin) + da,
            speed: speedToStopAt(t.x) * ds,
          });
        }
      }
      // The swept draw: thrown light on purpose, sweepers carry it home.
      // Swept ice holds a stone up, so this needs far less speed.
      out.push({
        kind: 'draw', spin, sweep: true,
        angle: aimAngle(t.x, t.y, spin),
        speed: speedToStopAt(t.x) * 0.89,
      });
    }
  }

  // Guards: centre and corner, curling toward the middle.
  for (const gy of [SHEET.centreY - 52, SHEET.centreY, SHEET.centreY + 52]) {
    for (const gx of [SHEET.hogX + 78, SHEET.hogX + 128]) {
      const spin = gy <= SHEET.centreY ? 1 : -1;
      out.push({
        kind: 'guard', spin, sweep: false,
        angle: aimAngle(gx, gy, spin),
        speed: speedToStopAt(gx),
      });
    }
  }

  // Take-outs and hits on every opponent stone in or near the house, plus
  // raises on my own guards when something of theirs sits behind.
  // Guards in the free guard zone are protected early — a skip who calls
  // that take-out just loses the shooter, so it is not on the menu.
  const guardProtected = (context.stonesThrownThisEnd ?? 99) < 5;
  const targets = stones.filter((s) => s.inPlay && s.team === opp &&
    (inHouse(s) || (!guardProtected && inFreeGuardZone(s) && Math.abs(s.y - SHEET.centreY) < 90)));
  for (const t of targets) {
    for (const spin of [-0.7, 0, 0.7]) {
      for (const da of [-0.012, -0.006, 0, 0.006, 0.012]) {
        for (const extra of [300, 520]) {
          out.push({
            kind: 'takeout', spin, sweep: false,
            angle: aimAngle(t.x, t.y, spin) + da,
            speed: speedToStopAt(t.x + extra),
          });
        }
      }
    }
    // Hit-and-roll: thinner contact, shooter rolls to the side.
    for (const side of [-1, 1]) {
      out.push({
        kind: 'hit-roll', spin: side * 0.8, sweep: false,
        angle: aimAngle(t.x, t.y + side * SHEET.stoneR * 1.15, side * 0.8),
        speed: speedToStopAt(t.x + 240),
      });
    }
  }
  return out;
}

// Pick and throw-ready the best shot. Returns {angle, speed, spin, sweep,
// kind, value} with execution error already applied.
export function chooseAiShot(stones, team, difficultyKey, context = {}, rng = Math.random) {
  const diff = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.skip;
  let candidates = candidateShots(stones, team, context);
  if (candidates.length > diff.candidates) {
    // Keep the menu's shape but thin it: stride through so draws, guards
    // and take-outs all survive at lower difficulties.
    const stride = candidates.length / diff.candidates;
    const thinned = [];
    for (let i = 0; i < diff.candidates; i++) thinned.push(candidates[Math.floor(i * stride)]);
    candidates = thinned;
  }
  let best = null;
  for (const c of candidates) {
    const { stones: after } = simulateShot(stones, team, c.angle, c.speed, c.spin,
      { dt: 1 / 50, sweepAll: c.sweep });
    const value = evaluatePosition(after, team, context);
    if (!best || value > best.value) best = { ...c, value };
  }
  // Human hands: the called shot is not always the thrown shot.
  const thrown = {
    ...best,
    angle: best.angle + gauss(rng) * diff.angleSigma,
    speed: best.speed * (1 + gauss(rng) * diff.weightSigma / 100),
  };
  return thrown;
}
