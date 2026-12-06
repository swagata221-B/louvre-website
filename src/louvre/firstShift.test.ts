import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLouvre } from './store';
import { useHeritage } from '../heritage/heritageStore';
import type { LouvreEngine, PlayerSnapshot } from './LouvreEngine';

// Vertical slice, end to end through game state:
// cinematic opening → first incident → investigate → respond → resolve → log → heritage report.

const stubEngine = () => new Proxy({}, { get: () => () => undefined }) as unknown as LouvreEngine;
const at = (room: string): PlayerSnapshot => ({ level: 1, room, x: -45, z: 45, yaw: 0, camYaw: 0, gait: 'jog', anchor: null, stairs: [], nearSeal: null, watcherNear: 99 } as unknown as PlayerSnapshot);

describe('first shift after the cinematic opening', () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); useHeritage.getState().reset(); });
  afterEach(() => { vi.useRealTimers(); });

  it('holds the simulation during the film and starts the humidity mission at the handoff', () => {
    const s = useLouvre.getState();
    s.start('security', 'low', true);
    s.attach(stubEngine());
    s.setLoading(null, 1);
    expect(useLouvre.getState().intro).toBe(true);
    useLouvre.getState().tick(30);
    expect(useLouvre.getState().time).toBe(0); // nothing spawns while the film plays
    expect(useLouvre.getState().incidents).toHaveLength(0);

    useLouvre.getState().endIntro();
    const st = useLouvre.getState();
    expect(st.intro).toBe(false);
    expect(st.incidents).toHaveLength(1);
    expect(st.incidents[0]).toMatchObject({ type: 'climate', room: '711', stage: 'alarm', decoy: false });
    expect(st.incidents[0].options).toEqual(expect.arrayContaining(['climate', 'lockdown', 'cover', 'dismiss']));
  });

  it('turns a decision into persistent consequences and opens the heritage report', () => {
    const s = useLouvre.getState();
    s.start('security', 'low', true);
    s.attach(stubEngine());
    s.setLoading(null, 1);
    useHeritage.getState().discover('cana-canvas'); // the player studied the canvas in the inspector
    useLouvre.getState().endIntro();
    const id = useLouvre.getState().firstIncident!;

    // Investigate: the duty chief is in the room.
    useLouvre.getState().onPlayer(at('711'));
    expect(useLouvre.getState().incidents[0].stage).toBe('verified');

    // A wrong call costs the canvas; the right, informed call earns a bonus.
    useLouvre.getState().classify(id, 'cover');
    expect(useHeritage.getState().artworks.cana.condition).toBe(82);
    const before = useLouvre.getState().score;
    useLouvre.getState().classify(id, 'climate');
    expect(useLouvre.getState().score).toBe(before + 100);
    expect(useLouvre.getState().incidents[0].stage).toBe('onScene');

    // Resolve and log.
    for (let i = 0; i < 40; i += 1) useLouvre.getState().tick(0.25);
    const done = useLouvre.getState().incidents.find(i => i.id === id);
    expect(done?.stage).toBe('resolved');
    expect(done?.log.map(l => l.text).join(' ')).toMatch(/Resolved/);
    vi.advanceTimersByTime(2000);
    expect(useLouvre.getState().panel).toBe('heritage');

    // Persisted for the next visit.
    const saved = JSON.parse(localStorage.getItem('lg-heritage-v1')!);
    expect(saved.decisions.map((d: { choice: string }) => d.choice)).toEqual(['cover', 'climate']);
    expect(saved.decisions[1]).toMatchObject({ correct: true, informed: true });
  });

  it('escalation without a response damages the canvas', () => {
    const s = useLouvre.getState();
    s.start('security', 'low', true);
    s.attach(stubEngine());
    s.setLoading(null, 1);
    useLouvre.getState().endIntro();
    for (let i = 0; i < 130; i += 1) useLouvre.getState().tick(1);
    expect(useHeritage.getState().decisions.some(d => d.choice === 'none')).toBe(true);
    expect(useHeritage.getState().artworks.cana.condition).toBe(80);
  });
});


describe('knowledge and physical consequences',()=>{it('does not artificially damage a correct uninformed response',()=>{vi.useFakeTimers();try{for(const studied of [false,true]){useHeritage.getState().reset();const s=useLouvre.getState();s.start('security','low',true);s.attach(stubEngine());s.setLoading(null,1);if(studied)useHeritage.getState().discover('cana-canvas');s.endIntro();useLouvre.getState().onPlayer(at('711'));useLouvre.getState().classify(useLouvre.getState().firstIncident!,'climate');expect(useHeritage.getState().artworks.cana.condition).toBe(92);expect(useHeritage.getState().decisions.at(-1)?.informed).toBe(studied)}}finally{vi.useRealTimers()}})});


describe('conservation investigation',()=>{it('records each check once, awards evidence bonus only after a correct response, and ignores duplicate classification',()=>{vi.useFakeTimers();try{useHeritage.getState().reset();const s=useLouvre.getState();s.start('security','low',true);s.attach(stubEngine());s.setLoading(null,1);s.endIntro();const id=useLouvre.getState().firstIncident!;s.collectClimateEvidence(id,'sensor');expect(useLouvre.getState().climateEvidence).toEqual([]);s.onPlayer(at('711'));s.collectClimateEvidence(id,'sensor');s.collectClimateEvidence(id,'sensor');s.collectClimateEvidence(id,'doors');s.collectClimateEvidence(id,'staff');expect(useLouvre.getState().climateEvidence).toHaveLength(3);const before=useLouvre.getState().score;s.classify(id,'climate');expect(useLouvre.getState().score).toBe(before+75);const saved=useHeritage.getState().decisions.length;s.classify(id,'climate');expect(useLouvre.getState().score).toBe(before+75);expect(useHeritage.getState().decisions).toHaveLength(saved);s.start('security','low',true);expect(useLouvre.getState().climateEvidence).toEqual([])}finally{vi.useRealTimers()}})});
