import {
  COLLECTIONS, COLLECTION_SEGMENTS, HIGHLIGHTS, LEVELS, ROOM_HEIGHTS, ROOM_WEIGHTS, SPECIAL_ROOM_NAMES,
  type CollectionKey, type Level, type Wing,
} from './data';

/** [x0, x1, z0, z1] in metres. +x is east, +z is south (towards the Seine). */
export type Rect = readonly [number, number, number, number];
type Axis = 'x' | 'z';

export interface LouvreRoom {
  id: string;
  number?: number;
  name: string;
  wing: Wing;
  level: Level;
  collection: CollectionKey;
  rect: Rect;
  height: number;
  axis: Axis;
  court: boolean;
  highlights: string[];
}

export interface Door {
  id: string;
  level: Level;
  a: string;
  b: string;
  x: number;
  z: number;
  /** 'x' → the wall is perpendicular to x (you walk through it along x). */
  axis: Axis;
  width: number;
}

export interface StairEnd { level: Level; room: string; x: number; z: number }
export interface Stair { id: string; name: string; kind: 'stairs' | 'escalator'; a: StairEnd; b: StairEnd }

interface Strip { rect: Rect; axis: Axis; reverse?: boolean }
const strip = (x0: number, x1: number, z0: number, z1: number, reverse = false): Strip => ({
  rect: [x0, x1, z0, z1], axis: x1 - x0 >= z1 - z0 ? 'x' : 'z', reverse,
});

// ── Wing footprints ────────────────────────────────────────────────────────
const RICHELIEU = {
  south: strip(-100, 76, -56, -40, true),
  east: strip(60, 76, -94, -56, true),
  north: strip(-100, 76, -110, -94),
  west: strip(-100, -84, -94, -56),
  crossWest: strip(-36, -20, -94, -56),
  crossEast: strip(22, 38, -94, -56),
  courtMarly: [-84, -36, -94, -56] as Rect,
  courtPuget: [-20, 22, -94, -56] as Rect,
  courtKhorsabad: [38, 60, -94, -56] as Rect,
};
const SULLY = {
  west: strip(76, 90, -54, 54),
  north: strip(90, 184, -54, -40),
  east: strip(170, 184, -40, 54),
  south: strip(90, 170, 40, 54, true),
};
const DENON = {
  court: strip(-60, 76, 40, 54, true),
  river: strip(-200, 90, 54, 68, true),
};

interface WingLevelPlan {
  wing: Wing;
  level: Level;
  strips: Strip[];
  /** Explicit room order per strip; otherwise rooms fill strips in number order. */
  explicit?: string[][];
  rows?: 1 | 2;
  courts?: Array<{ id: string; rect: Rect }>;
  range?: [number, number];
}

const PLANS: WingLevelPlan[] = [
  { wing: 'Richelieu', level: -1, range: [100, 106], strips: [RICHELIEU.south],
    explicit: [['100', '101', '103', '104', '106']],
    courts: [{ id: '102', rect: RICHELIEU.courtMarly }, { id: '105', rect: RICHELIEU.courtPuget }] },
  { wing: 'Sully', level: -1, range: [130, 137], strips: [SULLY.west] },
  { wing: 'Denon', level: -1, range: [160, 187], strips: [DENON.court, DENON.river],
    explicit: [
      ['160', '161', '162', '163', '164', '165', '166', '167', '168', '169'],
      ['170', '171', '172', '173', '174', '175', '176', '177', '178', '179', '180', '181', '182', '183', '184', '185', '186', '187'],
    ] },
  { wing: 'Richelieu', level: 0, range: [200, 236],
    strips: [RICHELIEU.west, RICHELIEU.north, RICHELIEU.crossWest, RICHELIEU.crossEast, RICHELIEU.east, RICHELIEU.south],
    courts: [{ id: '229', rect: RICHELIEU.courtKhorsabad }] },
  { wing: 'Sully', level: 0, range: [300, 348], rows: 2, strips: [SULLY.north, SULLY.east, SULLY.south, SULLY.west] },
  { wing: 'Denon', level: 0, range: [400, 433], strips: [DENON.court, DENON.river],
    explicit: [
      ['400', '401', '402', '403', '404', '405', '406'],
      ['407', '408', '409', '410', '411', '412', '413', '414', '415', '416', '417', '418', '419', '420', '421', '422', '423', '424', '425', '426', '427', '428', '429', '430', '431', '432', '433'],
    ] },
  { wing: 'Richelieu', level: 1, range: [500, 564], rows: 2,
    strips: [RICHELIEU.south, RICHELIEU.west, RICHELIEU.north, RICHELIEU.crossWest, RICHELIEU.crossEast, RICHELIEU.east] },
  { wing: 'Sully', level: 1, range: [600, 663], rows: 2, strips: [SULLY.west, SULLY.north, SULLY.east, SULLY.south] },
  { wing: 'Denon', level: 1, range: [700, 734], strips: [DENON.court, DENON.river],
    explicit: [
      ['705', '704', '703', '702', '701', '700', '711'],
      ['706', '707', '708', '709', '710', '712', '713', '714', '715', '716', '717', '718', '719', '720', '721', '722', '723', '724', '725', '726', '727', '728', '729', '730', '731', '732', '733', '734'],
    ] },
  { wing: 'Richelieu', level: 2, range: [800, 864], rows: 2,
    strips: [RICHELIEU.south, RICHELIEU.west, RICHELIEU.north, RICHELIEU.crossWest, RICHELIEU.crossEast, RICHELIEU.east] },
  { wing: 'Sully', level: 2, range: [900, 952], rows: 2, strips: [SULLY.west, SULLY.north, SULLY.east, SULLY.south] },
];

const BASE_HEIGHT: Record<Level, number> = { [-2]: 9, [-1]: 6.5, 0: 7, 1: 8, 2: 6.8 };

function collectionFor(wing: Wing, level: Level, num: number): CollectionKey {
  const entry = COLLECTION_SEGMENTS.find(item => item.wing === wing && item.level === level);
  const segment = entry?.segments.find(({ from, to }) => num >= from && num <= to);
  if (segment) return segment.collection;
  throw new Error(`No collection for ${wing} ${level} ${num}`);
}

function roomName(id: string, collection: CollectionKey) {
  return SPECIAL_ROOM_NAMES[id] ?? COLLECTIONS[collection].label;
}

function makeRoom(id: string, wing: Wing, level: Level, rect: Rect, axis: Axis, court = false): LouvreRoom {
  const number = Number(id);
  const collection = Number.isFinite(number) ? collectionFor(wing, level, number) : 'hall';
  return {
    id, number: Number.isFinite(number) ? number : undefined, name: roomName(id, collection), wing, level,
    collection: court && id !== '229' ? 'frenchSculptureCourt' : collection,
    rect, axis, court,
    height: ROOM_HEIGHTS[id] ?? (court ? 14 : BASE_HEIGHT[level]),
    highlights: HIGHLIGHTS.filter(item => item.room === id).map(item => item.id),
  };
}

interface Column { weight: number; rooms: string[] }

function layoutPlan(plan: WingLevelPlan): LouvreRoom[] {
  const rooms: LouvreRoom[] = [];
  const courtIds = new Set(plan.courts?.map(court => court.id));
  const ids = plan.range
    ? Array.from({ length: plan.range[1] - plan.range[0] + 1 }, (_, i) => String(plan.range![0] + i)).filter(id => !courtIds.has(id))
    : [];
  const perStrip: string[][] = plan.explicit ?? distribute(ids, plan);
  plan.strips.forEach((s, index) => {
    const stripIds = perStrip[index] ?? [];
    const columns: Column[] = [];
    if (plan.rows === 2) {
      let pending: string | null = null;
      for (const id of stripIds) {
        const weight = ROOM_WEIGHTS[id] ?? 1;
        if (weight > 1.2) {
          if (pending) { columns.push({ weight: 1, rooms: [pending] }); pending = null; }
          columns.push({ weight, rooms: [id] });
        } else if (pending) {
          columns.push({ weight: 1, rooms: [pending, id] });
          pending = null;
        } else pending = id;
      }
      if (pending) columns.push({ weight: 1, rooms: [pending] });
    } else {
      stripIds.forEach(id => columns.push({ weight: ROOM_WEIGHTS[id] ?? 1, rooms: [id] }));
    }
    const [x0, x1, z0, z1] = s.rect;
    const length = s.axis === 'x' ? x1 - x0 : z1 - z0;
    const total = columns.reduce((sum, column) => sum + column.weight, 0);
    let cursor = 0;
    for (const column of columns) {
      const span = length * column.weight / total;
      const a = s.reverse ? length - cursor - span : cursor;
      const b = a + span;
      cursor += span;
      const along: [number, number] = s.axis === 'x' ? [x0 + a, x0 + b] : [z0 + a, z0 + b];
      const across: [number, number] = s.axis === 'x' ? [z0, z1] : [x0, x1];
      const parts = column.rooms.length;
      column.rooms.forEach((id, part) => {
        const c0 = across[0] + (across[1] - across[0]) * part / parts;
        const c1 = across[0] + (across[1] - across[0]) * (part + 1) / parts;
        const rect: Rect = s.axis === 'x'
          ? [round(along[0]), round(along[1]), round(c0), round(c1)]
          : [round(c0), round(c1), round(along[0]), round(along[1])];
        rooms.push(makeRoom(id, plan.wing, plan.level, rect, s.axis));
      });
    }
  });
  plan.courts?.forEach(({ id, rect }) => rooms.push(makeRoom(id, plan.wing, plan.level, rect, 'x', true)));
  return rooms;
}

/** Spread rooms across strips in number order, in proportion to strip length. */
function distribute(ids: string[], plan: WingLevelPlan): string[][] {
  const lengths = plan.strips.map(({ rect: [x0, x1, z0, z1], axis }) => axis === 'x' ? x1 - x0 : z1 - z0);
  const totalLength = lengths.reduce((a, b) => a + b, 0);
  const weights = ids.map(id => (ROOM_WEIGHTS[id] ?? 1) / (plan.rows === 2 && (ROOM_WEIGHTS[id] ?? 1) <= 1.2 ? 2 : 1));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const result: string[][] = plan.strips.map(() => []);
  let cumulative = 0;
  ids.forEach((id, index) => {
    const mid = (cumulative + weights[index] / 2) / totalWeight * totalLength;
    cumulative += weights[index];
    let acc = 0;
    let stripIndex = 0;
    for (; stripIndex < lengths.length - 1; stripIndex += 1) {
      if (mid < acc + lengths[stripIndex]) break;
      acc += lengths[stripIndex];
    }
    result[stripIndex].push(id);
  });
  return result;
}

const round = (value: number) => Math.round(value * 100) / 100;

// ── Level -2: Hall Napoléon ─────────────────────────────────────────────────
function receptionRooms(): LouvreRoom[] {
  const room = (id: string, name: string, rect: Rect, collection: CollectionKey, height: number, axis: Axis = 'x'): LouvreRoom => ({
    id, name, wing: 'Napoléon', level: -2, collection, rect, axis, court: false, height,
    highlights: HIGHLIGHTS.filter(item => item.room === id).map(item => item.id),
  });
  return [
    room('hall-napoleon', 'Hall Napoléon', [-26, 26, -26, 26], 'hall', 16),
    room('passage-richelieu', 'Richelieu passage', [-7, 7, -40, -26], 'passage', 7, 'z'),
    room('passage-denon', 'Denon passage', [-7, 7, 26, 40], 'passage', 7, 'z'),
    room('passage-sully', 'Sully passage', [26, 76, -7, 7], 'passage', 7),
    room('auditorium', 'Michel Laclotte Auditorium', [-58, -26, -14, 14], 'auditorium', 9),
    room('temporary-exhibitions', 'Temporary exhibitions', [26, 66, 7, 34], 'temporary', 7),
    room('visconti-lower-1', 'Islamic Art · Cour Visconti lower level', [-60, -7, 40, 54], 'islamic', 7),
    room('visconti-lower-2', 'Islamic Art · Mughal and Ottoman courts', [-110, -60, 40, 54], 'islamic', 7),
  ];
}

// ── Assembly ────────────────────────────────────────────────────────────────
const courtyard: LouvreRoom = { id: 'cour-napoleon', name: 'Cour Napoléon', wing: 'Napoléon', level: 0, collection: 'courtyard', rect: [-60, 76, -40, 40], axis: 'x', court: false, height: 24, highlights: ['pyramid'] };
export const ROOMS: LouvreRoom[] = [...receptionRooms(), courtyard, ...PLANS.flatMap(layoutPlan)];
export const ROOM_BY_ID: Record<string, LouvreRoom> = Object.fromEntries(ROOMS.map(room => [room.id, room]));
export const roomsOnLevel = (level: Level) => ROOMS.filter(room => room.level === level);

function sharedWall(a: Rect, b: Rect): { axis: Axis; at: number; from: number; to: number } | null {
  const eps = 0.05;
  const overlap = (a0: number, a1: number, b0: number, b1: number) => [Math.max(a0, b0), Math.min(a1, b1)] as const;
  if (Math.abs(a[1] - b[0]) < eps || Math.abs(a[0] - b[1]) < eps) {
    const [from, to] = overlap(a[2], a[3], b[2], b[3]);
    if (to - from > 2.5) return { axis: 'x', at: Math.abs(a[1] - b[0]) < eps ? a[1] : a[0], from, to };
  }
  if (Math.abs(a[3] - b[2]) < eps || Math.abs(a[2] - b[3]) < eps) {
    const [from, to] = overlap(a[0], a[1], b[0], b[1]);
    if (to - from > 2.5) return { axis: 'z', at: Math.abs(a[3] - b[2]) < eps ? a[3] : a[2], from, to };
  }
  return null;
}

function buildDoors(): Door[] {
  const doors: Door[] = [];
  for (const level of LEVELS) {
    const rooms = roomsOnLevel(level);
    for (let i = 0; i < rooms.length; i += 1) {
      for (let j = i + 1; j < rooms.length; j += 1) {
        const a = rooms[i];
        const b = rooms[j];
        const wall = sharedWall(a.rect, b.rect);
        if (!wall) continue;
        const span = wall.to - wall.from;
        const grand = (a.height >= 10 && b.height >= 10) || a.id === 'hall-napoleon' || b.id === 'hall-napoleon';
        const width = Math.min(span - 1.2, grand ? 6 : span > 9 ? 3.6 : 2.6);
        // Long shared walls get two doors so courts and wide halls stay permeable.
        const centres = span > 34 ? [wall.from + span * 0.25, wall.from + span * 0.75] : [(wall.from + wall.to) / 2];
        centres.forEach((centre, k) => doors.push({
          id: `${a.id}~${b.id}${k ? `#${k}` : ''}`, level, a: a.id, b: b.id, axis: wall.axis, width: round(width),
          x: wall.axis === 'x' ? wall.at : round(centre),
          z: wall.axis === 'z' ? wall.at : round(centre),
        }));
      }
    }
  }
  return doors;
}

export const DOORS: Door[] = buildDoors();

export function roomAt(level: Level, x: number, z: number): LouvreRoom | undefined {
  return LEVEL_INDEX[level].roomAt(x, z);
}

function stairAt(level: Level, x: number, z: number): StairEnd {
  const room = ROOMS.find(r => r.level === level && x >= r.rect[0] && x <= r.rect[1] && z >= r.rect[2] && z <= r.rect[3]);
  if (!room) throw new Error(`No room for stair at ${level} ${x},${z}`);
  return { level, room: room.id, x, z };
}

function buildStairs(): Stair[] {
  const stairs: Stair[] = [];
  const chain = (id: string, name: string, kind: Stair['kind'], x: number, z: number, levels: Level[]) => {
    for (let i = 0; i < levels.length - 1; i += 1) {
      stairs.push({ id: `${id}:${levels[i]}`, name, kind, a: stairAt(levels[i], x, z), b: stairAt(levels[i + 1], x, z) });
    }
  };
  // Escalators from the Hall Napoléon up to each wing.
  stairs.push({ id: 'pyramid-entrance', name: 'Pyramid entrance', kind: 'escalator', a: stairAt(-2, 0, 15), b: stairAt(0, 0, 23) });
  stairs.push({ id: 'esc-richelieu', name: 'Richelieu escalator', kind: 'escalator', a: stairAt(-2, 0, -33), b: stairAt(-1, 0, -48) });
  stairs.push({ id: 'esc-denon', name: 'Denon escalator', kind: 'escalator', a: stairAt(-2, 0, 33), b: stairAt(-1, 0, 47) });
  stairs.push({ id: 'esc-sully', name: 'Sully escalator', kind: 'escalator', a: stairAt(-2, 70, 0), b: stairAt(-1, 83, -6) });
  stairs.push({ id: 'visconti-stair', name: 'Cour Visconti stairs', kind: 'stairs', a: stairAt(-2, -40, 47), b: stairAt(-1, -40, 61) });
  chain('richelieu-core', 'Richelieu escalators', 'escalator', -8, -48, [-1, 0, 1, 2]);
  chain('richelieu-east', 'Richelieu east staircase', 'stairs', 68, -75, [0, 1, 2]);
  chain('sully-horloge', 'Pavillon de l’Horloge staircase', 'stairs', 83, 6, [-1, 0, 1, 2]);
  chain('sully-east', 'Sully east staircase', 'stairs', 177, 0, [0, 1, 2]);
  chain('daru', 'Daru staircase', 'stairs', 35, 47, [-1, 0, 1]);
  chain('mollien', 'Mollien staircase', 'stairs', -19, 47, [-1, 0, 1]);
  chain('sessions', 'Pavillon des Sessions stairs', 'stairs', -180, 61, [-1, 0, 1]);
  return stairs;
}

// ── Spatial index ───────────────────────────────────────────────────────────
const CELL = 8;
class LevelIndex {
  private cells = new Map<string, LouvreRoom[]>();
  private doorCells = new Map<string, Door[]>();
  constructor(rooms: LouvreRoom[], doors: Door[]) {
    for (const room of rooms) this.each(room.rect, key => this.push(this.cells, key, room));
    for (const door of doors) {
      const half = door.width / 2 + 1;
      this.each([door.x - half, door.x + half, door.z - half, door.z + half], key => this.push(this.doorCells, key, door));
    }
  }
  private push<T>(map: Map<string, T[]>, key: string, value: T) {
    const list = map.get(key);
    if (list) list.push(value); else map.set(key, [value]);
  }
  private each([x0, x1, z0, z1]: Rect, fn: (key: string) => void) {
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx += 1) {
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz += 1) fn(`${cx},${cz}`);
    }
  }
  roomAt(x: number, z: number) {
    return this.cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)
      ?.find(({ rect: [x0, x1, z0, z1] }) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  }
  doorsNear(x: number, z: number) {
    return this.doorCells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
  }
}

export const LEVEL_INDEX = Object.fromEntries(LEVELS.map(level => [level,
  new LevelIndex(roomsOnLevel(level), DOORS.filter(door => door.level === level))])) as Record<Level, LevelIndex>;
export const STAIRS: Stair[] = buildStairs();

export const WALL_INSET = 0.18;

/** Obstacles registered by the world builder (plinths, vitrines, benches). */
export const OBSTACLES = new Map<string, Array<{ x: number; z: number; hx: number; hz: number }>>();

export function walkable(level: Level, x: number, z: number, margin = 0.45) {
  for (const door of LEVEL_INDEX[level].doorsNear(x, z)) {
    const along = door.axis === 'x' ? Math.abs(x - door.x) : Math.abs(z - door.z);
    const across = door.axis === 'x' ? Math.abs(z - door.z) : Math.abs(x - door.x);
    if (along <= WALL_INSET + margin + 0.05 && across < door.width / 2 - margin * 0.6) return true;
  }
  const room = LEVEL_INDEX[level].roomAt(x, z);
  if (!room) return false;
  const [x0, x1, z0, z1] = room.rect;
  const m = margin + WALL_INSET;
  if (x < x0 + m || x > x1 - m || z < z0 + m || z > z1 - m) return false;
  const obstacles = OBSTACLES.get(room.id);
  if (obstacles) {
    for (const o of obstacles) {
      if (Math.abs(x - o.x) < o.hx + margin * 0.7 && Math.abs(z - o.z) < o.hz + margin * 0.7) return false;
    }
  }
  return true;
}

export function roomCentre(room: LouvreRoom): [number, number] {
  const [x0, x1, z0, z1] = room.rect;
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}

// ── Graph & pathfinding ─────────────────────────────────────────────────────
export type PathStep =
  | { kind: 'walk'; level: Level; x: number; z: number; room: string }
  | { kind: 'stair'; stair: string; from: StairEnd; to: StairEnd };

interface Edge { to: string; cost: number; via: { door?: Door; stair?: Stair; reverse?: boolean } }
const GRAPH = new Map<string, Edge[]>();
for (const room of ROOMS) GRAPH.set(room.id, []);
for (const door of DOORS) {
  const a = ROOM_BY_ID[door.a];
  const b = ROOM_BY_ID[door.b];
  const cost = Math.hypot(...roomCentre(a).map((v, i) => v - roomCentre(b)[i]) as [number, number]);
  GRAPH.get(door.a)!.push({ to: door.b, cost, via: { door } });
  GRAPH.get(door.b)!.push({ to: door.a, cost, via: { door } });
}
for (const stair of STAIRS) {
  GRAPH.get(stair.a.room)!.push({ to: stair.b.room, cost: 18, via: { stair } });
  GRAPH.get(stair.b.room)!.push({ to: stair.a.room, cost: 18, via: { stair, reverse: true } });
}

export function neighbours(roomId: string) {
  return GRAPH.get(roomId) ?? [];
}

/** Shortest room route, returned as walk/stair steps ending at (tx, tz) in the target room. */
export function findPath(fromRoom: string, toRoom: string, tx?: number, tz?: number): PathStep[] | null {
  if (!GRAPH.has(fromRoom) || !GRAPH.has(toRoom)) return null;
  const dist = new Map<string, number>([[fromRoom, 0]]);
  const prev = new Map<string, { from: string; edge: Edge }>();
  const open = new Set([fromRoom]);
  while (open.size) {
    let current = '';
    let best = Infinity;
    for (const id of open) { const d = dist.get(id)!; if (d < best) { best = d; current = id; } }
    open.delete(current);
    if (current === toRoom) break;
    for (const edge of GRAPH.get(current)!) {
      const next = best + edge.cost;
      if (next < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, next);
        prev.set(edge.to, { from: current, edge });
        open.add(edge.to);
      }
    }
  }
  if (fromRoom !== toRoom && !prev.has(toRoom)) return null;
  const chain: Array<{ from: string; edge: Edge }> = [];
  for (let id = toRoom; id !== fromRoom;) { const step = prev.get(id)!; chain.unshift(step); id = step.from; }
  const steps: PathStep[] = [];
  for (const { from, edge } of chain) {
    const fromR = ROOM_BY_ID[from];
    const toR = ROOM_BY_ID[edge.to];
    if (edge.via.door) {
      const d = edge.via.door;
      const sign = d.axis === 'x' ? Math.sign(roomCentre(toR)[0] - roomCentre(fromR)[0]) : Math.sign(roomCentre(toR)[1] - roomCentre(fromR)[1]);
      const off = 1.3;
      const before = d.axis === 'x' ? [d.x - sign * off, d.z] : [d.x, d.z - sign * off];
      const after = d.axis === 'x' ? [d.x + sign * off, d.z] : [d.x, d.z + sign * off];
      steps.push({ kind: 'walk', level: fromR.level, x: before[0], z: before[1], room: from });
      steps.push({ kind: 'walk', level: toR.level, x: after[0], z: after[1], room: toR.id });
    } else if (edge.via.stair) {
      const s = edge.via.stair;
      const [fromEnd, toEnd] = edge.via.reverse ? [s.b, s.a] : [s.a, s.b];
      steps.push({ kind: 'walk', level: fromEnd.level, x: fromEnd.x, z: fromEnd.z + 1.6, room: fromEnd.room });
      steps.push({ kind: 'stair', stair: s.id, from: fromEnd, to: toEnd });
    }
  }
  const target = ROOM_BY_ID[toRoom];
  const [cx, cz] = roomCentre(target);
  steps.push({ kind: 'walk', level: target.level, x: tx ?? cx, z: tz ?? cz, room: toRoom });
  return steps;
}

export function stairsInRoom(roomId: string) {
  return STAIRS.flatMap(stair => [
    ...(stair.a.room === roomId ? [{ stair, here: stair.a, there: stair.b }] : []),
    ...(stair.b.room === roomId ? [{ stair, here: stair.b, there: stair.a }] : []),
  ]);
}

export function describeRoom(room: LouvreRoom) {
  const collection = COLLECTIONS[room.collection];
  return {
    title: room.number ? `Room ${room.number} · ${room.name}` : room.name,
    wingLine: `${room.wing === 'Napoléon' ? 'Hall Napoléon' : `${room.wing} wing`} · Level ${room.level}`,
    collection,
  };
}

export const NUMBERED_ROOM_COUNT = ROOMS.filter(room => room.number !== undefined).length;
