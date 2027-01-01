import { audioBus } from './sound';

/**
 * Adaptive score, generated live in the browser (no audio files).
 *
 * Every part of the museum has its own musical identity — modes, instruments and tempo
 * chosen to match the collection and the architecture around it — and the reverb follows
 * the room you stand in: tight in a small cabinet, cathedral-long in the Grande Galerie.
 * Each style rotates through sections and chord progressions so it never loops the same bar.
 */

export type StyleId =
  | 'title' | 'courtyard' | 'hall' | 'medieval' | 'egyptian' | 'near-east' | 'classical' | 'renaissance'
  | 'royal' | 'romantic' | 'northern' | 'sculpture' | 'oceania' | 'night' | 'heist' | 'detective';

type Instrument = 'pluck' | 'harpsichord' | 'piano' | 'bell' | 'flute' | 'chant' | 'marimba' | 'santur' | 'brass';
interface Style {
  label: string;
  bpm: number;
  beats: number; // beats per bar
  root: number; // MIDI note
  scale: number[];
  progressions: number[][]; // scale degrees per bar
  pad?: 'warm' | 'glass' | 'dark' | 'organ' | 'strings';
  drone?: boolean;
  arp?: { inst: Instrument; pattern: number[]; per: 1 | 2 | 4; octave: number };
  theme?: { inst: Instrument; phrases: Array<Array<number | null>> };
  melody?: { inst: Instrument; density: number; octave: number };
  bass?: { pattern: number[]; inst: 'pluck' | 'pizz' | 'sub' };
  perc?: 'frame' | 'tick' | 'brush' | 'pulse' | 'tabla';
  level: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11]; const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10]; const LYDIAN = [0, 2, 4, 6, 7, 9, 11]; const MIXO = [0, 2, 4, 5, 7, 9, 10];
const PHRYG_DOM = [0, 1, 4, 5, 7, 8, 10]; const HIJAZ = [0, 1, 4, 5, 7, 8, 11];
const PENTA = [0, 2, 4, 7, 9, 12, 14];

export const STYLES: Record<StyleId, Style> = {
  title: {
    label: 'After Hours at the Louvre', bpm: 76, beats: 4, root: 57, scale: MINOR,
    progressions: [[0, 5, 2, 6, 0, 3, 5, 4]], pad: 'strings',
    arp: { inst: 'piano', pattern: [0, 4, 2, 4, 7, 4, 2, 4], per: 4, octave: -1 },
    bass: { pattern: [0, -1], inst: 'pizz' }, level: 0.95,
    theme: { inst: 'piano', phrases: [
      [7, null, 9, 11, 10, null, 9, null],
      [7, null, null, null, 4, null, 5, null],
      [9, null, 11, 12, 11, null, 9, null],
      [8, null, null, null, 6, null, null, null],
      [7, null, 9, 11, 14, null, 12, null],
      [10, null, 9, null, 7, null, null, null],
      [9, null, 7, null, 5, null, 4, null],
      [6, null, null, 8, 11, null, null, null],
    ] },
  },
  courtyard: { label: 'Glass and sunlight (Cour Napoléon)', bpm: 96, beats: 4, root: 60, scale: LYDIAN, progressions: [[0, 4, 5, 3], [0, 1, 4, 0], [5, 4, 0, 1]], pad: 'glass', arp: { inst: 'bell', pattern: [0, 4, 7, 9, 7, 4], per: 4, octave: 1 }, melody: { inst: 'marimba', density: 0.3, octave: 1 }, perc: 'tick', level: 0.75 },
  hall: { label: 'Under the pyramid (Hall Napoléon)', bpm: 80, beats: 4, root: 53, scale: LYDIAN, progressions: [[0, 1, 0, 4], [3, 4, 0, 0]], pad: 'glass', arp: { inst: 'bell', pattern: [0, 7, 4, 11], per: 2, octave: 2 }, level: 0.7 },
  medieval: { label: 'Medieval Louvre (moat & crypts)', bpm: 58, beats: 4, root: 50, scale: DORIAN, progressions: [[0, 0, 6, 0], [0, 3, 6, 0]], pad: 'organ', drone: true, melody: { inst: 'chant', density: 0.55, octave: 1 }, level: 0.85 },
  egyptian: { label: 'Egyptian antiquities', bpm: 84, beats: 4, root: 52, scale: PHRYG_DOM, progressions: [[0, 1, 0, 6], [0, 5, 1, 0]], drone: true, arp: { inst: 'pluck', pattern: [0, 1, 4, 1, 0, 6, 4, 1], per: 2, octave: 1 }, melody: { inst: 'flute', density: 0.35, octave: 2 }, perc: 'frame', level: 0.8 },
  'near-east': { label: 'Mesopotamia, Iran & Islamic art', bpm: 70, beats: 4, root: 50, scale: HIJAZ, progressions: [[0, 1, 0, 4], [3, 1, 0, 0]], drone: true, arp: { inst: 'santur', pattern: [0, 2, 1, 2, 0, 4, 3, 1], per: 4, octave: 1 }, perc: 'tabla', level: 0.75 },
  classical: { label: 'Greek & Roman sculpture', bpm: 76, beats: 4, root: 57, scale: DORIAN, progressions: [[0, 3, 4, 0], [0, 6, 3, 4]], pad: 'warm', arp: { inst: 'pluck', pattern: [0, 2, 4, 2, 7, 4], per: 2, octave: 0 }, melody: { inst: 'flute', density: 0.3, octave: 1 }, level: 0.75 },
  renaissance: { label: 'Italian Renaissance paintings', bpm: 88, beats: 4, root: 55, scale: MAJOR, progressions: [[0, 4, 5, 3], [0, 3, 4, 0], [5, 1, 4, 0]], pad: 'strings', arp: { inst: 'harpsichord', pattern: [0, 4, 2, 4, 7, 4, 2, 4], per: 4, octave: 0 }, melody: { inst: 'flute', density: 0.4, octave: 1 }, bass: { pattern: [0, -1, 4, -1], inst: 'pluck' }, level: 0.8 },
  royal: { label: 'Royal apartments & Galerie d’Apollon', bpm: 100, beats: 4, root: 57, scale: MAJOR, progressions: [[0, 4, 0, 4], [3, 4, 0, 0], [5, 1, 4, 0]], pad: 'strings', arp: { inst: 'harpsichord', pattern: [0, 2, 4, 7, 4, 2, 0, 4], per: 4, octave: 0 }, bass: { pattern: [0, 4, 0, 4], inst: 'pluck' }, melody: { inst: 'brass', density: 0.25, octave: 1 }, level: 0.75 },
  romantic: { label: '19th-century French painting', bpm: 96, beats: 3, root: 51, scale: MAJOR, progressions: [[0, 5, 3, 4], [0, 2, 5, 4], [3, 4, 0, 0]], pad: 'warm', arp: { inst: 'piano', pattern: [0, 4, 7], per: 1, octave: 1 }, melody: { inst: 'piano', density: 0.4, octave: 2 }, bass: { pattern: [0, -1, -1], inst: 'sub' }, level: 0.8 },
  northern: { label: 'Flemish & Dutch masters', bpm: 80, beats: 4, root: 53, scale: MIXO, progressions: [[0, 6, 3, 0], [0, 4, 6, 0]], pad: 'warm', arp: { inst: 'pluck', pattern: [0, 2, 4, 2], per: 2, octave: 0 }, melody: { inst: 'flute', density: 0.5, octave: 1 }, level: 0.75 },
  sculpture: { label: 'French sculpture courts', bpm: 56, beats: 4, root: 58, scale: MAJOR, progressions: [[0, 3, 0, 4], [5, 3, 0, 0]], pad: 'glass', melody: { inst: 'piano', density: 0.22, octave: 1 }, level: 0.7 },
  oceania: { label: 'Arts of Africa, Asia, Oceania & the Americas', bpm: 92, beats: 4, root: 55, scale: PENTA, progressions: [[0, 3, 4, 0]], arp: { inst: 'marimba', pattern: [0, 2, 4, 2, 5, 4], per: 4, octave: 0 }, perc: 'frame', level: 0.7 },
  night: { label: 'Footsteps in the Dark', bpm: 64, beats: 4, root: 50, scale: MINOR, progressions: [[0, 1, 5, 4]], pad: 'dark', bass: { pattern: [0, -1, 4, -1], inst: 'pizz' }, theme: { inst: 'bell', phrases: [[11, null, null, null, 8, null, null, null], [null, null, 7, null, null, null, null, null], [12, null, null, null, 9, null, null, null], [null, null, 6, null, null, null, null, null]] }, level: 0.8 },
  heist: { label: 'The Empty Frame', bpm: 108, beats: 4, root: 50, scale: DORIAN, progressions: [[0, 5, 3, 4]], pad: 'warm', bass: { pattern: [0, -1, 7, 4, -1, 0, 2, -1], inst: 'pizz' }, arp: { inst: 'marimba', pattern: [0, 4, 7, 2], per: 2, octave: 1 }, perc: 'pulse', level: 0.75 },
  detective: { label: 'A Detail Out of Place', bpm: 84, beats: 3, root: 55, scale: MINOR, progressions: [[0, 3, 5, 4]], pad: 'warm', arp: { inst: 'piano', pattern: [0, 4, 2], per: 2, octave: 0 }, bass: { pattern: [0, -1, 4], inst: 'pizz' }, melody: { inst: 'marimba', density: 0.5, octave: 1 }, perc: 'brush', level: 0.8 },
};

/** Which style plays where. */
export function styleFor(mode: string, collection: string | undefined, level: number): StyleId {
  if (mode === 'menu') return 'title';
  if (mode === 'story') return 'night';
  if (mode === 'security') return 'heist';
  if (mode === 'daily') return 'detective';
  switch (collection) {
    case 'courtyard': return 'courtyard';
    case 'hall': case 'passage': case 'auditorium': case 'temporary': return 'hall';
    case 'medieval': case 'sphinxCrypt': case 'medievalTreasury': return 'medieval';
    case 'egyptian': case 'egyptianChrono': return 'egyptian';
    case 'mesopotamia': case 'khorsabad': case 'iran': case 'islamic': return 'near-east';
    case 'greekArchaic': case 'greekClassical': case 'caryatids': case 'roman': case 'greekVases': case 'victoryStair': return 'classical';
    case 'italianPaintings': case 'grandeGalerie': case 'salonCarre': case 'statesRoom': case 'italianSculpture': case 'renaissanceArts': return 'renaissance';
    case 'apollo': case 'royalFurniture': case 'frenchEarly': case 'medici': return 'royal';
    case 'frenchPaintings': case 'paintingsGrand': case 'spanish': case 'british': case 'napoleonIII': return 'romantic';
    case 'northernEarly': case 'northernLate': return 'northern';
    case 'frenchSculpture': case 'frenchSculptureCourt': case 'europeSculpture': return 'sculpture';
    case 'africaOceania': return 'oceania';
    default: return level < 0 ? 'medieval' : 'renaissance';
  }
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

class Score {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null; // music volume
  private dry: GainNode | null = null;
  private wet: GainNode | null = null;
  private verbs: ConvolverNode[] = [];
  private verbGains: GainNode[] = [];
  private activeVerb = 0;
  private verbSeconds = 0;
  private styleGain: GainNode | null = null;
  private style: Style | null = null;
  private styleId: StyleId | null = null;
  private timer = 0;
  private nextTime = 0;
  private step = 0; // eighth-note steps
  private bar = 0;
  private prog: number[] = [0];
  private melodyNote = 0;
  private enabled = true;
  private intensity = 0;

  get current() { return this.styleId; }
  get label() { return this.style?.label ?? ''; }
  get on() { return this.enabled; }

  private ensure() {
    if (this.ctx) return true;
    const bus = audioBus();
    if (!bus) return false;
    const { ctx, master } = bus;
    this.ctx = ctx;
    this.bus = ctx.createGain(); this.bus.gain.value = this.enabled ? 0.55 * this.volume : 0;
    this.dry = ctx.createGain(); this.dry.gain.value = 0.8;
    this.wet = ctx.createGain(); this.wet.gain.value = 0.35;
    this.bus.connect(this.dry).connect(master);
    this.verbs = [ctx.createConvolver(), ctx.createConvolver()];
    this.verbGains = this.verbs.map((v, i) => { const g = ctx.createGain(); g.gain.value = i === 0 ? 1 : 0; this.bus!.connect(v); v.connect(g).connect(this.wet!); return g; });
    this.activeVerb = 1;
    this.wet.connect(master);
    this.setSpace(2.2, 0.3);
    return true;
  }

  /** Reverb that matches the architecture: decay seconds and wet level. */
  setSpace(seconds: number, wetLevel: number) {
    if (!this.ensure() || !this.ctx || !this.wet) return;
    this.wet.gain.setTargetAtTime(wetLevel, this.ctx.currentTime, 0.8);
    if (Math.abs(seconds - this.verbSeconds) < 0.25) return;
    this.verbSeconds = seconds;
    const rate = this.ctx.sampleRate; const len = Math.floor(rate * seconds);
    const ir = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
    }
    // Swap convolvers so the change never clicks.
    this.activeVerb = 1 - this.activeVerb;
    this.verbs[this.activeVerb].buffer = ir;
    const now = this.ctx.currentTime;
    this.verbGains.forEach((g, i) => g.gain.setTargetAtTime(i === this.activeVerb ? 1 : 0, now, 0.6));
  }

  private volume = 1;
  get level() { return this.volume; }
  /** Music volume 0–1, kept separate from sound effects. */
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('lg-music-volume', String(this.volume)); } catch { /* optional */ }
    if (this.ctx && this.bus) this.bus.gain.setTargetAtTime(this.enabled ? 0.55 * this.volume : 0, this.ctx.currentTime, 0.15);
  }
  setEnabled(on: boolean) {
    this.enabled = on;
    try { localStorage.setItem('lg-music', on ? '1' : '0'); } catch { /* optional */ }
    if (this.ctx && this.bus) this.bus.gain.setTargetAtTime(on ? 0.55 * this.volume : 0, this.ctx.currentTime, 0.3);
  }
  loadPreference() {
    try {
      this.enabled = localStorage.getItem('lg-music') !== '0';
      const v = Number(localStorage.getItem('lg-music-volume')); if (localStorage.getItem('lg-music-volume') !== null && Number.isFinite(v)) this.volume = Math.max(0, Math.min(1, v));
    } catch { /* optional */ }
  }

  /** 0…1 — adds drive to the heist and night scores when things heat up. */
  setIntensity(v: number) { this.intensity = Math.max(0, Math.min(1, v)); }

  play(id: StyleId) {
    if (id === this.styleId) return;
    if (!this.ensure() || !this.ctx || !this.bus) return;
    const ctx = this.ctx;
    // Crossfade: fade the old style out, start the new one on the next bar.
    if (this.styleGain) { const old = this.styleGain; old.gain.setTargetAtTime(0, ctx.currentTime, 0.9); setTimeout(() => old.disconnect(), 5000); }
    this.styleGain = ctx.createGain(); this.styleGain.gain.value = 0;
    this.styleGain.connect(this.bus);
    this.style = STYLES[id]; this.styleId = id;
    this.styleGain.gain.setTargetAtTime(this.style.level, ctx.currentTime + 0.3, 1.4);
    this.step = 0; this.bar = 0; this.prog = this.pick(this.style.progressions); this.melodyNote = 0;
    this.nextTime = Math.max(this.nextTime, ctx.currentTime + 0.1);
    if (!this.timer) this.timer = window.setInterval(() => this.schedule(), 90);
  }

  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = 0; }
    if (this.styleGain && this.ctx) this.styleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.6);
    this.styleId = null; this.style = null;
  }

  private pick<T>(list: T[]) { return list[Math.floor(Math.random() * list.length)]; }

  private schedule() {
    if (!this.ctx || !this.style || !this.styleGain) return;
    if (this.ctx.state !== 'running') { this.nextTime = this.ctx.currentTime + 0.1; return; }
    const s = this.style;
    const eighth = 60 / s.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.35) {
      this.tick(this.nextTime, eighth);
      this.nextTime += eighth;
      this.step += 1;
      if (this.step % (s.beats * 2) === 0) {
        this.bar += 1;
        if (this.bar % this.prog.length === 0) this.prog = this.pick(s.progressions);
      }
    }
  }

  /** Sections rotate every 8 bars: sparse → full → full + melody → breakdown. */
  private section() { return Math.floor(this.bar / 8) % 4; }

  private chordDegree() { return this.prog[this.bar % this.prog.length]; }
  private note(degree: number, octave: number) {
    const s = this.style!; const n = s.scale.length;
    const d = ((degree % n) + n) % n; const o = Math.floor(degree / n);
    return s.root + s.scale[d] + 12 * (octave + o);
  }

  private tick(t: number, eighth: number) {
    const s = this.style!; const out = this.styleGain!;
    const stepInBar = this.step % (s.beats * 2);
    const sec = this.section();
    const chord = this.chordDegree();
    const barLen = eighth * s.beats * 2;
    if (stepInBar === 0) {
      if (s.pad) this.pad(t, barLen * 1.02, [0, 2, 4].map(i => mtof(this.note(chord + i, 0))), s.pad, out);
      if (s.drone && this.bar % 2 === 0) this.droneNote(t, barLen * 2.05, mtof(s.root - 12), out);
    }
    // Arpeggio
    if (s.arp && sec !== 3) {
      const every = s.arp.per === 4 ? 1 : s.arp.per === 2 ? 2 : 4;
      if (stepInBar % every === 0) {
        const idx = Math.floor(stepInBar / every) % s.arp.pattern.length;
        const deg = chord + s.arp.pattern[idx];
        this.voice(s.arp.inst, t, mtof(this.note(deg, s.arp.octave)), eighth * every * 1.6, 0.13, out);
      }
    }
    // Bass
    if (s.bass) {
      const per = Math.max(1, Math.floor((s.beats * 2) / s.bass.pattern.length));
      if (stepInBar % per === 0) {
        const p = s.bass.pattern[Math.floor(stepInBar / per) % s.bass.pattern.length];
        if (p >= 0) this.bassNote(t, mtof(this.note(chord + p, -1)), eighth * per * 0.9, s.bass.inst, out);
      }
    }
    if (s.theme && sec !== 3) {
      const phrase = s.theme.phrases[this.bar % s.theme.phrases.length];
      const degree = phrase[stepInBar];
      if (degree != null) this.voice(s.theme.inst, t, mtof(this.note(degree, 0)), eighth * 2.2, 0.22, out);
    }
    // Melody: a gentle random walk over the scale, phrased in two-bar sentences.
    if (s.melody && (sec === 1 || sec === 2 || (sec === 0 && this.bar % 4 === 3))) {
      const density = s.melody.density * (sec === 2 ? 1.25 : 1);
      if (stepInBar % 2 === 0 && Math.random() < density) {
        const chordTone = stepInBar === 0 || Math.random() < 0.4;
        if (chordTone) this.melodyNote = chord + this.pick([0, 2, 4]);
        else this.melodyNote += this.pick([-2, -1, -1, 1, 1, 2]);
        this.melodyNote = Math.max(-3, Math.min(9, this.melodyNote));
        const len = eighth * this.pick([2, 2, 3, 4]);
        this.voice(s.melody.inst, t, mtof(this.note(this.melodyNote, s.melody.octave)), len, 0.11, out);
      }
    }
    // Percussion
    if (s.perc && sec !== 0) this.percussion(s.perc, t, stepInBar, out);
    if (s.perc === 'pulse' && this.intensity > 0.4 && stepInBar % 2 === 1) this.hit(t, 'tick', out, 0.5);
  }

  // ── Instruments ─────────────────────────────────────────────────────────
  private env(g: GainNode, t: number, a: number, peak: number, dur: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  private osc(type: OscillatorType, f: number, t: number, dur: number, dest: AudioNode, detune = 0) {
    const o = this.ctx!.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(t + dur + 0.1);
    return o;
  }

  private voice(inst: Instrument, t: number, f: number, dur: number, vol: number, out: AudioNode) {
    const ctx = this.ctx!;
    const g = ctx.createGain(); g.connect(out);
    switch (inst) {
      case 'pluck': case 'santur': {
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 2;
        lp.frequency.setValueAtTime(f * 9, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.35);
        lp.connect(g); this.env(g, t, 0.004, vol, inst === 'santur' ? 0.9 : 1.1);
        this.osc('sawtooth', f, t, 1.2, lp); if (inst === 'santur') this.osc('triangle', f * 2.01, t, 0.9, lp);
        break;
      }
      case 'harpsichord': {
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = f * 0.8; hp.connect(g);
        this.env(g, t, 0.002, vol * 0.8, 0.7);
        this.osc('sawtooth', f, t, 0.8, hp, -4); this.osc('square', f * 2, t, 0.6, hp, 5);
        break;
      }
      case 'piano': {
        this.env(g, t, 0.006, vol, Math.max(1.4, dur * 2));
        this.osc('triangle', f, t, Math.max(1.4, dur * 2), g); this.osc('sine', f * 2, t, 0.8, g);
        break;
      }
      case 'bell': {
        this.env(g, t, 0.003, vol * 0.8, 2.8);
        this.osc('sine', f, t, 2.8, g); this.osc('sine', f * 2.76, t, 1.4, g); this.osc('sine', f * 5.4, t, 0.6, g);
        break;
      }
      case 'marimba': {
        this.env(g, t, 0.003, vol, 0.55);
        this.osc('sine', f, t, 0.6, g); this.osc('sine', f * 4, t, 0.15, g);
        break;
      }
      case 'flute': case 'chant': case 'brass': {
        const a = inst === 'brass' ? 0.06 : 0.12;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 0.9, t + a);
        g.gain.setValueAtTime(vol * 0.8, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
        const vib = ctx.createOscillator(); const vg = ctx.createGain(); vib.frequency.value = 5.2; vg.gain.value = f * 0.006;
        vib.connect(vg); vib.start(t); vib.stop(t + dur + 0.3);
        if (inst === 'chant') {
          // A sung "ah": a buzzy source shaped by two vocal formants.
          for (const [ff, q] of [[720, 8], [1150, 10]]) {
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; bp.connect(g);
            const o = this.osc('sawtooth', f, t, dur + 0.3, bp); vg.connect(o.frequency);
          }
          g.gain.value = 0; this.env(g, t, 0.2, vol * 2.2, dur + 0.35);
        } else if (inst === 'brass') {
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.linearRampToValueAtTime(f * 4, t + 0.08); lp.connect(g);
          const o = this.osc('sawtooth', f, t, dur + 0.3, lp); vg.connect(o.frequency);
        } else {
          const o = this.osc('sine', f, t, dur + 0.3, g); vg.connect(o.frequency);
          this.osc('triangle', f * 2, t, dur + 0.3, g).detune.value = 3;
        }
        break;
      }
    }
  }

  private pad(t: number, dur: number, freqs: number[], kind: NonNullable<Style['pad']>, out: AudioNode) {
    const ctx = this.ctx!;
    const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = kind === 'glass' ? 2400 : kind === 'dark' ? 520 : kind === 'organ' ? 1400 : 900;
    lp.connect(g); g.connect(out);
    const vol = kind === 'organ' ? 0.035 : kind === 'dark' ? 0.06 : 0.045;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(1.6, dur * 0.4));
    g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
    const type: OscillatorType = kind === 'glass' ? 'triangle' : kind === 'organ' ? 'square' : 'sawtooth';
    for (const f of freqs) for (const det of [-7, 7]) this.osc(type, kind === 'dark' ? f / 2 : f, t, dur + 0.9, lp, det);
  }
  private droneNote(t: number, dur: number, f: number, out: AudioNode) {
    const ctx = this.ctx!; const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    lp.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 1.5); g.gain.setValueAtTime(0.07, t + dur - 1); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
    this.osc('sawtooth', f, t, dur + 0.6, lp); this.osc('sine', f * 1.5, t, dur + 0.6, lp, 4);
  }
  private bassNote(t: number, f: number, dur: number, inst: 'pluck' | 'pizz' | 'sub', out: AudioNode) {
    const ctx = this.ctx!; const g = ctx.createGain(); g.connect(out);
    if (inst === 'sub') { this.env(g, t, 0.02, 0.14, dur * 3); this.osc('sine', f, t, dur * 3, g); return; }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(inst === 'pizz' ? f * 6 : f * 4, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.25);
    lp.connect(g); this.env(g, t, 0.005, inst === 'pizz' ? 0.16 : 0.12 + this.intensity * 0.06, Math.max(0.25, dur));
    this.osc(inst === 'pizz' ? 'triangle' : 'sawtooth', f, t, Math.max(0.3, dur), lp);
  }
  private hit(t: number, kind: 'kick' | 'tick' | 'brush' | 'frame' | 'tabla', out: AudioNode, vol = 1) {
    const ctx = this.ctx!; const g = ctx.createGain(); g.connect(out);
    if (kind === 'kick' || kind === 'frame' || kind === 'tabla') {
      const f0 = kind === 'kick' ? 110 : kind === 'tabla' ? 300 : 160; const f1 = kind === 'kick' ? 45 : kind === 'tabla' ? 180 : 70;
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.12);
      o.connect(g); this.env(g, t, 0.003, 0.18 * vol, kind === 'tabla' ? 0.25 : 0.35); o.start(t); o.stop(t + 0.4);
      if (kind !== 'kick') { const n = this.noise(t, 0.06, kind === 'tabla' ? 2500 : 900, out); n.gain.value = 0.05 * vol; }
      return;
    }
    const n = this.noise(t, kind === 'brush' ? 0.18 : 0.03, kind === 'brush' ? 3500 : 7000, out);
    n.gain.value = (kind === 'brush' ? 0.035 : 0.05) * vol;
    g.disconnect();
  }
  private noise(t: number, dur: number, freq: number, out: AudioNode) {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.8;
    const g = ctx.createGain(); src.connect(bp).connect(g).connect(out); src.start(t);
    return g;
  }
  private percussion(kind: NonNullable<Style['perc']>, t: number, step: number, out: AudioNode) {
    switch (kind) {
      case 'frame': if (step === 0 || step === 5) this.hit(t, 'frame', out); else if (step === 3 || step === 7) this.hit(t, 'tick', out, 0.6); break;
      case 'tabla': if ([0, 3, 6].includes(step)) this.hit(t, 'tabla', out, step === 0 ? 1 : 0.6); break;
      case 'tick': if (step % 2 === 1) this.hit(t, 'tick', out, 0.4); break;
      case 'brush': if (step % 2 === 0) this.hit(t, 'brush', out, step % 4 === 2 ? 1 : 0.5); break;
      case 'pulse': if (step % 4 === 0) this.hit(t, 'kick', out, 0.8 + this.intensity * 0.4); this.hit(t, 'tick', out, 0.25 + this.intensity * 0.3); break;
    }
  }
}

export const score = new Score();
score.loadPreference();

/** Reverb sized to the room around the player. */
export function spaceFor(area: number, height: number, outdoor: boolean): [number, number] {
  if (outdoor) return [0.9, 0.12];
  const volume = area * height;
  if (volume > 9000) return [4.2, 0.5];
  if (volume > 2500) return [2.8, 0.4];
  if (volume > 700) return [1.8, 0.3];
  return [1.1, 0.22];
}
