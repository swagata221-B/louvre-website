import { beforeEach, describe, expect, it } from 'vitest';
import { assess, conditionFilter, project } from './conservation';
import { CLIMATE_EFFECTS, knowledgeFor, useHeritage } from './heritageStore';
import { ALL_HOTSPOTS, MASTERPIECES } from './masterpieces';

describe('Living Masterpieces data', () => {
  it('cites a source for every masterpiece and keeps hotspots on the image', () => {
    for (const m of Object.values(MASTERPIECES)) {
      expect(m.sources.length).toBeGreaterThan(0);
      for (const h of m.hotspots) {
        expect(h.x).toBeGreaterThanOrEqual(0); expect(h.x).toBeLessThanOrEqual(100);
        expect(h.y).toBeGreaterThanOrEqual(0); expect(h.y).toBeLessThanOrEqual(100);
      }
      expect(m.hotspots.some(h => h.kind === 'conservation')).toBe(true);
    }
    expect(new Set(ALL_HOTSPOTS.map(h => h.id)).size).toBe(ALL_HOTSPOTS.length);
  });
});

describe('educational conservation model', () => {
  it('is calm at stable, moderate settings and worse at extremes', () => {
    expect(assess({ lux: 50, rh: 50, crowd: 0 }, 'canvas').level).toBe('stable');
    expect(assess({ lux: 300, rh: 75, crowd: 100 }, 'canvas').level).toBe('at risk');
  });
  it('treats the wooden panel as more humidity-sensitive than canvas', () => {
    const env = { lux: 50, rh: 64, crowd: 0 };
    expect(assess(env, 'panel').humidity).toBeGreaterThan(assess(env, 'canvas').humidity);
  });
  it('counts the crowd as extra humidity', () => {
    expect(assess({ lux: 50, rh: 50, crowd: 100 }, 'canvas').effectiveRh).toBeGreaterThan(50);
  });
  it('projects decline only under risk and stays within 0–100', () => {
    expect(project(90, { lux: 50, rh: 50, crowd: 0 }, 'panel', 10)).toBe(90);
    const bad = project(90, { lux: 300, rh: 80, crowd: 100 }, 'panel', 50);
    expect(bad).toBeGreaterThanOrEqual(0); expect(bad).toBeLessThan(90);
    expect(conditionFilter(100)).toContain('sepia(0.00)');
  });
});

describe('persistent artwork state', () => {
  beforeEach(() => { localStorage.clear(); useHeritage.getState().reset(); });

  it('records discoveries once and counts them per artwork', () => {
    expect(useHeritage.getState().discover('cana-canvas')).toBe(true);
    expect(useHeritage.getState().discover('cana-canvas')).toBe(false);
    expect(knowledgeFor('cana', useHeritage.getState().knowledge)).toEqual({ found: 1, total: MASTERPIECES.cana.hotspots.length });
  });

  it('applies decision consequences and persists them', () => {
    const before = useHeritage.getState().artworks.cana.condition;
    useHeritage.getState().record({ artwork: 'cana', incident: 'INC-001', choice: 'cover', informed: false, correct: false, text: CLIMATE_EFFECTS.cover.text }, CLIMATE_EFFECTS.cover);
    expect(useHeritage.getState().artworks.cana.condition).toBe(before + CLIMATE_EFFECTS.cover.condition);
    const stored = JSON.parse(localStorage.getItem('lg-heritage-v1')!);
    expect(stored.artworks.cana.condition).toBe(before + CLIMATE_EFFECTS.cover.condition);
    expect(stored.decisions).toHaveLength(1);
  });

  it('makes the right call cost the least: protecting art without shutting people out', () => {
    const cost = (k: string) => -CLIMATE_EFFECTS[k].condition * 2 - CLIMATE_EFFECTS[k].access;
    expect(cost('climate')).toBeLessThan(cost('lockdown'));
    expect(cost('climate')).toBeLessThan(cost('dismiss'));
    expect(cost('climate')).toBeLessThan(cost('cover'));
  });
});
