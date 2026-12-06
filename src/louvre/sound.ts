// Procedural Web Audio: no sound files needed.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let drone: { gain: GainNode; oscs: OscillatorNode[] } | null = null;
let heart: { gain: GainNode; timer: number } | null = null;
let muted = false;
let effects: GainNode | null = null; // sound-effects bus, separate from the music bus
let effectsLevel = (() => { try { const v = Number(localStorage.getItem('lg-sfx-volume')); return localStorage.getItem('lg-sfx-volume') !== null && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; } catch { return 1; } })();

function audio() {
  if (typeof AudioContext !== 'function') return null;
  try {
    ctx ??= new AudioContext();
    if (!master) { master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination); }
    if (!effects) { effects = ctx.createGain(); effects.gain.value = effectsLevel; effects.connect(master); }
    void ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

export function setMuted(value: boolean) {
  muted = value;
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.8, ctx.currentTime, 0.05);
}
export const isMuted = () => muted;

/** Sound-effects volume 0–1 (footsteps, radio, alarms, UI); music has its own control. */
export function setEffectsVolume(v: number) {
  effectsLevel = Math.max(0, Math.min(1, v));
  try { localStorage.setItem('lg-sfx-volume', String(effectsLevel)); } catch { /* optional */ }
  if (effects && ctx) effects.gain.setTargetAtTime(effectsLevel, ctx.currentTime, 0.05);
}
export const effectsVolume = () => effectsLevel;

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slide?: number) {
  const a = audio(); if (!a || !effects) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(effects); o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur: number, vol: number, filterFreq = 1200) {
  const a = audio(); if (!a || !effects) return;
  const buffer = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource(); src.buffer = buffer;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(effects); src.start();
}

export const sfx = {
  prime: () => { audio(); },
  chime: () => { tone(880, 0.5, 'sine', 0.08); tone(1320, 0.7, 'sine', 0.05, 0.08); },
  stamp: () => { tone(523, 0.18, 'triangle', 0.08); tone(784, 0.35, 'triangle', 0.07, 0.1); tone(1046, 0.5, 'sine', 0.05, 0.2); },
  alarm: () => { tone(660, 0.18, 'square', 0.035); tone(880, 0.18, 'square', 0.035, 0.2); tone(660, 0.18, 'square', 0.035, 0.4); },
  success: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.06, i * 0.08)); },
  error: () => { tone(220, 0.35, 'sawtooth', 0.05, 0, 140); },
  radio: () => { noise(0.25, 0.06, 2400); },
  static: () => { noise(1.1, 0.12, 1800); },
  sting: () => { tone(110, 1.6, 'sawtooth', 0.07, 0, 55); tone(233, 1.4, 'sine', 0.05, 0.05, 116); noise(0.6, 0.08, 400); },
  seal: () => { [392, 494, 587, 784].forEach((f, i) => tone(f, 1.2, 'sine', 0.05, i * 0.12)); tone(98, 2, 'sine', 0.08); },
  whisper: () => { noise(1.4, 0.05, 5200); },
  step: () => { noise(0.05, 0.03, 300); },
  /** Heel strike on marble / parquet; louder and sharper when sprinting. */
  footstep: (v = 0.6) => { noise(0.045 + v * 0.02, 0.018 + v * 0.03, 900 + Math.random() * 900); tone(90 + Math.random() * 25, 0.07, 'sine', 0.012 + v * 0.02); },
  land: () => { noise(0.09, 0.06, 500); tone(70, 0.14, 'sine', 0.05); },
};

export function startDrone() {
  const a = audio(); if (!a || !effects || drone) return;
  const gain = a.createGain(); gain.gain.value = 0;
  const oscs = [55, 55.4, 82.5, 110.7].map((f, i) => {
    const o = a.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f;
    o.connect(gain); o.start(); return o;
  });
  gain.connect(effects);
  gain.gain.setTargetAtTime(0.045, a.currentTime, 2);
  drone = { gain, oscs };
}

export function stopDrone() {
  if (!drone || !ctx) return;
  const d = drone; drone = null;
  d.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  setTimeout(() => d.oscs.forEach(o => o.stop()), 1500);
  setHeartbeat(0);
}

/** 0 = silent, 1 = pounding. */
export function setHeartbeat(level: number) {
  const a = audio(); if (!a || !effects) return;
  if (level <= 0.05) { if (heart) { clearTimeout(heart.timer); heart = null; } return; }
  if (heart) { heart.gain.gain.value = level; return; }
  const gain = a.createGain(); gain.gain.value = level; gain.connect(effects);
  const beat = () => {
    if (!heart) return;
    const t = a.currentTime;
    for (const [d, f] of [[0, 62], [0.18, 52]]) {
      const o = a.createOscillator(); const g = a.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.22, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.16);
      o.connect(g).connect(heart.gain); o.start(t + d); o.stop(t + d + 0.2);
    }
    heart.timer = window.setTimeout(beat, 1100 - heart.gain.gain.value * 600);
  };
  heart = { gain, timer: 0 };
  beat();
}

/** Shared context + master bus for the adaptive score (music.ts). */
export function audioBus() {
  const a = audio();
  return a && master ? { ctx: a, master } : null;
}
