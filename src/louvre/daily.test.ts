import { describe, expect, it } from 'vitest';
import collection from './collection.json';
import { ROOM_BY_ID, findPath } from './layout';
import { buildCase, caseNumber, hitsFlaw, starsFor, type DailyWork } from './daily';

const works = (collection as { works: DailyWork[] }).works;

describe('daily forgery hunt', () => {
  it('numbers cases from 1 December 2026', () => {
    expect(caseNumber('2026-12-01')).toBe(1);
    expect(caseNumber('2027-01-01')).toBe(32);
  });
  it('gives everyone the same case for the same day', () => {
    if (!works.length) return;
    expect(buildCase(works, '2026-12-05')).toEqual(buildCase(works, '2026-12-05'));
    expect(buildCase(works, '2026-12-05').suspects).not.toEqual(buildCase(works, '2026-12-06').suspects);
  });
  it('picks three different nearby galleries on one level, reachable on foot', () => {
    if (!works.length) return;
    for (const key of ['2026-12-01', '2026-12-02', '2027-03-14', '2027-07-04', '2028-02-29']) {
      const c = buildCase(works, key);
      const rooms = c.suspects.map(s => s.room);
      expect(new Set(rooms).size).toBe(3);
      expect(new Set(rooms.map(r => ROOM_BY_ID[r].level)).size).toBe(1);
      expect(findPath(rooms[0], rooms[2])).not.toBeNull();
      expect(c.forged).toBeGreaterThanOrEqual(0);
      expect(c.forged).toBeLessThan(3);
    }
  });
  it('accepts taps on the flaw and rejects taps far away', () => {
    const flaw = { kind: 'hue' as const, x: 0.5, y: 0.5, r: 0.1, sx: 0.2, sy: 0.2 };
    expect(hitsFlaw(flaw, 0.52, 0.53, 400, 300)).toBe(true);
    expect(hitsFlaw(flaw, 0.9, 0.1, 400, 300)).toBe(false);
  });
  it('awards stars for speed and accuracy', () => {
    expect(starsFor(120, 0)).toBe(3);
    expect(starsFor(300, 1)).toBe(2);
    expect(starsFor(900, 4)).toBe(1);
  });
});

import {savedVerdicts} from './daily';
it('does not fabricate genuine verdicts in old saved results',()=>{expect(savedVerdicts({stars:3,seconds:60,mistakes:0},0)).toEqual(['forgery',null,null]);expect(savedVerdicts({stars:2,seconds:90,mistakes:1,verdicts:['genuine','forgery',null]},1)).toEqual(['genuine','forgery',null]);});
