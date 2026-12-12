// Tiny WebAudio synth for Emberdeep: every sound is an oscillator, so the
// game ships no audio files and plays with no network request.
let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function ensureAudio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  if (muted || !ctx) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; a failure never stops the game.
  }
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.05); },
  play() { tone(520, 0.09, 'triangle', 0.07); tone(780, 0.12, 'sine', 0.05, 0.05); },
  hit() { tone(180, 0.12, 'sawtooth', 0.09); tone(90, 0.16, 'square', 0.06, 0.02); },
  block() { tone(320, 0.1, 'triangle', 0.06); },
  coin() { tone(988, 0.08, 'sine', 0.06); tone(1319, 0.14, 'sine', 0.06, 0.07); },
  heal() { tone(523, 0.12, 'sine', 0.05); tone(659, 0.12, 'sine', 0.05, 0.08); tone(784, 0.2, 'sine', 0.05, 0.16); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, i * 0.11)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.05, i * 0.14)); },
  relic() { tone(880, 0.1, 'sine', 0.06); tone(1175, 0.16, 'sine', 0.06, 0.08); tone(1568, 0.24, 'sine', 0.05, 0.16); },
};
