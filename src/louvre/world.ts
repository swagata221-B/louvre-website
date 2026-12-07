import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLLECTIONS, HIGHLIGHT_BY_ID, type Highlight, type Level } from './data';
import { FITTINGS, normalize, place, statue, type StatueKey } from './exhibits';
import { DOORS, OBSTACLES, ROOM_BY_ID, STAIRS, WALL_INSET, roomsOnLevel, type Door, type LouvreRoom } from './layout';
import { COLLECTION_BY_ROOM, TEX, derivedMap, collectionAtlas, digitAtlas, highlightTexture, labelTexture, rng, type CollectionWork } from './textures';
import { THEMES, type ThemeSpec } from './themes';
import { Crowd, SkinnedCrowd, type CrowdLike } from './crowd';
import type { CharacterQuality } from './characters';

// ── Materials ───────────────────────────────────────────────────────────────
const MATS = new Map<string, THREE.Material>();
const UV_TILE = new Map<string, number>();

function std(key: string, params: THREE.MeshStandardMaterialParameters, tile?: number) {
  let m = MATS.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(params); MATS.set(key, m); }
  if (tile) UV_TILE.set(key, tile);
  return key;
}

const M = {
  gold: () => std('gold', { color: '#c9a13e', metalness: 0.85, roughness: 0.28 }),
  marble: () => std('marble', { color: '#ece6da', roughness: 0.42 }),
  bronze: () => std('bronze', { color: '#5a4630', metalness: 0.7, roughness: 0.42 }),
  basalt: () => std('basalt', { color: '#2a2a2c', roughness: 0.55 }),
  granite: () => std('granite', { color: '#5b4f4a', roughness: 0.6 }),
  limestone: () => std('limestone', { color: '#d7c9ad', roughness: 0.8 }),
  sandstoneStatue: () => std('sandstoneStatue', { color: '#c79e68', roughness: 0.85 }),
  wood: () => std('wood', { color: '#6b4428', roughness: 0.6 }),
  darkwood: () => std('darkwood', { color: '#2e1d14', roughness: 0.55 }),
  terracotta: () => std('terracotta', { color: '#a5603a', roughness: 0.75 }),
  alabaster: () => std('alabaster', { color: '#efe4cf', roughness: 0.5 }),
  paintedGold: () => std('paintedGold', { color: '#d9a937', metalness: 0.6, roughness: 0.35, emissive: '#3a2400', emissiveIntensity: 0.4 }),
  velvet: () => std('velvet', { color: '#5a1620', roughness: 0.95 }),
  crimson: () => std('crimson', { color: '#8a1d28', roughness: 0.8 }),
  steel: () => std('steel', { color: '#3b4048', metalness: 0.7, roughness: 0.4 }),
  black: () => std('black', { color: '#15171a', roughness: 0.5 }),
  plinth: () => std('plinth', { color: '#efeae0', roughness: 0.55 }),
  plinthDark: () => std('plinthDark', { color: '#1d1f23', roughness: 0.5 }),
  vitrineBase: () => std('vitrineBase', { color: '#2b2e33', roughness: 0.45 }),
  crystal: () => std('crystal', { color: '#fff6dc', emissive: '#ffd890', emissiveIntensity: 1.6, roughness: 0.2 }),
  jewel: () => std('jewel', { color: '#ffffff', emissive: '#9fd8ff', emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.1 }),
  skylight: () => std('skylight', { map: TEX.skylight(), emissive: '#fff8ea', emissiveMap: TEX.skylight(), emissiveIntensity: 1.15, roughness: 0.9 }, 3),
  glowFloor: () => std('glowFloor', { color: '#e8c56a', emissive: '#e8b94a', emissiveIntensity: 0.9, transparent: true, opacity: 0.55 }),
  signGlow: () => std('signGlow', { color: '#10161d', emissive: '#ffd27a', emissiveIntensity: 0.25 }),
  digits: () => std('digits', { map: digitAtlas(), emissive: '#ffffff', emissiveMap: digitAtlas(), emissiveIntensity: 0.55, roughness: 0.6 }),
  foliage: () => std('foliage', { color: '#3f5a33', roughness: 0.9 }),
  rope: () => std('rope', { color: '#8f1824', roughness: 0.8 }),
};

function glass() {
  let m = MATS.get('glass');
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color: '#dff1ff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false });
    MATS.set('glass', m);
  }
  return 'glass';
}
function canopy() {
  let m = MATS.get('canopy');
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: TEX.canopy(), color: '#f0cf78', emissive: '#a07a28', emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.35, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide });
    MATS.set('canopy', m);
  }
  return 'canopy';
}
function pyramidGlass() {
  let m = MATS.get('pyramidGlass');
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color: '#cfe6f5', roughness: 0.04, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    MATS.set('pyramidGlass', m);
  }
  return 'pyramidGlass';
}

function themeMat(theme: string, spec: ThemeSpec, part: 'wall' | 'floor' | 'ceil') {
  // Relief and roughness come from the colour map itself, so seams, grain and
  // trowel marks catch the light and polished boards read differently from joints.
  if (part === 'wall') { const map = spec.wall(); return std(`wall:${theme}`, { map, color: spec.wallTint ?? '#ffffff', roughness: 0.88, bumpMap: map, bumpScale: 0.35 }, spec.wallTile); }
  if (part === 'floor') {
    const map = spec.floor(); const r0 = spec.floorRough ?? 0.6;
    return std(`floor:${theme}`, { map, roughness: 1, roughnessMap: derivedMap(map, 'rough', l => Math.min(1, r0 * (1.35 - l * 0.9) + (l < 0.12 ? 0.45 : 0))), bumpMap: map, bumpScale: 0.9, metalness: 0.02 }, spec.floorTile);
  }
  if (spec.ceilingTex) return std(`ceil:${theme}`, { map: spec.ceilingTex(), roughness: 0.75, side: THREE.DoubleSide }, spec.ceiling === 'coffered' ? 4 : undefined);
  return std(`ceil:${theme}`, { color: spec.ceilingColor ?? '#e9e3d6', roughness: 0.9, side: THREE.DoubleSide });
}
const collMat = (i: number) => std(`coll:${i}`, { map: collectionAtlas(i), roughness: 0.6 });
const colorMat = (c: string, rough = 0.7, metal = 0) => std(`c:${c}:${rough}:${metal}`, { color: c, roughness: rough, metalness: metal });
const trimMat = (spec: ThemeSpec) => spec.trim === 'gold' ? M.gold() : spec.trim === 'dark' ? M.darkwood() : spec.trim === 'stone' ? M.limestone() : null;

// ── Batching ────────────────────────────────────────────────────────────────
class Batch {
  parts = new Map<string, THREE.BufferGeometry[]>();
  add(key: string, g: THREE.BufferGeometry) {
    const list = this.parts.get(key);
    if (list) list.push(g); else this.parts.set(key, [g]);
  }
  box(key: string, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rotY = 0) {
    if (sx <= 0.001 || sy <= 0.001 || sz <= 0.001) return;
    this.add(key, place(BOX, [cx, cy, cz], [0, rotY, 0], [sx, sy, sz]));
  }
  build(group: THREE.Group) {
    for (const [key, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      if (!merged) continue;
      const tile = UV_TILE.get(key);
      if (tile) worldUV(merged, tile);
      const mesh = new THREE.Mesh(merged, MATS.get(key)!);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      if (key === 'glass' || key === 'pyramidGlass') mesh.renderOrder = 2;
      group.add(mesh);
    }
    this.parts.clear();
  }
}
const BOX = normalize(new THREE.BoxGeometry(1, 1, 1));
const PLANE = normalize(new THREE.PlaneGeometry(1, 1));

function worldUV(g: THREE.BufferGeometry, tile: number) {
  const p = g.attributes.position; const n = g.attributes.normal; const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 1) {
    const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i)); const az = Math.abs(n.getZ(i));
    let u: number; let v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
}

// ── Geometry helpers ────────────────────────────────────────────────────────
interface Wall { side: 'N' | 'S' | 'W' | 'E'; dir: 'x' | 'z'; from: number; to: number; fixed: number; rotY: number; inward: [number, number] }

function wallsOf(room: LouvreRoom): Wall[] {
  const [x0, x1, z0, z1] = room.rect; const t = WALL_INSET;
  return [
    { side: 'N', dir: 'x', from: x0, to: x1, fixed: z0 + t, rotY: 0, inward: [0, 1] },
    { side: 'S', dir: 'x', from: x0, to: x1, fixed: z1 - t, rotY: Math.PI, inward: [0, -1] },
    { side: 'W', dir: 'z', from: z0, to: z1, fixed: x0 + t, rotY: Math.PI / 2, inward: [1, 0] },
    { side: 'E', dir: 'z', from: z0, to: z1, fixed: x1 - t, rotY: -Math.PI / 2, inward: [-1, 0] },
  ];
}

function doorsOnWall(room: LouvreRoom, wall: Wall, doors: Door[]) {
  const [x0, x1, z0, z1] = room.rect;
  return doors.filter(d => {
    if (wall.side === 'N') return d.axis === 'z' && Math.abs(d.z - z0) < 0.05 && d.x > x0 && d.x < x1;
    if (wall.side === 'S') return d.axis === 'z' && Math.abs(d.z - z1) < 0.05 && d.x > x0 && d.x < x1;
    if (wall.side === 'W') return d.axis === 'x' && Math.abs(d.x - x0) < 0.05 && d.z > z0 && d.z < z1;
    return d.axis === 'x' && Math.abs(d.x - x1) < 0.05 && d.z > z0 && d.z < z1;
  }).map(d => ({ door: d, centre: wall.dir === 'x' ? d.x : d.z }));
}

export function doorHeight(door: Door) {
  const h = Math.min(ROOM_BY_ID[door.a].height, ROOM_BY_ID[door.b].height);
  return Math.min(h - 0.9, door.width >= 5 ? 6 : door.width >= 3.4 ? 4.4 : 3.4);
}

/** Point on a wall at distance s along it, offset inward. */
function onWall(wall: Wall, s: number, inset: number): [number, number] {
  return wall.dir === 'x' ? [s, wall.fixed + wall.inward[1] * inset] : [wall.fixed + wall.inward[0] * inset, s];
}

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax; const dz = bz - az;
  const len = dx * dx + dz * dz;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

// ── Public structures ───────────────────────────────────────────────────────
export interface Anchor { id: string; room: string; level: Level; x: number; z: number; standX: number; standZ: number; facing: number; item: Highlight; /** Centre height of a hung painting. */ y?: number; /** The painted surface, for the Living Canvas. */ mesh?: THREE.Mesh; /** A highlight sculpture or the crown, kept as its own mesh so a theft can remove it. */ object?: THREE.Object3D }
export interface CctvMount { room: string; position: THREE.Vector3; target: THREE.Vector3 }
export interface VisitorAgent { room: string; x: number; z: number; tx: number; tz: number; wait: number; speed: number; phase: number; yaw?: number; crowd?: { x: number; z: number; rx: number; rz: number; fx: number; fz: number } }

export interface LevelWorld {
  level: Level;
  group: THREE.Group;
  anchors: Anchor[];
  cctv: Map<string, CctvMount>;
  cameraLeds: THREE.InstancedMesh;
  cameraIndex: Map<string, number>;
  visitors: { crowd: CrowdLike; agents: VisitorAgent[] };
  background: THREE.Color;
  fog: THREE.Fog;
}

const LEVEL_ATMOSPHERE: Record<Level, { bg: string; fog: string; near: number; far: number }> = {
  [-2]: { bg: '#9cc2e6', fog: '#b9b2a4', near: 60, far: 200 },
  [-1]: { bg: '#1a1714', fog: '#2a2620', near: 22, far: 95 },
  0: { bg: '#1c1a17', fog: '#3a352e', near: 28, far: 110 },
  1: { bg: '#1c1915', fog: '#3b342b', near: 30, far: 120 },
  2: { bg: '#1d1c1a', fog: '#3e3a33', near: 28, far: 110 },
};

// ── Builder ─────────────────────────────────────────────────────────────────
export function buildLevel(level: Level, quality: CharacterQuality = 'medium'): LevelWorld {
  const group = new THREE.Group();
  group.name = `level-${level}`;
  const batch = new Batch();
  const rooms = roomsOnLevel(level);
  const doors = DOORS.filter(d => d.level === level);
  const anchors: Anchor[] = [];
  const cctv = new Map<string, CctvMount>();
  const agents: VisitorAgent[] = [];

  for (const room of rooms) {
    OBSTACLES.set(room.id, []);
    buildRoom(room, doors, batch, group, anchors, cctv, agents);
  }
  for (const door of doors) buildDoor(door, batch);
  if (level === 0 || level === -2) {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 24), new THREE.MeshBasicMaterial({ map: TEX.sky(), side: THREE.BackSide, fog: false, depthWrite: false }));
    sky.position.y = level === 0 ? -60 : -40;
    sky.renderOrder = -1;
    group.add(sky);
  }
  for (const stair of STAIRS) {
    for (const [here, there] of [[stair.a, stair.b], [stair.b, stair.a]] as const) {
      if (here.level === level) buildStairMarker(here.room, here.x, here.z, there.level > here.level, stair.kind, batch);
    }
  }
  batch.build(group);

  // Security cameras: one per room, with a status LED.
  const camGeo = FITTINGS.camera();
  const camMesh = new THREE.InstancedMesh(camGeo, MATS.get(M.black())!, cctv.size);
  const ledMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), cctv.size);
  const cameraIndex = new Map<string, number>();
  const tmp = new THREE.Object3D();
  [...cctv.values()].forEach((mount, i) => {
    tmp.position.copy(mount.position);
    tmp.lookAt(mount.target.x, mount.position.y - 0.6, mount.target.z);
    tmp.updateMatrix();
    camMesh.setMatrixAt(i, tmp.matrix);
    const led = mount.position.clone().add(new THREE.Vector3(0, -0.05, 0).add(new THREE.Vector3().subVectors(mount.target, mount.position).setY(0).normalize().multiplyScalar(0.33)));
    tmp.position.copy(led); tmp.rotation.set(0, 0, 0); tmp.updateMatrix();
    ledMesh.setMatrixAt(i, tmp.matrix);
    ledMesh.setColorAt(i, new THREE.Color('#38e07a'));
    cameraIndex.set(mount.room, i);
  });
  group.add(camMesh, ledMesh);

  // Visitors: GPU-animated instanced crowd.
  const crowd: CrowdLike = SkinnedCrowd.create(agents, rng(`visitors${level}`), quality) ?? new Crowd(agents, rng(`visitors${level}`));
  group.add(crowd.group);

  const atm = LEVEL_ATMOSPHERE[level];
  return {
    level, group, anchors, cctv, cameraLeds: ledMesh, cameraIndex,
    visitors: { crowd, agents },
    background: new THREE.Color(atm.bg), fog: new THREE.Fog(atm.fog, atm.near, atm.far),
  };
}

function buildDoor(door: Door, batch: Batch) {
  const a = ROOM_BY_ID[door.a]; const b = ROOM_BY_ID[door.b];
  const spec = THEMES[COLLECTIONS[a.collection].theme];
  const trim = trimMat(spec) ?? M.limestone();
  const h = doorHeight(door);
  const depth = WALL_INSET * 2 + 0.16;
  const jw = 0.22;
  const rot = door.axis === 'x' ? Math.PI / 2 : 0;
  const along = (offset: number): [number, number] => door.axis === 'x' ? [door.x, door.z + offset] : [door.x + offset, door.z];
  for (const s of [-1, 1]) {
    const [jx, jz] = along(s * (door.width / 2 + jw / 2));
    batch.box(trim, jx, h / 2, jz, jw, h, depth, rot);
  }
  const [lx, lz] = along(0);
  batch.box(trim, lx, h + 0.14, lz, door.width + jw * 2, 0.28, depth, rot);
  if (door.width >= 5) batch.box(trim, lx, h + 0.55, lz, door.width * 0.5, 0.5, depth * 0.9, rot);
  // Room number signs: on each side, show the room you are about to enter.
  for (const [from, to] of [[a, b], [b, a]] as const) {
    if (to.number === undefined) continue;
    const sign = door.axis === 'x' ? Math.sign((from.rect[0] + from.rect[1]) / 2 - door.x) : Math.sign((from.rect[2] + from.rect[3]) / 2 - door.z);
    const off = WALL_INSET + 0.1;
    const sx = door.axis === 'x' ? door.x + sign * off : door.x;
    const sz = door.axis === 'z' ? door.z + sign * off : door.z;
    const facing = door.axis === 'x' ? (sign > 0 ? Math.PI / 2 : -Math.PI / 2) : (sign > 0 ? 0 : Math.PI);
    const y = h + 0.62;
    batch.add(M.signGlow(), place(BOX, [sx, y, sz], [0, facing, 0], [0.78, 0.36, 0.04]));
    const digits = String(to.number).split('');
    digits.forEach((digit, k) => {
      const d = Number(digit);
      const quad = PLANE.clone();
      const uv = quad.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (d + (uv.getX(i) > 0.5 ? 0.92 : 0.08)) / 10, uv.getY(i) > 0.5 ? 0.995 : 0.885);
      const offset = (k - (digits.length - 1) / 2) * 0.2;
      const px = sx + Math.cos(facing) * offset + Math.sin(facing) * 0.03;
      const pz = sz - Math.sin(facing) * offset + Math.cos(facing) * 0.03;
      batch.add(M.digits(), place(quad, [px, y, pz], [0, facing, 0], [0.19, 0.3, 1]));
    });
  }
}

function buildStairMarker(roomId: string, x: number, z: number, up: boolean, kind: 'stairs' | 'escalator', batch: Batch) {
  const room = ROOM_BY_ID[roomId];
  batch.add(M.glowFloor(), place(normalize(new THREE.RingGeometry(1.25, 1.45, 48)), [x, 0.03, z], [-Math.PI / 2, 0, 0]));
  batch.add(M.glowFloor(), place(normalize(new THREE.RingGeometry(0.55, 0.62, 32)), [x, 0.03, z], [-Math.PI / 2, 0, 0]));
  // Decorative flight beside the marker, pushed toward the nearer long wall.
  const [x0, x1, z0, z1] = room.rect;
  const alongX = room.axis === 'x';
  const side = alongX ? (z - z0 < z1 - z ? -1 : 1) : (x - x0 < x1 - x ? -1 : 1);
  const cx = alongX ? x + (up ? 0 : 0.01) : x + side * 3.2;
  const cz = alongX ? z + side * 3.2 : z;
  const steps = 8;
  const mat = kind === 'escalator' ? M.steel() : M.limestone();
  const w = 2.4;
  for (let i = 0; i < steps; i += 1) {
    const rise = up ? (i + 1) * 0.28 : 0.08;
    const off = (i - steps / 2) * 0.42 * (up ? 1 : 1);
    const [px, pz] = alongX ? [cx + off, cz] : [cx, cz + off];
    if (up) batch.box(mat, px, rise / 2, pz, alongX ? 0.42 : w, rise, alongX ? w : 0.42);
  }
  if (!up) {
    // Opening down: dark well with balustrade.
    const [sx, sz] = alongX ? [3.4, w + 0.4] : [w + 0.4, 3.4];
    batch.box(M.black(), cx, 0.02, cz, sx, 0.04, sz);
    batch.box(M.gold(), cx, 1.0, cz - sz / 2, sx, 0.06, 0.06); batch.box(M.gold(), cx, 1.0, cz + sz / 2, sx, 0.06, 0.06);
    batch.box(M.gold(), cx - sx / 2, 1.0, cz, 0.06, 0.06, sz); batch.box(M.gold(), cx + sx / 2, 1.0, cz, 0.06, 0.06, sz);
    for (const [bx, bz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) batch.box(M.gold(), cx + bx * sx / 2, 0.5, cz + bz * sz / 2, 0.06, 1, 0.06);
  } else {
    batch.box(M.gold(), alongX ? cx : cx - w / 2, 1.6, alongX ? cz - w / 2 : cz, alongX ? 3.4 : 0.06, 0.06, alongX ? 0.06 : 3.4);
  }
  const ob = alongX ? { x: cx, z: cz, hx: 1.8, hz: w / 2 + 0.2 } : { x: cx, z: cz, hx: w / 2 + 0.2, hz: 1.8 };
  if (cx > x0 + 1 && cx < x1 - 1 && cz > z0 + 1 && cz < z1 - 1) OBSTACLES.get(roomId)?.push(ob);
  // Slim brass sign post (the destination is shown in the on-screen prompt).
  batch.box(M.gold(), x + 1.9, 1.1, z - 0.8, 0.05, 2.2, 0.05);
  batch.box(M.signGlow(), x + 1.9, 2.25, z - 0.8, 0.5, 0.32, 0.04);
}

function wallFeatures(room: LouvreRoom, doors: Door[]) {
  const walls = wallsOf(room);
  const keypoints: Array<[number, number]> = [];
  const result = walls.map(wall => {
    const ds = doorsOnWall(room, wall, doors);
    ds.forEach(({ door }) => keypoints.push(onWall(wall, wall.dir === 'x' ? door.x : door.z, 1.0)));
    return { wall, doors: ds };
  });
  for (const stair of STAIRS) for (const end of [stair.a, stair.b]) if (end.room === room.id) keypoints.push([end.x, end.z]);
  return { walls: result, keypoints };
}

function freeIntervals(wall: Wall, doors: Array<{ door: Door; centre: number }>, reserved: Array<[number, number]>) {
  let intervals: Array<[number, number]> = [[wall.from + 0.9, wall.to - 0.9]];
  const cuts = [...doors.map(({ door, centre }) => [centre - door.width / 2 - 0.75, centre + door.width / 2 + 0.75] as [number, number]), ...reserved];
  for (const [c0, c1] of cuts) {
    intervals = intervals.flatMap(([a, b]) => {
      if (c1 <= a || c0 >= b) return [[a, b] as [number, number]];
      const out: Array<[number, number]> = [];
      if (c0 > a) out.push([a, c0]);
      if (c1 < b) out.push([c1, b]);
      return out;
    });
  }
  return intervals.filter(([a, b]) => b - a > 0.6);
}

function buildRoom(room: LouvreRoom, doors: Door[], batch: Batch, group: THREE.Group, anchors: Anchor[], cctv: Map<string, CctvMount>, agents: VisitorAgent[]) {
  const themeKey = COLLECTIONS[room.collection].theme;
  const spec = THEMES[themeKey];
  const [x0, x1, z0, z1] = room.rect;
  const W = x1 - x0; const D = z1 - z0;
  const cx = (x0 + x1) / 2; const cz = (z0 + z1) / 2;
  const r = rng(room.id);
  const wallMat = themeMat(themeKey, spec, 'wall');
  const floorMat = themeMat(themeKey, spec, 'floor');
  const ceilMat = themeMat(themeKey, spec, 'ceil');
  const trim = trimMat(spec);
  const vaulted = spec.ceiling === 'vault' || spec.ceiling === 'stoneVault' || spec.ceiling === 'frescoVault';
  const span = room.axis === 'x' ? D : W;
  const rise = vaulted ? Math.min(span / 2 - 0.3, room.height * 0.32) : 0;
  const wallH = room.height - rise;
  const { walls, keypoints } = wallFeatures(room, doors);
  const obstacles = OBSTACLES.get(room.id)!;

  // Floor
  batch.add(floorMat, place(PLANE, [cx, 0, cz], [-Math.PI / 2, 0, 0], [W, D, 1]));

  // Walls with door openings, dado, baseboard and cornice.
  for (const { wall, doors: ds } of walls) {
    const openings = ds.map(({ door, centre }) => ({ a: centre - door.width / 2, b: centre + door.width / 2, h: doorHeight(door) })).sort((p, q) => p.a - q.a);
    let cursor = wall.from;
    const segment = (a: number, b: number, y0: number, y1: number, mat: string, thick: number, proud = 0) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const mid = (a + b) / 2;
      const inset = thick === WALL_INSET && proud === 0 ? -WALL_INSET / 2 : thick / 2 + proud - 0.01;
      const [px, pz] = onWall(wall, mid, inset);
      if (wall.dir === 'x') batch.box(mat, px, (y0 + y1) / 2, pz, b - a, y1 - y0, thick);
      else batch.box(mat, px, (y0 + y1) / 2, pz, thick, y1 - y0, b - a);
    };
    for (const o of openings) {
      segment(cursor, o.a, 0, wallH, wallMat, WALL_INSET);
      segment(o.a, o.b, o.h, wallH, wallMat, WALL_INSET);
      cursor = o.b;
    }
    segment(cursor, wall.to, 0, wallH, wallMat, WALL_INSET);
    // Bands: baseboard, dado, cornice (skip across openings).
    const solid: Array<[number, number]> = [];
    let c = wall.from;
    for (const o of openings) { solid.push([c, o.a]); c = o.b; }
    solid.push([c, wall.to]);
    for (const [a, b] of solid) {
      segment(a, b, 0, 0.16, trim ?? M.darkwood(), 0.04, 0.02);
      if (spec.dado) segment(a, b, 0.16, 1.05, colorMat(spec.dado, 0.6), 0.03, 0.01);
      if (trim && spec.trim !== 'none') segment(a, b, wallH - 0.32, wallH, trim, 0.12, 0.05);
    }
  }

  buildCeiling(room, spec, themeKey, ceilMat, wallH, rise, batch, group);

  // CCTV mount in the corner farthest from the first door.
  const corners: Array<[number, number]> = [[x0 + 0.5, z0 + 0.5], [x1 - 0.5, z0 + 0.5], [x0 + 0.5, z1 - 0.5], [x1 - 0.5, z1 - 0.5]];
  const kp = keypoints[0] ?? [cx, cz];
  corners.sort((p, q) => Math.hypot(q[0] - kp[0], q[1] - kp[1]) - Math.hypot(p[0] - kp[0], p[1] - kp[1]));
  const camY = Math.min(wallH - 0.5, 5.5);
  cctv.set(room.id, { room: room.id, position: new THREE.Vector3(corners[0][0], camY, corners[0][1]), target: new THREE.Vector3(cx, 1.1, cz) });

  // Helpers for free floor spots away from circulation routes.
  const routes: Array<[number, number, number, number]> = [];
  for (let i = 0; i < keypoints.length; i += 1) {
    routes.push([keypoints[i][0], keypoints[i][1], cx, cz]);
    for (let j = i + 1; j < keypoints.length; j += 1) routes.push([keypoints[i][0], keypoints[i][1], keypoints[j][0], keypoints[j][1]]);
  }
  const clear = (x: number, z: number, radius: number) =>
    x > x0 + radius + 0.6 && x < x1 - radius - 0.6 && z > z0 + radius + 0.6 && z < z1 - radius - 0.6 &&
    routes.every(([ax, az, bx, bz]) => distToSeg(x, z, ax, az, bx, bz) > radius + 1.25) &&
    obstacles.every(o => Math.abs(x - o.x) > o.hx + radius + 0.9 || Math.abs(z - o.z) > o.hz + radius + 0.9);
  const spots = (step: number, radius: number) => {
    const out: Array<[number, number]> = [];
    const nx = Math.max(1, Math.floor((W - 2) / step)); const nz = Math.max(1, Math.floor((D - 2) / step));
    for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
      const x = x0 + (W / nx) * (i + 0.5); const z = z0 + (D / nz) * (k + 0.5);
      if (clear(x, z, radius)) out.push([x, z]);
    }
    return out;
  };
  const addObstacle = (x: number, z: number, hx: number, hz: number) => obstacles.push({ x, z, hx, hz });
  const reserved = new Map<Wall['side'], Array<[number, number]>>();

  // ── Highlights ──
  const paintingWalls = walls.map(w => ({ ...w, intervals: freeIntervals(w.wall, w.doors, []) }));
  for (const id of room.highlights) {
    const item = HIGHLIGHT_BY_ID[id];
    if (item.shape === 'painting' || item.shape === 'panel' || item.shape === 'frieze') {
      placeHighlightPainting(room, item, paintingWalls, reserved, wallH, batch, group, anchors, addObstacle);
    } else if (item.shape === 'space') {
      if (id === 'pyramid') anchors.push({ id, room: room.id, level: room.level, x: 0, z: 0, standX: 0, standZ: 30, facing: Math.PI, item });
      else anchors.push({ id, room: room.id, level: room.level, x: cx, z: cz, standX: cx, standZ: cz, facing: 0, item });
      if (id === 'caryatids') buildCaryatids(room, batch, addObstacle);
    } else {
      placeHighlightObject(room, item, clear, batch, group, anchors, addObstacle);
    }
  }

  // ── Collection displays ──
  // Real paintings recorded in this room (Louvre collection data), each shown once at
  // its true size. Rooms with no recorded paintings get none — nothing is invented.
  hangCollection(room, spec.ceiling, paintingWalls, reserved, wallH, batch, anchors);
  const hang = (_kind?: string) => undefined;
  const statueMat = () => [M.marble(), M.marble(), M.bronze(), M.limestone()][Math.floor(r() * 4)];
  const sculptures = (keys: StatueKey[], step: number, mats: () => string, plinthH = 0.9) => {
    for (const [sx, sz] of spots(step, 0.7)) {
      if (r() < 0.25) continue;
      const key = keys[Math.floor(r() * keys.length)];
      batch.box(M.plinth(), sx, plinthH / 2, sz, 0.9, plinthH, 0.9);
      batch.add(mats(), place(statue(key), [sx, plinthH, sz], [0, r() * Math.PI * 2, 0], [0.95, 0.95, 0.95]));
      addObstacle(sx, sz, 0.45, 0.45);
    }
  };
  const vitrines = (contents: (x: number, y: number, z: number) => void, step = 4.2, w = 1.4, d = 0.9) => {
    for (const [vx, vz] of spots(step, 0.8)) {
      if (r() < 0.2) continue;
      batch.box(M.vitrineBase(), vx, 0.45, vz, w, 0.9, d);
      batch.box(glass(), vx, 1.45, vz, w, 1.1, d);
      contents(vx, 0.9, vz);
      addObstacle(vx, vz, w / 2, d / 2);
    }
  };
  const benches = () => {
    if (!spec.benches) return;
    for (const [bx, bz] of spots(7, 1.2).slice(0, 2)) {
      const rot = room.axis === 'x' ? 0 : Math.PI / 2;
      batch.add(M.darkwood(), place(FITTINGS.bench(), [bx, 0, bz], [0, rot, 0]));
      batch.add(M.velvet(), place(FITTINGS.benchCushion(), [bx, 0.55, bz], [0, rot, 0]));
      addObstacle(bx, bz, room.axis === 'x' ? 1.15 : 0.35, room.axis === 'x' ? 0.35 : 1.15);
    }
  };

  switch (spec.exhibits) {
    case 'paintings': benches(); hang('normal'); break;
    case 'bigPaintings': benches(); hang('big'); break;
    case 'smallPaintings': hang('small'); benches(); break;
    case 'goldPaintings': benches(); hang('gold'); break;
    case 'sculpture': sculptures(['standing', 'nude', 'standing', 'bust', 'venus'], 4.4, statueMat); break;
    case 'courtSculpture': {
      sculptures(['horse', 'standing', 'nude', 'standing'], 9, () => M.marble(), 1.6);
      for (const [tx, tz] of spots(11, 1).slice(0, 4)) {
        batch.add(M.wood(), place(BOX, [tx, 0.9, tz], [0, 0, 0], [0.25, 1.8, 0.25]));
        batch.add(M.foliage(), place(normalize(new THREE.IcosahedronGeometry(1.2, 1)), [tx, 2.6, tz], [0, r() * 3, 0], [1, 1.25, 1]));
        batch.box(M.limestone(), tx, 0.3, tz, 1.4, 0.6, 1.4);
        addObstacle(tx, tz, 0.7, 0.7);
      }
      break;
    }
    case 'busts':
      sculptures(['bust', 'bust', 'standing', 'sarcophagus'], 4.2, () => M.marble(), 0.25);
      hang('small');
      break;
    case 'vitrines':
      vitrines((x, y, z) => {
        for (let i = 0; i < 3; i += 1) batch.add(i % 2 ? M.terracotta() : M.alabaster(), place(statue(i % 2 ? 'vase' : 'idol'), [x - 0.45 + i * 0.45, y, z], [0, r() * 3, 0], [0.45, 0.45, 0.45]));
      });
      break;
    case 'vases':
      vitrines((x, y, z) => {
        for (let i = 0; i < 3; i += 1) batch.add(M.terracotta(), place(statue(i === 1 ? 'vase' : 'amphora'), [x - 0.45 + i * 0.45, y, z], [0, r() * 3, 0], [0.7, 0.7, 0.7]));
      }, 4);
      break;
    case 'egyptian': {
      const keys: StatueKey[] = ['pharaoh', 'blockStatue', 'sarcophagus', 'coffin', 'seated', 'stele'];
      for (const [sx, sz] of spots(4.6, 0.9)) {
        if (r() < 0.2) continue;
        const key = keys[Math.floor(r() * keys.length)];
        const mat = key === 'coffin' ? M.paintedGold() : key === 'stele' ? M.limestone() : [M.granite(), M.basalt(), M.sandstoneStatue()][Math.floor(r() * 3)];
        const plinthH = key === 'sarcophagus' || key === 'coffin' ? 0.2 : 0.5;
        batch.box(M.plinthDark(), sx, plinthH / 2, sz, key === 'sarcophagus' || key === 'coffin' ? 2.4 : 1, plinthH, key === 'coffin' ? 2.4 : 1);
        batch.add(mat, place(statue(key), [sx, plinthH, sz], [0, Math.round(r() * 4) * Math.PI / 2, 0]));
        addObstacle(sx, sz, 1.2, 1.2);
      }
      break;
    }
    case 'reliefs':
      for (const w of paintingWalls) {
        for (const [a, b] of freeIntervals(w.wall, w.doors, reserved.get(w.wall.side) ?? [])) {
          for (let s = a + 0.3; s + 2.2 < b; s += 2.6) {
            const [px, pz] = onWall(w.wall, s + 1.1, 0.12);
            batch.add(M.limestone(), place(BOX, [px, 1.9, pz], [0, w.wall.rotY, 0], [2.2, 2.4, 0.14]));
            for (let k = 0; k < 3; k += 1) {
              const [fx, fz] = onWall(w.wall, s + 0.45 + k * 0.65, 0.2);
              batch.add(M.limestone(), place(statue('standing'), [fx, 0.9, fz], [0, w.wall.rotY, 0], [0.42, 0.75, 0.12]));
            }
          }
        }
      }
      sculptures(['stele', 'seated'], 6, () => M.basalt(), 0.4);
      break;
    case 'tribal':
      for (const [sx, sz] of spots(5, 0.8)) {
        if (r() < 0.3) continue;
        batch.box(M.plinthDark(), sx, 0.15, sz, 1, 0.3, 1);
        batch.add(r() > 0.5 ? M.darkwood() : M.wood(), place(statue(r() > 0.4 ? 'totem' : 'idol'), [sx, 0.3, sz], [0, r() * 6, 0], [0.7 + r() * 0.4, 0.6 + r() * 0.5, 0.7 + r() * 0.4]));
        addObstacle(sx, sz, 0.5, 0.5);
      }
      break;
    case 'islamic':
      for (const w of paintingWalls) {
        for (const [a, b] of freeIntervals(w.wall, w.doors, reserved.get(w.wall.side) ?? [])) {
          for (let s = a + 0.3; s + 2.6 < b; s += 3.6) {
            const [px, pz] = onWall(w.wall, s + 1.3, 0.04);
            const key = std('carpet', { map: TEX.tapestry(), color: '#c9926a', roughness: 0.95 });
            batch.add(key, place(PLANE, [px, 2.2, pz], [0, w.wall.rotY, 0], [2.6, 3.2, 1]));
          }
        }
      }
      vitrines((x, y, z) => {
        batch.add(M.bronze(), place(statue('vase'), [x - 0.35, y, z], [0, 0, 0], [0.5, 0.5, 0.5]));
        batch.add(colorMat('#2f6f8a', 0.3), place(statue('amphora'), [x + 0.35, y, z], [0, 0, 0], [0.45, 0.45, 0.45]));
      }, 4.5);
      break;
    case 'ruins': {
      const n = Math.max(2, Math.floor((room.axis === 'x' ? W : D) / 7));
      for (let i = 0; i < n; i += 1) {
        const t = (i + 0.5) / n;
        const along = room.axis === 'x' ? x0 + W * t : z0 + D * t;
        const big = r() > 0.5;
        const [px, pz] = room.axis === 'x' ? [along, z0 + D * 0.25] : [x0 + W * 0.25, along];
        if (!clear(px, pz, 1.2)) continue;
        const key = std('ruinStone', { map: TEX.ashlar('#9c8b72', true), roughness: 1 }, 2.5);
        if (big) {
          batch.add(key, place(normalize(new THREE.CylinderGeometry(2.4, 2.8, 4.2, 20)), [px, 2.1, pz]));
          addObstacle(px, pz, 2.6, 2.6);
        } else {
          batch.box(key, px, 1.6, pz, room.axis === 'x' ? 4 : 2, 3.2, room.axis === 'x' ? 2 : 4);
          addObstacle(px, pz, room.axis === 'x' ? 2 : 1, room.axis === 'x' ? 1 : 2);
        }
      }
      // Low wooden walkway edge rail.
      batch.box(M.darkwood(), room.axis === 'x' ? cx : x0 + W * 0.55, 1.0, room.axis === 'x' ? z0 + D * 0.55 : cz, room.axis === 'x' ? W - 2 : 0.06, 0.06, room.axis === 'x' ? 0.06 : D - 2);
      break;
    }
    case 'treasury':
      vitrines((x, y, z) => {
        batch.add(M.gold(), place(statue('reliquary'), [x - 0.35, y, z], [0, 0, 0], [1.1, 1.1, 1.1]));
        batch.add(M.paintedGold(), place(BOX, [x + 0.35, y + 0.2, z], [0, 0.3, 0], [0.32, 0.4, 0.22]));
      }, 3.8);
      hang('small');
      break;
    case 'decorative': {
      hang('normal');
      const furniture = ['commode', 'sofa', 'table'] as const;
      for (const [fx, fz] of spots(5, 1.1)) {
        if (r() < 0.35) continue;
        const kind = furniture[Math.floor(r() * 3)];
        batch.add(kind === 'table' ? M.gold() : M.wood(), place(FITTINGS[kind](), [fx, 0, fz], [0, Math.round(r() * 4) * Math.PI / 2, 0]));
        addObstacle(fx, fz, 1.1, 1.1);
      }
      chandeliers(room, wallH, batch, 9);
      break;
    }
    case 'napoleon': {
      hang('normal');
      for (const [fx, fz] of spots(4.5, 1.1)) {
        if (r() < 0.3) continue;
        const kind = r() > 0.5 ? 'sofa' : 'table';
        batch.add(kind === 'sofa' ? M.crimson() : M.gold(), place(FITTINGS[kind](), [fx, 0, fz], [0, Math.round(r() * 4) * Math.PI / 2, 0]));
        addObstacle(fx, fz, 1.1, 1.1);
      }
      chandeliers(room, wallH, batch, 6);
      break;
    }
    case 'jewels':
      hang('normal');
      vitrines((x, y, z) => {
        for (let i = 0; i < 4; i += 1) batch.add(M.jewel(), place(normalize(new THREE.OctahedronGeometry(0.07)), [x - 0.4 + i * 0.27, y + 0.25, z], [0, i, 0]));
        batch.add(M.gold(), place(normalize(new THREE.TorusGeometry(0.16, 0.035, 8, 20)), [x, y + 0.25, z + 0.15], [Math.PI / 2, 0, 0]));
      }, 5);
      chandeliers(room, wallH, batch, 10);
      break;
    case 'hall': {
      buildHall(room, batch, group, addObstacle);
      // Fill the vast floor the way the real hall is used: benches where people wait,
      // wayfinding pylons, and the lattice shadow the pyramid throws on the floor.
      const ccx = (x0 + x1) / 2; const ccz = (z0 + z1) / 2;
      for (let i = 0; i < 16; i += 1) {
        const a = i / 16 * Math.PI * 2; const bx = ccx + Math.cos(a) * 15; const bz = ccz + Math.sin(a) * 15;
        if (!clear(bx, bz, 1.3)) continue;
        batch.add(M.darkwood(), place(FITTINGS.bench(), [bx, 0, bz], [0, -a + Math.PI / 2, 0]));
        addObstacle(bx, bz, 1.2, 1.2);
      }
      const signs: Array<[string, string]> = [['Denon', 'Mona Lisa · Salle des États'], ['Sully', 'Medieval Louvre · Egypt'], ['Richelieu', 'Napoleon III apartments'], ['Exit · Sortie', 'Pyramid escalator']];
      signs.forEach(([wing, sub], i) => {
        const a = Math.PI / 4 + i * Math.PI / 2; const px = ccx + Math.cos(a) * 8.5; const pz = ccz + Math.sin(a) * 8.5;
        if (!clear(px, pz, 0.8)) return;
        batch.box(colorMat('#14202b', 0.6), px, 1.35, pz, 0.35, 2.7, 1.1, -a);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), new THREE.MeshBasicMaterial({ map: labelTexture([wing, sub], 512, 320, '#14202b', '#f0d58a') }));
        face.position.set(px + Math.cos(a) * 0.18, 1.9, pz + Math.sin(a) * 0.18); face.rotation.y = Math.PI / 2 - a;
        group.add(face);
        addObstacle(px, pz, 0.7, 0.7);
      });
      // Subtle stone inlays give the reconstructed entrance a human scale.
      const inlay=colorMat('#b7a99a',0.88);
      for(const side of [-1,1]){
        const z=ccz+side*12;const x=ccx+side*12;
        batch.box(inlay,ccx,0.012,z,Math.min(W-4,30),0.012,0.09);
        batch.box(inlay,x,0.012,ccz,0.09,0.012,Math.min(D-4,30));
      }
      group.add(pyramidShadow(ccx, ccz));
      break;
    }
    case 'plaza': buildPlaza(room, batch, group, addObstacle); break;
    case 'seats': {
      const rows = Math.floor((W - 8) / 1.3);
      for (let i = 0; i < rows; i += 1) for (const side of [-1, 1]) {
        const px = x0 + 7 + i * 1.3; const pz = cz + side * 4.5;
        batch.add(M.crimson(), place(FITTINGS.seatRow(), [px, 0, pz - 2.7], [0, Math.PI / 2, 0]));
        addObstacle(px, pz, 0.4, 3);
      }
      batch.box(colorMat('#e6e9ee', 0.9), x0 + 0.4, 4, cz, 0.05, 4.5, 10);
      break;
    }
    case 'mixed': hang('big'); sculptures(['standing', 'nude'], 7, () => M.bronze()); break;
    default: break;
  }

  // ── Visitors ──
  const area = W * D;
  const n = room.id === 'hall-napoleon' ? 40 : room.id === 'cour-napoleon' ? 70 : Math.min(8, Math.round(area / 90 + r() * 2));
  for (let i = 0; i < n; i += 1) {
    const x = x0 + 1.5 + r() * (W - 3); const z = z0 + 1.5 + r() * (D - 3);
    agents.push({ room: room.id, x, z, tx: x, tz: z, wait: r() * 6, speed: 0.6 + r() * 0.5, phase: r() * 6 });
  }
  if (room.id === '711') {
    const a = anchors.find(item => item.id === 'mona-lisa');
    if (a) for (let i = 0; i < 34; i += 1) {
      const crowd = { x: a.standX + (a.standX - a.x) * 0.6, z: a.standZ + (a.standZ - a.z) * 0.6, rx: 3.6, rz: 3.6, fx: a.x, fz: a.z };
      agents.push({ room: room.id, x: crowd.x + (r() - 0.5) * 6, z: crowd.z + (r() - 0.5) * 6, tx: crowd.x, tz: crowd.z, wait: r() * 3, speed: 0.4, phase: r() * 6, crowd });
    }
  }
}

function hangCollection(
  room: LouvreRoom, ceilingKind: ThemeSpec['ceiling'],
  walls: Array<{ wall: Wall; doors: Array<{ door: Door; centre: number }> }>,
  reserved: Map<Wall['side'], Array<[number, number]>>, wallH: number, batch: Batch, anchors: Anchor[],
) {
  const all = COLLECTION_BY_ROOM[room.id] ?? [];
  if (!all.length) return;
  const flatCeiling = ceilingKind === 'coffered' || ceilingKind === 'fresco' || ceilingKind === 'flat';
  const overhead = flatCeiling ? all.filter(w => w.ceiling) : [];
  if (overhead.length) placeCeilingWorks(room, overhead, batch, anchors);
  const works = all.filter(w => !overhead.includes(w)).sort((p, q) => (q.w ?? 1) - (p.w ?? 1));
  const slots = walls.flatMap(w => freeIntervals(w.wall, w.doors, reserved.get(w.wall.side) ?? []).map(([a, b]) => ({ wall: w.wall, a, b, cursor: a })))
    .sort((p, q) => (q.b - q.a) - (p.b - p.a));
  const maxH = Math.max(0.8, wallH - 1.7);
  for (const work of works) {
    let w = work.w && work.h ? work.w : Math.max(0.6, Math.min(1.6, 1.1 * work.a));
    let h = work.w && work.h ? work.h : w / work.a;
    if (h > maxH) { w *= maxH / h; h = maxH; }
    let slot = slots.find(s => s.b - s.cursor >= w + 0.5);
    if (!slot) {
      // Scale down to fit the roomiest remaining stretch of wall rather than skip the work.
      slot = slots.reduce((best, s) => (s.b - s.cursor > best.b - best.cursor ? s : best), slots[0]);
      const room = slot ? slot.b - slot.cursor - 0.5 : 0;
      if (!slot || room < 0.35) continue;
      h *= room / w; w = room;
    }
    const s = slot.cursor + 0.25 + w / 2;
    slot.cursor = s + w / 2 + 0.6;
    const res = reserved.get(slot.wall.side) ?? [];
    res.push([s - w / 2 - 0.3, s + w / 2 + 0.3]);
    reserved.set(slot.wall.side, res);
    const y = Math.max(0.95 + h / 2, Math.min(1.65 + h * 0.12, wallH - h / 2 - 0.4));
    addRealPainting(slot.wall, s, y, w, h, work, batch);
    const [px, pz] = onWall(slot.wall, s, 0.05);
    const rot = slot.wall.rotY;
    const stand = Math.max(2, Math.min(5, w * 0.7));
    anchors.push({
      id: `c-${work.ark}`, room: room.id, level: room.level, x: px, z: pz, standX: px + Math.sin(rot) * stand, standZ: pz + Math.cos(rot) * stand, facing: rot + Math.PI,
      item: workItem(work, room, 'Hangs'),
    });
  }
}

function workItem(work: CollectionWork, room: LouvreRoom, where: string): Highlight {
  const roomName = room.number ? `Room ${room.number} (${room.name})` : room.name;
  return {
    id: `c-${work.ark}`, title: work.title, artist: work.artist ?? 'Unknown artist', date: work.year ?? 'Date unknown', room: room.id, shape: 'painting',
    image: `/artwork/collection/${work.ark}.jpg`,
    detail: `${work.artist ?? 'Unknown artist'}${work.year ? `, ${work.year}` : ''}. ${work.h && work.w ? `${work.h.toFixed(2)} × ${work.w.toFixed(2)} m. ` : ''}${where} in ${roomName}, as recorded in the Louvre’s collection.`,
    link: `https://collections.louvre.fr/ark:/53355/cl${work.ark}`,
  } as Highlight;
}

function placeCeilingWorks(room: LouvreRoom, works: CollectionWork[], batch: Batch, anchors: Anchor[]) {
  const [x0, x1, z0, z1] = room.rect;
  const W = x1 - x0; const D = z1 - z0; const cx = (x0 + x1) / 2; const cz = (z0 + z1) / 2;
  const alongX = W >= D;
  const length = (alongX ? W : D) - 2; const span = (alongX ? D : W) - 2;
  const n = works.length;
  works.forEach((work, i) => {
    const slot = length / n;
    let w = work.w ?? 3; let h = work.h ?? w / work.a;
    // Ceiling canvases are oriented with their long side along the room.
    let along = alongX ? w : h; let across = alongX ? h : w;
    const k = Math.min(1, (slot - 0.6) / along, span / across);
    along *= k; across *= k; w = alongX ? along : across; h = alongX ? across : along;
    const t = -length / 2 + slot * (i + 0.5);
    const [px, pz] = alongX ? [cx + t, cz] : [cx, cz + t];
    const y = room.height - 0.04;
    const quad = PLANE.clone();
    const uv = quad.attributes.uv;
    for (let j = 0; j < uv.count; j += 1) uv.setXY(j, uv.getX(j) > 0.5 ? work.u1 : work.u0, uv.getY(j) > 0.5 ? work.v1 : work.v0);
    batch.add(collMat(work.atlas), place(quad, [px, y, pz], [Math.PI / 2, 0, 0], [w, h, 1]));
    const b = 0.18;
    batch.box(M.gold(), px, y + 0.01, pz - h / 2 - b / 2, w + b * 2, 0.06, b);
    batch.box(M.gold(), px, y + 0.01, pz + h / 2 + b / 2, w + b * 2, 0.06, b);
    batch.box(M.gold(), px - w / 2 - b / 2, y + 0.01, pz, b, 0.06, h);
    batch.box(M.gold(), px + w / 2 + b / 2, y + 0.01, pz, b, 0.06, h);
    anchors.push({ id: `c-${work.ark}`, room: room.id, level: room.level, x: px, z: pz, standX: px, standZ: pz, facing: 0, item: workItem(work, room, 'Painted on the ceiling') });
  });
}

function addRealPainting(wall: Wall, s: number, y: number, w: number, h: number, work: CollectionWork, batch: Batch) {
  const [px, pz] = onWall(wall, s, 0.03);
  const border = Math.min(0.16, 0.05 + Math.max(w, h) * 0.03);
  const depth = 0.07;
  const frame = M.gold();
  const rot = wall.rotY;
  const local = (dx: number, dy: number, dz: number): [number, number, number] => [px + Math.cos(rot) * dx + Math.sin(rot) * dz, y + dy, pz - Math.sin(rot) * dx + Math.cos(rot) * dz];
  batch.add(frame, place(BOX, local(0, h / 2 + border / 2, depth / 2), [0, rot, 0], [w + border * 2, border, depth]));
  batch.add(frame, place(BOX, local(0, -h / 2 - border / 2, depth / 2), [0, rot, 0], [w + border * 2, border, depth]));
  batch.add(frame, place(BOX, local(-w / 2 - border / 2, 0, depth / 2), [0, rot, 0], [border, h, depth]));
  batch.add(frame, place(BOX, local(w / 2 + border / 2, 0, depth / 2), [0, rot, 0], [border, h, depth]));
  const quad = PLANE.clone();
  const uv = quad.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) > 0.5 ? work.u1 : work.u0, uv.getY(i) > 0.5 ? work.v1 : work.v0);
  batch.add(collMat(work.atlas), place(quad, local(0, 0, 0.02), [0, rot, 0], [w, h, 1]));
  // Small museum label beside the frame.
  batch.add(colorMat('#e9e1cf', 0.8), place(BOX, local(w / 2 + border + 0.22, -Math.min(h / 2, 0.45), 0.01), [0, rot, 0], [0.22, 0.12, 0.01]));
}

function chandeliers(room: LouvreRoom, wallH: number, batch: Batch, step: number) {
  const [x0, x1, z0, z1] = room.rect;
  const nx = Math.max(1, Math.floor((x1 - x0) / step)); const nz = Math.max(1, Math.floor((z1 - z0) / step));
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
    const x = x0 + (x1 - x0) * (i + 0.5) / nx; const z = z0 + (z1 - z0) * (k + 0.5) / nz;
    batch.add(M.gold(), place(FITTINGS.chandelier(), [x, wallH - 2.0, z]));
    batch.add(M.crystal(), place(normalize(new THREE.SphereGeometry(0.22, 10, 8)), [x, wallH - 2.0, z]));
  }
}

function vaultGeometry(length: number, spanW: number, riseH: number, axis: 'x' | 'z', segments = 20) {
  const pos: number[] = []; const nor: number[] = []; const uv: number[] = [];
  const arcPoint = (t: number) => { const a = Math.PI * t; return { c: -Math.cos(a) * spanW / 2, y: Math.sin(a) * riseH, nc: Math.cos(a) * (riseH), ny: -Math.sin(a) * (spanW / 2) }; };
  for (let i = 0; i < segments; i += 1) {
    const p0 = arcPoint(i / segments); const p1 = arcPoint((i + 1) / segments);
    const quad = [[-length / 2, p0], [length / 2, p0], [length / 2, p1], [-length / 2, p0], [length / 2, p1], [-length / 2, p1]] as const;
    for (const [l, p] of quad) {
      const nl = Math.hypot(p.nc, p.ny);
      if (axis === 'x') { pos.push(l, p.y, p.c); nor.push(0, p.ny / nl, p.nc / nl); } else { pos.push(p.c, p.y, l); nor.push(p.nc / nl, p.ny / nl, 0); }
      uv.push((l + length / 2) / Math.max(4, length / 6), (p.c + spanW / 2) / spanW);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function buildCeiling(room: LouvreRoom, spec: ThemeSpec, themeKey: string, ceilMat: string, wallH: number, rise: number, batch: Batch, group: THREE.Group) {
  const [x0, x1, z0, z1] = room.rect;
  const W = x1 - x0; const D = z1 - z0; const cx = (x0 + x1) / 2; const cz = (z0 + z1) / 2;
  const flat = (mat: string, y = room.height) => batch.add(mat, place(PLANE, [cx, y, cz], [Math.PI / 2, 0, 0], [W, D, 1]));
  switch (spec.ceiling) {
    case 'skylight': {
      flat(ceilMat);
      const sw = W * 0.62; const sd = D * 0.62;
      batch.add(M.skylight(), place(PLANE, [cx, room.height - 0.02, cz], [Math.PI / 2, 0, 0], [sw, sd, 1]));
      // Cove around the skylight
      const trim = trimMat(spec) ?? M.limestone();
      batch.box(trim, cx, room.height - 0.25, cz - sd / 2, sw + 0.3, 0.5, 0.15);
      batch.box(trim, cx, room.height - 0.25, cz + sd / 2, sw + 0.3, 0.5, 0.15);
      batch.box(trim, cx - sw / 2, room.height - 0.25, cz, 0.15, 0.5, sd + 0.3);
      batch.box(trim, cx + sw / 2, room.height - 0.25, cz, 0.15, 0.5, sd + 0.3);
      break;
    }
    case 'vault': case 'stoneVault': case 'frescoVault': {
      const length = room.axis === 'x' ? W : D; const spanW = room.axis === 'x' ? D : W;
      const mat = spec.ceiling === 'frescoVault' ? ceilMat : ceilMat;
      batch.add(mat, place(vaultGeometry(length, spanW - WALL_INSET * 2, rise, room.axis), [cx, wallH, cz]));
      // End walls (lunettes) above wall height.
      const lun = normalize(new THREE.CircleGeometry(1, 24, 0, Math.PI));
      const wallMat = std(`wall:${themeKey}`, {});
      if (room.axis === 'x') {
        batch.add(wallMat, place(lun, [x0 + WALL_INSET, wallH, cz], [0, Math.PI / 2, 0], [spanW / 2, rise, 1]));
        batch.add(wallMat, place(lun, [x1 - WALL_INSET, wallH, cz], [0, -Math.PI / 2, 0], [spanW / 2, rise, 1]));
      } else {
        batch.add(wallMat, place(lun, [cx, wallH, z0 + WALL_INSET], [0, 0, 0], [spanW / 2, rise, 1]));
        batch.add(wallMat, place(lun, [cx, wallH, z1 - WALL_INSET], [0, Math.PI, 0], [spanW / 2, rise, 1]));
      }
      if (spec.ceiling === 'vault') {
        // Skylight strip along the crown and transverse gilded arches.
        const [lx, lz] = room.axis === 'x' ? [length * 0.96, spanW * 0.3] : [spanW * 0.3, length * 0.96];
        batch.add(M.skylight(), place(PLANE, [cx, wallH + rise - 0.25, cz], [Math.PI / 2, 0, 0], [lx, lz, 1]));
        const arches = Math.floor(length / 9);
        for (let i = 1; i < arches; i += 1) {
          const t = -length / 2 + length * i / arches;
          const [ax, az] = room.axis === 'x' ? [cx + t, cz] : [cx, cz + t];
          batch.add(M.gold(), place(normalize(new THREE.TorusGeometry(1, 0.035, 6, 24, Math.PI)), [ax, wallH, az], [0, room.axis === 'x' ? Math.PI / 2 : 0, 0], [spanW / 2 - 0.25, rise - 0.1, 3]));
          for (const s of [-1, 1]) {
            const [px, pz] = room.axis === 'x' ? [ax, cz + s * (spanW / 2 - 0.35)] : [cx + s * (spanW / 2 - 0.35), az];
            batch.box(M.marble(), px, wallH / 2, pz, 0.5, wallH, 0.5);
          }
        }
      }
      break;
    }
    case 'coffered': case 'fresco': flat(ceilMat); break;
    case 'glass': {
      const h = room.height;
      batch.add(M.skylight(), place(PLANE, [cx, h, cz], [Math.PI / 2, 0, 0], [W, D, 1]));
      for (let x = x0 + 4; x < x1; x += 4) batch.box(M.steel(), x, h - 0.3, cz, 0.18, 0.5, D);
      for (let z = z0 + 4; z < z1; z += 4) batch.box(M.steel(), cx, h - 0.6, z, W, 0.3, 0.12);
      break;
    }
    case 'canopy': {
      flat(ceilMat);
      const g = new THREE.PlaneGeometry(W - 1.5, D - 1.5, 40, 16);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.sin(p.getX(i) * 0.25) * 0.9 + Math.cos(p.getY(i) * 0.35 + p.getX(i) * 0.1) * 0.6);
      g.computeVertexNormals();
      batch.add(canopy(), place(g, [cx, Math.min(room.height - 1.6, 5.6), cz], [-Math.PI / 2, 0, 0]));
      break;
    }
    case 'pyramid': {
      const h = 9; const half = 17.5;
      // Ceiling ring around the pyramid opening.
      const ring = (rx0: number, rx1: number, rz0: number, rz1: number) => batch.add(ceilMat, place(PLANE, [(rx0 + rx1) / 2, h, (rz0 + rz1) / 2], [Math.PI / 2, 0, 0], [rx1 - rx0, rz1 - rz0, 1]));
      ring(x0, x1, z0, -half); ring(x0, x1, half, z1); ring(x0, -half, -half, half); ring(half, x1, -half, half);
      const cone = new THREE.ConeGeometry(half * Math.SQRT2, 21.6, 4, 1, true);
      batch.add(pyramidGlass(), place(cone, [0, h + 10.8, 0], [0, Math.PI / 4, 0]));
      const lattice = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.ConeGeometry(half * Math.SQRT2, 21.6, 4, 14, true)), new THREE.LineBasicMaterial({ color: '#4a5560' }));
      lattice.position.set(0, h + 10.8, 0); lattice.rotation.y = Math.PI / 4;
      group.add(lattice);
      for (let i = -6; i <= 6; i += 1) {
        const pts: THREE.Vector3[] = [];
        for (const face of [0, 1, 2, 3]) {
          const a = face * Math.PI / 2;
          const t = i / 7;
          pts.push(new THREE.Vector3(Math.cos(a) * half - Math.sin(a) * half * t, h, Math.sin(a) * half + Math.cos(a) * half * t), new THREE.Vector3(0, h + 21.6, 0));
        }
        const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#56616c', transparent: true, opacity: 0.6 }));
        group.add(lines);
      }
      batch.box(M.steel(), 0, h + 0.15, -half, half * 2, 0.3, 0.4); batch.box(M.steel(), 0, h + 0.15, half, half * 2, 0.3, 0.4);
      batch.box(M.steel(), -half, h + 0.15, 0, 0.4, 0.3, half * 2); batch.box(M.steel(), half, h + 0.15, 0, 0.4, 0.3, half * 2);
      break;
    }
    case 'beams': {
      flat(ceilMat);
      for (let x = x0 + 3; x < x1; x += 3) batch.box(M.black(), x, room.height - 0.3, cz, 0.25, 0.6, D);
      break;
    }
    case 'sky': break;
    default: flat(ceilMat);
  }
}

/** The diamond lattice of the glass pyramid, cast as soft shadow on the hall floor. */
function pyramidShadow(cx: number, cz: number) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(30,24,16,0.55)'; ctx.lineWidth = 5;
  for (let i = -512; i <= 1024; i += 32) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 512, 512); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i, 512); ctx.lineTo(i + 512, 0); ctx.stroke(); }
  // Fade the edges so the shadow has no hard border.
  const g = ctx.createRadialGradient(256, 256, 120, 256, 256, 256); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.32, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = Math.PI / 4; mesh.position.set(cx, 0.015, cz); mesh.renderOrder = 1;
  return mesh;
}

function buildHall(room: LouvreRoom, batch: Batch, group: THREE.Group, addObstacle: (x: number, z: number, hx: number, hz: number) => void) {
  // Spiral staircase around the platform lift, as under the real pyramid.
  const [sx, sz] = [-11, -8];
  const steps = 36;
  for (let i = 0; i < steps; i += 1) {
    const a = i / steps * Math.PI * 2 * 1.1; const y = i * 9 / steps;
    batch.add(M.limestone(), place(BOX, [sx + Math.cos(a) * 2.2, y + 0.1, sz + Math.sin(a) * 2.2], [0, -a, 0], [1.6, 0.2, 0.6]));
  }
  batch.add(M.steel(), place(normalize(new THREE.CylinderGeometry(0.9, 0.9, 9, 20)), [sx, 4.5, sz]));
  batch.add(M.gold(), place(normalize(new THREE.TorusGeometry(3.1, 0.05, 6, 48)), [sx, 1.0, sz], [Math.PI / 2, 0, 0]));
  addObstacle(sx, sz, 3.2, 3.2);
  // Information desk.
  batch.add(M.limestone(), place(FITTINGS.desk(), [-9, 0, 10], [0, 0, 0], [0.8, 1, 0.8]));
  addObstacle(-9, 10, 2.8, 2.8);
  // Banners showing the three wings.
  const banners: Array<[string, number, number, number]> = [['RICHELIEU', 0, room.rect[2] + 0.3, 0], ['DENON', 0, room.rect[3] - 0.3, Math.PI], ['SULLY', room.rect[1] - 0.3, 0, -Math.PI / 2]];
  for (const [text, x, z, rot] of banners) {
    const mat = new THREE.MeshBasicMaterial({ map: labelTexture([text, 'Collections'], 512, 160, '#14202b', '#f0d58a') });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.4), mat);
    banner.position.set(x, 7.2, z); banner.rotation.y = rot;
    group.add(banner);
  }
}

function buildCaryatids(room: LouvreRoom, batch: Batch, addObstacle: (x: number, z: number, hx: number, hz: number) => void) {
  const [x0, x1, z0, z1] = room.rect;
  const alongX = room.axis === 'x';
  const endFixed = alongX ? x1 - 3.2 : z1 - 3.2;
  const span = alongX ? z1 - z0 : x1 - x0;
  for (let i = 0; i < 4; i += 1) {
    const t = (i + 0.5) / 4;
    const [px, pz] = alongX ? [endFixed, z0 + span * t] : [x0 + span * t, endFixed];
    batch.add(M.limestone(), place(statue('caryatid'), [px, 0, pz], [0, alongX ? -Math.PI / 2 : Math.PI, 0]));
    addObstacle(px, pz, 0.5, 0.5);
  }
  const [tx, tz] = alongX ? [endFixed + 1.2, (z0 + z1) / 2] : [(x0 + x1) / 2, endFixed + 1.2];
  batch.box(M.limestone(), tx, 4.6, tz, alongX ? 3.6 : span - 0.6, 0.6, alongX ? span - 0.6 : 3.6);
  batch.box(M.gold(), tx, 5.4, tz, alongX ? 0.1 : span - 0.6, 1, alongX ? span - 0.6 : 0.1);
}

function placeHighlightPainting(
  room: LouvreRoom, item: Highlight,
  walls: Array<{ wall: Wall; doors: Array<{ door: Door; centre: number }>; intervals: Array<[number, number]> }>,
  reserved: Map<Wall['side'], Array<[number, number]>>, wallH: number, batch: Batch, group: THREE.Group, anchors: Anchor[],
  addObstacle: (x: number, z: number, hx: number, hz: number) => void,
) {
  const [rw, rh] = item.size ?? [1.2, 1.5];
  let w = Math.max(rw, 0.42); let h = rw ? w * rh / rw : rh;
  const maxH = wallH - 1.4;
  if (h > maxH) { w *= maxH / h; h = maxH; }
  const [x0, x1, z0, z1] = room.rect;
  let px: number; let pz: number; let rot: number; let y: number;
  if (item.id === 'mona-lisa') {
    // Freestanding wall near the south side of the Salle des États.
    const alongX = room.axis === 'x';
    const cxr = (x0 + x1) / 2; const czr = (z0 + z1) / 2;
    px = alongX ? cxr : x1 - 3.2; pz = alongX ? z1 - 3.4 : czr; rot = alongX ? Math.PI : -Math.PI / 2;
    const wallMat = colorMat('#2d3846', 0.7);
    batch.add(wallMat, place(BOX, [px - Math.sin(rot) * 0.2, 2.6, pz - Math.cos(rot) * 0.2], [0, rot, 0], [6.5, 5.2, 0.35]));
    addObstacle(px, pz, alongX ? 3.3 : 0.4, alongX ? 0.4 : 3.3);
    y = 1.75;
    // Protective case and semicircular barrier.
    batch.add(glass(), place(BOX, [px + Math.sin(rot) * 0.15, y, pz + Math.cos(rot) * 0.15], [0, rot, 0], [1.6, 1.8, 0.3]));
    const posts = 9;
    for (let i = 0; i < posts; i += 1) {
      const a = Math.PI * i / (posts - 1);
      const lx = Math.cos(a) * 3.8; const lz = Math.sin(a) * 3.0;
      const bx = px + Math.cos(rot) * lx + Math.sin(rot) * lz; const bz = pz - Math.sin(rot) * lx + Math.cos(rot) * lz;
      batch.add(M.gold(), place(FITTINGS.stanchion(), [bx, 0, bz]));
    }
    addObstacle(px + Math.sin(rot) * 1.6, pz + Math.cos(rot) * 1.6, alongX ? 3.6 : 1.4, alongX ? 1.4 : 3.6);
  } else {
    const usedSides = new Set([...reserved.keys()]);
    let best: { wall: Wall; s: number; len: number } | null = null;
    for (const entry of walls) {
      for (const [a, b] of freeIntervals(entry.wall, entry.doors, reserved.get(entry.wall.side) ?? [])) {
        const len = b - a;
        const score = len - (usedSides.has(entry.wall.side) ? 6 : 0);
        if (!best || score > best.len) best = { wall: entry.wall, s: (a + b) / 2, len: score };
      }
    }
    if (!best) return;
    const fit = Math.max(0.4, best.len + (usedSides.has(best.wall.side) ? 6 : 0) - 0.8);
    if (w > fit) { h *= fit / w; w = fit; }
    const list = reserved.get(best.wall.side) ?? [];
    list.push([best.s - w / 2 - 1.2, best.s + w / 2 + 1.2]);
    reserved.set(best.wall.side, list);
    [px, pz] = onWall(best.wall, best.s, 0.06);
    rot = best.wall.rotY;
    y = Math.max(1.0 + h / 2, Math.min(1.7 + h * 0.15, wallH - h / 2 - 0.5));
  }
  const tex = highlightTexture(item);
  const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  canvasMesh.position.set(px + Math.sin(rot) * 0.05, y, pz + Math.cos(rot) * 0.05);
  canvasMesh.rotation.y = rot;
  group.add(canvasMesh);
  const border = item.shape === 'frieze' ? 0.08 : Math.min(0.32, 0.1 + Math.max(w, h) * 0.03);
  const fd = 0.12;
  const frameMat = item.shape === 'frieze' ? M.limestone() : M.gold();
  const local = (dx: number, dy: number, dz: number): [number, number, number] => [px + Math.cos(rot) * dx + Math.sin(rot) * dz, y + dy, pz - Math.sin(rot) * dx + Math.cos(rot) * dz];
  batch.add(frameMat, place(BOX, local(0, h / 2 + border / 2, fd / 2), [0, rot, 0], [w + border * 2, border, fd]));
  batch.add(frameMat, place(BOX, local(0, -h / 2 - border / 2, fd / 2), [0, rot, 0], [w + border * 2, border, fd]));
  batch.add(frameMat, place(BOX, local(-w / 2 - border / 2, 0, fd / 2), [0, rot, 0], [border, h, fd]));
  batch.add(frameMat, place(BOX, local(w / 2 + border / 2, 0, fd / 2), [0, rot, 0], [border, h, fd]));
  // Inner bevel and raised outer molding give the frame depth without extra draw calls.
  const bevel = Math.min(border*0.28,0.065);
  const darkFrame = colorMat('#81632f',0.48,0.45);
  for (const sign of [-1,1]) {
    batch.add(darkFrame,place(BOX,local(0,sign*(h/2+bevel/2),fd+0.015),[0,rot,0],[w+bevel*2,bevel,0.05]));
    batch.add(darkFrame,place(BOX,local(sign*(w/2+bevel/2),0,fd+0.015),[0,rot,0],[bevel,h,0.05]));
    batch.add(frameMat,place(BOX,local(0,sign*(h/2+border-bevel/2),fd+0.03),[0,rot,0],[w+border*2,bevel,0.07]));
    batch.add(frameMat,place(BOX,local(sign*(w/2+border-bevel/2),0,fd+0.03),[0,rot,0],[bevel,h+border*2,0.07]));
  }
  // Picture light and label.
  batch.add(M.gold(), place(BOX, local(0, h / 2 + border + 0.18, 0.25), [0, rot, 0], [Math.min(w, 1.2), 0.05, 0.08]));
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), new THREE.MeshBasicMaterial({ map: labelTexture([item.title, `${item.artist} · ${item.date}`], 768, 200) }));
  label.position.set(...local(w / 2 + border + 0.45, -Math.min(h / 2, 0.6), 0.03));
  if (w > 3) label.position.set(...local(0, -h / 2 - border - 0.25, 0.03));
  label.rotation.y = rot;
  group.add(label);
  const standDist = Math.max(2.6, Math.min(6, w * 0.55));
  anchors.push({ id: item.id, room: room.id, level: room.level, x: px, z: pz, standX: px + Math.sin(rot) * standDist, standZ: pz + Math.cos(rot) * standDist, facing: rot + Math.PI, item, y, mesh: canvasMesh });
}

const OBJECT_SPECS: Partial<Record<Highlight['shape'], { key: StatueKey; mat: () => string; plinth: number; scale?: number; vitrine?: boolean; footprint: number }>> = {
  victory: { key: 'victory', mat: () => M.marble(), plinth: 2.2, footprint: 1.8 },
  venus: { key: 'venus', mat: () => M.marble(), plinth: 1.2, footprint: 0.8, scale: 1.1 },
  slave: { key: 'slave', mat: () => M.marble(), plinth: 1.0, footprint: 0.8, scale: 1.15 },
  psyche: { key: 'psyche', mat: () => M.marble(), plinth: 0.9, footprint: 1.2 },
  statue: { key: 'standing', mat: () => M.marble(), plinth: 0.9, footprint: 0.8, scale: 1.05 },
  christ: { key: 'christ', mat: () => M.wood(), plinth: 1.2, footprint: 0.9 },
  horse: { key: 'horse', mat: () => M.marble(), plinth: 1.8, footprint: 1.6 },
  sphinx: { key: 'sphinx', mat: () => M.granite(), plinth: 0.3, footprint: 2.6 },
  lamassu: { key: 'lamassu', mat: () => M.alabaster(), plinth: 0.1, footprint: 2.4 },
  seated: { key: 'seated', mat: () => M.alabaster(), plinth: 1.0, footprint: 0.8, vitrine: true },
  scribe: { key: 'scribe', mat: () => M.limestone(), plinth: 1.1, footprint: 0.8, vitrine: true },
  stele: { key: 'stele', mat: () => M.basalt(), plinth: 0.3, footprint: 0.8 },
  coffin: { key: 'coffin', mat: () => M.paintedGold(), plinth: 0.3, footprint: 1.3, vitrine: true },
  vase: { key: 'vase', mat: () => M.terracotta(), plinth: 1.0, footprint: 0.7, scale: 1.1, vitrine: true },
  spouses: { key: 'spouses', mat: () => M.terracotta(), plinth: 0.5, footprint: 1.4, vitrine: true },
  reliquary: { key: 'reliquary', mat: () => M.gold(), plinth: 1.0, footprint: 0.7, scale: 1.4, vitrine: true },
  idol: { key: 'idol', mat: () => M.marble(), plinth: 1.0, footprint: 0.7, scale: 0.6, vitrine: true },
  totem: { key: 'totem', mat: () => M.darkwood(), plinth: 0.3, footprint: 0.8 },
  jewels: { key: 'reliquary', mat: () => M.gold(), plinth: 0.95, footprint: 1.2, vitrine: true },
};

function placeHighlightObject(
  room: LouvreRoom, item: Highlight, clear: (x: number, z: number, r: number) => boolean,
  batch: Batch, group: THREE.Group, anchors: Anchor[], addObstacle: (x: number, z: number, hx: number, hz: number) => void,
) {
  const spec = OBJECT_SPECS[item.shape];
  if (!spec) return;
  const [x0, x1, z0, z1] = room.rect;
  const cx = (x0 + x1) / 2; const cz = (z0 + z1) / 2;
  // Prefer the centre; otherwise the clear spot nearest the centre.
  let best: [number, number] = [cx, cz];
  if (!clear(cx, cz, spec.footprint)) {
    let bestD = Infinity;
    for (let x = x0 + 2; x < x1 - 2; x += 0.75) for (let z = z0 + 2; z < z1 - 2; z += 0.75) {
      const d = Math.hypot(x - cx, z - cz);
      if (d < bestD && clear(x, z, spec.footprint)) { bestD = d; best = [x, z]; }
    }
    if (bestD === Infinity) best = room.axis === 'x' ? [cx, z0 + (z1 - z0) * 0.3] : [x0 + (x1 - x0) * 0.3, cz];
  }
  const [px, pz] = best;
  // Face the longer free side of the room.
  const facing = room.axis === 'x' ? (pz < cz ? 0 : Math.PI) : (px < cx ? Math.PI / 2 : -Math.PI / 2);
  const scale = (spec.scale ?? 1) * (item.size?.[0] ?? 1);
  let object: THREE.Object3D | undefined; let crown: THREE.Group | undefined;
  const plinthMat = item.shape === 'victory' ? M.limestone() : M.plinth();
  if (item.shape === 'victory') {
    // Stepped base evoking the Daru staircase landing.
    for (let i = 0; i < 4; i += 1) batch.box(M.marble(), px, 0.25 + i * 0.5, pz, 5.6 - i * 1.0, 0.5, 5.6 - i * 1.0);
  } else if (item.shape === 'lamassu') {
    for (const s of [-1, 1]) {
      const lx = room.axis === 'x' ? px + s * 3.2 : px; const lz = room.axis === 'x' ? pz : pz + s * 3.2;
      batch.add(spec.mat(), place(statue('lamassu'), [lx, 0, lz], [0, facing, 0], [scale, scale, scale]));
      addObstacle(lx, lz, room.axis === 'x' ? 1.0 : 3, room.axis === 'x' ? 3 : 1.0);
    }
  } else if (item.shape === 'jewels') {
    // A row of vitrines down the gallery with the crown at the centre.
    for (let i = -2; i <= 2; i += 1) {
      const vx = room.axis === 'x' ? px + i * 3.6 : px; const vz = room.axis === 'x' ? pz : pz + i * 3.6;
      batch.box(M.vitrineBase(), vx, 0.5, vz, 1.4, 1.0, 1.4);
      batch.box(glass(), vx, 1.55, vz, 1.4, 1.1, 1.4);
      if (i === 0) {
        // The centre crown is its own object so the heist can take it.
        crown = new THREE.Group();
        crown.add(new THREE.Mesh(place(normalize(new THREE.CylinderGeometry(0.22, 0.26, 0.25, 16, 1, true)), [vx, 1.2, vz]), MATS.get(M.gold())!));
        crown.add(new THREE.Mesh(place(normalize(new THREE.OctahedronGeometry(0.12)), [vx, 1.4, vz]), MATS.get(M.jewel())!));
        group.add(crown);
      } else {
        batch.add(M.gold(), place(normalize(new THREE.CylinderGeometry(0.22, 0.26, 0.25, 16, 1, true)), [vx, 1.2, vz]));
        batch.add(M.jewel(), place(normalize(new THREE.OctahedronGeometry(0.07)), [vx, 1.4, vz]));
      }
      addObstacle(vx, vz, 0.75, 0.75);
    }
  } else {
    batch.box(plinthMat, px, spec.plinth / 2, pz, spec.footprint * 1.3, spec.plinth, spec.footprint * 1.3);
  }
  if (item.shape !== 'lamassu' && item.shape !== 'jewels') {
    const y = item.shape === 'victory' ? 2.0 : spec.plinth;
    // Its own mesh (not merged into the room batch) so the Day Shift theft can empty the plinth.
    const mesh = new THREE.Mesh(place(statue(spec.key), [px, y, pz], [0, facing, 0], [scale, scale, scale]), MATS.get(spec.mat())!);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    group.add(mesh); object = mesh;
    if (spec.vitrine) batch.box(glass(), px, spec.plinth + 0.9 * scale + 0.1, pz, spec.footprint * 1.3, 1.8 * scale, spec.footprint * 1.3);
    const half = item.shape === 'victory' ? 2.9 : spec.footprint * 0.65 + 0.1;
    addObstacle(px, pz, half, half);
    // Floor rope barrier for the most visited works.
    if (['venus', 'victory', 'psyche', 'slave', 'sphinx', 'scribe'].includes(item.shape)) {
      const rr = half + 1.2;
      for (let i = 0; i < 8; i += 1) {
        const a = i / 8 * Math.PI * 2;
        batch.add(M.gold(), place(FITTINGS.stanchion(), [px + Math.cos(a) * rr, 0, pz + Math.sin(a) * rr]));
      }
    }
  }
  const standDist = item.shape === 'victory' ? 6 : item.shape === 'lamassu' ? 5 : spec.footprint + 2.6;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), new THREE.MeshBasicMaterial({ map: labelTexture([item.title, `${item.artist} · ${item.date}`], 768, 200) }));
  const lx = px + Math.sin(facing) * (spec.footprint * 0.66 + 0.02); const lz = pz + Math.cos(facing) * (spec.footprint * 0.66 + 0.02);
  label.position.set(lx, Math.min(spec.plinth, 1.1) * 0.7 + 0.1, lz);
  label.rotation.y = facing;
  if (item.shape !== 'victory' && item.shape !== 'lamassu' && item.shape !== 'jewels') group.add(label);
  anchors.push({ id: item.id, room: room.id, level: room.level, x: px, z: pz, standX: px + Math.sin(facing) * standDist, standZ: pz + Math.cos(facing) * standDist, facing: facing + Math.PI, item, object: object ?? crown });
}

/** Skylight glass for daylight, a low amber evening sun, or the blue of night. */
export function setSkyMood(mood: 'day' | 'evening' | 'night') {
  const sky = MATS.get(M.skylight()) as THREE.MeshStandardMaterial;
  sky.emissive.set(mood === 'night' ? '#1d2c4a' : mood === 'evening' ? '#ffb877' : '#fff8ea');
  sky.emissiveIntensity = mood === 'night' ? 0.55 : mood === 'evening' ? 0.75 : 1.15;
  sky.color.set(mood === 'night' ? '#30405e' : mood === 'evening' ? '#f3c79c' : '#ffffff');
}

/** Switch shared emissive materials between daylight and the night-shift mood. */
export function setNightMaterials(night: boolean) {
  setSkyMood(night ? 'night' : 'day');
  const crystal = MATS.get(M.crystal()) as THREE.MeshStandardMaterial;
  crystal.emissiveIntensity = night ? 0.12 : 1.6;
  const digits = MATS.get(M.digits()) as THREE.MeshStandardMaterial;
  digits.emissiveIntensity = night ? 0.9 : 0.55;
  const glow = MATS.get(M.glowFloor()) as THREE.MeshStandardMaterial;
  glow.emissive.set(night ? '#4d7bff' : '#e8b94a');
  const jewel = MATS.get(M.jewel()) as THREE.MeshStandardMaterial;
  jewel.emissiveIntensity = night ? 2.2 : 1.2;
}

function buildPlaza(room: LouvreRoom, batch: Batch, group: THREE.Group, addObstacle: (x: number, z: number, hx: number, hz: number) => void) {
  const [x0, x1, z0, z1] = room.rect;
  const half = 17.7; const height = 21.6;
  // The glass pyramid.
  batch.add(pyramidGlass(), place(new THREE.ConeGeometry(half * Math.SQRT2, height, 4, 1, true), [0, height / 2, 0], [0, Math.PI / 4, 0]));
  const latticeMat = new THREE.LineBasicMaterial({ color: '#2d3640', transparent: true, opacity: 0.85 });
  const lattice: THREE.Vector3[] = [];
  const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
  for (let f = 0; f < 4; f += 1) {
    const [ax, az] = corners[f]; const [bx, bz] = corners[(f + 1) % 4];
    const apex = new THREE.Vector3(0, height, 0);
    for (let i = 1; i < 18; i += 1) {
      const t = i / 18;
      // Diamond lattice: lines from each base point toward both upper edges.
      const p = new THREE.Vector3(ax + (bx - ax) * t, 0, az + (bz - az) * t);
      const left = new THREE.Vector3(ax, 0, az).lerp(apex, 1 - t);
      const right = new THREE.Vector3(bx, 0, bz).lerp(apex, t);
      lattice.push(p, left, p, right);
    }
    for (let k = 1; k < 12; k += 1) {
      const y = height * k / 12; const h = half * (1 - k / 12);
      const c = [[-h, -h], [h, -h], [h, h], [-h, h]];
      lattice.push(new THREE.Vector3(c[f][0], y, c[f][1]), new THREE.Vector3(c[(f + 1) % 4][0], y, c[(f + 1) % 4][1]));
    }
    lattice.push(new THREE.Vector3(ax, 0, az), apex);
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lattice), latticeMat));
  for (const [ax, az] of corners) batch.box(M.steel(), ax, 0.15, az, 0.6, 0.3, 0.6);
  batch.box(M.steel(), 0, 0.12, -half, half * 2, 0.24, 0.3); batch.box(M.steel(), 0, 0.12, half, half * 2, 0.24, 0.3);
  batch.box(M.steel(), -half, 0.12, 0, 0.3, 0.24, half * 2); batch.box(M.steel(), half, 0.12, 0, 0.3, 0.24, half * 2);
  addObstacle(0, 0, half + 0.4, half + 0.4);
  // Small pyramids.
  for (const [px, pz] of [[0, -30], [31, 0], [-31, 0]]) {
    batch.add(pyramidGlass(), place(new THREE.ConeGeometry(3.75 * Math.SQRT2, 4.8, 4, 1, true), [px, 2.4, pz], [0, Math.PI / 4, 0]));
    const w = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.ConeGeometry(3.75 * Math.SQRT2, 4.8, 4, 4, true)), latticeMat);
    w.position.set(px, 2.4, pz); w.rotation.y = Math.PI / 4; group.add(w);
    addObstacle(px, pz, 4, 4);
  }
  // Triangular reflecting pools with fountains.
  const water = std('water', { color: '#3b6c8c', metalness: 0.15, roughness: 0.03, emissive: '#0c2333', emissiveIntensity: 0.4 });
  const jet = std('jet', { color: '#ffffff', emissive: '#dff3ff', emissiveIntensity: 0.9, transparent: true, opacity: 0.7 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = sx * 36; const cz = sz * 26;
    const tri = new THREE.Shape();
    tri.moveTo(-sx * 14, 0); tri.lineTo(sx * 10, 0); tri.lineTo(sx * 10, sz * 11 * -1); tri.closePath();
    const base = new THREE.ExtrudeGeometry(tri, { depth: 0.5, bevelEnabled: false });
    batch.add(M.limestone(), place(base, [cx, 0, cz + sz * 4], [-Math.PI / 2, 0, 0]));
    batch.add(water, place(new THREE.ShapeGeometry(tri), [cx, 0.52, cz + sz * 4], [-Math.PI / 2, 0, 0], [0.94, 0.94, 1]));
    for (let k = 0; k < 4; k += 1) batch.add(jet, place(normalize(new THREE.CylinderGeometry(0.03, 0.08, 1.6, 6)), [cx + sx * (2 + k * 2), 1.2, cz + sz * 4 - sz * 2.5], [0, 0, 0]));
    addObstacle(cx, cz, 12, 6);
  }
  // Lamp posts and benches along the paving.
  for (let x = x0 + 6; x < x1 - 4; x += 12) for (const z of [z0 + 4, z1 - 4]) {
    batch.box(M.black(), x, 2.2, z, 0.14, 4.4, 0.14);
    batch.add(M.crystal(), place(normalize(new THREE.SphereGeometry(0.28, 10, 8)), [x, 4.55, z]));
    batch.box(M.black(), x, 4.95, z, 0.5, 0.08, 0.5);
    addObstacle(x, z, 0.25, 0.25);
  }
  // Mansard roofs above the façades.
  const slate = colorMat('#3e4852', 0.55, 0.2);
  const h = room.height;
  batch.add(slate, place(BOX, [(x0 + x1) / 2, h + 2.2, z0 - 2.5], [-0.95, 0, 0], [x1 - x0 + 8, 0.3, 7]));
  batch.add(slate, place(BOX, [(x0 + x1) / 2, h + 2.2, z1 + 2.5], [0.95, 0, 0], [x1 - x0 + 8, 0.3, 7]));
  batch.add(slate, place(BOX, [x1 + 2.5, h + 2.2, (z0 + z1) / 2], [0, 0, -0.95], [7, 0.3, z1 - z0 + 8]));
  batch.add(slate, place(BOX, [x0 - 2.5, h + 2.2, (z0 + z1) / 2], [0, 0, 0.95], [7, 0.3, z1 - z0 + 8]));
  for (let x = x0 + 8; x < x1; x += 16) for (const z of [z0 - 1.5, z1 + 1.5]) batch.box(colorMat('#d9cdb4', 0.8), x, h + 2.4, z, 1.6, 2.4, 1.2);
}
