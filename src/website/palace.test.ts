import { describe, expect, it } from 'vitest';
import { PALACE_SOURCES, PALACE_TIMELINE, REACH_LABEL, WINGS } from './palace';
import { ROOM_BY_ID } from '../louvre/layout';

const official = (url: string) => /^https:\/\/(www\.|presse\.|api-www\.)?louvre\.fr\//.test(url);

describe('the palace', () => {
  it('has the three wings named on the Louvre plan', () => {
    expect(WINGS.map(w => w.name)).toEqual(['Richelieu', 'Sully', 'Denon']);
    for (const w of WINGS) {
      expect(w.levels.length).toBeGreaterThan(0);
      expect(w.highlights.length).toBeGreaterThan(0);
      expect(w.namedFor).toMatch(/\(\d{4}–\d{4}\)/);
    }
  });

  it('only Room 711 is called explorable in 3D on the site', () => {
    const explore = WINGS.flatMap(w => w.highlights).filter(h => h.reach === 'explore');
    expect(explore.map(h => h.room)).toEqual(['Room 711, Salle des États']);
    expect(REACH_LABEL.explore).toMatch(/3D/);
  });

  it('every highlight said to be walkable in the Virtual Tour is a room in the game', () => {
    for (const h of WINGS.flatMap(w => w.highlights).filter(h => h.reach === 'tour')) {
      const n = h.room.match(/Room (\d{3})/)?.[1];
      if (n) expect(ROOM_BY_ID[n], h.title).toBeDefined();
    }
  });

  it('every history entry cites an official Louvre page', () => {
    expect(PALACE_TIMELINE.length).toBeGreaterThanOrEqual(6);
    for (const e of PALACE_TIMELINE) {
      expect(e.text.length).toBeGreaterThan(20);
      expect(official(e.source.url), e.year).toBe(true);
    }
    for (const s of PALACE_SOURCES) expect(official(s.url), s.label).toBe(true);
  });

  it('history runs in date order', () => {
    const firstYear = (y: string) => Number(y.match(/\d{4}/)?.[0] ?? (y === 'Second Empire' ? 1852 : NaN));
    const years = PALACE_TIMELINE.map(e => firstYear(e.year));
    expect(years.every(Number.isFinite)).toBe(true);
    expect([...years].sort((a, b) => a - b)).toEqual(years);
  });
});
