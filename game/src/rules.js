// The laws of the game as this rink plays them: who counts, who holds the
// hammer, the hog line, and the free guard zone. Kept apart from physics so
// the scoreboard and the AI judge a position by the same rules.

import { SHEET } from './config.js';

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY);
}

export function inHouse(s) {
  return s.inPlay && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
}

// Stones in the house, nearest the button first.
export function houseStones(stones) {
  return stones.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b));
}

// The end's score: the team with the closest stone counts every one of its
// stones nearer than the opponent's best. Returns {team, points, counting}
// with team -1 for a blank end; counting holds the scoring stone ids.
export function scoreEnd(stones) {
  const ranked = houseStones(stones);
  if (ranked.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = ranked[0].team;
  const counting = [];
  for (const s of ranked) {
    if (s.team !== winner) break;
    counting.push(s.id);
  }
  return { team: winner, points: counting.length, counting };
}

// Who is counting right now, mid-end (for the live "lying" indicator).
export function lyingShot(stones) {
  const ranked = houseStones(stones);
  if (ranked.length === 0) return null;
  const { team, points } = scoreEnd(stones);
  return { team, points, stone: ranked[0] };
}

// Hammer for the next end: the team that did not score; a blank end keeps it
// where it is, which is why blanks are a tactic and not a failure.
export function nextHammer(currentHammer, endScore) {
  if (endScore.team === -1) return currentHammer;
  return 1 - endScore.team;
}

// A delivered stone that stops short of the far hog line without touching
// another stone is removed — it never entered play.
export function hogLineViolation(thrown) {
  // The stone must cross the hog line completely.
  return thrown.inPlay && !thrown.touched && thrown.x - SHEET.stoneR < SHEET.hogX;
}

// Free guard zone: between the hog line and the tee line, outside the house.
// For the first five stones of an end (the five-rock rule), an opponent
// guard there may not be removed from play; doing so restores every stone
// to where it lay and removes the shooter.
export function inFreeGuardZone(s) {
  return s.inPlay && s.x > SHEET.hogX && s.x < SHEET.teeX && !inHouse(s);
}

export function freeGuardViolation(before, after, shooterTeam, stonesThrownThisEnd) {
  if (stonesThrownThisEnd > 5) return null;
  for (const prev of before) {
    if (prev.team === shooterTeam || !inFreeGuardZone(prev)) continue;
    const now = after.find((s) => s.id === prev.id);
    if (!now || !now.inPlay) return prev; // the guard that was removed
  }
  return null;
}

// Turn order for an end: teams alternate, hammer team throws last.
export function throwOrder(hammerTeam, stonesPerEnd) {
  const order = [];
  const first = 1 - hammerTeam;
  for (let i = 0; i < stonesPerEnd; i++) order.push(first, hammerTeam);
  return order;
}
