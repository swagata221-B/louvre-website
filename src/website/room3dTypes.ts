// Types shared by Room3D.tsx and the lazily loaded room3dScene.ts, kept apart so the page
// never imports the three.js module statically (see isolation.test.ts).

/** The three stops of the visit to Room 711. */
export type StopId = 'entrance' | 'mona' | 'cana';

/** Shared with Room3D.tsx: HTML pins the scene positions each frame, and a picker the page calls on a tap. */
export interface RoomApi {
  pins: { stop: StopId; el: HTMLElement | null }[];
  pick: ((x: number, y: number) => StopId | null) | null;
  /** Where the Cana's picture (inside its frame) is on screen right now, for Through the Frame. */
  frameRect?: (() => { left: number; top: number; width: number; height: number } | null) | null;
}
