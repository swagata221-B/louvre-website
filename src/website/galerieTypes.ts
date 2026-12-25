// Shared by GrandeGalerie.tsx and the lazily loaded galerieScene.ts (kept apart so the page never
// imports three.js statically, see isolation.test.ts).
import type { GalleryWork } from './galerie';

export const FERRONNIERE = {
  ark: 'ferronniere', title: 'La Belle Ferronnière', artist: 'Leonardo da Vinci', date: 'Late 15th century', room: '710',
  w: 0.45, h: 0.63, image: '/artwork/la-belle-ferronniere.jpg',
  record: 'https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/treasures-of-the-italian-renaissance',
} as const;
export type AnyWork = GalleryWork | typeof FERRONNIERE;

export interface GalerieShot {
  id: string; s: number; pos: [number, number, number]; yaw: number; pitch: number; fov: number;
  /** Featured work revealed at this shot, its room, wall side (+1 right, -1 left) and position along the gallery. */
  work?: string; room?: string; side?: 1 | -1; at?: number;
}
const PI = Math.PI;
/** The film of the gallery: scrolling moves between these shots. Heading π looks down the gallery. */
export const GALERIE_SHOTS: GalerieShot[] = [
  { id: 'vault', s: 0, pos: [0, 3.0, 1.5], yaw: PI, pitch: 0.2, fov: 64 },
  { id: 'bay1', s: 0.1, pos: [0, 1.7, -6], yaw: PI, pitch: 0.03, fov: 58 },
  { id: 'ferronniere', s: 0.21, pos: [3.4, 1.66, -16], yaw: PI / 2, pitch: 0, fov: 30, work: 'ferronniere', room: '710', side: 1, at: -16 },
  { id: 'screen1', s: 0.33, pos: [0, 1.7, -25], yaw: PI, pitch: 0.06, fov: 58 },
  { id: 'bay2', s: 0.42, pos: [0, 1.7, -36], yaw: PI, pitch: 0.03, fov: 58 },
  { id: 'luke', s: 0.52, pos: [-0.4, 1.8, -45], yaw: 1.5 * PI, pitch: 0.3, fov: 54, work: '010066832', room: '712', side: -1, at: -45 },
  { id: 'screen2', s: 0.63, pos: [0, 1.7, -55], yaw: PI, pitch: 0.06, fov: 58 },
  { id: 'bay3', s: 0.7, pos: [0, 1.7, -65], yaw: PI, pitch: 0.03, fov: 58 },
  { id: 'birth', s: 0.8, pos: [2.0, 1.75, -75], yaw: PI / 2, pitch: 0.24, fov: 50, work: '010064435', room: '716', side: 1, at: -75 },
  { id: 'onward', s: 0.9, pos: [0, 1.7, -82], yaw: PI, pitch: 0.02, fov: 58 },
  { id: 'door', s: 1, pos: [-1.2, 1.7, -87], yaw: 1.5 * PI, pitch: 0.04, fov: 56 },
];

/** Centre height of a hung painting: small works at eye level, large ones raised above the dado. */
export const hangY = (w: { w: number; h: number }) => { const f = Math.max(0.07, Math.min(0.22, Math.max(w.w, w.h) * 0.045)); return Math.max(1.66, 1.15 + w.h / 2 + f); };

export interface GalerieApi {
  inspect: ((mesh: unknown) => void) | null;
  pick: ((x: number, y: number) => { mesh: unknown; work: AnyWork } | null) | null;
  findWork: ((ark: string) => unknown) | null;
  progress?: (p: number) => void;
  /** Called once, after the first frame with the gallery loaded. */
  ready?: () => void;
}
