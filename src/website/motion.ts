// Pure scroll-animation helpers for the website (no rendering, no game code).
// Every visual in the film is a function of one scroll progress value p ∈ [0, 1],
// so scrolling back plays the film in reverse.

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeIn = (t: number) => t * t * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const ease = (p: number, a: number, b: number, fn: (t: number) => number = easeInOut) => fn(range(p, a, b));
/** 0 → 1 over [a, b], hold, 1 → 0 over [c, d]. */
export function window4(p: number, a: number, b: number, c: number, d: number) {
  if (p <= a || p >= d) return 0;
  if (p < b) return smooth(range(p, a, b));
  if (p <= c) return 1;
  return 1 - smooth(range(p, c, d));
}
/** Frame-rate independent exponential smoothing. */
export const damp = (current: number, target: number, lambda: number, dt: number) => current + (target - current) * (1 - Math.exp(-lambda * dt));

/** The film's shot list, in scroll progress. */
export const SHOTS = {
  title: [0, 0.09] as const,
  photoToApproach: [0.09, 0.14] as const,
  approach: [0.09, 0.36] as const,
  pyramidWash: [0.33, 0.37, 0.375, 0.4] as const,
  hall: [0.38, 0.46] as const,
  corridor: [0.435, 0.535] as const,
  room: [0.86, 0.94] as const,
  hallCut: [0.515, 0.545] as const,
  doors: [0.53, 0.735] as const,
  doorsOpen: [0.565, 0.665] as const,
  through: [0.64, 0.735] as const,
  gallery: [0.72, 1] as const,
  outro: [0.9, 1] as const,
};

export interface Chapter { id: string; numeral: string; label: string; at: number }
export const FILM_CHAPTERS: Chapter[] = [
  { id: 'arrival', numeral: 'I', label: 'Arrival', at: 0 },
  { id: 'approach', numeral: 'II', label: 'The pyramid', at: 0.14 },
  { id: 'hall', numeral: 'III', label: 'Hall Napoléon', at: 0.4 },
  { id: 'corridor', numeral: 'IV', label: 'The passage', at: 0.46 },
  { id: 'doors', numeral: 'V', label: 'The doors', at: 0.545 },
  { id: 'gallery', numeral: 'VI', label: 'The galleries', at: 0.75 },
  { id: 'room', numeral: 'VII', label: 'Salle des États', at: 0.92 },
];
export const chapterAt = (p: number) => FILM_CHAPTERS.reduce((acc, c, i) => (p >= c.at - 1e-4 ? i : acc), 0);

/** Reversible cross-fades between stills; no independent video clock. */
export function passageAt(p: number) {
  return { corridor: ease(p, 0.435, 0.46) * (1 - ease(p, 0.515, 0.54)), push: ease(p, 0.445, 0.525), room: ease(p, 0.86, 0.91) };
}
