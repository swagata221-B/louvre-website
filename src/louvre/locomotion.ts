import * as THREE from 'three';
import { driveRig, type CharacterRig } from './characters';

/**
 * GTA-style third-person locomotion for the player: walk / jog / sprint gaits with
 * stride-matched leg cycles (no foot sliding), knee and elbow bend, body bob,
 * forward lean when sprinting, banking into turns, breathing idle and a jump pose.
 */
export type Gait = 'walk' | 'jog' | 'sprint';

export const GAIT_SPEED: Record<Gait, number> = { walk: 1.65, jog: 4.1, sprint: 7.4 };

type Limbs = Record<'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'leftElbow' | 'rightElbow' | 'leftKnee' | 'rightKnee', THREE.Group>;

export interface PoseInput {
  dt: number;
  /** Horizontal speed in m/s. */
  speed: number;
  /** 0 = walking pose, 1 = full sprint pose. */
  sprint: number;
  /** Signed yaw rate (rad/s) for banking. */
  turnRate: number;
  /** Change in speed this frame (m/s²) for lean into acceleration / braking. */
  accel: number;
  /** Height above the floor while jumping (0 when grounded). */
  air: number;
  /** Vertical velocity while airborne. */
  vy: number;
  time: number;
}

export class Locomotion {
  phase = 0;
  /** Vertical body offset to add to the player's position. */
  bob = 0;
  private step = 0;
  private lean = 0;
  private bank = 0;
  private moveBlend = 0;

  /** Advance the gait; returns true on each footfall (for footstep sounds). */
  update(person: THREE.Group, p: PoseInput): boolean {
    const rig = person.userData.rig as CharacterRig | undefined;
    if (rig) return this.updateRig(person, rig, p);
    const limbs = person.userData.limbs as Limbs | undefined;
    if (!limbs) return false;
    const k = 1 - Math.exp(-16 * p.dt);
    const moving = p.speed > 0.15 && p.air <= 0;
    this.moveBlend += ((moving ? 1 : 0) - this.moveBlend) * (1 - Math.exp(-10 * p.dt));

    // One step covers ~0.62 m walking, ~1.05 m jogging, ~1.7 m sprinting.
    const stepLen = 0.5 + p.speed * 0.16;
    if (p.air <= 0) this.phase += (p.speed * p.dt / stepLen) * Math.PI;
    const stepIndex = Math.floor(this.phase / Math.PI);
    const footfall = moving && stepIndex !== this.step;
    this.step = stepIndex;

    const run = THREE.MathUtils.clamp((p.speed - 2) / 3, 0, 1); // 0 walk … 1 run
    const s = Math.sin(this.phase); const c = Math.cos(this.phase);
    const m = this.moveBlend;

    // Leg swing amplitude grows with speed; knees fold more when running.
    const thighAmp = (0.38 + run * 0.42 + p.sprint * 0.18) * m;
    const kneeAmp = (0.55 + run * 0.75 + p.sprint * 0.35) * m;
    let lThigh = -s * thighAmp; let rThigh = s * thighAmp;
    let lKnee = (Math.max(0, c) * kneeAmp) + 0.06 + run * 0.12 * m;
    let rKnee = (Math.max(0, -c) * kneeAmp) + 0.06 + run * 0.12 * m;

    // Arms counter-swing; elbows bend from relaxed (walk) to pumping (sprint).
    const armAmp = (0.32 + run * 0.35 + p.sprint * 0.25) * m;
    const breathe = Math.sin(p.time * 1.7) * 0.025 * (1 - m);
    let lArm = s * armAmp + breathe; let rArm = -s * armAmp + breathe;
    const elbowBase = 0.16 + run * 0.95 + p.sprint * 0.35;
    let lElbow = -(elbowBase + Math.max(0, -s) * 0.3 * m);
    let rElbow = -(elbowBase + Math.max(0, s) * 0.3 * m);

    // Airborne: tuck legs and lift arms like a GTA jump.
    if (p.air > 0) {
      const rising = THREE.MathUtils.clamp(p.vy / 4, -1, 1);
      lThigh = -0.55 - rising * 0.2; rThigh = 0.15;
      lKnee = 0.95; rKnee = 0.6 + Math.max(0, -rising) * 0.3;
      lArm = -0.35; rArm = -0.25; lElbow = -0.9; rElbow = -0.8;
    }

    const set = (g: THREE.Group, v: number) => { g.rotation.x += (v - g.rotation.x) * k; };
    set(limbs.leftLeg, lThigh); set(limbs.rightLeg, rThigh);
    set(limbs.leftKnee, lKnee); set(limbs.rightKnee, rKnee);
    set(limbs.leftArm, lArm); set(limbs.rightArm, rArm);
    set(limbs.leftElbow, lElbow); set(limbs.rightElbow, rElbow);

    // Body: bob (walk peaks mid-stance, run peaks in flight), forward lean, bank.
    const walkBob = (1 - Math.abs(s)) * 0.035; const runBob = Math.abs(s) * 0.07;
    const crouch = run * 0.05 + p.sprint * 0.03;
    this.bob = p.air > 0 ? p.air : (THREE.MathUtils.lerp(walkBob, runBob, run) - crouch) * m;
    const targetLean = (0.03 + run * 0.08 + p.sprint * 0.1) * m + THREE.MathUtils.clamp(p.accel * 0.012, -0.12, 0.1);
    this.lean += (targetLean - this.lean) * (1 - Math.exp(-6 * p.dt));
    const targetBank = THREE.MathUtils.clamp(-p.turnRate * p.speed * 0.012, -0.22, 0.22) + s * 0.02 * m;
    this.bank += (targetBank - this.bank) * (1 - Math.exp(-8 * p.dt));
    person.rotation.order = 'YXZ';
    person.rotation.x = this.lean;
    person.rotation.z = this.bank;
    return footfall;
  }

  /** Rigged character: clips carry the gait; keep a gentle lean and bank on top. */
  private updateRig(person: THREE.Group, rig: CharacterRig, p: PoseInput): boolean {
    const footfall = rig && (driveRig(person, p.dt, { speed: p.speed, sprint: p.sprint, air: p.air, vy: p.vy }) ?? false);
    const moving = p.speed > 0.15 && p.air <= 0;
    this.moveBlend += ((moving ? 1 : 0) - this.moveBlend) * (1 - Math.exp(-10 * p.dt));
    this.bob = p.air > 0 ? p.air : 0;
    const targetLean = THREE.MathUtils.clamp(p.accel * 0.006, -0.06, 0.05) * this.moveBlend;
    this.lean += (targetLean - this.lean) * (1 - Math.exp(-6 * p.dt));
    const targetBank = THREE.MathUtils.clamp(-p.turnRate * p.speed * 0.006, -0.1, 0.1);
    this.bank += (targetBank - this.bank) * (1 - Math.exp(-8 * p.dt));
    person.rotation.order = 'YXZ';
    person.rotation.x = this.lean;
    person.rotation.z = this.bank;
    return footfall;
  }
}

/** Shortest signed angle from a to b. */
export const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
