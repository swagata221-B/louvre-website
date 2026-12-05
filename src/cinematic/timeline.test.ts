import { describe, expect, it } from 'vitest';
import { FILM, MARKS, SCENES, damp, ease, guardianRail, local, range, sceneAt, window4 } from './timeline';

describe('cinematic timeline', () => {
  it('covers the whole scroll with contiguous scenes', () => {
    expect(SCENES[0].from).toBe(0);
    expect(SCENES[SCENES.length - 1].to).toBe(1);
    for (let i = 1; i < SCENES.length; i += 1) expect(SCENES[i].from).toBe(SCENES[i - 1].to);
  });

  it('finds the scene for any progress, including the ends', () => {
    expect(sceneAt(-1).id).toBe('arrival');
    expect(sceneAt(0.5).id).toBe('threshold');
    expect(sceneAt(1).id).toBe('control');
    expect(sceneAt(2).id).toBe('control');
  });

  it('is reversible: the same progress always gives the same values', () => {
    const forward = [0.1, 0.3, 0.47, 0.6, 0.85].map(p => [ease(p, ...MARKS.doors), window4(p, 0.5, 0.55, 0.6, 0.65), local(p, 'hall')]);
    const backward = [0.85, 0.6, 0.47, 0.3, 0.1].map(p => [ease(p, ...MARKS.doors), window4(p, 0.5, 0.55, 0.6, 0.65), local(p, 'hall')]).reverse();
    expect(backward).toEqual(forward);
  });

  it('clamps ranges and eases monotonically', () => {
    expect(range(0, 0.2, 0.4)).toBe(0);
    expect(range(1, 0.2, 0.4)).toBe(1);
    let last = -1;
    for (let p = 0.4; p <= 0.6; p += 0.01) { const v = ease(p, ...MARKS.doors); expect(v).toBeGreaterThanOrEqual(last); last = v; }
  });

  it('smooths scroll independently of frame rate', () => {
    let a = 0; for (let i = 0; i < 60; i += 1) a = damp(a, 1, 6, 1 / 60);
    let b = 0; for (let i = 0; i < 30; i += 1) b = damp(b, 1, 6, 1 / 30);
    expect(Math.abs(a - b)).toBeLessThan(1e-9);
  });

  it('waits at the crossroads and keeps rail marks ordered', () => {
    expect(MARKS.crossroads).toBeLessThan(FILM.guardianStart);
    expect(MARKS.hold).toBeLessThan(FILM.guardianStart);
    expect(MARKS.levelCut[1]).toBeLessThanOrEqual(MARKS.doors[0]);
  });

  it('maps the Guardian branch onto the real-time rail continuously', () => {
    expect(guardianRail(FILM.guardianStart)).toBeCloseTo(0.445);
    expect(guardianRail(1)).toBeCloseTo(1);
    let last = 0;
    for (let p = FILM.guardianStart; p <= 1.0001; p += 0.002) { const r = guardianRail(p); expect(r).toBeGreaterThanOrEqual(last - 1e-9); last = r; }
  });
});

import { CameraRail, followPose, handoffSpot } from './rail';

describe('camera rail', () => {
  const input = {
    mona: { x: -45, z: 50.6, standX: -45, standZ: 46, y: 1.75 },
    cana: { x: -45, z: 40.1, standX: -45, standZ: 46, y: 4 },
    cctv: { position: [-59, 8, 41] as [number, number, number], target: [-45, 1.1, 47] as [number, number, number] },
    follow: { distance: 4.6, pitch: 0.18, height: 1.55, shoulder: 0.42 },
  };
  it('ends exactly on the gameplay camera pose behind the handoff spot', () => {
    const rail = new CameraRail(input);
    const end = rail.pose(1);
    const want = followPose(rail.handoff, input.follow);
    expect(end.pos.distanceTo({ x: want.pos[0], y: want.pos[1], z: want.pos[2] } as never)).toBeLessThan(1e-6);
    expect(end.level).toBe(1);
  });
  it('plays backwards to the same frames', () => {
    const rail = new CameraRail(input);
    const a = rail.pose(0.5).pos.clone(); rail.pose(0.9); const b = rail.pose(0.5).pos.clone();
    expect(a.distanceTo(b)).toBeLessThan(1e-9);
  });
  it('picks a handoff spot whose camera boom is clear', () => {
    const blocked = (x: number, z: number) => !(z > 44 && Math.abs(x + 45) < 4); // a barrier around the Mona Lisa
    const h = handoffSpot(input, (x, z) => blocked(x, z) && z > 40.3 && z < 53.7);
    const cam = followPose(h, input.follow).pos;
    expect(blocked(cam[0], cam[2])).toBe(true);
  });
});
