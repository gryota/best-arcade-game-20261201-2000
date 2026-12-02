// Synthesized sound: every effect is a small WebAudio oscillator phrase, so
// the game ships no audio files and plays offline.
let ctx = null;
let muted = false;
let master = null;

function ensure() {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.16;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t0 = c.currentTime + (delay || 0);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol || 0.5, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Unlock audio on the first user gesture (browsers require one). */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

/** Catch blip: pitch climbs with the combo multiplier. */
export function playCatch(multiplier) {
  const base = 520 + Math.min(multiplier, 8) * 55;
  tone(base, 0.09, 'sine', 0.5, base * 1.6);
}

/** Pearl fish: a bright two-note chime. */
export function playPearl() {
  tone(880, 0.1, 'triangle', 0.5);
  tone(1318, 0.16, 'triangle', 0.4, null, 0.07);
}

/** Hurt: a low thud plus a falling buzz. */
export function playHurt() {
  tone(160, 0.22, 'sawtooth', 0.5, 60);
  tone(90, 0.3, 'square', 0.25, 45, 0.02);
}

/** Power-up bubble: a rising arpeggio. */
export function playPower(kind) {
  const notes = kind === 'shield' ? [523, 659, 784] : kind === 'frenzy' ? [659, 784, 988, 1318] : [440, 554, 659];
  notes.forEach((f, i) => tone(f, 0.12, 'triangle', 0.45, null, i * 0.06));
}

/** Dash whoosh. */
export function playDash() {
  tone(300, 0.14, 'sine', 0.35, 900);
}

/** Depth change: a deep sonar ping. */
export function playDepth() {
  tone(220, 0.5, 'sine', 0.5, 110);
  tone(440, 0.35, 'sine', 0.25, 220, 0.08);
}

/** Game over: a slow descending line. */
export function playGameOver() {
  [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'triangle', 0.45, null, i * 0.22));
}

/** Title start: a short rising fanfare. */
export function playStart() {
  [262, 392, 523, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.4, null, i * 0.08));
}
