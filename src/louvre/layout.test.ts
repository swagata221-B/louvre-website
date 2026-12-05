import { describe, expect, it } from 'vitest';
import { HIGHLIGHTS, LEVELS } from './data';
import { DOORS, NUMBERED_ROOM_COUNT, ROOMS, ROOM_BY_ID, STAIRS, findPath, roomAt, roomCentre, walkable } from './layout';

const RANGES: Array<[number, number]> = [[100, 106], [130, 137], [160, 187], [200, 236], [300, 348], [400, 433], [500, 564], [600, 663], [700, 734], [800, 864], [900, 952]];

describe('Grand Louvre layout', () => {
  it('contains every numbered room from the visitor plan exactly once', () => {
    const expected = RANGES.reduce((sum, [a, b]) => sum + b - a + 1, 0);
    expect(NUMBERED_ROOM_COUNT).toBe(expected);
    for (const [a, b] of RANGES) for (let n = a; n <= b; n += 1) expect(ROOM_BY_ID[String(n)], `room ${n}`).toBeDefined();
    expect(new Set(ROOMS.map(room => room.id)).size).toBe(ROOMS.length);
  });

  it('keeps rooms on one level from overlapping and large enough to walk', () => {
    for (const level of LEVELS) {
      const rooms = ROOMS.filter(room => room.level === level);
      for (const room of rooms) {
        const [x0, x1, z0, z1] = room.rect;
        expect(Math.min(x1 - x0, z1 - z0), room.id).toBeGreaterThan(5);
        for (const other of rooms) {
          if (other === room) continue;
          const ox = Math.min(x1, other.rect[1]) - Math.max(x0, other.rect[0]);
          const oz = Math.min(z1, other.rect[3]) - Math.max(z0, other.rect[2]);
          expect(ox > 0.01 && oz > 0.01, `${room.id} overlaps ${other.id}`).toBe(false);
        }
      }
    }
  });

  it('connects every room to the Hall Napoléon', () => {
    for (const room of ROOMS) expect(findPath('hall-napoleon', room.id), room.id).not.toBeNull();
  });

  it('places every highlight in an existing room and makes room centres walkable', () => {
    for (const item of HIGHLIGHTS) expect(ROOM_BY_ID[item.room], item.id).toBeDefined();
    for (const room of ROOMS) {
      const [x, z] = roomCentre(room);
      expect(roomAt(room.level, x, z)?.id).toBe(room.id);
    }
    for (const door of DOORS) expect(walkable(door.level, door.x, door.z), door.id).toBe(true);
    expect(STAIRS.length).toBeGreaterThan(15);
  });

  it('routes across levels with stair steps', () => {
    const path = findPath('hall-napoleon', '940')!;
    expect(path.some(step => step.kind === 'stair')).toBe(true);
    expect(path.at(-1)).toMatchObject({ room: '940' });
  });
});
