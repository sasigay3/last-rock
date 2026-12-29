// Last Rock — a curling duel. Shared constants: sheet geometry, teams, tuning.
// The sheet is drawn left to right: hack at the left, house at the right.
// All distances are canvas pixels in a 1280x720 logical field.

export const FIELD = { width: 1280, height: 720 };

export const SHEET = {
  left: 36,            // outer edge of the ice
  right: 1244,
  top: 148,            // side line (stones whose centre crosses it are out)
  bottom: 572,
  centreY: 360,
  hackX: 96,           // delivery point
  hogX: 742,           // far hog line: a delivered stone must cross it
  teeX: 1064,          // centre of the house (the button)
  houseR: 138,         // 12-foot ring radius
  backX: 1218,         // back line: fully past it and the stone is out
  stoneR: 13,
};

// Ring radii as fractions of the house radius: 12ft, 8ft, 4ft, button.
export const RINGS = [
  { frac: 1.0, colour: '#2e6fb7' },   // 12-foot, blue
  { frac: 0.667, colour: '#eef3f6' }, // 8-foot, white
  { frac: 0.333, colour: '#c73e3a' }, // 4-foot, red
  { frac: 0.085, colour: '#eef3f6' }, // button
];

export const TEAMS = [
  { id: 0, name: 'RED', handle: '#c73e3a', dark: '#8e2723', light: '#e8736d' },
  { id: 1, name: 'YELLOW', handle: '#e8b93c', dark: '#a97e14', light: '#f6d67c' },
];

// Physics tuning. Friction is a constant deceleration; curl is a sideways
// acceleration that grows as the stone slows, which is how real stones bend
// late. Sweeping warms the ice: less friction, less curl.
export const ICE = {
  friction: 52,          // px/s^2, plain ice
  sweptFriction: 0.89,   // multiplier while sweeping: carries ~12% farther
  curlAccel: 10.5,         // px/s^2 at full spin, late in the slide
  sweptCurl: 0.65,       // multiplier while sweeping
  restitution: 0.94,     // stone-on-stone bounciness
  stopSpeed: 4,          // below this a stone is at rest
};

// Weight (shot power) 0..100 maps to release speed on a curve, so the
// weights a skip actually calls — guard, draw, hit — spread across the
// meter instead of bunching at the light end.
export const WEIGHT = { minSpeed: 150, maxSpeed: 660, curve: 1.8 };
export function speedForWeight(w) {
  return WEIGHT.minSpeed + (WEIGHT.maxSpeed - WEIGHT.minSpeed) * Math.pow(w / 100, WEIGHT.curve);
}
export function weightForSpeed(v) {
  const frac = Math.max(0, Math.min(1, (v - WEIGHT.minSpeed) / (WEIGHT.maxSpeed - WEIGHT.minSpeed)));
  return Math.pow(frac, 1 / WEIGHT.curve) * 100;
}
export function weightForStopX(x) {
  const d = Math.max(0, x - SHEET.hackX);
  return weightForSpeed(Math.sqrt(2 * ICE.friction * d));
}

export const DIFFICULTIES = {
  club:   { label: 'Club',   angleSigma: 0.011, weightSigma: 3.4, candidates: 90 },
  skip:   { label: 'Skip',   angleSigma: 0.0055, weightSigma: 1.9, candidates: 220 },
  worlds: { label: 'Worlds', angleSigma: 0.0026, weightSigma: 1.0, candidates: 420 },
};

export const MATCH_DEFAULTS = { ends: 4, stonesPerEnd: 8, difficulty: 'skip', mode: 'ai' };
