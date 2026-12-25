import { describe, expect, it } from 'vitest';
import { HIGHLIGHT_BY_ID, SPECIAL_ROOM_NAMES } from './data';
import { STOPS } from '../website/museum';

// The Louvre's own masterpiece pages place the Venus de Milo in Room 346 (Sully wing, level 0).
describe('the Venus de Milo stands in Room 346', () => {
  it('in the game', () => {
    expect(HIGHLIGHT_BY_ID.venus.room).toBe('346');
    expect(SPECIAL_ROOM_NAMES['346']).toBe('Salle de la Vénus de Milo');
    expect(SPECIAL_ROOM_NAMES['345']).toBeUndefined();
  });
  it('and on the website, so the two agree', () => {
    expect(STOPS.find(s => s.id === 'venus-de-milo')?.room).toBe(HIGHLIGHT_BY_ID.venus.room);
  });
});
