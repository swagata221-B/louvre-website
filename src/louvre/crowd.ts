import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
