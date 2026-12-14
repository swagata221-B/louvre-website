import { useSyncExternalStore } from 'react';
import type { StopId } from './room3dTypes';

// A small bridge between the visitor map in the Chapters menu and the 3D Room 711.
// Room3D publishes the stop you are at (null when the room is off screen) and registers how to
// walk to a stop; the map reads the one and calls the other. Both sides stay in step with scroll,
// deep links and Back because Room3D derives the stop from the scroll position.

let current: StopId | null = null;
const listeners = new Set<() => void>();
let walk: ((stop: StopId) => void) | null = null;

export function setRoomStop(stop: StopId | null) { if (stop === current) return; current = stop; listeners.forEach(l => l()); }
export function useRoomStop() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l); }, () => current, () => null);
}
export function registerRoomWalk(fn: ((stop: StopId) => void) | null) { walk = fn; }
export function walkToStop(stop: StopId) { walk?.(stop); }
