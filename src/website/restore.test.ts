import { describe, expect, it } from 'vitest';
import { CleaningMask, autoPath } from './restore';

const sweep = (m: CleaningMask, tool: 'brush' | 'swab', passes: number) => {
  for (let k = 0; k < passes; k++) for (let r = 0; r < 12; r++) { const v = (r + 0.5) / 12; m.stroke(tool, { u: 0, v }, { u: 1, v }, tool === 'brush' ? 0.06 : 0.038, tool === 'brush' ? 0.4 : 0.28); }
};

describe('the cleaning model', () => {
  it('starts dirty, with the simulated retouches in place', () => {
    const c = new CleaningMask(2048 / 1621).coverage();
    expect(c).toEqual({ dust: 0, varnish: 0, retouch: 0 });
  });

  it('the solvent cannot reach varnish under dust, and says so', () => {
    const m = new CleaningMask(2048 / 1621, 128);
    expect(m.dab('swab', 0.5, 0.5, 0.05)).toBe('dust-first');
    expect(m.coverage().varnish).toBe(0);
  });

  it('dust first, then varnish: both come away over several passes, not at a touch', () => {
    const m = new CleaningMask(2048 / 1621, 128);
    sweep(m, 'brush', 1);
    const once = m.coverage().dust;
    expect(once).toBeGreaterThan(0.2); expect(once).toBeLessThan(0.95);
    sweep(m, 'brush', 3);
    expect(m.coverage().dust).toBeGreaterThan(0.8);
    sweep(m, 'swab', 4);
    expect(m.coverage().varnish).toBeGreaterThan(0.6);
  });

  it('the retouches only dissolve once the varnish over them is thin', () => {
    const m = new CleaningMask(2048 / 1621, 128);
    m.sweep('dust', 1);
    expect(m.coverage().retouch).toBe(0);
    m.sweep('varnish', 1);
    expect(m.coverage()).toEqual({ dust: 1, varnish: 1, retouch: 1 });
  });

  it('the swab dries off', () => {
    const m = new CleaningMask(2048 / 1621, 64); m.sweep('dust', 1);
    m.dab('swab', 0.5, 0.5, 0.1);
    expect(Math.max(...m.wet)).toBeGreaterThan(0.1);
    for (let i = 0; i < 200; i++) m.dry(0.05);
    expect(Math.max(...m.wet)).toBe(0);
  });

  it('packs dust, varnish, wetness and retouch into texture bytes', () => {
    const m = new CleaningMask(2, 8); m.sweep('dust', 1);
    const b = m.pack();
    expect(b.length).toBe(8 * 4 * 4); expect(b[0]).toBe(255); expect(b[1]).toBe(0);
  });

  it('the automatic path stays on the canvas', () => {
    for (const p of autoPath(9, 0.03)) { expect(p.u).toBeGreaterThanOrEqual(0); expect(p.u).toBeLessThanOrEqual(1); expect(p.v).toBeGreaterThan(0); expect(p.v).toBeLessThan(1); }
  });
});
