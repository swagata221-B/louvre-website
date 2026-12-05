import { describe, expect, it } from 'vitest';
import { passageAt } from './motion';
describe('cinematic passage', () => {
  it('reveals the corridor only between the hall and doors', () => {
    expect(passageAt(.4).corridor).toBe(0);
    expect(passageAt(.48).corridor).toBe(1);
    expect(passageAt(.55).corridor).toBe(0);
  });
  it('reveals the room after the gallery, independent of scroll direction', () => {
    expect(passageAt(.78).room).toBe(0);
    expect(passageAt(.92).room).toBe(1);
    expect(passageAt(.78).room).toBe(0);
  });
});
