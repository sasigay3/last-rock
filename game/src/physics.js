// Stone physics: sliding with friction, late curl from rotation, elastic
// stone-on-stone collisions, and out-of-play removal. Pure functions over
// plain stone objects so the AI and the shot preview can simulate the exact
// same ice the player throws on.

import { SHEET, ICE } from './config.js';

let nextId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y,
    vx: 0, vy: 0, spin: 0,        // spin -1..1, sign = curl direction
    angle: Math.random() * Math.PI * 2, // handle orientation, for drawing
    inPlay: true, delivered: false, touched: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && stoneSpeed(s) > ICE.stopSpeed);
}

// Release a stone from the hack. angle is radians from the centre line,
// weightSpeed is px/s, spin -1 (curls up-screen) .. 1 (curls down-screen).
export function releaseStone(stone, angle, speed, spin) {
  stone.x = SHEET.hackX;
  stone.y = SHEET.centreY;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.delivered = true;
  stone.touched = false;
  stone.inPlay = true;
}

// Advance every stone by dt seconds. opts.sweeping applies to the delivered
// stone only (the one the sweepers are working on). Returns collision events
// [{a, b, impact}] so the caller can play the clack at the right volume.
export function stepStones(stones, dt, opts = {}) {
  const events = [];
  const sweptId = opts.sweeping ? opts.sweptStoneId : -1;

  for (const s of stones) {
    if (!s.inPlay) continue;
    const speed = stoneSpeed(s);
    if (speed <= 0) continue;
    const sweeping = s.id === sweptId;

    // Curl: sideways acceleration perpendicular to travel, stronger as the
    // stone slows — the bend comes late, so the line must be set wide.
    if (s.spin !== 0 && speed > ICE.stopSpeed) {
      const lateFactor = 1 - Math.min(speed, 460) / 460 * 0.72;
      const curl = ICE.curlAccel * s.spin * lateFactor * (sweeping ? ICE.sweptCurl : 1);
      const px = -s.vy / speed, py = s.vx / speed; // perpendicular, spin>0 bends +y
      s.vx += px * curl * dt;
      s.vy += py * curl * dt;
    }

    // Friction straight against travel.
    const fric = ICE.friction * (sweeping ? ICE.sweptFriction : 1);
    const newSpeed = Math.max(0, speed - fric * dt);
    if (newSpeed <= ICE.stopSpeed && speed < 26) {
      s.vx = 0; s.vy = 0;
    } else {
      const k = newSpeed / speed;
      s.vx *= k; s.vy *= k;
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9 * Math.min(1, speed / 200);
  }

  // Collisions: equal masses, exchange the normal component with restitution.
  const r2 = (SHEET.stoneR * 2) ** 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      if (a.vx === 0 && a.vy === 0 && b.vx === 0 && b.vy === 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r2 || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      // Separate the overlap so stones never sit inside each other.
      const push = (SHEET.stoneR * 2 - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along < 0) {
        const shooter = stoneSpeed(a) >= stoneSpeed(b) ? a : b;
        const struck = shooter === a ? b : a;
        const impulse = -(1 + ICE.restitution) / 2 * along;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        // A glancing hit hands some rotation over; the struck stone runs
        // straighter than the shooter did.
        struck.spin = shooter.spin * 0.2;
        shooter.spin *= 0.55;
        a.touched = true; b.touched = true;
        events.push({ a, b, impact: -along });
      }
    }
  }

  // Out of play: centre over a side line, or fully past the back line.
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (s.y < SHEET.top || s.y > SHEET.bottom || s.x - SHEET.stoneR > SHEET.backX) {
      s.inPlay = false;
      s.vx = 0; s.vy = 0;
      events.push({ out: s });
    }
  }
  return events;
}

// Simulate a full shot on a cloned sheet and return the resting stones.
// Used by the AI's shot search and by the player's dotted preview.
export function simulateShot(stones, team, angle, speed, spin, opts = {}) {
  const sim = cloneStones(stones);
  const thrown = makeStone(team, SHEET.hackX, SHEET.centreY);
  releaseStone(thrown, angle, speed, spin);
  sim.push(thrown);
  const dt = opts.dt ?? 1 / 60;
  const path = opts.recordPath ? [] : null;
  let guard = 0;
  while (anyMoving(sim) && guard++ < 60 * 30) {
    stepStones(sim, dt, opts.sweepAll ? { sweeping: true, sweptStoneId: thrown.id } : {});
    if (path && guard % 3 === 0) path.push({ x: thrown.x, y: thrown.y, touched: thrown.touched });
  }
  for (const s of sim) { s.vx = 0; s.vy = 0; }
  return { stones: sim, thrown, path };
}

// Where a straight unswept stone of this speed comes to rest (for weight
// zone labels and the AI's draw weights).
export function restXForSpeed(speed) {
  return SHEET.hackX + (speed * speed) / (2 * ICE.friction);
}
