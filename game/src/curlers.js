// The people on the ice. Every curler is drawn from a joint skeleton in a
// local space where +x is the way they face (down the sheet) and y=0 is
// the ice under their feet, so a pose is just a set of joint positions and
// poses can be blended (the delivery lunge rising to a stand, a sweeper
// leaning in as the call gets louder). Kits are team-coloured jackets with
// a chest stripe, dark pants with a side stripe, and two different shoes:
// the white-soled slider and the black gripper, because that difference is
// half of what makes a delivery read as a delivery.

import { TEAMS } from './config.js';

const KITS = [
  { jacket: '#d64541', jacketDark: '#93241f', jacketLight: '#ec7a72', stripe: '#f6f2ea', pants: '#20262f', pantsDark: '#141a21' },
  { jacket: '#e8b93c', jacketDark: '#b07f10', jacketLight: '#f6d67c', stripe: '#20262f', pants: '#22304a', pantsDark: '#16202f' },
];

// One variant per roster spot so the two sweepers, the thrower and the skip
// are four recognisable people, not four copies.
const ROSTER = [
  { skin: '#f0c297', hair: '#3a2a1c', hat: 'cap', beard: true },
  { skin: '#c98a5e', hair: '#191410', hat: 'band' },
  { skin: '#8a5a3b', hair: '#0f0c0a', hat: 'ponytail' },
  { skin: '#e8b98d', hair: '#6e4a26', hat: 'beanie', glasses: true },
];

export function rosterVariant(team, spot) {
  return ROSTER[(spot + team * 2) % ROSTER.length];
}

// ---- small drawing helpers ---------------------------------------------------

function capsule(g, x1, y1, x2, y2, w, colour) {
  g.strokeStyle = colour;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function disc(g, x, y, r, colour) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = colour;
  g.fill();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const gg = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${gg},${b})`;
}

// A shoe at (x, y) pointing along `angle`. The slider gets the pale Teflon
// sole plate that makes it glide; the gripper is black rubber with tread.
function drawShoe(g, x, y, angle, kind, kit) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  // Sole: the slider's pale Teflon plate with a blue edge, the gripper's
  // black rubber with red tread — readable even at match scale.
  g.fillStyle = kind === 'slider' ? '#f2f7fb' : '#11161c';
  g.beginPath();
  if (kind === 'slider') {
    // Teflon slider plate, toe kicked up at the front.
    g.moveTo(-8.5, -3.6);
    g.lineTo(7, -3.6);
    g.quadraticCurveTo(12.5, -3.4, 12, 0.4);
    g.quadraticCurveTo(11.8, 2.8, 8, 2.8);
    g.lineTo(-7, 2.8);
    g.quadraticCurveTo(-9.2, 0, -8.5, -3.6);
  } else {
    g.roundRect(-8.5, -3.4, 20, 6, 2.6);
  }
  g.closePath();
  g.fill();
  if (kind === 'slider') {
    g.strokeStyle = '#5f9fd6';
    g.lineWidth = 1.8;
    g.stroke();
  } else {
    // Gripper: red tread blocks and a heel grabber.
    g.fillStyle = 'rgba(199,62,58,0.85)';
    for (let i = 0; i < 4; i++) g.fillRect(-6.5 + i * 4.6, 0.7, 2.4, 1.5);
    g.fillStyle = '#232c38';
    g.fillRect(-9.5, -1, 3.4, 3.6);
  }
  // Upper, toe cap, heel counter.
  g.fillStyle = '#2b3542';
  g.beginPath();
  g.moveTo(-8, -2);
  g.quadraticCurveTo(-8.5, -8, -3, -8.5);
  g.quadraticCurveTo(4, -8, 9.5, -4.5);
  g.quadraticCurveTo(11.5, -2.5, 10, -2);
  g.closePath();
  g.fill();
  g.fillStyle = kit.jacket;
  g.beginPath();
  g.moveTo(4, -7.6);
  g.quadraticCurveTo(9.5, -5.5, 10.6, -2.2);
  g.lineTo(5.5, -2.2);
  g.closePath();
  g.fill();
  // Laces.
  g.strokeStyle = 'rgba(240,246,250,0.8)';
  g.lineWidth = 1.1;
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(-2.5 + i * 2.6, -8.2 + i * 0.7);
    g.lineTo(-0.8 + i * 2.6, -6.4 + i * 0.7);
    g.stroke();
  }
  g.restore();
}

// The broom: carbon shaft, coloured head, fabric pad on the ice. `head` is
// where the pad touches, `top` the end of the handle past the hands.
function drawBroom(g, head, top, kit) {
  capsule(g, top[0], top[1], head[0], head[1], 4.4, '#232c38');
  capsule(g, top[0], top[1], head[0], head[1], 1.6, 'rgba(255,255,255,0.4)');
  disc(g, top[0], top[1], 3, '#141a21');
  // Head block angled across the direction of travel, pad underneath.
  const ang = Math.atan2(head[1] - top[1], head[0] - top[0]);
  g.save();
  g.translate(head[0], head[1]);
  g.rotate(ang + Math.PI / 2);
  g.fillStyle = 'rgba(25,45,70,0.30)';
  g.beginPath();
  g.ellipse(1.5, 4.5, 15, 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = kit.jacketDark;
  g.beginPath();
  g.roundRect(-13, -5, 26, 7.5, 3);
  g.fill();
  g.fillStyle = kit.jacket;
  g.beginPath();
  g.roundRect(-13, -5, 26, 3.6, 1.8);
  g.fill();
  // Neck where the shaft meets the head, so the two read as one tool.
  disc(g, 0, -3.4, 3.6, '#232c38');
  // The fabric pad that actually polishes the ice.
  g.fillStyle = '#bcd9ee';
  g.beginPath();
  g.roundRect(-13, 2.4, 26, 3.2, 1.6);
  g.fill();
  g.restore();
}

// ---- poses -------------------------------------------------------------------
// Each pose returns the joint set. phase drives strides and scrubbing;
// intensity 0..1 is how hard the moment is (sweeping, calling, celebrating).
// Hands that hold the broom are always interpolated along the shaft, so a
// hand can never hover beside the handle it is meant to grip.

function gripPoint(top, head, t) {
  return [top[0] + (head[0] - top[0]) * t, top[1] + (head[1] - top[1]) * t];
}

function poseSweep(phase, intensity, side) {
  const stride = Math.sin(phase) * (7 + intensity * 4);
  const bob = Math.abs(Math.cos(phase)) * -2.2;
  // The scrub: brush head sweeping across the stone's path, shoulders
  // following it, hips countering — the whole body works the brush.
  const scrubPhase = phase * 1.7;
  const scrub = Math.sin(scrubPhase) * (2 + intensity * 9);
  const lean = 9 + intensity * 9;
  const hip = [-scrub * 0.22, -44 + bob];
  const shoulder = [lean + scrub * 0.4, -66 + bob + intensity * 5];
  const head = [shoulder[0] + 9, shoulder[1] - 9];
  // Brush head on the ice ahead of the stone, lifted clear when intensity
  // is 0 and the sweepers are only jogging alongside.
  const brush = [54 + Math.cos(scrubPhase) * (1.5 + intensity * 2.5),
    -3 - (1 - intensity) * 13 + side * 2 * intensity + scrub * side];
  const shaftTop = [shoulder[0] - 16, shoulder[1] + 2];
  const grip = (t) => [
    shaftTop[0] + (brush[0] - shaftTop[0]) * t,
    shaftTop[1] + (brush[1] - shaftTop[1]) * t,
  ];
  return {
    hip, shoulder, head,
    elbowNear: [shoulder[0] + 7, shoulder[1] + 17],
    handNear: grip(0.58),
    elbowFar: [shoulder[0] + 1, shoulder[1] + 15],
    handFar: grip(0.27),
    kneeNear: [13 + stride * 0.5, -23],
    footNear: [15 + stride, -2],
    kneeFar: [-9 - stride * 0.5, -24],
    footFar: [-17 - stride, -3 - Math.max(0, -Math.sin(phase)) * 5],
    shoeNear: 'gripper', shoeFar: 'slider',
    shadowRx: 31,
    broomHead: brush, broomTop: shaftTop,
  };
}

function poseDeliver(t) {
  // t 0: coiled in the hack. t 1: full delivery — front knee bent under
  // the body taking the weight on the slider, drive leg trailing straight
  // on its toe, hips low, torso leaned over the stone.
  const slide = t;
  const hip = [-6 + slide * 6, -38 + slide * 8];
  const shoulder = [4 + slide * 16, -60 + slide * 10];
  const head = [shoulder[0] + 10, shoulder[1] - 8];
  const broomHead = [-48 - slide * 4, -3];
  const broomTop = [shoulder[0] - 16, shoulder[1] + 12];
  return {
    hip, shoulder, head,
    // Throwing arm reaches down to the handle, then lifts through release.
    elbowNear: [shoulder[0] + 9, shoulder[1] + 15],
    handNear: [30 + slide * 8, -16 + slide * 4],
    // Other arm trails back, hand gripping the broom shaft for balance.
    elbowFar: [shoulder[0] - 11, shoulder[1] + 14],
    handFar: gripPoint(broomTop, broomHead, 0.3),
    kneeNear: [10 + slide * 8, -20],
    footNear: [24 + slide * 14, -2],
    kneeFar: [-13 - slide * 3, -15],
    footFar: [-30 - slide * 8, -5 - slide * 3],
    shoeNear: 'slider', shoeFar: 'gripper',
    shoeAngleFar: -0.5,
    shadowRx: 46,
    broomHead, broomTop,
  };
}

function poseCrouch(rock) {
  // Settled in the hack before the delivery: knees bent, eyes on the broom
  // at the far end, stone hand low. `rock` is a slow breathing sway.
  const hip = [-9, -40 + rock];
  const shoulder = [3, -62 + rock];
  const head = [shoulder[0] + 10, shoulder[1] - 8];
  const broomHead = [-27, -3];
  const broomTop = [shoulder[0] - 13, shoulder[1] + 14];
  return {
    hip, shoulder, head,
    elbowNear: [shoulder[0] + 7, shoulder[1] + 16],
    handNear: [13, -14],
    elbowFar: [shoulder[0] - 10, shoulder[1] + 14],
    handFar: gripPoint(broomTop, broomHead, 0.32),
    kneeNear: [9, -20],
    footNear: [20, -2],
    kneeFar: [-14, -19],
    footFar: [-25, -2],
    shoeNear: 'slider', shoeFar: 'gripper',
    shadowRx: 34,
    broomHead, broomTop,
  };
}

function poseSkip(phase, calling) {
  // Standing in the house end: broom planted, free arm pointing the line or
  // windmilling when the sweep call goes up.
  const sway = Math.sin(phase * 0.7) * 1.2;
  const hip = [0, -46];
  const shoulder = [2 + sway, -70];
  const head = [shoulder[0] + 4, shoulder[1] - 10];
  const wave = calling > 0 ? Math.sin(phase * 3.2) * 13 * calling : 0;
  // Broom angled down toward the target, head on the ice ahead — the
  // skip's pointer, not a walking stick.
  const broomHead = [28, -3];
  const broomTop = [shoulder[0] - 6, shoulder[1] + 16];
  return {
    hip, shoulder, head,
    elbowNear: calling > 0.05
      ? [shoulder[0] + 15, shoulder[1] - 14]
      : [shoulder[0] + 13, shoulder[1] + 8],
    handNear: calling > 0.05
      ? [shoulder[0] + 20 + wave, shoulder[1] - 34]
      : [shoulder[0] + 27, shoulder[1] + 1],
    elbowFar: [shoulder[0] - 6, shoulder[1] + 18],
    handFar: gripPoint(broomTop, broomHead, 0.4),
    kneeNear: [7, -24],
    footNear: [11, -2],
    kneeFar: [-7, -24],
    footFar: [-12, -2],
    shoeNear: 'gripper', shoeFar: 'gripper',
    shadowRx: 27,
    broomHead, broomTop,
  };
}

function poseWatch(phase, folded) {
  const sway = Math.sin(phase * 0.6 + 1.7) * 1.1;
  const hip = [0, -46];
  const shoulder = [1 + sway, -70];
  const head = [shoulder[0] + 4, shoulder[1] - 10];
  // The broom never vanishes: angled down ahead of the feet, far hand on
  // the shaft; the near arm folds across the chest when watching the
  // other skip work.
  const broomHead = [23, -3];
  const broomTop = [shoulder[0] - 6, shoulder[1] + 16];
  return {
    hip, shoulder, head,
    elbowNear: folded ? [shoulder[0] + 11, shoulder[1] + 14] : [shoulder[0] + 8, shoulder[1] + 16],
    handNear: folded ? [shoulder[0] - 4, shoulder[1] + 16] : [shoulder[0] + 6, shoulder[1] + 31],
    elbowFar: [shoulder[0] - 6, shoulder[1] + 18],
    handFar: gripPoint(broomTop, broomHead, 0.4),
    kneeNear: [6, -24],
    footNear: [10, -2],
    kneeFar: [-6, -24],
    footFar: [-11, -2],
    shoeNear: 'gripper', shoeFar: 'gripper',
    shadowRx: 27,
    broomHead, broomTop,
  };
}

function poseCelebrate(phase) {
  const hop = Math.abs(Math.sin(phase * 2.2)) * -6;
  const hip = [0, -46 + hop];
  const shoulder = [1, -70 + hop];
  const head = [shoulder[0] + 4, shoulder[1] - 10];
  // Both arms up, broom raised in the far hand like a trophy.
  const handFar = [shoulder[0] - 18, shoulder[1] - 28];
  return {
    hip, shoulder, head,
    elbowNear: [shoulder[0] + 14, shoulder[1] - 14],
    handNear: [shoulder[0] + 19, shoulder[1] - 30],
    elbowFar: [shoulder[0] - 14, shoulder[1] - 13],
    handFar,
    kneeNear: [8, -24 + hop * 0.4],
    footNear: [13, -2 + hop],
    kneeFar: [-8, -24 + hop * 0.4],
    footFar: [-13, -2 + hop * 0.7],
    shoeNear: 'gripper', shoeFar: 'gripper',
    shadowRx: 27,
    broomHead: [handFar[0] - 7, handFar[1] - 25],
    broomTop: gripPoint(handFar, [handFar[0] - 7, handFar[1] - 25], -0.55),
  };
}

export const POSES = {
  sweep: poseSweep,
  deliver: poseDeliver,
  crouch: poseCrouch,
  skip: poseSkip,
  watch: poseWatch,
  celebrate: poseCelebrate,
};

// Blend two joint sets — the delivery rising to a stand, a crouch unfolding
// into the lunge. Non-joint fields come from the destination pose.
export function blendPoses(a, b, t) {
  const out = { ...b };
  for (const key of Object.keys(b)) {
    if (Array.isArray(a[key]) && Array.isArray(b[key])) {
      out[key] = [a[key][0] + (b[key][0] - a[key][0]) * t,
                  a[key][1] + (b[key][1] - a[key][1]) * t];
    }
  }
  return out;
}

// ---- the figure itself ---------------------------------------------------------

function drawHead(g, head, kit, variant, effort) {
  const [hx, hy] = head;
  // Ponytail swings behind the head.
  if (variant.hat === 'ponytail') {
    capsule(g, hx - 6.5, hy - 5, hx - 16, hy + 12, 6, variant.hair);
    disc(g, hx - 6.5, hy - 6, 3.6, kit.jacket);
  }
  // Face in three-quarter profile, looking down the sheet.
  disc(g, hx, hy, 8.6, variant.skin);
  g.fillStyle = shade(variant.skin, 0.88);
  g.beginPath();
  g.arc(hx - 2.5, hy + 2, 8.6, Math.PI * 0.55, Math.PI * 1.25);
  g.fill();
  // Nose, ear, eye, brow, mouth. Effort tightens the brow and opens the
  // mouth — sweepers shout, and it should show.
  g.fillStyle = variant.skin;
  g.beginPath();
  g.moveTo(hx + 8.6, hy - 0.5);
  g.lineTo(hx + 11.4, hy + 2.2);
  g.lineTo(hx + 8.2, hy + 3.4);
  g.closePath();
  g.fill();
  disc(g, hx - 1.5, hy + 1, 2.4, shade(variant.skin, 0.9));
  disc(g, hx + 5.2, hy - 1.6, 1.35, '#20262f');
  capsule(g, hx + 2.6, hy - 4.6 - effort * 0.6, hx + 7.6, hy - 3.6 - effort * 1.6, 1.7, variant.hair);
  if (effort > 0.45) {
    g.fillStyle = '#7a3b30';
    g.beginPath();
    g.ellipse(hx + 6.4, hy + 5.6, 2.1, 2.7, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    capsule(g, hx + 4.4, hy + 5.8, hx + 7.8, hy + 5.2, 1.4, shade(variant.skin, 0.62));
  }
  // Rosy cheek from the cold.
  disc(g, hx + 3.4, hy + 3.2, 2.6, 'rgba(224,110,95,0.35)');
  if (variant.beard) {
    g.fillStyle = variant.hair;
    g.beginPath();
    g.arc(hx + 2.2, hy + 3.4, 6.4, Math.PI * 0.08, Math.PI * 0.78);
    g.quadraticCurveTo(hx + 1, hy + 9.6, hx - 3.4, hy + 6.2);
    g.closePath();
    g.fill();
    // Mouth stays visible through the beard when shouting.
    if (effort > 0.45) disc(g, hx + 6.2, hy + 5.4, 1.7, '#7a3b30');
  }
  if (variant.glasses) {
    g.strokeStyle = '#20262f';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(hx + 5.2, hy - 1.4, 3.6, 0, Math.PI * 2);
    g.stroke();
    capsule(g, hx + 1.8, hy - 2.2, hx - 3.5, hy - 2.8, 1.4, '#20262f');
  }

  if (variant.hat === 'cap') {
    g.fillStyle = kit.jacketDark;
    g.beginPath();
    g.arc(hx - 0.5, hy - 2.6, 9.8, Math.PI * 1.02, Math.PI * 2.04);
    g.quadraticCurveTo(hx + 4, hy - 6.4, hx - 9.6, hy - 4.6);
    g.closePath();
    g.fill();
    g.fillStyle = kit.jacket;
    g.beginPath();
    g.ellipse(hx + 10.5, hy - 4.4, 7.6, 2.7, 0.12, 0, Math.PI * 2);
    g.fill();
    disc(g, hx - 0.5, hy - 12, 2.2, kit.stripe);
    // Team badge on the cap front.
    disc(g, hx + 4.6, hy - 7.6, 2.1, kit.stripe);
  } else if (variant.hat === 'band') {
    g.strokeStyle = kit.jacket;
    g.lineWidth = 5.5;
    g.beginPath();
    g.arc(hx, hy - 1.6, 9.2, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
    // Hair above the band, kept clear of the eyes.
    g.fillStyle = variant.hair;
    g.beginPath();
    g.arc(hx - 0.6, hy - 4.8, 9.2, Math.PI * 1.1, Math.PI * 1.9);
    g.quadraticCurveTo(hx, hy - 10.2, hx - 9.6, hy - 6.4);
    g.closePath();
    g.fill();
  } else if (variant.hat === 'beanie') {
    g.fillStyle = kit.jacketDark;
    g.beginPath();
    g.arc(hx - 0.4, hy - 2.8, 10.1, Math.PI * 0.98, Math.PI * 2.02);
    g.quadraticCurveTo(hx, hy - 7.2, hx - 10.2, hy - 4.4);
    g.closePath();
    g.fill();
    g.fillStyle = kit.stripe;
    g.beginPath();
    g.roundRect(hx - 10.4, hy - 8.8, 20.8, 4.4, 2.2);
    g.fill();
    disc(g, hx - 0.4, hy - 13.8, 4.1, kit.stripe);
  } else {
    // Ponytail variant: hair swept back, no hat.
    g.fillStyle = variant.hair;
    g.beginPath();
    g.arc(hx - 1, hy - 2.2, 9.7, Math.PI * 0.95, Math.PI * 2.0);
    g.quadraticCurveTo(hx + 2, hy - 7.4, hx - 10.2, hy - 3.6);
    g.closePath();
    g.fill();
  }
}

function drawTorso(g, hip, shoulder, kit) {
  // Jacket as a tapered shape along the hip→shoulder line, wider at the
  // shoulders, with a gradient so the light falls from above the sheet.
  const dx = shoulder[0] - hip[0];
  const dy = shoulder[1] - hip[1];
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const hipW = 10.5;
  const shoW = 13;
  const grad = g.createLinearGradient(hip[0], hip[1], shoulder[0], shoulder[1]);
  grad.addColorStop(0, kit.jacketDark);
  grad.addColorStop(0.55, kit.jacket);
  grad.addColorStop(1, kit.jacketLight);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(hip[0] - px * hipW, hip[1] - py * hipW);
  g.quadraticCurveTo(
    hip[0] + dx * 0.5 - px * (hipW + 2.5), hip[1] + dy * 0.5 - py * (hipW + 2.5),
    shoulder[0] - px * shoW, shoulder[1] - py * shoW);
  g.quadraticCurveTo(
    shoulder[0] + px * 2, shoulder[1] + py * 2 - 4,
    shoulder[0] + px * shoW, shoulder[1] + py * shoW);
  g.quadraticCurveTo(
    hip[0] + dx * 0.5 + px * (hipW + 2.5), hip[1] + dy * 0.5 + py * (hipW + 2.5),
    hip[0] + px * hipW, hip[1] + py * hipW);
  g.quadraticCurveTo(hip[0], hip[1] + 5, hip[0] - px * hipW, hip[1] - py * hipW);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(12,20,30,0.35)';
  g.lineWidth = 1.2;
  g.stroke();
  // Chest stripe across the jacket, following the torso.
  const stripeAt = (t) => [hip[0] + dx * t, hip[1] + dy * t];
  const s0 = stripeAt(0.62);
  const s1 = stripeAt(0.8);
  g.fillStyle = kit.stripe;
  g.beginPath();
  g.moveTo(s0[0] - px * 11.6, s0[1] - py * 11.6);
  g.lineTo(s1[0] - px * 12, s1[1] - py * 12);
  g.lineTo(s1[0] + px * 12, s1[1] + py * 12);
  g.lineTo(s0[0] + px * 11.6, s0[1] + py * 11.6);
  g.closePath();
  g.fill();
  // Zipper and collar.
  capsule(g, hip[0] + px * 3, hip[1] + py * 3 + 2, shoulder[0] + px * 3.4, shoulder[1] + py * 3.4, 1.6, 'rgba(20,28,38,0.55)');
  capsule(g, shoulder[0] - px * 7, shoulder[1] - py * 7, shoulder[0] + px * 7, shoulder[1] + py * 7, 5, kit.jacketDark);
  // Waistband over the pants.
  capsule(g, hip[0] - px * hipW, hip[1] - py * hipW, hip[0] + px * hipW, hip[1] + py * hipW, 5, kit.jacketDark);
}

function drawArm(g, shoulder, elbow, hand, kit, near) {
  const sleeve = near ? kit.jacket : kit.jacketDark;
  capsule(g, shoulder[0], shoulder[1], elbow[0], elbow[1], 11, sleeve);
  // Cuff stripe, then forearm in the darker sleeve tone.
  capsule(g, elbow[0], elbow[1], hand[0], hand[1], 9.5, near ? shade(kit.jacket, 0.88) : kit.jacketDark);
  capsule(g,
    elbow[0] + (hand[0] - elbow[0]) * 0.72, elbow[1] + (hand[1] - elbow[1]) * 0.72,
    elbow[0] + (hand[0] - elbow[0]) * 0.86, elbow[1] + (hand[1] - elbow[1]) * 0.86,
    10.5, kit.stripe);
  // Glove with a thumb bump, not a plain black ball.
  disc(g, hand[0], hand[1], 5.2, '#2c3644');
  disc(g, hand[0] + 3.4, hand[1] - 2.6, 2.5, '#2c3644');
  disc(g, hand[0] - 1.2, hand[1] - 1.6, 1.7, 'rgba(255,255,255,0.22)');
  disc(g, hand[0] - 1.2, hand[1] - 1.4, 1.8, 'rgba(255,255,255,0.25)');
}

function drawLeg(g, hip, knee, foot, kit, near, shoeKind, shoeAngle = 0) {
  const pants = near ? kit.pants : kit.pantsDark;
  capsule(g, hip[0], hip[1] + 2, knee[0], knee[1], 13, pants);
  capsule(g, knee[0], knee[1], foot[0], foot[1] - 4, 11, pants);
  // Side stripe down the near leg.
  if (near) {
    capsule(g, hip[0] + 3.5, hip[1] + 3, knee[0] + 3.5, knee[1], 2.4, kit.jacket);
    capsule(g, knee[0] + 3.2, knee[1], foot[0] + 2.6, foot[1] - 5, 2.2, kit.jacket);
  }
  drawShoe(g, foot[0], foot[1], shoeAngle, shoeKind, kit);
}

// Draw one curler. opts: team, spot (roster variant), pose (joint set),
// scale, facing (1 down-sheet, -1 back), effort 0..1 for the face,
// shadow (default true).
export function drawCurler(g, x, y, opts) {
  const kit = KITS[opts.team];
  const variant = rosterVariant(opts.team, opts.spot ?? 0);
  const pose = opts.pose;
  const scale = opts.scale ?? 1;
  const facing = opts.facing ?? 1;
  g.save();
  g.translate(x, y);
  if (opts.shadow !== false) {
    const rx = (pose.shadowRx ?? 27) * scale;
    g.beginPath();
    g.ellipse(4 * facing, 3, rx, rx * 0.21, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(25,45,70,0.18)';
    g.fill();
    g.beginPath();
    g.ellipse(2 * facing, 2, rx * 0.62, rx * 0.13, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(25,45,70,0.14)';
    g.fill();
    // Contact shadow under each shoe, grounding the figure on the ice.
    for (const foot of [pose.footNear, pose.footFar]) {
      g.beginPath();
      g.ellipse(x + foot[0] * facing * scale, y + 2.5 * scale, 11 * scale, 3 * scale, 0, 0, Math.PI * 2);
      g.fillStyle = 'rgba(25,45,70,0.22)';
      g.fill();
    }
  }
  g.scale(facing * scale, scale);

  const { hip, shoulder, head } = pose;
  // Far side first, so the near limbs overlap it.
  drawLeg(g, [hip[0] - 2, hip[1]], pose.kneeFar, pose.footFar, kit, false, pose.shoeFar, pose.shoeAngleFar ?? 0);
  if (pose.broomHead && pose.broomTop) drawBroom(g, pose.broomHead, pose.broomTop, kit);
  drawArm(g, [shoulder[0] - 3, shoulder[1] + 2], pose.elbowFar, pose.handFar, kit, false);
  drawTorso(g, hip, shoulder, kit);
  drawLeg(g, [hip[0] + 2, hip[1]], pose.kneeNear, pose.footNear, kit, true, pose.shoeNear, pose.shoeAngleNear ?? 0);
  // Neck, then head above the collar.
  capsule(g, shoulder[0] + 2, shoulder[1] - 2, head[0] - 2, head[1] + 6, 7, variant.skin);
  drawHead(g, head, kit, variant, opts.effort ?? 0);
  drawArm(g, [shoulder[0] + 3, shoulder[1] + 1], pose.elbowNear, pose.handNear, kit, true);
  g.restore();
}

// Ice spray kicked up by a working brush (or a slider shoe): deterministic
// droplets from the clock, so no particle state to keep.
export function drawIceSpray(g, x, y, timeMs, intensity, dir = 1) {
  if (intensity <= 0.05) return;
  g.save();
  for (let i = 0; i < 16; i++) {
    const seed = i * 137.5;
    const life = ((timeMs / 340) + (seed % 1)) % 1;
    const vx = (-26 - (seed % 23)) * dir;
    const vy = -34 - (seed % 29);
    const px = x + vx * life * intensity;
    const py = y + vy * life + 95 * life * life;
    g.beginPath();
    g.arc(px, py, 1.6 * (1 - life) + 0.5, 0, Math.PI * 2);
    g.fillStyle = `rgba(235,246,252,${0.75 * (1 - life) * intensity})`;
    g.fill();
  }
  g.restore();
}

// Mini bust for the scoreboard: head, cap and jacket shoulders in team kit.
export function drawBust(g, x, y, team, spot = 0) {
  const kit = KITS[team];
  const variant = rosterVariant(team, spot);
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, 0, 17, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fill();
  g.strokeStyle = TEAMS[team].handle;
  g.lineWidth = 2;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 15.5, 0, Math.PI * 2);
  g.clip();
  // Shoulders.
  g.fillStyle = kit.jacket;
  g.beginPath();
  g.ellipse(0, 17, 15, 10, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.fillStyle = kit.stripe;
  g.fillRect(-15, 11.5, 30, 3.2);
  drawHead(g, [1, -3], kit, variant, 0);
  g.restore();
}
