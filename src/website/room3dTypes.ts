// Types and floor-plan numbers shared by Room3D.tsx, the visitor map and the lazily loaded
// room3dScene.ts, kept apart so the page never imports the three.js module statically (see isolation.test.ts).

/** The three stops of the visit to Room 711. */
export type StopId = 'entrance' | 'mona' | 'cana';

/** Shared with Room3D.tsx: HTML pins the scene positions each frame, and a picker the page calls on a tap. */
export interface RoomApi {
  pins: { stop: StopId; el: HTMLElement | null }[];
  pick: ((x: number, y: number) => StopId | null) | null;
  /** Where the Cana's picture (inside its frame) is on screen right now, for Through the Frame. */
  frameRect?: (() => { left: number; top: number; width: number; height: number } | null) | null;
  /** Switches the room to after closing (lamps off, a guard's torch, security beams) or back. */
  setNight?: ((on: boolean) => void) | null;
}

/** Room 711 as modelled: width along x and depth along z, in metres, centred on the origin. */
export const ROOM_PLAN = { w: 30, d: 44 };
/** The three stops: scroll position in the room and where each one stands on the floor (x, z). */
export const STOP_AT: Record<StopId, { s: number; floor: [number, number] }> = {
  entrance: { s: 0, floor: [11.5, 15] },
  mona: { s: 0.3, floor: [0.35, 2.2] },
  cana: { s: 0.8, floor: [0, -9.5] },
};
/** The gold route on the floor: from the entrance, round the Mona Lisa's wall to her, then across to the Cana. */
export const ROUTE: [number, number][] = [STOP_AT.entrance.floor, [7, 10], [5.1, 6.2], [4.1, 3.4], STOP_AT.mona.floor, [-0.5, -2.5], STOP_AT.cana.floor];
