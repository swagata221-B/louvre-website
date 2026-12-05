// Scroll-driven cinematic timeline.
//
// Everything in the opening is a pure function of one number, the scroll
// progress p ∈ [0, 1]. That makes the sequence reversible by construction
// (scrolling back simply evaluates the same functions at a smaller p), easy to
// unit-test, and independent of frame rate. Renderers (the WebGL camera rail
// and the DOM overlay) read from it; they never keep their own animation state.

export type SceneId = 'arrival' | 'approach' | 'hall' | 'threshold' | 'gallery' | 'monalisa' | 'cana' | 'breach' | 'control';

export interface SceneRange { id: SceneId; from: number; to: number; title: string }

/**
 * The scroll is split into the documentary (photographic, 0 → crossroads) and
 * the optional Guardian branch (real-time game world, crossroads → 1).
 */
export const SCENES: SceneRange[] = [
  { id: 'arrival', from: 0, to: 0.15, title: 'Arrival at the Louvre' },
  { id: 'approach', from: 0.15, to: 0.3, title: 'The approach' },
  { id: 'hall', from: 0.3, to: 0.43, title: 'Beneath the pyramid' },
  { id: 'threshold', from: 0.43, to: 0.575, title: 'The doors' },
  { id: 'gallery', from: 0.575, to: 0.655, title: 'The galleries' },
  { id: 'monalisa', from: 0.655, to: 0.715, title: 'Mona Lisa' },
  { id: 'cana', from: 0.715, to: 0.79, title: 'The Wedding Feast at Cana' },
  { id: 'breach', from: 0.79, to: 0.95, title: 'The breach' },
  { id: 'control', from: 0.95, to: 1, title: 'Take control' },
];

/** Photographic documentary marks (scroll progress p). */
export const FILM = {
  photoToApproach: [0.12, 0.165] as const,
  hallCut: [0.415, 0.445] as const,
  doorsOpen: [0.455, 0.53] as const,
  through: [0.5, 0.578] as const,
  galleryCut: [0.645, 0.665] as const,
  canaCut: [0.705, 0.725] as const,
  guardianCut: [0.78, 0.8] as const,
  guardianStart: 0.79,
};

/**
 * The Guardian branch replays the real-time camera rail (in rail units r):
 * corridor and 3D doors → Room 711 → the Cana → breach → gameplay camera.
 */
export function guardianRail(p: number) {
  const g = range(p, FILM.guardianStart, 1);
  const seg = (a: number, b: number, r0: number, r1: number) => r0 + (r1 - r0) * range(g, a, b);
  if (g < 0.32) return seg(0, 0.32, 0.445, 0.56);
  if (g < 0.55) return seg(0.32, 0.55, 0.56, 0.78);
  if (g < 0.8) return seg(0.55, 0.8, 0.78, 0.9);
  return seg(0.8, 1, 0.9, 1);
}

/** Key moments, shared by the overlay and the 3D rail so they stay in sync. */
export const MARKS = {
  /** The approach pushes into the pyramid's glass (light wash into the hall). */
  photoOut: [0.27, 0.32] as const,
  /** Rail units: the real-time camera's jump from the hall to Level 1. */
  levelCut: [0.415, 0.445] as const,
  /** Rail units: the real-time doors of the Salle des États swing open. */
  doors: [0.455, 0.53] as const,
  /** Rail units: the museum falls into after-hours darkness. */
  dusk: [0.78, 0.84] as const,
  /** Rail units: the first alarm sounds. */
  alarm: 0.83,
  /** After the gallery: the visitor chooses to explore or to become the Guardian. */
  crossroads: 0.775,
  /** Where the film waits if the real-time museum is still loading when the Guardian path is chosen. */
  hold: 0.785,
};

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 0 before `a`, 1 after `b`, linear in between. */
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeInCubic = (t: number) => t * t * t;
export const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** Eased 0→1 between a and b. */
export const ease = (p: number, a: number, b: number, fn: (t: number) => number = easeInOutCubic) => fn(range(p, a, b));

/** Rises 0→1 over [a, b], holds, then falls back over [c, d]. */
export function window4(p: number, a: number, b: number, c: number, d: number) {
  if (p <= a || p >= d) return 0;
  if (p < b) return smoothstep(range(p, a, b));
  if (p <= c) return 1;
  return 1 - smoothstep(range(p, c, d));
}

export function sceneAt(p: number): SceneRange {
  const v = clamp01(p);
  return SCENES.find(s => v >= s.from && v < s.to) ?? SCENES[SCENES.length - 1];
}

/** Progress inside a given scene (0 at its start, 1 at its end). */
export function local(p: number, id: SceneId) {
  const s = SCENES.find(item => item.id === id)!;
  return range(p, s.from, s.to);
}

/** Frame-rate independent exponential smoothing (a light Lenis-style scroll). */
export function damp(current: number, target: number, lambda: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** Scroll progress where each scene starts, for the chapter dots. */
export const chapterStops = () => SCENES.map(s => s.from);
