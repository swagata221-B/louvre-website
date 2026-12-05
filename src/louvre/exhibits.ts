import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Project-authored low-poly sculpture and object models. Each factory returns a
// single non-indexed geometry with its base at y = 0, facing +z, so the world
// builder can clone, transform and batch it.

export function normalize(geometry: THREE.BufferGeometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}

type V3 = [number, number, number];
export function place(geometry: THREE.BufferGeometry, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale));
  const g = normalize(geometry.clone());
  g.applyMatrix4(m);
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts.map(normalize), false);
  if (!merged) throw new Error('merge failed');
  return merged;
}

const sphere = new THREE.SphereGeometry(1, 14, 10);
const box = new THREE.BoxGeometry(1, 1, 1);
const cyl = (top: number, bottom: number, h: number, seg = 12) => new THREE.CylinderGeometry(top, bottom, h, seg);
const lathe = (pts: Array<[number, number]>, seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

const ellipsoid = (size: V3, pos: V3, rot: V3 = [0, 0, 0]) => place(sphere, pos, rot, size);
const block = (size: V3, pos: V3, rot: V3 = [0, 0, 0]) => place(box, pos, rot, size);

/** A draped standing figure about 1.9 m tall. */
function body(options: { arms?: 'down' | 'up' | 'none' | 'spread'; drape?: boolean; head?: boolean } = {}) {
  const { arms = 'down', drape = true, head = true } = options;
  const parts: THREE.BufferGeometry[] = [];
  parts.push(place(lathe(drape
    ? [[0, 0], [0.3, 0.02], [0.28, 0.5], [0.22, 0.95], [0.2, 1.05], [0.23, 1.3], [0.2, 1.5], [0.1, 1.58], [0, 1.6]]
    : [[0, 0], [0.12, 0.02], [0.13, 0.5], [0.19, 0.95], [0.21, 1.05], [0.23, 1.3], [0.2, 1.5], [0.1, 1.58], [0, 1.6]]), [0, 0, 0], [0, 0, 0], [1, 1, 0.72]));
  if (head) {
    parts.push(ellipsoid([0.05, 0.08, 0.05], [0, 1.64, 0]));
    parts.push(ellipsoid([0.1, 0.13, 0.11], [0, 1.78, 0.01]));
  }
  if (arms === 'down') for (const s of [-1, 1]) parts.push(place(cyl(0.045, 0.055, 0.7, 8), [s * 0.26, 1.18, 0.02], [0, 0, s * 0.12]));
  if (arms === 'up') { parts.push(place(cyl(0.045, 0.055, 0.7, 8), [-0.26, 1.18, 0.02], [0, 0, -0.12])); parts.push(place(cyl(0.045, 0.05, 0.62, 8), [0.2, 1.72, 0.05], [0.2, 0, 0.5])); }
  if (arms === 'spread') for (const s of [-1, 1]) parts.push(place(cyl(0.045, 0.05, 0.8, 8), [s * 0.55, 1.42, 0], [0, 0, s * 1.25]));
  if (!drape) for (const s of [-1, 1]) parts.push(place(cyl(0.07, 0.1, 0.95, 8), [s * 0.09, 0.47, 0]));
  return merge(parts);
}

export const STATUES = {
  standing: () => body({ arms: 'down' }),
  nude: () => body({ arms: 'down', drape: false }),
  venus: () => merge([body({ arms: 'none', drape: true }), ellipsoid([0.3, 0.12, 0.22], [0, 0.98, 0.04])]),
  slave: () => body({ arms: 'up', drape: false }),
  christ: () => body({ arms: 'spread', drape: false }),
  victory: () => {
    const wing = (s: number) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.bezierCurveTo(0.35, 0.3, 0.9, 0.9, 1.05, 1.6); shape.lineTo(0.8, 1.2); shape.lineTo(0.62, 1.25); shape.lineTo(0.5, 0.85); shape.lineTo(0.35, 0.9); shape.bezierCurveTo(0.25, 0.5, 0.1, 0.2, 0, 0);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 6 });
      return place(g, [s * 0.08, 1.2, -0.18], [0.35, s > 0 ? -0.5 : Math.PI + 0.5, 0], [1, 1, 1]);
    };
    const prow = merge([
      block([1.3, 0.55, 2.6], [0, 0.27, -0.2]),
      place(cyl(0.01, 0.65, 1.2, 4), [0, 0.27, 1.5], [Math.PI / 2, Math.PI / 4, 0], [1, 1, 0.42]),
    ]);
    return merge([prow, place(body({ arms: 'none', head: false }), [0, 0.55, 0.2], [0.18, 0, 0]), wing(1), wing(-1)]);
  },
  psyche: () => merge([
    ellipsoid([0.85, 0.18, 0.3], [0, 0.55, 0], [0, 0, 0.25]),
    block([1.6, 0.35, 0.7], [0, 0.18, 0]),
    place(body({ arms: 'down', drape: false }), [0.25, 0.3, 0.05], [0, 0, -0.35], [0.85, 0.85, 0.85]),
    ellipsoid([0.5, 0.06, 0.18], [0.45, 1.55, -0.2], [0.5, 0, 0.7]),
    ellipsoid([0.5, 0.06, 0.18], [0.1, 1.6, -0.25], [0.5, 0, -0.4]),
  ]),
  horse: () => {
    const parts = [
      ellipsoid([0.45, 0.42, 1.05], [0, 1.45, 0], [-0.55, 0, 0]),
      ellipsoid([0.2, 0.5, 0.22], [0, 2.25, 0.6], [0.5, 0, 0]),
      ellipsoid([0.16, 0.18, 0.38], [0, 2.7, 0.85], [0.6, 0, 0]),
      block([1.2, 0.5, 2.2], [0, 0.25, 0]),
    ];
    for (const s of [-1, 1]) {
      parts.push(place(cyl(0.07, 0.06, 1.1, 8), [s * 0.22, 0.95, -0.55], [0.2, 0, 0]));
      parts.push(place(cyl(0.07, 0.06, 0.9, 8), [s * 0.22, 2.0, 0.85], [-1.1, 0, 0]));
    }
    parts.push(place(body({ arms: 'up', drape: false }), [0.75, 0.5, 0.3], [0, -0.6, -0.2]));
    return merge(parts);
  },
  sphinx: () => merge([
    block([1.6, 1.1, 4.6], [0, 0.55, 0]),
    ellipsoid([0.75, 0.75, 2], [0, 1.45, -0.6]),
    ellipsoid([0.55, 0.85, 0.6], [0, 2.0, 1.25]),
    ellipsoid([0.36, 0.42, 0.38], [0, 2.65, 1.45]),
    place(cyl(0.1, 0.55, 0.9, 4), [0, 2.55, 1.32], [0, Math.PI / 4, 0], [1, 1, 0.55]),
    block([0.4, 0.25, 1.4], [0.42, 1.2, 1.7]), block([0.4, 0.25, 1.4], [-0.42, 1.2, 1.7]),
  ]),
  lamassu: () => {
    const parts = [
      block([1.1, 4.2, 4.3], [0, 2.1, 0]),
      ellipsoid([0.62, 1.1, 1.5], [0, 2.2, 0.2]),
      place(cyl(0.38, 0.42, 0.9, 12), [0, 3.75, 1.55]),
      ellipsoid([0.36, 0.5, 0.36], [0, 3.15, 1.75]),
    ];
    for (let i = 0; i < 5; i += 1) parts.push(place(cyl(0.16, 0.18, 1.6, 8), [0.36 * (i % 2 ? 1 : -1), 0.8, -1.3 + i * 0.7]));
    for (let k = 0; k < 6; k += 1) parts.push(block([1.16, 0.12, 2.6 - k * 0.3], [0, 2.7 + k * 0.22, -0.7 + k * 0.08]));
    return merge(parts);
  },
  seated: () => merge([
    block([0.42, 0.42, 0.42], [0, 0.21, 0]),
    place(lathe([[0, 0], [0.25, 0], [0.24, 0.35], [0.18, 0.62], [0.08, 0.7], [0, 0.72]]), [0, 0.38, 0], [0, 0, 0], [1, 1, 0.8]),
    ellipsoid([0.11, 0.14, 0.12], [0, 1.18, 0.02]),
    ellipsoid([0.13, 0.06, 0.13], [0, 1.27, 0]),
  ]),
  scribe: () => merge([
    ellipsoid([0.36, 0.12, 0.3], [0, 0.12, 0.05]),
    place(lathe([[0, 0], [0.2, 0], [0.2, 0.2], [0.17, 0.4], [0.07, 0.48], [0, 0.5]]), [0, 0.16, 0], [0, 0, 0], [1, 1, 0.75]),
    ellipsoid([0.09, 0.11, 0.1], [0, 0.78, 0.02]),
    block([0.4, 0.02, 0.16], [0, 0.25, 0.18]),
  ]),
  stele: () => merge([
    block([0.75, 1.9, 0.5], [0, 0.95, 0]),
    place(cyl(0.38, 0.38, 0.5, 18, ), [0, 1.9, 0], [Math.PI / 2, 0, 0], [1, 1, 1]),
  ]),
  coffin: () => merge([
    place(lathe([[0, 0], [0.24, 0.02], [0.3, 0.5], [0.34, 1.2], [0.28, 1.55], [0.2, 1.65], [0.22, 1.85], [0.12, 1.95], [0, 1.97]]), [0, 0.5, 0], [-Math.PI / 2, 0, 0], [1, 1, 0.55]),
    block([0.9, 0.5, 2.2], [0, 0.25, 0.95]),
  ]),
  vase: () => place(lathe([[0, 0], [0.18, 0], [0.18, 0.04], [0.1, 0.12], [0.12, 0.2], [0.3, 0.38], [0.34, 0.5], [0.3, 0.56], [0.32, 0.6], [0, 0.6]], 20), [0, 0, 0]),
  amphora: () => place(lathe([[0, 0], [0.06, 0], [0.12, 0.1], [0.22, 0.35], [0.24, 0.5], [0.16, 0.7], [0.07, 0.78], [0.08, 0.9], [0, 0.9]], 16), [0, 0, 0]),
  spouses: () => merge([
    block([1.9, 0.8, 0.9], [0, 0.4, 0]),
    block([2, 0.12, 1], [0, 0.86, 0]),
    ellipsoid([0.75, 0.22, 0.28], [0.1, 1.05, -0.05], [0, 0, 0.12]),
    ellipsoid([0.12, 0.15, 0.13], [-0.55, 1.45, -0.05]), ellipsoid([0.12, 0.15, 0.13], [-0.25, 1.48, 0.1]),
    ellipsoid([0.2, 0.32, 0.18], [-0.52, 1.18, -0.05]), ellipsoid([0.2, 0.32, 0.18], [-0.25, 1.2, 0.1]),
  ]),
  reliquary: () => merge([block([0.32, 0.12, 0.25], [0, 0.06, 0]), place(body({ arms: 'down' }), [0, 0.12, 0], [0, 0, 0], [0.36, 0.36, 0.36])]),
  idol: () => merge([block([0.24, 1.0, 0.24], [0, 0.5, 0]), place(sphere, [0, 1.2, 0], [0, 0, 0], [0.14, 0.2, 0.1]), block([0.03, 0.12, 0.05], [0, 1.2, 0.1])]),
  totem: () => {
    const parts = [place(cyl(0.32, 0.38, 3.8, 10), [0, 1.9, 0])];
    for (let i = 0; i < 4; i += 1) parts.push(place(cyl(0.42, 0.42, 0.18, 10), [0, 0.7 + i * 0.85, 0]));
    parts.push(ellipsoid([0.36, 0.45, 0.32], [0, 3.95, 0.05]));
    for (const s of [-1, 1]) parts.push(ellipsoid([0.08, 0.1, 0.05], [s * 0.14, 4.05, 0.32]));
    return merge(parts);
  },
  bust: () => merge([
    place(cyl(0.16, 0.2, 1.1, 12), [0, 0.55, 0]),
    place(lathe([[0, 0], [0.26, 0], [0.24, 0.22], [0.12, 0.34], [0, 0.36]]), [0, 1.1, 0], [0, 0, 0], [1, 1, 0.65]),
    ellipsoid([0.1, 0.13, 0.11], [0, 1.6, 0.02]),
  ]),
  sarcophagus: () => merge([block([2.1, 0.85, 0.85], [0, 0.42, 0]), block([2.2, 0.16, 0.95], [0, 0.93, 0]), place(cyl(0.08, 0.08, 2.2, 6), [0, 1.03, 0], [0, 0, Math.PI / 2])]),
  caryatid: () => merge([
    block([0.9, 0.5, 0.9], [0, 0.25, 0]),
    place(body({ arms: 'none' }), [0, 0.5, 0], [0, 0, 0], [1.6, 1.6, 1.6]),
    place(cyl(0.45, 0.25, 0.5, 12), [0, 3.65, 0]),
    block([1.1, 0.35, 1.1], [0, 4.05, 0]),
  ]),
  blockStatue: () => merge([block([0.6, 0.2, 0.7], [0, 0.1, 0]), block([0.5, 0.75, 0.55], [0, 0.57, 0]), ellipsoid([0.13, 0.16, 0.14], [0, 1.1, 0.06]), place(cyl(0.18, 0.12, 0.3, 4), [0, 1.13, -0.02], [0, Math.PI / 4, 0], [1, 1, 0.8])]),
  pharaoh: () => merge([
    block([0.7, 0.45, 0.9], [0, 0.22, 0]),
    block([0.5, 0.55, 0.55], [0, 0.72, -0.08]),
    place(lathe([[0, 0], [0.24, 0], [0.22, 0.4], [0.18, 0.62], [0.08, 0.72], [0, 0.74]]), [0, 0.95, -0.12], [0, 0, 0], [1, 1, 0.75]),
    ellipsoid([0.12, 0.15, 0.13], [0, 1.85, -0.1]),
    place(cyl(0.08, 0.3, 0.42, 4), [0, 1.84, -0.12], [0, Math.PI / 4, 0], [1, 1, 0.6]),
  ]),
};
export type StatueKey = keyof typeof STATUES;

const statueCache = new Map<string, THREE.BufferGeometry>();
export function statue(key: StatueKey) {
  let g = statueCache.get(key);
  if (!g) { g = normalize(STATUES[key]()); statueCache.set(key, g); }
  return g;
}

// ── Furniture & fittings ────────────────────────────────────────────────────
export const FITTINGS = {
  plinth: () => normalize(new THREE.BoxGeometry(1, 1, 1)),
  vitrineGlass: () => normalize(new THREE.BoxGeometry(1, 1, 1)),
  bench: () => merge([block([2.2, 0.12, 0.6], [0, 0.45, 0]), ...[-0.95, 0.95].map(x => block([0.08, 0.42, 0.5], [x, 0.21, 0]))]),
  benchCushion: () => normalize(new THREE.BoxGeometry(2.1, 0.08, 0.55)),
  commode: () => merge([block([1.4, 0.8, 0.6], [0, 0.48, 0]), ...[-0.62, 0.62].flatMap(x => [-0.24, 0.24].map(z => place(cyl(0.035, 0.025, 0.1, 6), [x, 0.05, z]))), block([1.48, 0.04, 0.66], [0, 0.9, 0])]),
  sofa: () => merge([block([2, 0.4, 0.8], [0, 0.3, 0]), block([2, 0.6, 0.15], [0, 0.7, -0.33]), block([0.15, 0.35, 0.8], [-0.95, 0.6, 0]), block([0.15, 0.35, 0.8], [0.95, 0.6, 0])]),
  table: () => merge([place(cyl(0.7, 0.7, 0.05, 20), [0, 0.76, 0]), place(cyl(0.06, 0.12, 0.74, 10), [0, 0.37, 0]), place(cyl(0.35, 0.35, 0.05, 12), [0, 0.03, 0])]),
  chandelier: () => {
    const parts = [place(cyl(0.02, 0.02, 1.4, 6), [0, 0.7, 0]), place(lathe([[0, -0.4], [0.25, -0.25], [0.55, 0.05], [0.6, 0.15], [0.3, 0.3], [0, 0.35]], 16), [0, 0, 0])];
    for (let i = 0; i < 12; i += 1) { const a = i / 12 * Math.PI * 2; parts.push(ellipsoid([0.04, 0.09, 0.04], [Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7])); parts.push(ellipsoid([0.03, 0.12, 0.03], [Math.cos(a) * 0.45, -0.25, Math.sin(a) * 0.45])); }
    return merge(parts);
  },
  stanchion: () => merge([place(cyl(0.05, 0.07, 1.0, 10), [0, 0.5, 0]), place(sphere, [0, 1.02, 0], [0, 0, 0], [0.07, 0.07, 0.07]), place(cyl(0.18, 0.18, 0.03, 14), [0, 0.015, 0])]),
  camera: () => merge([block([0.18, 0.14, 0.32], [0, 0, 0.1]), place(cyl(0.05, 0.05, 0.06, 10), [0, 0, 0.28], [Math.PI / 2, 0, 0]), block([0.04, 0.25, 0.04], [0, 0.18, -0.02])]),
  seatRow: () => merge(Array.from({ length: 10 }, (_, i) => merge([block([0.55, 0.45, 0.5], [i * 0.6, 0.22, 0]), block([0.55, 0.5, 0.08], [i * 0.6, 0.65, -0.24])]))),
  desk: () => merge([place(cyl(3.2, 3.2, 1.1, 32, ), [0, 0.55, 0]), place(cyl(3.3, 3.3, 0.06, 32), [0, 1.13, 0])]),
};
