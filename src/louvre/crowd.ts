import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getClip, getTemplate, visitorModels, type CharacterQuality } from './characters';

// GPU-animated visitor crowd: articulated human figures rendered with
// instancing. Limbs swing in the vertex shader, so hundreds of people walk
// smoothly for a handful of draw calls.

const PART = { skin: 0, top: 1, bottom: 2, hair: 3, shoes: 4, bag: 5 } as const;
const LIMB = { none: 0, legL: 1, legR: 2, armL: 3, armR: 4 } as const;

type V3 = [number, number, number];
const sphere = new THREE.SphereGeometry(1, 16, 12);
const lathe = (pts: Array<[number, number]>, seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

function tag(geo: THREE.BufferGeometry, part: number, limb = 0, pivotY = 0, pos: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], rot: V3 = [0, 0, 0]) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  const n = g.attributes.position.count;
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('aLimb', new THREE.Float32BufferAttribute(new Float32Array(n).fill(limb), 1));
  g.setAttribute('aPivotY', new THREE.Float32BufferAttribute(new Float32Array(n).fill(pivotY), 1));
  return g;
}

function head(parts: THREE.BufferGeometry[], y: number, longHair: boolean) {
  parts.push(tag(new THREE.CylinderGeometry(0.048, 0.056, 0.12, 10), PART.skin, 0, 0, [0, y - 0.14, 0]));
  parts.push(tag(sphere, PART.skin, 0, 0, [0, y, 0.008], [0.088, 0.115, 0.1]));
  parts.push(tag(sphere, PART.skin, 0, 0, [0, y - 0.01, 0.1], [0.016, 0.026, 0.02]));
  for (const s of [-1, 1]) parts.push(tag(sphere, PART.skin, 0, 0, [s * 0.088, y - 0.005, 0], [0.016, 0.026, 0.014]));
  parts.push(tag(sphere, PART.hair, 0, 0, [0, y + 0.035, -0.012], [0.094, 0.092, 0.098]));
  for(const s of [-1,1]) parts.push(tag(sphere,PART.shoes,0,0,[s*0.031,y+0.014,0.101],[0.011,0.006,0.004]));
  if (longHair) parts.push(tag(sphere, PART.hair, 0, 0, [0, y - 0.09, -0.05], [0.1, 0.17, 0.07]));
}

function arms(parts: THREE.BufferGeometry[], shoulderY: number, width: number, sleeve: number) {
  for (const [s, limb] of [[-1, LIMB.armL], [1, LIMB.armR]] as const) {
    parts.push(tag(lathe([[0, -0.6], [0.04, -0.58], [0.042, -0.32], [0.05, -0.22], [0.058, -0.05], [0.06, 0.02], [0, 0.05]], 10), sleeve, limb, shoulderY, [s * width, shoulderY, 0], [1, 1, 0.9], [0, 0, s * 0.06]));
    parts.push(tag(sphere, PART.skin, limb, shoulderY, [s * (width + 0.035), shoulderY - 0.64, 0.01], [0.035, 0.06, 0.03]));
  }
}

function legs(parts: THREE.BufferGeometry[], hipY: number, part: number) {
  for (const [s, limb] of [[-1, LIMB.legL], [1, LIMB.legR]] as const) {
    parts.push(tag(lathe([[0, -hipY + 0.08], [0.045, -hipY + 0.1], [0.05, -hipY * 0.55], [0.062, -hipY * 0.45], [0.078, -0.12], [0.085, 0], [0, 0.04]], 10), part, limb, hipY, [s * 0.09, hipY, 0]));
    parts.push(tag(sphere, PART.shoes, limb, hipY, [s * 0.09, 0.045, 0.045], [0.055, 0.045, 0.12]));
  }
}

function build(kind: 'man' | 'woman' | 'dress' | 'child' | 'backpacker') {
  const parts: THREE.BufferGeometry[] = [];
  if (kind === 'dress') {
    legs(parts, 0.86, PART.skin);
    parts.push(tag(lathe([[0, 0.42], [0.26, 0.44], [0.2, 0.75], [0.16, 0.95], [0.17, 1.15], [0.2, 1.3], [0.16, 1.42], [0.06, 1.47], [0, 1.48]], 18), PART.top, 0, 0, [0, 0, 0], [1, 1, 0.78]));
    arms(parts, 1.38, 0.17, PART.skin);
    head(parts, 1.6, true);
  } else {
    const woman = kind === 'woman';
    legs(parts, 0.9, PART.bottom);
    parts.push(tag(sphere, PART.bottom, 0, 0, [0, 0.92, 0], [0.17, 0.12, 0.12]));
    parts.push(tag(lathe(woman
      ? [[0, 0.88], [0.17, 0.9], [0.15, 1.05], [0.16, 1.2], [0.19, 1.33], [0.17, 1.44], [0.07, 1.5], [0, 1.51]]
      : [[0, 0.86], [0.19, 0.88], [0.18, 1.05], [0.2, 1.22], [0.23, 1.36], [0.21, 1.46], [0.08, 1.53], [0, 1.54]], 18), PART.top, 0, 0, [0, 0, 0], [1, 1, 0.7]));
    arms(parts, woman ? 1.42 : 1.45, woman ? 0.18 : 0.215, PART.top);
    head(parts, woman ? 1.63 : 1.67, woman);
    if (kind === 'backpacker') { parts.push(tag(sphere, PART.bag, 0, 0, [0, 1.2, -0.2], [0.16,0.23,0.115])); for(const s of [-1,1]) parts.push(tag(new THREE.BoxGeometry(0.045,0.32,0.025),PART.bag,0,0,[s*0.11,1.28,0.13])); }
  }
  const merged = mergeGeometries(parts, false)!;
  if (kind === 'child') merged.scale(0.62, 0.62, 0.62);
  return merged;
}

const KINDS = ['man', 'woman', 'dress', 'backpacker', 'man', 'child'] as const;
const GEOMETRIES = new Map<string, THREE.BufferGeometry>();
const geometryFor = (kind: typeof KINDS[number]) => {
  let g = GEOMETRIES.get(kind);
  if (!g) { g = kind === 'child' ? build('child') : build(kind); GEOMETRIES.set(kind, g); }
  return g;
};

export const crowdTime = { value: 0 };

function crowdMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = crowdTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        attribute float aPart; attribute float aLimb; attribute float aPivotY;
        attribute vec3 aTop; attribute vec3 aBottom; attribute vec3 aSkin; attribute vec3 aHair; attribute vec2 aAnim;
        varying vec3 vTint;
        vec3 swingLimb(vec3 p, float limb, float pivot, float sw) {
          float ang = 0.0;
          if (limb > 0.5 && limb < 1.5) ang = sw; else if (limb > 1.5 && limb < 2.5) ang = -sw;
          else if (limb > 2.5 && limb < 3.5) ang = -sw * 0.75; else if (limb > 3.5) ang = sw * 0.75;
          float c = cos(ang); float s = sin(ang);
          float y = p.y - pivot;
          return vec3(p.x, pivot + y * c - p.z * s, y * s + p.z * c);
        }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float swN = sin(uTime * 6.2 + aAnim.x) * 0.5 * aAnim.y;
        objectNormal = swingLimb(objectNormal + vec3(0.0, aPivotY, 0.0), aLimb, aPivotY, swN) - vec3(0.0, aPivotY, 0.0);`)
      .replace('#include <begin_vertex>', `
        float sw = sin(uTime * 6.2 + aAnim.x) * 0.5 * aAnim.y;
        vec3 transformed = swingLimb(position, aLimb, aPivotY, sw);
        transformed.y += abs(sin(uTime * 6.2 + aAnim.x)) * 0.022 * aAnim.y;
        transformed.x += sin(uTime * 0.7 + aAnim.x) * 0.01 * (1.0 - aAnim.y);
        vTint = aPart < 0.5 ? aSkin : aPart < 1.5 ? aTop : aPart < 2.5 ? aBottom : aPart < 3.5 ? aHair : aPart < 4.5 ? vec3(0.07, 0.06, 0.06) : aTop * 0.45;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  return mat;
}

const TOPS = ['#2d3a4f', '#7a2e2e', '#d9c9a7', '#3f5a3a', '#1f1f22', '#8a6a3a', '#5a4a6e', '#c4573a', '#e8e3d8', '#2f5a6a', '#b23a48', '#f2c14e', '#4a7ab0', '#e07a5f', '#81b29a'];
const BOTTOMS = ['#1d2433', '#3a3a3f', '#5a4632', '#20263a', '#2b2b2b', '#7a6a55', '#384c6a'];
const SKINS = ['#f1d2b6', '#e9c4a2', '#d8a982', '#c58c62', '#a0694a', '#8a5a3c', '#5a3a28'];
const HAIRS = ['#1a1412', '#3a2a1e', '#6b4a2b', '#b08850', '#d9c49a', '#8a8a8a', '#2a1a14'];

export interface CrowdAgent { x: number; z: number; tx: number; tz: number; wait: number; speed: number; phase: number; yaw?: number }

/** What the engine needs from a crowd implementation. */
export interface CrowdLike { group: THREE.Group; sync(dt?: number): void; setView?(x: number, z: number): void }

export class Crowd {
  group = new THREE.Group();
  private meshes: Array<{ mesh: THREE.InstancedMesh; indices: number[]; anim: THREE.InstancedBufferAttribute }> = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3(1, 1, 1);

  constructor(private agents: CrowdAgent[], seed: () => number) {
    const material = crowdMaterial();
    const byKind = new Map<number, number[]>();
    agents.forEach((_, i) => {
      const k = Math.floor(seed() * KINDS.length);
      const list = byKind.get(k) ?? [];
      list.push(i); byKind.set(k, list);
    });
    for (const [k, indices] of byKind) {
      const geo = geometryFor(KINDS[k]).clone();
      const n = indices.length;
      const col = (palette: string[]) => {
        const arr = new Float32Array(n * 3);
        const c = new THREE.Color();
        for (let i = 0; i < n; i += 1) { c.set(palette[Math.floor(seed() * palette.length)]).convertSRGBToLinear(); arr.set([c.r, c.g, c.b], i * 3); }
        return new THREE.InstancedBufferAttribute(arr, 3);
      };
      geo.setAttribute('aTop', col(TOPS));
      geo.setAttribute('aBottom', col(BOTTOMS));
      geo.setAttribute('aSkin', col(SKINS));
      geo.setAttribute('aHair', col(HAIRS));
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
      for (let i = 0; i < n; i += 1) anim.setXY(i, seed() * 6.28, 0);
      anim.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aAnim', anim);
      const mesh = new THREE.InstancedMesh(geo, material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      this.group.add(mesh);
      this.meshes.push({ mesh, indices, anim });
    }
    this.sync();
  }

  /** Write agent transforms to the GPU. `moving` tells the shader to swing limbs. */
  sync() {
    for (const { mesh, indices, anim } of this.meshes) {
      indices.forEach((agentIndex, i) => {
        const a = this.agents[agentIndex];
        const moving = a.wait <= 0 && Math.hypot(a.tx - a.x, a.tz - a.z) > 0.05;
        if (moving) a.yaw = Math.atan2(a.tx - a.x, a.tz - a.z);
        if (moving || !mesh.userData.init) {
          this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.yaw ?? a.phase);
          this.p.set(a.x, 0, a.z);
          const height = 0.92 + ((agentIndex * 37 % 101)/100)*0.16;
          this.s.set(height, height, height);
          this.m.compose(this.p, this.q, this.s);
          mesh.setMatrixAt(i, this.m);
        }
        const target = moving ? Math.min(1.2, a.speed) : 0;
        anim.setY(i, anim.getY(i) + (target - anim.getY(i)) * 0.2);
      });
      mesh.userData.init = true;
      mesh.instanceMatrix.needsUpdate = true;
      anim.needsUpdate = true;
    }
  }
}

// ── Skinned crowd (rigged CC0 visitors) ─────────────────────────────────────
// Each visitor model is drawn as one InstancedMesh. Bone matrices for every frame of
// four clips (walk + three idles) are baked once into a float texture; the vertex
// shader skins each instance from that texture, so a crowd costs one draw call per
// model kind. Walk phase is advanced on the CPU from distance travelled, so feet do
// not slide. Only visitors near the camera are written to the GPU each frame.

const CLIPS = ['walk', 'idle', 'idle_look', 'idle_arms'] as const;

interface Baked { geo: THREE.BufferGeometry; tex: THREE.DataTexture; clips: THREE.Vector4[]; scale: number; stride: number }
const BAKED = new Map<string, Baked>();

function bake(name: string): Baked | null {
  const cached = BAKED.get(name); if (cached) return cached;
  const template = getTemplate(name); if (!template) return null;
  const root = cloneSkinnedScene(template.scene);
  root.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  if (!meshes.length) return null;
  const bones = meshes[0].skeleton.bones;
  const boneIndex = new Map(bones.map((b, i) => [b.uuid, i]));
  const rest = bones.map(b => b.matrixWorld.clone());
  const restInv = rest.map(m => m.clone().invert());

  // Merge every primitive into one geometry in rest-pose world space.
  const pos: number[] = []; const col: number[] = []; const part: number[] = []; const si: number[] = []; const sw: number[] = []; const idx: number[] = [];
  const v = new THREE.Vector3(); const c = new THREE.Color();
  let hipY = 0.5 * template.height;
  const hips = root.getObjectByName('Hips'); if (hips) hipY = new THREE.Vector3().setFromMatrixPosition(hips.matrixWorld).y;
  for (const mesh of meshes) {
    mesh.skeleton.update();
    const geo = mesh.geometry; const P = geo.getAttribute('position'); const J = geo.getAttribute('skinIndex'); const W = geo.getAttribute('skinWeight');
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count: geo.index ? geo.index.count : P.count, materialIndex: 0 }];
    const base = pos.length / 3;
    const kind = new Float32Array(P.count); const tint: number[] = new Array(P.count * 3).fill(1);
    const index = geo.index;
    for (const g of groups) {
      const m = mats[g.materialIndex ?? 0]; const n = m?.name ?? '';
      const k = /skin/i.test(n) ? 0 : /hair|moustache/i.test(n) ? 3 : /eye|brow|black|white|gold|earring|tie/i.test(n) ? 4 : 1;
      c.copy(m?.color ?? new THREE.Color('#888'));
      for (let i = g.start; i < g.start + g.count; i += 1) {
        const vi = index ? index.getX(i) : i;
        kind[vi] = k; tint[vi * 3] = c.r; tint[vi * 3 + 1] = c.g; tint[vi * 3 + 2] = c.b;
        idx.push(base + vi);
      }
    }
    for (let i = 0; i < P.count; i += 1) {
      v.fromBufferAttribute(P, i); mesh.applyBoneTransform(i, v); v.applyMatrix4(mesh.matrixWorld);
      pos.push(v.x, v.y, v.z);
      col.push(tint[i * 3], tint[i * 3 + 1], tint[i * 3 + 2]);
      part.push(kind[i] === 1 ? (v.y > hipY * 1.04 ? 1 : 2) : kind[i]);
      // Keep the two strongest influences (renormalised): half the texture reads.
      const js = [0, 1, 2, 3].map(k2 => ({ j: boneIndex.get(mesh.skeleton.bones[J.getComponent(i, k2)]?.uuid ?? '') ?? 0, w: W.getComponent(i, k2) })).sort((a, b) => b.w - a.w);
      const t = js[0].w + js[1].w || 1;
      si.push(js[0].j, js[1].j); sw.push(js[0].w / t, js[1].w / t);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Packed to stay under 16 vertex attributes with instancing: aBase = rgb + part, aSkinJW = two joints + first weight.
  const base4 = new Float32Array(part.length * 4); const jw = new Float32Array(part.length * 4);
  for (let i = 0; i < part.length; i += 1) {
    base4.set([col[i * 3], col[i * 3 + 1], col[i * 3 + 2], part[i]], i * 4);
    jw.set([si[i * 2], si[i * 2 + 1], sw[i * 2], 0], i * 4);
  }
  geo.setAttribute('aBase', new THREE.BufferAttribute(base4, 4));
  geo.setAttribute('aSkinJW', new THREE.BufferAttribute(jw, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  // Bake bone matrices (relative to the rest pose) for each clip at 30 fps.
  const mixer = new THREE.AnimationMixer(root);
  const rows: Float32Array[] = []; const clips: THREE.Vector4[] = [];
  const m = new THREE.Matrix4();
  let stride = 1.3;
  for (const clipName of CLIPS) {
    const clip = getClip(template.rig, clipName) ?? getClip(template.rig, 'idle');
    if (!clip) return null;
    const frames = Math.max(2, Math.round(clip.duration * 30));
    clips.push(new THREE.Vector4(rows.length, frames, clip.duration, 0));
    mixer.stopAllAction();
    const action = mixer.clipAction(clip); action.reset().play();
    let minZ = Infinity; let maxZ = -Infinity; const foot = root.getObjectByName('FootL');
    for (let f = 0; f < frames; f += 1) {
      mixer.setTime((f / frames) * clip.duration);
      root.updateMatrixWorld(true);
      const row = new Float32Array(bones.length * 12);
      bones.forEach((b, j) => {
        m.multiplyMatrices(b.matrixWorld, restInv[j]);
        const e = m.elements; // column-major
        row.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], j * 12);
      });
      rows.push(row);
      if (clipName === 'walk' && foot && hips) { const z = new THREE.Vector3().setFromMatrixPosition(foot.matrixWorld).z - new THREE.Vector3().setFromMatrixPosition(hips.matrixWorld).z; minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
    }
    if (clipName === 'walk' && Number.isFinite(minZ)) stride = Math.max(0.4, (maxZ - minZ) * 2);
    action.stop();
  }
  const width = bones.length * 3; const height = rows.length;
  const data = new Float32Array(width * height * 4);
  rows.forEach((r, y) => data.set(r, y * width * 4));
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  const baked = { geo, tex, clips, scale: 1 / template.height, stride };
  BAKED.set(name, baked);
  return baked;
}


const SKIN_GLSL = `
  uniform sampler2D uBones; uniform vec4 uClip[4]; uniform float uTime;
  attribute vec4 aSkinJW; attribute vec4 aBase;
  attribute vec4 aAnim; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aTop; attribute vec3 aBottom;
  varying vec3 vTint;
  mat4 boneAt(int row, float j) {
    int x = int(j) * 3;
    vec4 a = texelFetch(uBones, ivec2(x, row), 0); vec4 b = texelFetch(uBones, ivec2(x + 1, row), 0); vec4 c = texelFetch(uBones, ivec2(x + 2, row), 0);
    return mat4(vec4(a.x, b.x, c.x, 0.0), vec4(a.y, b.y, c.y, 0.0), vec4(a.z, b.z, c.z, 0.0), vec4(a.w, b.w, c.w, 1.0));
  }
  mat4 skinAt(vec4 clip, float u) {
    int row = int(clip.x) + int(floor(fract(u) * clip.y));
    return aSkinJW.z * boneAt(row, aSkinJW.x) + (1.0 - aSkinJW.z) * boneAt(row, aSkinJW.y);
  }
  mat4 crowdSkin() {
    float variant = floor(aAnim.z);
    vec4 idleClip = variant < 0.5 ? uClip[1] : variant < 1.5 ? uClip[2] : uClip[3];
    float idleU = uTime / idleClip.z + fract(aAnim.z);
    if (aAnim.y < 0.01) return skinAt(idleClip, idleU);
    mat4 walk = skinAt(uClip[0], aAnim.x);
    if (aAnim.y > 0.99) return walk;
    return walk * aAnim.y + skinAt(idleClip, idleU) * (1.0 - aAnim.y);
  }`;

function skinnedMaterial(baked: Baked, depth: boolean) {
  const mat = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0, envMapIntensity: 0.5 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uBones = { value: baked.tex };
    shader.uniforms.uClip = { value: baked.clips };
    shader.uniforms.uTime = crowdTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN_GLSL}`)
      .replace('#include <begin_vertex>', `mat4 cSkin = crowdSkin();\nvec3 transformed = (cSkin * vec4(position, 1.0)).xyz;
        float aPart = aBase.w; float aRecolour = aAnim.w;
        vTint = aPart < 0.5 ? aSkin : aPart > 2.5 && aPart < 3.5 ? aHair : aPart < 1.5 ? mix(aBase.rgb, aTop, aRecolour) : aPart < 2.5 ? mix(aBase.rgb, aBottom, aRecolour) : aBase.rgb;`);
    if (!depth) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3(crowdSkin()) * normal;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif');
    if (!depth) shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
    else shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;');
  };
  mat.customProgramCacheKey = () => `crowd-skin-${depth ? 'd' : 'c'}`;
  return mat;
}

/** Same interface as Crowd, backed by rigged models. */
interface Kind {
  mesh: THREE.InstancedMesh; agents: number[]; baked: Baked; heights: number[];
  // Per-agent data (stable), compacted into the GPU attributes each frame.
  cpu: { top: Float32Array; bottom: Float32Array; skin: Float32Array; hair: Float32Array; rec: Float32Array; variant: Float32Array; blend: Float32Array };
  gpu: { top: THREE.InstancedBufferAttribute; bottom: THREE.InstancedBufferAttribute; skin: THREE.InstancedBufferAttribute; hair: THREE.InstancedBufferAttribute; anim: THREE.InstancedBufferAttribute };
}

export class SkinnedCrowd {
  group = new THREE.Group();
  private kinds: Kind[] = [];
  private phase: Float32Array;
  private last: Array<{ x: number; z: number }>;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  private view = { x: 0, z: 0, r: 48 };

  static create(agents: CrowdAgent[], seed: () => number, quality: CharacterQuality): SkinnedCrowd | null {
    const names = visitorModels(quality);
    if (!names.length) return null;
    const baked = names.map(bake);
    if (baked.some(b => !b)) return null;
    return new SkinnedCrowd(agents, seed, names, baked as Baked[], quality);
  }

  private constructor(private agents: CrowdAgent[], seed: () => number, names: string[], baked: Baked[], quality: CharacterQuality) {
    this.phase = new Float32Array(agents.length);
    this.last = agents.map(a => ({ x: a.x, z: a.z }));
    this.view.r = quality === 'low' ? 30 : quality === 'medium' ? 44 : 60;
    const byKind = names.map(() => [] as number[]);
    agents.forEach((_, i) => { byKind[Math.floor(seed() * names.length)].push(i); this.phase[i] = seed(); });
    byKind.forEach((list, k) => {
      if (!list.length) return;
      const b = baked[k]; const n = list.length;
      const colours = (palette: string[]) => { const arr = new Float32Array(n * 3); const c = new THREE.Color(); for (let i = 0; i < n; i += 1) { c.set(palette[Math.floor(seed() * palette.length)]).convertSRGBToLinear(); arr.set([c.r, c.g, c.b], i * 3); } return arr; };
      const cpu = { top: colours(TOPS), bottom: colours(BOTTOMS), skin: colours(SKINS), hair: colours(HAIRS), rec: new Float32Array(n), variant: new Float32Array(n), blend: new Float32Array(n) };
      for (let i = 0; i < n; i += 1) { cpu.rec[i] = seed() < 0.55 ? 1 : 0; cpu.variant[i] = Math.floor(seed() * 3) + seed() * 0.99; }
      const geo = b.geo.clone();
      const attr = (size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); return a; };
      const gpu = { top: attr(3), bottom: attr(3), skin: attr(3), hair: attr(3), anim: attr(4) };
      geo.setAttribute('aTop', gpu.top); geo.setAttribute('aBottom', gpu.bottom); geo.setAttribute('aSkin', gpu.skin); geo.setAttribute('aHair', gpu.hair);
      geo.setAttribute('aAnim', gpu.anim);
      const mesh = new THREE.InstancedMesh(geo, skinnedMaterial(b, false), n);
      mesh.customDepthMaterial = skinnedMaterial(b, true);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = quality === 'high';
      mesh.count = 0;
      this.group.add(mesh);
      const heights = list.map(i => (names[k][0] === 'f' ? 1.64 : 1.75) * (0.95 + ((i * 37) % 101) / 100 * 0.1));
      this.kinds.push({ mesh, agents: list, baked: b, heights, cpu, gpu });
    });
  }

  /** Centre of the visible crowd (usually the camera). */
  setView(x: number, z: number) { this.view.x = x; this.view.z = z; }

  sync(dt = 1 / 60) {
    const r2 = this.view.r * this.view.r;
    const k = Math.min(1, dt * 6);
    for (const kind of this.kinds) {
      let n = 0;
      const { cpu, gpu } = kind;
      kind.agents.forEach((ai, slot) => {
        const a = this.agents[ai];
        const last = this.last[ai];
        const moved = Math.hypot(a.x - last.x, a.z - last.z); last.x = a.x; last.z = a.z;
        const height = kind.heights[slot];
        const moving = a.wait <= 0 && Math.hypot(a.tx - a.x, a.tz - a.z) > 0.05;
        if (moving) { a.yaw = Math.atan2(a.tx - a.x, a.tz - a.z); this.phase[ai] = (this.phase[ai] + moved / Math.max(0.2, kind.baked.stride * kind.baked.scale * height)) % 1; }
        cpu.blend[slot] += ((moving ? 1 : 0) - cpu.blend[slot]) * k;
        const dx = a.x - this.view.x; const dz = a.z - this.view.z;
        if (dx * dx + dz * dz > r2) return;
        this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.yaw ?? a.phase);
        const sc = kind.baked.scale * height;
        this.m.compose(this.p.set(a.x, 0, a.z), this.q, this.s.set(sc, sc, sc));
        kind.mesh.setMatrixAt(n, this.m);
        gpu.anim.setXYZW(n, this.phase[ai], cpu.blend[slot], cpu.variant[slot], cpu.rec[slot]);
        gpu.top.setXYZ(n, cpu.top[slot * 3], cpu.top[slot * 3 + 1], cpu.top[slot * 3 + 2]);
        gpu.bottom.setXYZ(n, cpu.bottom[slot * 3], cpu.bottom[slot * 3 + 1], cpu.bottom[slot * 3 + 2]);
        gpu.skin.setXYZ(n, cpu.skin[slot * 3], cpu.skin[slot * 3 + 1], cpu.skin[slot * 3 + 2]);
        gpu.hair.setXYZ(n, cpu.hair[slot * 3], cpu.hair[slot * 3 + 1], cpu.hair[slot * 3 + 2]);
        n += 1;
      });
      kind.mesh.count = n;
      kind.mesh.instanceMatrix.needsUpdate = true;
      for (const a of Object.values(gpu)) a.needsUpdate = true;
    }
  }
}
