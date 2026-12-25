import { describe, expect, it } from 'vitest';
import { STOPS, WINGS, mapHash, parseMapHash, placeLine, stopById } from './museum';

describe('the museum registry', () => {
  it('gives every stop a wing, a real level, an official source and a place on the plan', () => {
    for (const s of STOPS) {
      expect([-2, -1, 0, 1, 2]).toContain(s.level);
      expect(s.source.url).toMatch(/^https:\/\/(www\.|api-www\.)?louvre\.fr\//);
      expect(s.at[0]).toBeGreaterThanOrEqual(0); expect(s.at[0]).toBeLessThanOrEqual(100);
      expect(s.at[1]).toBeGreaterThanOrEqual(0); expect(s.at[1]).toBeLessThanOrEqual(64);
      expect(s.line.length).toBeGreaterThan(10); expect(s.notice.length).toBeGreaterThan(10);
    }
    expect(new Set(STOPS.map(s => s.id)).size).toBe(STOPS.length);
  });
  it('covers all three wings and marks the Grande Galerie and Room 711 as walkable in 3D', () => {
    for (const w of WINGS) expect(STOPS.some(s => s.wing === w.id)).toBe(true);
    expect(STOPS.filter(s => s.kind === '3d').map(s => s.room).sort()).toEqual(['710', '711']);
  });
  it('only links walking routes to stops that exist, in the same wing or from the pyramid', () => {
    for (const s of STOPS) for (const id of s.walk) {
      const n = stopById(id); expect(n).toBeDefined();
      expect(n!.wing === s.wing || n!.wing === 'Pyramid' || s.wing === 'Pyramid').toBe(true);
    }
  });
  it('labels photographs and reconstructions honestly', () => {
    for (const s of STOPS) if (s.image) expect(s.image.credit).toMatch(s.image.photo ? /public domain/ : /not a photograph/);
  });
});

describe('map deep links', () => {
  it('round-trips the map, a wing and a stop', () => {
    expect(parseMapHash('#louvre')).toEqual({});
    expect(parseMapHash(mapHash({ wing: 'Sully' }))).toEqual({ wing: 'Sully' });
    expect(parseMapHash(mapHash({ stop: 'room-711' }))).toEqual({ stop: 'room-711', wing: 'Denon' });
    expect(parseMapHash('#louvre-hall-napoleon')).toEqual({ stop: 'hall-napoleon', wing: undefined });
  });
  it('ignores the room\u2019s own hashes and falls back to the whole map for an unknown stop', () => {
    expect(parseMapHash('#room711-cana')).toBeNull();
    expect(parseMapHash('')).toBeNull();
    expect(parseMapHash('#louvre-nowhere')).toEqual({});
  });
  it('describes a stop by wing, level and room', () => {
    expect(placeLine(stopById('venus-de-milo')!)).toBe('Sully wing · Level 0 · Room 346');
  });
});
