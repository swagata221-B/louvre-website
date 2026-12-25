// Types shared by the museum map and the palace model, kept apart so the map loads three.js only on demand.
export type PalaceWing = 'Richelieu' | 'Denon' | 'Sully';
export interface PalaceApi {
  setWing(w: PalaceWing | undefined): void;
  /** Day to night over a few seconds (at once with reduced motion): the windows and the pyramid light up. */
  setNight(on: boolean): void;
  /** Plan coordinates (0–100 east, 0–64 south) to a position in the host, in % of its size. */
  project(x: number, y: number): { x: number; y: number; behind: boolean };
  dispose(): void;
  onFrame?: () => void;
}
