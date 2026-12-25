// Small Web Audio sound set shared by the website and the exhibition UI.
// Independent of the game's audio engine. Nothing plays before a user gesture.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('bf-muted') === '1';

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export const isMuted = () => muted;
export function setMuted(value: boolean) {
  muted = value;
  try { localStorage.setItem('bf-muted', value ? '1' : '0'); } catch { /* optional */ }
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.8, ctx.currentTime, 0.05);
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number) {
  if (muted) return;
  const a = audio(); if (!a || !master) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur: number, vol: number, freq: number, q = 1) {
  if (muted) return;
  const a = audio(); if (!a || !master) return;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master); src.start();
}

export const sound = {
  prime: () => { audio(); },
  chime: () => { tone(880, 0.5, 'sine', 0.07); tone(1320, 0.7, 'sine', 0.045, 0.08); },
  error: () => { tone(220, 0.35, 'triangle', 0.05, 0, 160); },
  footstep: (v = 0.5) => { noise(0.05 + v * 0.02, 0.015 + v * 0.025, 900 + Math.random() * 700); tone(90 + Math.random() * 25, 0.07, 'sine', 0.01 + v * 0.015); },
  /** Heavy door on its hinges: a low creak and a breath of air. */
  door: () => { tone(70, 1.6, 'sawtooth', 0.025, 0, 52); noise(1.4, 0.05, 420, 0.7); tone(140, 0.9, 'triangle', 0.015, 0.25, 110); },
  /** A bank of gallery lights switching off: a dull relay click. */
  lightsOff: () => { noise(0.05, 0.035, 320); tone(58, 0.2, 'sine', 0.028); },
  /** Light passing through glass. */
  shimmer: () => { [1568, 2093, 2637].forEach((f, i) => tone(f, 1.4, 'sine', 0.018, i * 0.07)); },
};
