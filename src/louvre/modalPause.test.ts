import { describe, expect, it } from 'vitest';
import { pausesSimulation } from './store';
describe('modal pause policy', () => { it('freezes both report and inspector, but not active gameplay', () => { for(const p of ['pause','heritage','inspect','explore','report','credits','help','finale','daily-result'] as const) expect(pausesSimulation(p)).toBe(true); expect(pausesSimulation(null)).toBe(false); expect(pausesSimulation('console')).toBe(false); }); });
