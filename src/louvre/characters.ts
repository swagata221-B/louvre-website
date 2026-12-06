import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Rigged, animated people from CC0 sources (Quaternius Ultimate Modular Men/Women,
// animations from the Universal Animation Library, retargeted by
// tools/characters/build-characters.mjs). Everything here degrades gracefully: if the
// models cannot load, callers keep the procedural figures from createRoom711.ts.

export type RigName = 'm' | 'f';
export type CharacterQuality = 'low' | 'medium' | 'high';

export interface Template {
  name: string;
  rig: RigName;
  scene: THREE.Group;
  /** Model height in its own units, used to normalise everyone to real heights. */
  height: number;
}

interface Library {
  templates: Map<string, Template>;
  clips: Record<RigName, Map<string, THREE.AnimationClip>>;
  /** Stride (m per full cycle at the template's height) and contact phase per locomotion clip. */
  gait: Record<RigName, Record<string, { stride: number; offset: number }>>;
}

const BASE = `${import.meta.env.BASE_URL}models/characters/`;
export const GUARD_MODELS = ['m-suit', 'f-suit'] as const;
const VISITORS: Record<CharacterQuality, string[]> = {
  low: ['m-casual', 'f-casual', 'm-casual2', 'f-formal'],
  medium: ['m-casual', 'f-casual', 'm-casual2', 'f-formal', 'm-beach', 'f-adventurer', 'm-suit', 'f-punk'],
  high: ['m-casual', 'f-casual', 'm-casual2', 'f-formal', 'm-beach', 'f-adventurer', 'm-suit', 'f-punk', 'm-adventurer', 'f-suit', 'm-punk'],
};
export const LOCO = ['walk', 'jog', 'sprint'] as const;
export const GAIT_SPEEDS = { walk: 1.65, jog: 4.1, sprint: 7.4 };

let library: Library | null = null;
let loading: Promise<boolean> | null = null;
const waiting: Array<() => void> = [];

export const charactersReady = () => library !== null;
export const visitorModels = (q: CharacterQuality) => VISITORS[q].filter(n => library?.templates.has(n));
export function whenCharactersReady(fn: () => void) { if (library) fn(); else waiting.push(fn); }
export function getTemplate(name: string) { return library?.templates.get(name) ?? null; }
export function getClip(rig: RigName, name: string) { return library?.clips[rig].get(name) ?? null; }

/** Plain float attributes: meshopt/quantised data cannot be merged or skinned on the CPU. */
function toFloat(geo: THREE.BufferGeometry) {
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.getAttribute(name) as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
    const plainFloat = !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized;
    if (plainFloat || name === 'skinIndex') {
      if (name === 'skinIndex' && !(a.array instanceof Uint16Array) && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
        geo.setAttribute(name, new THREE.Uint16BufferAttribute(Uint16Array.from(a.array as ArrayLike<number>), a.itemSize));
      } else if (name === 'skinIndex' && (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
        const out = new Uint16Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i += 1) for (let j = 0; j < a.itemSize; j += 1) out[i * a.itemSize + j] = a.getComponent(i, j);
        geo.setAttribute(name, new THREE.Uint16BufferAttribute(out, a.itemSize));
      }
      continue;
    }
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i += 1) for (let j = 0; j < a.itemSize; j += 1) out[i * a.itemSize + j] = a.getComponent(i, j);
    geo.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  return geo;
}

/** The sources are faceted low-poly; weld by position and rebuild smooth normals. */
function smooth(mesh: THREE.Mesh) {
  let geo = toFloat(mesh.geometry.clone());
  if (geo.getAttribute('normal')) geo.deleteAttribute('normal');
  geo = mergeVertices(geo, 1e-4);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  mesh.geometry = geo;
}

/** Measure stride length and the left-foot contact phase of an in-place loop. */
function measureGait(template: Template, clip: THREE.AnimationClip) {
  const root = cloneSkinned(template.scene);
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).play();
  const foot = root.getObjectByName('FootL') ?? root.getObjectByName('Foot.L');
  const hips = root.getObjectByName('Hips');
  if (!foot || !hips) return { stride: 1, offset: 0 };
  const samples = 48; let min = Infinity; let max = -Infinity; let maxAt = 0;
  const f = new THREE.Vector3(); const h = new THREE.Vector3();
  for (let i = 0; i < samples; i += 1) {
    mixer.setTime((i / samples) * clip.duration);
    root.updateMatrixWorld(true);
    foot.getWorldPosition(f); hips.getWorldPosition(h);
    const z = f.z - h.z;
    if (z < min) min = z;
    if (z > max) { max = z; maxAt = i / samples; }
  }
  // A foot travels backwards (stance) over max-min; one cycle covers two steps.
  return { stride: Math.max(0.3, (max - min) * 2), offset: maxAt };
}

export function loadCharacters(quality: CharacterQuality): Promise<boolean> {
  if (library) return Promise.resolve(true);
  if (loading) return loading;
  loading = (async () => {
    try {
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const names = [...new Set([...GUARD_MODELS, ...VISITORS[quality]])];
      const [animM, animF, ...models] = await Promise.all([
        loader.loadAsync(`${BASE}anims-m.glb`), loader.loadAsync(`${BASE}anims-f.glb`),
        ...names.map(n => loader.loadAsync(`${BASE}${n}.glb`)),
      ]);
      const lib: Library = {
        templates: new Map(),
        clips: { m: new Map(animM.animations.map(c => [c.name, c])), f: new Map(animF.animations.map(c => [c.name, c])) },
        gait: { m: {}, f: {} },
      };
      models.forEach((gltf, i) => {
        const scene = gltf.scene;
        scene.traverse(o => {
          if ((o as THREE.Mesh).isMesh) {
            const mesh = o as THREE.SkinnedMesh;
            smooth(mesh);
            mesh.castShadow = true;
            mesh.frustumCulled = false;
            const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
            for (const m of mats) { m.metalness = 0; m.envMapIntensity = 0.55; }
          }
        });
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene, true);
        lib.templates.set(names[i], { name: names[i], rig: names[i][0] as RigName, scene, height: Math.max(0.5, box.max.y - box.min.y) });
      });
      for (const rig of ['m', 'f'] as RigName[]) {
        const ref = lib.templates.get(rig === 'm' ? 'm-suit' : 'f-suit');
        if (!ref) continue;
        for (const name of LOCO) {
          const clip = lib.clips[rig].get(name);
          if (clip) lib.gait[rig][name] = measureGait(ref, clip);
        }
      }
      library = lib;
      for (const fn of waiting.splice(0)) fn();
      return true;
    } catch (err) {
      console.warn('Characters unavailable, using procedural figures.', err);
      return false;
    }
  })();
  return loading;
}

// ── Recolouring ─────────────────────────────────────────────────────────────
export type Palette = { skin?: string; hair?: string; uniform?: string; shirt?: string; tie?: string; top?: string; marble?: boolean };
const isSkin = (n: string) => /skin/i.test(n);
const isHair = (n: string) => /hair|moustache/i.test(n);

function recolour(root: THREE.Object3D, p: Palette) {
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
    const next = list.map(src => {
      const m = src.clone();
      const n = src.name;
      if (p.marble) { m.color.set(/eye/i.test(n) ? '#cfc7b8' : '#e7e1d4'); m.roughness = 0.42; return m; }
      if (isSkin(n) && p.skin) m.color.set(p.skin);
      else if (isHair(n) && p.hair) m.color.set(p.hair);
      else if (p.uniform && /^(suit|black)$/i.test(n)) { m.color.set(p.uniform); m.roughness = 0.78; }
      else if (p.shirt && /^white$/i.test(n)) m.color.set(p.shirt);
      else if (p.tie && /^tie$/i.test(n)) m.color.set(p.tie);
      else if (p.top && !/eye|brow|black|white|gold|earring/i.test(n) && !isSkin(n) && !isHair(n)) m.color.set(p.top);
      return m;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
}

/** Rigid uniform details for guards: belt, badge, radio and epaulettes, parented to bones. */
function addUniformDetails(root: THREE.Object3D, scale: number) {
  const chest = root.getObjectByName('Chest'); const hips = root.getObjectByName('Hips');
  const shoulderR = root.getObjectByName('ShoulderR') ?? root.getObjectByName('Shoulder.R');
  if (!chest || !hips) return;
  root.updateMatrixWorld(true);
  const leather = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.55 });
  const metal = new THREE.MeshStandardMaterial({ color: '#c9b37a', roughness: 0.32, metalness: 0.85 });
  const plastic = new THREE.MeshStandardMaterial({ color: '#202327', roughness: 0.6 });
  const attach = (bone: THREE.Object3D, mesh: THREE.Mesh, worldPos: THREE.Vector3) => {
    mesh.castShadow = true;
    const inv = new THREE.Matrix4().copy(bone.matrixWorld).invert();
    const s = new THREE.Vector3(); bone.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    const boneQ = new THREE.Quaternion(); bone.matrixWorld.decompose(new THREE.Vector3(), boneQ, new THREE.Vector3());
    mesh.position.copy(worldPos.applyMatrix4(inv));
    mesh.quaternion.copy(boneQ.invert());
    mesh.scale.setScalar(1 / s.x);
    bone.add(mesh);
  };
  const c = new THREE.Vector3(); chest.getWorldPosition(c);
  const h = new THREE.Vector3(); hips.getWorldPosition(h);
  const k = scale; // world units per metre after normalisation
  // Belt and buckle at the waist.
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.155 * k, 0.019 * k, 6, 28), leather);
  belt.rotation.x = Math.PI / 2;
  const beltHolder = new THREE.Mesh(new THREE.BufferGeometry(), leather);
  attach(hips, beltHolder, new THREE.Vector3(h.x, h.y + 0.06 * k, h.z));
  beltHolder.add(belt); belt.scale.set(1, 0.72, 1);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05 * k, 0.034 * k, 0.012 * k), metal);
  buckle.position.set(0, 0, 0.112 * k); beltHolder.add(buckle);
  // Radio pouch on the belt, right hip.
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.05 * k, 0.085 * k, 0.03 * k), plastic);
  radio.position.set(-0.15 * k, -0.01 * k, 0.03 * k); beltHolder.add(radio);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004 * k, 0.004 * k, 0.07 * k, 6), plastic);
  antenna.position.set(-0.165 * k, 0.07 * k, 0.03 * k); beltHolder.add(antenna);
  // Badge on the left chest, shoulder microphone on the right.
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * k, 0.022 * k, 0.006 * k, 6), metal);
  badge.rotation.x = Math.PI / 2;
  const badgeHolder = new THREE.Mesh(new THREE.BufferGeometry(), metal);
  attach(chest, badgeHolder, new THREE.Vector3(c.x + 0.085 * k, c.y + 0.02 * k, c.z + 0.118 * k));
  badgeHolder.add(badge);
  const idCard = new THREE.Mesh(new THREE.BoxGeometry(0.045 * k, 0.03 * k, 0.003 * k), new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.5 }));
  idCard.position.set(0, -0.052 * k, 0); badgeHolder.add(idCard);
  const mic = new THREE.Mesh(new THREE.BoxGeometry(0.024 * k, 0.04 * k, 0.016 * k), plastic);
  attach(shoulderR ?? chest, mic, new THREE.Vector3(c.x - 0.11 * k, c.y + 0.1 * k, c.z + 0.09 * k));
}

// ── Animation rig ───────────────────────────────────────────────────────────
export interface MotionInput { speed: number; sprint?: number; air?: number; vy?: number }

/**
 * Blends idle / walk / jog / sprint by speed. Locomotion clips are driven by a phase
 * that advances with distance travelled divided by each clip's measured stride, so the
 * feet stay planted at any speed. Jumps, landings and one-off gestures fade over it.
 */
export class CharacterRig {
  readonly mixer: THREE.AnimationMixer;
  private act = new Map<string, THREE.AnimationAction>();
  private u = 0;
  private move = 0;
  private wasAir = false;
  private landing = 0;
  private gesture: { name: string; left: number } | null = null;
  private idleFor = 0;
  private nextLook = 6 + Math.random() * 8;
  private look = 0;
  lastFrame = -1;

  constructor(readonly root: THREE.Object3D, readonly rig: RigName, private scale: number) {
    this.mixer = new THREE.AnimationMixer(root);
    for (const name of ['idle', 'idle_look', 'idle_radio', 'idle_arms', 'idle_talk', ...LOCO, 'jump_loop', 'jump_land', 'interact']) {
      const clip = getClip(rig, name);
      if (!clip) continue;
      const a = this.mixer.clipAction(clip);
      a.enabled = true; a.setEffectiveWeight(0); a.play();
      if ((LOCO as readonly string[]).includes(name)) a.timeScale = 0;
      if (name === 'jump_land' || name === 'interact') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.act.set(name, a);
    }
    this.act.get('idle')?.setEffectiveWeight(1);
    this.act.get('idle')!.time = Math.random() * 2;
    this.mixer.update(0);
  }

  /** One-off upper-body gesture while standing (radio call, reaching for a painting). */
  playGesture(name: 'idle_radio' | 'interact' | 'idle_arms' | 'idle_talk', seconds = 3) {
    if (!this.act.has(name)) return;
    const a = this.act.get(name)!;
    a.reset(); a.play();
    this.gesture = { name, left: seconds };
  }

  /** Advance the rig. Returns true on each footfall (for footstep sounds). */
  update(dt: number, m: MotionInput): boolean {
    const air = (m.air ?? 0) > 0;
    const speed = air ? 0 : m.speed;
    const moving = speed > 0.12;
    this.move += ((moving ? 1 : 0) - this.move) * (1 - Math.exp(-9 * dt));

    // Speed → gait weights (1-D blend space).
    const w = { walk: 0, jog: 0, sprint: 0 };
    const s = Math.max(speed, 0.0001);
    if (s <= GAIT_SPEEDS.walk) w.walk = 1;
    else if (s <= GAIT_SPEEDS.jog) { const t = (s - GAIT_SPEEDS.walk) / (GAIT_SPEEDS.jog - GAIT_SPEEDS.walk); w.walk = 1 - t; w.jog = t; }
    else { const t = Math.min(1, (s - GAIT_SPEEDS.jog) / (GAIT_SPEEDS.sprint - GAIT_SPEEDS.jog)); w.jog = 1 - t; w.sprint = t; }

    // Stride-matched phase.
    const gait = library?.gait[this.rig] ?? {};
    let stride = 0;
    for (const g of LOCO) stride += (gait[g]?.stride ?? 1.3) * w[g];
    stride *= this.scale;
    const before = this.u;
    if (moving) this.u = (this.u + (speed * dt) / Math.max(0.3, stride)) % 1;
    const footfall = moving && (Math.floor(before * 2) !== Math.floor(this.u * 2) || this.u < before);
    for (const g of LOCO) {
      const a = this.act.get(g); if (!a) continue;
      const off = gait[g]?.offset ?? 0;
      a.time = ((this.u + off) % 1) * a.getClip().duration;
    }

    // Idle variety: an occasional look around.
    if (!moving && !air) this.idleFor += dt; else { this.idleFor = 0; this.look = 0; }
    if (this.idleFor > this.nextLook && !this.gesture) { this.look = 5; this.nextLook = this.idleFor + 10 + Math.random() * 12; }
    if (this.look > 0) this.look -= dt;
    if (this.gesture) { this.gesture.left -= dt; if (this.gesture.left <= 0 || moving || air) this.gesture = null; }

    // Jump and landing.
    if (this.wasAir && !air) { this.landing = 0.32; const l = this.act.get('jump_land'); if (l) { l.reset(); l.time = 0.12; l.play(); } }
    this.wasAir = air;
    if (this.landing > 0) this.landing -= dt;

    const targets = new Map<string, number>();
    const airW = air ? 1 : 0;
    const landW = this.landing > 0 ? Math.min(1, this.landing / 0.12) * 0.85 : 0;
    const ground = (1 - airW) * (1 - landW);
    const standing = ground * (1 - this.move);
    const gestureW = this.gesture ? standing : 0;
    const lookW = this.look > 0 && !this.gesture ? standing * Math.min(1, this.look, 5 - this.look + 0.001) : 0;
    targets.set('idle', standing - gestureW - lookW);
    targets.set('idle_look', lookW);
    for (const g of ['idle_radio', 'interact', 'idle_arms', 'idle_talk']) targets.set(g, this.gesture?.name === g ? gestureW : 0);
    for (const g of LOCO) targets.set(g, ground * this.move * w[g]);
    targets.set('jump_loop', airW);
    targets.set('jump_land', landW * (1 - airW));
    const k = 1 - Math.exp(-14 * dt);
    for (const [name, a] of this.act) {
      const target = Math.max(0, targets.get(name) ?? 0);
      const cur = a.getEffectiveWeight();
      a.setEffectiveWeight(cur + (target - cur) * k);
    }
    this.mixer.update(dt);
    return footfall;
  }
}

// ── Registry: every rig gets an idle update even if nobody drives it ────────
const RIGS = new Set<CharacterRig>();
let frameId = 0;
/** Visible and attached to a scene. */
const shown = (o: THREE.Object3D) => { let x: THREE.Object3D | null = o; let top: THREE.Object3D = o; for (; x; x = x.parent) { if (!x.visible) return false; top = x; } return (top as THREE.Scene).isScene === true; };

/** Drive a person made by createPerson: rig-aware, falls back to the procedural walk. */
export function driveRig(person: THREE.Object3D, dt: number, motion: MotionInput): boolean | null {
  const rig = person.userData.rig as CharacterRig | undefined;
  if (!rig) return null;
  rig.lastFrame = frameId;
  return rig.update(dt, motion);
}

/** Once per frame: idle-animate visible rigs nobody updated (static guards, onlookers). */
export function tickCharacters(dt: number) {
  for (const rig of RIGS) {
    if (rig.lastFrame !== frameId && shown(rig.root)) rig.update(dt, { speed: 0 });
  }
  frameId += 1;
}
export function clearCharacters() { RIGS.clear(); }

// ── Factory ─────────────────────────────────────────────────────────────────
export interface CharacterOptions { kind: 'guard' | 'visitor' | 'statue'; seed: number; palette?: Palette; height?: number; model?: string }

const SKINS = ['#f1d2b6', '#e9c4a2', '#d8a982', '#c58c62', '#a0694a', '#8a5a3c', '#5e3e2b'];
const HAIRS = ['#1a1412', '#2c2018', '#4a3322', '#6b4a2b', '#a77d4b', '#d2b98c', '#77706a', '#b9b3ad'];
export const pick = <T,>(list: readonly T[], seed: number) => list[Math.abs(Math.floor(seed)) % list.length];

/** A skinned, animated person, or null if the library is not loaded. */
export function makeCharacter(opts: CharacterOptions): { object: THREE.Group; rig: CharacterRig; height: number } | null {
  if (!library) return null;
  const loaded = [...library.templates.keys()];
  const name = opts.model ?? (opts.kind === 'guard' ? pick(GUARD_MODELS, opts.seed) : pick(loaded, opts.seed));
  const template = library.templates.get(name) ?? library.templates.get('m-suit');
  if (!template) return null;
  const height = opts.height ?? (template.rig === 'f' ? 1.66 : 1.77) * (0.96 + ((opts.seed * 7919) % 100) / 100 * 0.08);
  const scale = height / template.height;
  const model = cloneSkinned(template.scene) as THREE.Group;
  model.scale.setScalar(scale);
  const palette: Palette = { skin: pick(SKINS, opts.seed * 3 + 1), hair: pick(HAIRS, opts.seed * 5 + 2), ...opts.palette };
  if (opts.kind === 'guard') Object.assign(palette, { uniform: palette.uniform ?? '#1b2433', shirt: '#cfd7e2', tie: '#111722' });
  if (opts.kind === 'statue') palette.marble = true;
  recolour(model, palette);
  const wrapper = new THREE.Group();
  wrapper.add(model);
  if (opts.kind === 'guard') addUniformDetails(model, 1);
  const rig = new CharacterRig(model, template.rig, scale);
  RIGS.add(rig);
  return { object: wrapper, rig, height };
}
