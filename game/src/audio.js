// Synthesised rink sound — no audio files. A stone's rumble follows its
// speed, collisions clack by impact, sweeping swishes, and the scoreboard
// gets a small chime. Everything is WebAudio noise and oscillators.

let ctx = null;
let master = null;
let rumbleGain = null;
let sweepGain = null;
let muted = false;

function ensureContext() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);

  // Looping filtered noise = the stone rumbling over pebbled ice.
  const noise = makeNoiseSource();
  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.value = 420;
  rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0;
  noise.connect(rumbleFilter).connect(rumbleGain).connect(master);
  noise.start();

  // A second, brighter noise loop for brush on ice.
  const brush = makeNoiseSource();
  const brushFilter = ctx.createBiquadFilter();
  brushFilter.type = 'bandpass';
  brushFilter.frequency.value = 2600;
  brushFilter.Q.value = 0.7;
  sweepGain = ctx.createGain();
  sweepGain.gain.value = 0;
  brush.connect(brushFilter).connect(sweepGain).connect(master);
  brush.start();
  return true;
}

function makeNoiseSource() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // soften toward brown noise
    data[i] = last * 2.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  return src;
}

export function unlockAudio() {
  if (ensureContext() && ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

// Called every frame with the fastest stone's speed and whether the
// sweepers are working.
export function updateSlideSound(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const rumble = Math.min(0.5, speed / 900) * (speed > 8 ? 1 : 0);
  rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
  sweepGain.gain.setTargetAtTime(sweeping && speed > 20 ? 0.16 : 0, t, 0.05);
}

// Granite on granite. Impact is the closing speed in px/s.
export function playClack(impact) {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  const vol = Math.min(0.85, 0.12 + impact / 520);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.07);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.15);
  // The knock underneath the ring.
  const knock = ctx.createOscillator();
  knock.type = 'triangle';
  knock.frequency.setValueAtTime(210, t);
  knock.frequency.exponentialRampToValueAtTime(90, t + 0.09);
  const kg = ctx.createGain();
  kg.gain.setValueAtTime(vol * 0.7, t);
  kg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  knock.connect(kg).connect(master);
  knock.start(t);
  knock.stop(t + 0.12);
}

export function playRelease() {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, t);
  osc.frequency.exponentialRampToValueAtTime(160, t + 0.18);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.22);
}

export function playUiClick() {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = 880;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.07);
}

// A small two-note chime when points go on the board; a low note for a blank.
// A big end also gets a swell of crowd noise from the stands.
export function playScore(points) {
  if (!ensureContext()) return;
  const t = ctx.currentTime;
  if (points >= 2) {
    const crowd = makeNoiseSource();
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    band.Q.value = 0.45;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(0.22, t + 0.35);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    crowd.connect(band).connect(cg).connect(master);
    crowd.start(t);
    crowd.stop(t + 1.7);
  }
  const notes = points > 0 ? [523.25, 659.25, 783.99] : [392, 329.63];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    const start = t + i * 0.13;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(g).connect(master);
    osc.start(start);
    osc.stop(start + 0.55);
  });
}
