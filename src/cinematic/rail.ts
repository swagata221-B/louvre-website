import * as THREE from 'three';
import type { Level } from '../louvre/data';
import { MARKS, clamp01, easeInOutCubic, range, smoothstep } from './timeline';

// The camera rail of the opening: a sequence of spline shots through the real
// game world (Hall Napoléon → Denon Level 1 → Salle des États). Shots are built
// from live world anchors, so if a painting moves in the layout the camera
// still frames it. The last shot ends exactly on the gameplay camera's pose
// behind the player, so handing control over needs no cut.

export type V3 = [number, number, number];

export interface CameraPose { level: Level; pos: THREE.Vector3; look: THREE.Vector3; fov: number }

interface Shot {
  from: number; to: number; level: Level;
  /** Sub-range of the shot in which the camera moves; it holds afterwards. */
  move?: [number, number];
  pos: V3[]; look: V3[]; fov: [number, number];
}

export interface ArtworkPoint { x: number; z: number; standX: number; standZ: number; y: number }

export interface RailInput {
  mona: ArtworkPoint;
  cana: ArtworkPoint;
  cctv: { position: V3; target: V3 } | null;
  /** Third-person camera constants of the gameplay camera. */
  follow: { distance: number; pitch: number; height: number; shoulder: number };
}

export interface Handoff { x: number; z: number; yaw: number }

/** Returns true where the floor is free (the engine's walkable test). */
export type ClearFn = (x: number, z: number, margin: number) => boolean;

const v = (x: number, y: number, z: number): V3 => [x, y, z];
const normal = (a: ArtworkPoint) => { const dx = a.standX - a.x; const dz = a.standZ - a.z; const d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d] as const; };

/**
 * Where the player stands when the game begins: in front of the Cana (the
 * alarm), facing it, at a spot where the gameplay camera's boom behind the
 * player is unobstructed, so the last frame of the film is exactly the first
 * frame of play.
 */
export function handoffSpot(input: RailInput, clear?: ClearFn): Handoff {
  const { cana } = input;
  const [nx, nz] = normal(cana);
  const tx = -nz; const tz = nx; // along the wall
  const at = (back: number, side: number): Handoff => {
    const x = cana.x + nx * back + tx * side; const z = cana.z + nz * back + tz * side;
    return { x, z, yaw: Math.atan2(cana.x - x, cana.z - z) };
  };
  if (clear) {
    const f = input.follow;
    for (const side of [4, -4, 5, -5, 3, -3, 6, -6, 2, -2, 0]) {
      for (const back of [4.5, 5, 4, 5.5]) {
        const h = at(back, side);
        if (!clear(h.x, h.z, 0.6)) continue;
        const fx = Math.sin(h.yaw); const fz = Math.cos(h.yaw);
        const bx = h.x - Math.cos(h.yaw) * f.shoulder; const bz = h.z + Math.sin(h.yaw) * f.shoulder;
        if (!clear(bx, bz, 0.35)) continue;
        let ok = true;
        for (let d = 0.4; d < f.distance; d += 0.2) if (!clear(bx - fx * (d + 0.35), bz - fz * (d + 0.35), 0.25)) { ok = false; break; }
        if (ok) return h;
      }
    }
  }
  return at(4.5, 4);
}

/** The gameplay camera's resting pose for a player at `h` (mirrors LouvreEngine.updateCamera). */
export function followPose(h: Handoff, f: RailInput['follow']): { pos: V3; look: V3 } {
  const fx = Math.sin(h.yaw); const fz = Math.cos(h.yaw);
  const rx = -Math.cos(h.yaw); const rz = Math.sin(h.yaw);
  const bx = h.x + rx * f.shoulder; const bz = h.z + rz * f.shoulder;
  const horiz = Math.cos(f.pitch) * f.distance;
  return { pos: v(bx - fx * horiz, f.height + 0.12 + Math.sin(f.pitch) * f.distance, bz - fz * horiz), look: v(bx, f.height, bz) };
}

export function buildShots(input: RailInput, clear?: ClearFn): Shot[] {
  const { mona, cana } = input;
  const [mnx, mnz] = normal(mona);
  const [cnx, cnz] = normal(cana);
  // Inside the barrier ring, so the crowd never blocks the shot.
  const monaView = v(mona.x + mnx * 1.95, 1.72, mona.z + mnz * 1.95);
  const monaLook = v(mona.x, mona.y, mona.z);
  const canaBack = Math.min(9, Math.hypot(mona.x - cana.x, mona.z - cana.z) - 1.2);
  const canaView = v(cana.x + cnx * canaBack, 2.1, cana.z + cnz * canaBack);
  const canaLook = v(cana.x, cana.y, cana.z);
  const doorX = -30.86; const doorZ = 47;
  const inside = v(doorX - 4.5, 1.7, doorZ);
  const mount = input.cctv ?? { position: v(mona.x - 12, 7.5, mona.z - 8), target: v(mona.x, 1.5, mona.z) };
  // Sit just in front of the camera housing rather than inside it.
  const toT = [mount.target[0] - mount.position[0], mount.target[1] - mount.position[1], mount.target[2] - mount.position[2]];
  const len = Math.hypot(toT[0], toT[1], toT[2]) || 1;
  const cctv = { position: v(mount.position[0] + toT[0] / len * 1.1, mount.position[1] + toT[1] / len * 1.1 - 0.15, mount.position[2] + toT[2] / len * 1.1), target: mount.target };
  const h = handoffSpot(input, clear);
  const follow = followPose(h, input.follow);
  const mid = (a: V3, b: V3, lift = 0): V3 => v((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + lift, (a[2] + b[2]) / 2);

  return [
    // Beneath the pyramid: a slow descent from the glass toward the Denon wing.
    { from: MARKS.photoOut[0], to: MARKS.levelCut[1], level: -2,
      pos: [v(0, 12.5, -13), v(1.5, 8.5, -3), v(0.6, 3.6, 9), v(0, 2.3, 19)],
      look: [v(0, 3.5, 12), v(0, 2.6, 18), v(0, 2.1, 28), v(0, 2.0, 36)], fov: [58, 54] },
    // Denon, Level 1: walk up to the closed doors of the Salle des États and through them.
    { from: MARKS.levelCut[1], to: 0.56, level: 1,
      pos: [v(-11, 1.75, doorZ), v(-21, 1.72, doorZ), v(-27.2, 1.7, doorZ), inside],
      look: [v(-40, 1.85, doorZ), v(-40, 1.85, doorZ), v(-42, 1.8, doorZ), v(mona.x, 1.8, (doorZ + mona.z) / 2)], fov: [52, 52] },
    // The Mona Lisa: approach and hold.
    { from: 0.56, to: 0.68, level: 1, move: [0, 0.6],
      pos: [inside, mid(inside, monaView, 0.1), monaView],
      look: [v(mona.x, 1.8, (doorZ + mona.z) / 2), mid(v(mona.x, 1.8, (doorZ + mona.z) / 2), monaLook), monaLook], fov: [52, 40] },
    // Turn across the room to the Wedding Feast at Cana.
    { from: 0.68, to: 0.78, level: 1, move: [0, 0.65],
      pos: [monaView, mid(monaView, canaView, 0.35), canaView],
      look: [monaLook, mid(monaLook, canaLook, 0.4), canaLook], fov: [40, 62] },
    // The breach: lift into the security camera's view.
    { from: 0.78, to: 0.9, level: 1, move: [0, 0.7],
      pos: [canaView, mid(canaView, cctv.position, 1.2), cctv.position],
      look: [canaLook, mid(canaLook, cctv.target), cctv.target], fov: [62, 72] },
    // Take control: settle onto the gameplay camera behind the Guardian.
    { from: 0.9, to: 1, level: 1, move: [0, 0.85],
      pos: [cctv.position, mid(cctv.position, follow.pos, 0.6), follow.pos],
      look: [cctv.target, mid(cctv.target, follow.look), follow.look], fov: [72, 60] },
  ];
}

export class CameraRail {
  private shots: Array<Shot & { posCurve: THREE.CatmullRomCurve3; lookCurve: THREE.CatmullRomCurve3 }>;
  readonly handoff: Handoff;

  constructor(input: RailInput, clear?: ClearFn) {
    this.handoff = handoffSpot(input, clear);
    this.shots = buildShots(input, clear).map(s => ({
      ...s,
      posCurve: new THREE.CatmullRomCurve3(s.pos.map(p => new THREE.Vector3(...p)), false, 'centripetal'),
      lookCurve: new THREE.CatmullRomCurve3(s.look.map(p => new THREE.Vector3(...p)), false, 'centripetal'),
    }));
  }

  /** Camera pose at scroll progress p (always defined; before the first shot it holds the first frame). */
  pose(p: number, out?: CameraPose): CameraPose {
    const first = this.shots[0];
    const shot = p < first.from ? first : this.shots.find(s => p < s.to) ?? this.shots[this.shots.length - 1];
    let t = range(clamp01(p), shot.from, shot.to);
    if (shot.move) t = range(t, shot.move[0], shot.move[1]);
    t = shot === first ? smoothstep(t) : easeInOutCubic(t);
    const pose = out ?? { level: shot.level, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 60 };
    pose.level = shot.level;
    shot.posCurve.getPoint(t, pose.pos);
    shot.lookCurve.getPoint(t, pose.look);
    pose.fov = shot.fov[0] + (shot.fov[1] - shot.fov[0]) * t;
    return pose;
  }
}
