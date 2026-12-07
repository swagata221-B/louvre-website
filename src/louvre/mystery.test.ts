import {describe,it,expect} from 'vitest';import {appendNote,canRecover,cameraStatement,suspectStatement,type CaseNote} from './mystery';
describe('detective evidence',()=>{it('deduplicates evidence and distinguishes the witness description',()=>{const n:CaseNote={id:'a',kind:'camera',text:'test'};expect(appendNote([n],n)).toHaveLength(1);expect(suspectStatement({id:'1',room:'711',real:true})).toContain('yellow hat');expect(cameraStatement({id:'2',room:'711',real:false})).toContain('dark hat')});it('requires both recovery clues, the correct gallery and correct lead',()=>{const notes:CaseNote[]=[{id:'recovery-label',kind:'recovery',text:'label'},{id:'recovery-witness',kind:'recovery',text:'witness'}];expect(canRecover('711','710',notes,'storage')).toBe(false);expect(canRecover('711','711',notes.slice(0,1),'storage')).toBe(false);expect(canRecover('711','711',notes,'exit')).toBe(false);expect(canRecover('711','711',notes,'storage')).toBe(true)});});
import { sightingLooks } from './mystery';
describe('two-trait identification', () => {
  it('gives each look-alike exactly one of the two accomplice traits', () => {
    for (const r of [0, 1, 2]) {
      const looks = sightingLooks(r);
      expect(looks[r]).toEqual({ hat: 'yellow', tube: true });
      const decoys = looks.filter((_, i) => i !== r);
      expect(decoys.every(l => (l.hat === 'yellow') !== l.tube)).toBe(true);
    }
  });
  it('splits the evidence: staff describe the hat, the camera shows the tube', () => {
    const s = { id: 'S1-0', room: '711', real: false, look: { hat: 'yellow' as const, tube: false } };
    expect(suspectStatement(s)).toMatch(/yellow hat/i);
    expect(suspectStatement(s)).not.toMatch(/tube/i);
    expect(cameraStatement(s)).toMatch(/empty|nothing carried/i);
    expect(cameraStatement(s)).not.toMatch(/match/i);
  });
});
