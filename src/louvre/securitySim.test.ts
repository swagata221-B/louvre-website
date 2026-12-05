import { describe, expect, it } from 'vitest';
import { classify, createGuards, dispatch, responderArrived, scoreIncident, spawnIncident, tick, verify, TYPE_BY_ID, type LiveIncident } from './securitySim';
import { ROOM_BY_ID } from './layout';
import { rng } from './textures';

const make = (type = 'flash'): LiveIncident => {
  const random = rng(7);
  let incident = spawnIncident(0, 1, random, new Set());
  for (let i = 0; i < 400 && (incident.type !== type || incident.decoy); i += 1) incident = spawnIncident(0, 1, random, new Set());
  return incident;
};

describe('Grand Louvre security shift', () => {
  it('creates guards posted in real rooms', () => {
    const guards = createGuards();
    expect(guards).toHaveLength(14);
    guards.forEach(guard => expect(ROOM_BY_ID[guard.home]).toBeDefined());
  });

  it('spawns incidents in existing rooms with four response options including the right one', () => {
    const random = rng(3);
    for (let i = 0; i < 50; i += 1) {
      const incident = spawnIncident(i, i, random, new Set());
      expect(ROOM_BY_ID[incident.room]).toBeDefined();
      expect(incident.options).toHaveLength(4);
      expect(incident.options).toContain(incident.decoy ? 'dismiss' : TYPE_BY_ID[incident.type].response);
    }
  });

  it('runs alarm → verified → classified → dispatched → on scene → resolved', () => {
    let incident = make('flash');
    incident = verify(incident, 'camera', 2);
    expect(incident.stage).toBe('verified');
    const wrong = classify(incident, 'lockdown', 3);
    expect(wrong.correct).toBe(false);
    expect(wrong.incident.wrongCalls).toBe(1);
    incident = classify(wrong.incident, 'warn', 4).incident;
    expect(incident.stage).toBe('classified');
    incident = dispatch(incident, 'G-01', 5);
    expect(incident.stage).toBe('dispatched');
    incident = responderArrived(incident, 'G-01', 20);
    expect(incident.stage).toBe('onScene');
    for (let t = 20; t < 40 && incident.stage !== 'resolved'; t += 1) incident = tick(incident, 1, t);
    expect(incident.stage).toBe('resolved');
    expect(incident.points).toBeGreaterThan(0);
  });

  it('cannot verify a dead camera on CCTV and escalates when ignored', () => {
    let incident = make('camera');
    expect(verify(incident, 'camera', 1).stage).toBe('alarm');
    incident = tick(incident, 1, 999);
    expect(incident.escalated).toBe(true);
    expect(incident.severity).toBe('high');
  });

  it('lets a guard on scene verify an alarm, and rewards fast responses', () => {
    let incident = make('medical');
    incident = responderArrived(incident, 'G-03', 10);
    expect(incident.stage).toBe('verified');
    incident = classify(incident, 'medic', 12).incident;
    expect(incident.stage).toBe('onScene');
    expect(scoreIncident({ ...incident, onSceneAt: 5 }, 5)).toBeGreaterThan(scoreIncident({ ...incident, onSceneAt: 55 }, 55));
  });
});

describe('decoys', () => {
  it('resolves a decoy immediately when dismissed', () => {
    const random = rng(11);
    let incident = spawnIncident(0, 1, random, new Set());
    for (let i = 0; i < 400 && !incident.decoy; i += 1) incident = spawnIncident(0, 1, random, new Set());
    expect(incident.decoy).toBe(true);
    incident = verify(incident, 'camera', 1);
    const result = classify(incident, 'dismiss', 2);
    expect(result.correct).toBe(true);
    expect(result.incident.stage).toBe('resolved');
  });
});
