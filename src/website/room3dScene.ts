import * as THREE from 'three';
import { MASTERPIECES } from '../heritage/masterpieces';
import { ROOM_711_WORKS } from './room711';
import { ROUTE, STOP_AT, type RoomApi, type StopId } from './room3dTypes';
export type { RoomApi, StopId };

// The three.js half of the 3D Room 711. It is loaded on demand by Room3D.tsx (dynamic import),
// only when the visitor approaches the room, so the opening of the site never downloads three.js.

const ROOM = { w: 30, d: 44, h: 13 };
const ROUTE_SEGS = 240;
/** Strength of the baked light, and the live fill that remains beside it (the bake carries most of the room's light). */
const BAKED_LIGHT = 2.6, AMBIENT = 0.24, SKY_FILL = 0.75;
const CANA = { w: 9.94, h: 6.77, z: -ROOM.d / 2 + 0.06, bottom: 1.3 };
const MONA = { w: 0.53, h: 0.77, z: 5.75, cy: 1.6 };

/** Camera shots: position, heading (0 looks toward +z, π toward -z), pitch and field of view. */
export interface Shot { id: string; label: string; s: number; pos: [number, number, number]; yaw: number; pitch: number; fov: number }
export const SHOTS: Shot[] = [
  { id: 'room', label: 'Whole room', s: 0, pos: [11.5, 5.4, 15], yaw: -2.55, pitch: -0.13, fov: 58 },
  { id: 'mona', label: 'Mona Lisa', s: 0.3, pos: [0.35, 1.6, 2.2], yaw: -0.06, pitch: 0, fov: 46 },
  { id: 'turn', label: 'Turn around', s: 0.56, pos: [0.35, 1.68, 2.0], yaw: -Math.PI, pitch: 0.07, fov: 60 },
  { id: 'cana', label: 'The Cana', s: 0.8, pos: [0, 2.1, -9.5], yaw: -Math.PI, pitch: 0.13, fov: 56 },
  { id: 'close', label: 'Up close', s: 1, pos: [0.9, 3.7, -16.6], yaw: -Math.PI + 0.03, pitch: 0.04, fov: 46 },
];

/** The stop a scroll position belongs to (the turn still belongs to the Mona Lisa). */
export const stopAt = (s: number): StopId => (s < 0.15 ? 'entrance' : s < 0.68 ? 'mona' : 'cana');

export const smooth = (t: number) => t * t * (3 - 2 * t);
const step = (a: number, b: number, v: number) => smooth(clamp((v - a) / (b - a), 0, 1));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (c: number, t: number, l: number, dt: number) => c + (t - c) * (1 - Math.exp(-l * dt));

/** Ease to each shot without a flat section on either side of it. */
function shotAt(s: number) {
  let i = 0; while (i < SHOTS.length - 2 && s > SHOTS[i + 1].s) i++;
  const a = SHOTS[i], b = SHOTS[i + 1];
  const t = smooth(clamp((s - a.s) / (b.s - a.s), 0, 1));
  const lerp = (x: number, y: number) => x + (y - x) * t;
  return { pos: [lerp(a.pos[0], b.pos[0]), lerp(a.pos[1], b.pos[1]), lerp(a.pos[2], b.pos[2])] as const, yaw: lerp(a.yaw, b.yaw), pitch: lerp(a.pitch, b.pitch), fov: lerp(a.fov, b.fov) };
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function buildScene(renderer: THREE.WebGLRenderer, onLoad: () => void) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05080f');
  scene.fog = new THREE.Fog('#05080f', 34, 70);
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (url: string) => { const t = loader.load(url, onLoad); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, aniso); return t; };

  // Walls in the room's midnight blue, a waxed parquet floor and a glass ceiling.
  const wallMat = new THREE.MeshStandardMaterial({ color: '#203560', roughness: 0.88 });
  const parquet = canvasTexture(512, 512, c => {
    c.fillStyle = '#2d1b18';
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      const offset = (y / 32) % 2 ? 64 : 0;
      for (let x = -128; x < 512; x += 128) {
        const grain = 68 + ((x + 128 + y * 11) % 23);
        const plank = c.createLinearGradient(0, y, 0, y + 32);
        plank.addColorStop(0, `rgb(${grain + 30},${grain + 2},${grain - 19})`);
        plank.addColorStop(0.35, `rgb(${grain + 48},${grain + 16},${grain - 12})`);
        plank.addColorStop(1, `rgb(${grain + 26},${grain - 3},${grain - 25})`);
        c.fillStyle = plank;
        c.fillRect(x + offset + 1, y + 1, 126, 30);
        c.fillStyle = 'rgba(49, 27, 18, .17)';
        for (let i = 0; i < 6; i++) {
          c.fillRect(x + offset + 3 + (i * 23 + grain) % 34, y + 3 + i * 4, 54 + (grain * i) % 33, 1);
        }
      }
    }
  });
  parquet.wrapS = parquet.wrapT = THREE.RepeatWrapping; parquet.repeat.set(14, 20); parquet.anisotropy = Math.min(8, aniso);
  // Baked light: the floor and walls carry light baked in Blender (Cycles) from the same room and lamps:
  // warm pools under the picture lights, the soft shadow of the Mona Lisa's wall, the skylight's falloff.
  // The images hold light only (no colour), so the parquet and the wall paint stay as they are.
  const baked: { m: THREE.MeshStandardMaterial; base: number }[] = [];
  const bakedLight = (m: THREE.MeshStandardMaterial, name: string) => {
    const t = loader.load(`/images/room711/lm-${name}.webp`, onLoad); t.colorSpace = THREE.SRGBColorSpace;
    m.lightMap = t; m.lightMapIntensity = BAKED_LIGHT; baked.push({ m, base: BAKED_LIGHT });
  };
  const floorMat = new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.32, metalness: 0.05 }); bakedLight(floorMat, 'floor');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMat);
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = (w: number, h: number, x: number, z: number, ry: number, name: string) => { const mat = wallMat.clone(); bakedLight(mat, name); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, h / 2, z); m.rotation.y = ry; scene.add(m); };
  wall(ROOM.w, ROOM.h, 0, -ROOM.d / 2, 0, 'back'); wall(ROOM.w, ROOM.h, 0, ROOM.d / 2, Math.PI, 'front');
  wall(ROOM.d, ROOM.h, -ROOM.w / 2, 0, Math.PI / 2, 'left'); wall(ROOM.d, ROOM.h, ROOM.w / 2, 0, -Math.PI / 2, 'right');
  const sky = canvasTexture(256, 512, c => {
    const skyGlow = c.createRadialGradient(110, 180, 12, 128, 256, 265);
    skyGlow.addColorStop(0, '#ccd8f4');
    skyGlow.addColorStop(0.48, '#759bc7');
    skyGlow.addColorStop(1, '#304e81');
    c.fillStyle = skyGlow;
    c.fillRect(0, 0, 256, 512);
    c.strokeStyle = '#34425a';
    c.lineWidth = 4;
    for (let x = 0; x <= 256; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); }
    for (let y = 0; y <= 512; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
  });
  const skylight = { w: ROOM.w * 0.7, d: ROOM.d * 0.78 };
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(skylight.w, skylight.d), new THREE.MeshBasicMaterial({ map: sky }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.y = ROOM.h; scene.add(ceiling);
  const coveMaterial = new THREE.MeshStandardMaterial({ color: '#202e46', roughness: 1 });
  const ceilingBorder = (w: number, d: number, x: number, z: number) => {
    const cove = new THREE.Mesh(new THREE.PlaneGeometry(w, d), coveMaterial);
    cove.rotation.x = Math.PI / 2;
    cove.position.set(x, ROOM.h, z);
    scene.add(cove);
  };
  const side = (ROOM.w - skylight.w) / 2, end = (ROOM.d - skylight.d) / 2;
  for (const sign of [-1, 1]) {
    ceilingBorder(side, ROOM.d, sign * (skylight.w + side) / 2, 0);
    ceilingBorder(skylight.w, end, 0, sign * (skylight.d + end) / 2);
  }
  // Gilded cornice along the top of the walls.
  const gilt = new THREE.MeshStandardMaterial({ color: '#b48c3c', metalness: 0.7, roughness: 0.35 });
  for (const [w, x, z, ry] of [[ROOM.w, 0, -ROOM.d / 2 + 0.2, 0], [ROOM.w, 0, ROOM.d / 2 - 0.2, 0], [ROOM.d, -ROOM.w / 2 + 0.2, 0, Math.PI / 2], [ROOM.d, ROOM.w / 2 - 0.2, 0, Math.PI / 2]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, 0.4), gilt); m.position.set(x, ROOM.h - 1.2, z); m.rotation.y = ry; scene.add(m);
  }

  // A painting at its real size, in a gilded frame, facing along +z before rotation.
  const hang = (url: string, w: number, h: number, frame: number) => {
    const g = new THREE.Group();
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex(url), roughness: 0.75 }));
    pic.position.z = 0.02; g.add(pic);
    const bar = (bw: number, bh: number, x: number, y: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, frame * 0.6), gilt); b.position.set(x, y, 0.02); g.add(b); };
    bar(w + frame * 2, frame, 0, h / 2 + frame / 2); bar(w + frame * 2, frame, 0, -h / 2 - frame / 2);
    bar(frame, h, -w / 2 - frame / 2, 0); bar(frame, h, w / 2 + frame / 2, 0);
    scene.add(g); return g;
  };
  const cana = hang(MASTERPIECES.cana.image, CANA.w, CANA.h, 0.42); cana.userData.stop = 'cana'; scene.userData.cana = cana;
  cana.position.set(0, CANA.bottom + CANA.h / 2, CANA.z);

  // The Mona Lisa: on a free-standing wall in the middle of the room, behind glass, facing the Cana.
  const partition = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.4, 0.5), new THREE.MeshStandardMaterial({ color: '#1a2948', roughness: 0.9 }));
  partition.position.set(0, 2.2, MONA.z + 0.27); scene.add(partition);
  const mona = hang(MASTERPIECES['mona-lisa'].image, MONA.w, MONA.h, 0.07);
  mona.position.set(0, MONA.cy, MONA.z); mona.rotation.y = Math.PI; mona.userData.stop = 'mona';
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.45, 0.42), new THREE.MeshPhysicalMaterial({ color: '#cfe3ff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, depthWrite: false }));
  glass.position.set(0, MONA.cy, MONA.z - 0.22); scene.add(glass);
  // A curved rail keeps visitors at a distance.
  const brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.8, roughness: 0.3 });
  const rail = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.03, 8, 48, Math.PI), brass);
  rail.rotation.x = Math.PI / 2; rail.position.set(0, 0.95, MONA.z - 0.3); rail.rotation.z = Math.PI; scene.add(rail);
  for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.95, 10), brass); p.position.set(Math.cos(a) * 2.4, 0.47, MONA.z - 0.3 + Math.sin(a) * 2.4); scene.add(p); }

  // The other Venetian paintings of the room along the side walls, at their real sizes.
  ROOM_711_WORKS.forEach((w, i) => {
    const left = i % 2 === 0; const slot = Math.floor(i / 2);
    const g = hang(`/artwork/collection/${w.ark}.jpg`, w.w, w.h, Math.max(0.06, Math.min(0.2, w.w * 0.05)));
    g.position.set(left ? -ROOM.w / 2 + 0.06 : ROOM.w / 2 - 0.06, Math.max(2.2, 1.3 + w.h / 2), -9 + slot * 9);
    g.rotation.y = left ? Math.PI / 2 : -Math.PI / 2;
  });

  // The visitor's route on the floor: from the entrance, round the Mona Lisa's wall to her, then across the room
  // to the Cana. Only the segment leading to the next stop is drawn, so the line shows where to go next.
  const waypoints = ROUTE;
  const curve = new THREE.CatmullRomCurve3(waypoints.map(([x, z]) => new THREE.Vector3(x, 0.03, z)));
  curve.arcLengthDivisions = ROUTE_SEGS;
  const route = new THREE.Mesh(new THREE.TubeGeometry(curve, ROUTE_SEGS, 0.07, 6, false), new THREE.MeshBasicMaterial({ color: '#f3d27a', transparent: true, opacity: 0.88 }));
  route.geometry.setDrawRange(0, 0); scene.add(route);
  // The fourth waypoint is the stop in front of the portrait.
  const lengths = curve.getLengths();
  const monaAt = lengths[ROUTE_SEGS * 4 / (waypoints.length - 1)] / lengths[ROUTE_SEGS];
  // A gold ring on the floor at each stop. Rings, the route and the two masterpieces can be clicked.
  const ringMat = new THREE.MeshBasicMaterial({ color: '#f3d27a', transparent: true, opacity: 0.9, side: THREE.DoubleSide });
  const rings = (['mona', 'cana'] as const).map(id => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 48), ringMat); r.rotation.x = -Math.PI / 2;
    r.position.set(STOP_AT[id].floor[0], 0.035, STOP_AT[id].floor[1]); r.userData.stop = id; scene.add(r); return r;
  });
  scene.userData.route = route; scene.userData.curve = curve; scene.userData.monaAt = monaAt;
  scene.userData.pickables = [route, ...rings, mona, cana];

  // Light: a cool skylight wash, warm picture lights on the two masterpieces.
  const skylightWash = new THREE.HemisphereLight('#b1ceff', '#71422c', SKY_FILL);
  const ambient = new THREE.AmbientLight('#566b9e', AMBIENT);
  scene.add(skylightWash, ambient);
  const spot = (x: number, y: number, z: number, tx: number, ty: number, tz: number, i: number, angle: number) => {
    const s = new THREE.SpotLight('#ffe2b8', i, 40, angle, 0.55, 1.2); s.position.set(x, y, z); s.target.position.set(tx, ty, tz); scene.add(s, s.target); return s;
  };
  const canaLights = [spot(-4, 11, -12, -2, 4.6, CANA.z, 160, 0.42), spot(4, 11, -12, 2, 4.6, CANA.z, 160, 0.42)];
  const monaLight = spot(0, 5, MONA.z - 4.5, 0, MONA.cy, MONA.z, 18, 0.16);
  const wash = [spot(-6, 11, 6, -ROOM.w / 2, 3, -2, 120, 1.0), spot(6, 11, 6, ROOM.w / 2, 3, -2, 145, 1.0), spot(0, 12, 10, 0, 2, -12, 90, 1.1)];
  wash[0].color.set('#8fbaff');
  scene.userData.lights = { cana: canaLights, mona: monaLight, skylightWash, ambient, wash: wash.map(l => ({ l, base: l.intensity })), ceiling: ceiling.material, baked };

  // After closing: red security beams across the front of both masterpieces, hidden by day.
  // Each beam runs from an emitter post (a) to a receiver (b) and is drawn in from the emitter.
  const lasers = new THREE.Group(); lasers.visible = false; scene.add(lasers);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ff2a3c', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff1a2e', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const postMat = new THREE.MeshStandardMaterial({ color: '#141a26', roughness: 0.6, metalness: 0.4 });
  const up = new THREE.Vector3(0, 1, 0);
  const beam = (a: [number, number, number], b: [number, number, number]) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), dir = B.clone().sub(A), len = dir.length(); dir.normalize();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 6), beamMat), new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 8), glowMat));
    g.quaternion.setFromUnitVectors(up, dir); g.userData = { A, dir, len }; lasers.add(g);
    for (const end of [A, B]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.5, 0.09), postMat); post.position.set(end.x, 0.75, end.z); lasers.add(post); }
  };
  const monaFront = MONA.z - 1.6, canaFront = CANA.z + 1.3;
  beam([-2.3, 1.05, monaFront], [2.3, 1.05, monaFront]); beam([-2.3, 1.2, monaFront + 0.5], [2.3, 1.2, monaFront + 0.5]);
  beam([-2.3, 0.85, monaFront - 0.3], [2.3, 1.2, monaFront - 0.3]); beam([-2.3, 1.2, monaFront - 0.3], [2.3, 0.85, monaFront - 0.3]);
  beam([-5.6, 0.4, canaFront], [5.6, 0.4, canaFront]); beam([-5.6, 0.95, canaFront + 0.6], [5.6, 0.95, canaFront + 0.6]);
  beam([-5.6, 0.25, canaFront + 0.3], [5.6, 1.35, canaFront + 0.3]); beam([-5.6, 1.35, canaFront + 0.3], [5.6, 0.25, canaFront + 0.3]);
  scene.userData.lasers = { group: lasers, beamMat, glowMat };
  return scene;
}


export interface Look { yaw: number; pitch: number; dragging: boolean }
const PIN_AT: Record<StopId, [number, number, number]> = { entrance: [11.5, 0.6, 15], mona: [0.35, 0.6, 2.2], cana: [0, 0.6, -9.5] };

/** Mounts the scene into host and animates it from the scroll position of section. Returns a cleanup. */
export function mountRoom(host: HTMLElement, section: HTMLElement, look: Look, api: RoomApi, onProgress: (s: number) => void, onFail: () => void): () => void {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
  catch { onFail(); return () => {}; }
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');
  let dirty = true;
  const scene = buildScene(renderer, () => { dirty = true; });
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120);
  const resize = () => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); dirty = true; };
  resize(); const ro = new ResizeObserver(resize); ro.observe(host);
  const readProgress = () => {
    const r = section.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - host.clientHeight), 0, 1);
  };
  let p = readProgress(), raf = 0, on = false, last = performance.now(), shown = -1, grow = reduced ? 1 : 0;
  let lookYaw = 0, lookPitch = 0;
  const route = scene.userData.route as THREE.Mesh, monaAt = scene.userData.monaAt as number;
  const curve = scene.userData.curve as THREE.CatmullRomCurve3;
  const pathPoint = new THREE.Vector3();
  const lights = scene.userData.lights as { cana: THREE.SpotLight[]; mona: THREE.SpotLight; skylightWash: THREE.HemisphereLight; ambient: THREE.AmbientLight; wash: { l: THREE.SpotLight; base: number }[]; ceiling: THREE.MeshBasicMaterial; baked: { m: THREE.MeshStandardMaterial; base: number }[] };
  const lasers = scene.userData.lasers as { group: THREE.Group; beamMat: THREE.MeshBasicMaterial; glowMat: THREE.MeshBasicMaterial };
  // Night shift: the guard's torch rides with the camera; night eases from 0 (open) to 1 (after closing).
  const torch = new THREE.SpotLight('#fff1d8', 0, 40, 0.3, 0.85, 1.1);
  torch.position.set(0.2, -0.25, 0); torch.target.position.set(0.12, -0.55, -8);
  camera.add(torch, torch.target); scene.add(camera);
  let nightTarget = 0, night = 0;
  const dayCeiling = new THREE.Color('#ffffff'), nightCeiling = new THREE.Color('#141c30');
  api.setNight = on => { nightTarget = on ? 1 : 0; if (reduced) night = nightTarget; dirty = true; };
  // Pins: HTML buttons pinned above each stop, hidden for the stop you are at and for stops behind you.
  const v = new THREE.Vector3();
  const placePins = (at: number) => {
    const here = stopAt(at), w = host.clientWidth, h = host.clientHeight;
    for (const pin of api.pins) {
      if (!pin.el) continue;
      v.set(...PIN_AT[pin.stop]).project(camera);
      const show = pin.stop !== here && v.z > -1 && v.z < 1 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.7;
      const px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h;
      pin.el.dataset.on = show ? '1' : '0';
      if (show) pin.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    }
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  api.frameRect = () => {
    const g = scene.userData.cana as THREE.Object3D | undefined; if (!g || !on) return null;
    const r = renderer.domElement.getBoundingClientRect(); if (!r.width) return null;
    g.updateMatrixWorld(); camera.updateMatrixWorld();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const c = new THREE.Vector3(cx * CANA.w / 2, cy * CANA.h / 2, 0.02).applyMatrix4(g.matrixWorld).project(camera);
      if (c.z > 1) return null;
      const x = r.left + (c.x + 1) / 2 * r.width, y = r.top + (1 - c.y) / 2 * r.height;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
  };
  api.pick = (x, y) => {
    const r = renderer.domElement.getBoundingClientRect(); if (!r.width) return null;
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(scene.userData.pickables as THREE.Object3D[], true)[0]; if (!hit) return null;
    let o: THREE.Object3D | null = hit.object; while (o && !o.userData.stop && o !== route) o = o.parent;
    if (o === route) return p < 0.3 ? 'mona' : p < 0.8 ? 'cana' : null; // the line takes you to the next stop
    return (o?.userData.stop as StopId | undefined) ?? null;
  };
  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    const target = readProgress();
    const before = p;
    p = reduced ? target : damp(p, target, 14, dt);
    if (Math.abs(p - target) < 1e-4) p = target;
    const previousYaw = lookYaw, previousPitch = lookPitch;
    lookYaw = look.dragging ? look.yaw : reduced ? 0 : damp(lookYaw, 0, 6, dt);
    lookPitch = look.dragging ? look.pitch : reduced ? 0 : damp(lookPitch, 0, 6, dt);
    if (Math.abs(lookYaw) < 1e-4) lookYaw = 0;
    if (Math.abs(lookPitch) < 1e-4) lookPitch = 0;
    if (!look.dragging) { look.yaw = lookYaw; look.pitch = lookPitch; }
    const c = shotAt(p);
    const approach = step(0, STOP_AT.mona.s, p);
    const walkingToMona = p < STOP_AT.mona.s;
    // Follow the floor route around the partition before rotating to face the portrait.
    if (walkingToMona) curve.getPointAt(approach * monaAt, pathPoint);
    const heading = walkingToMona ? THREE.MathUtils.lerp(SHOTS[0].yaw, SHOTS[1].yaw, step(0.26, 0.94, approach)) : c.yaw;
    const yaw = heading + lookYaw, pitch = c.pitch + lookPitch;
    // On a portrait screen the Cana (10 m wide) would be cropped at its stop: step back and widen the view
    // until the whole painting fits the width, with Inspect below it.
    const portrait = clamp((1 - camera.aspect) / 0.5, 0, 1) * step(0.6, 0.8, p);
    camera.position.set(walkingToMona ? pathPoint.x : c.pos[0], c.pos[1] + 0.5 * portrait, (walkingToMona ? pathPoint.z : c.pos[2]) + 6.5 * portrait);
    const { x, y, z } = camera.position;
    camera.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch));
    const fov = c.fov + 16 * portrait;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // The route: on arrival the segment to the Mona Lisa draws itself; turning to look across the room
    // extends it to the Cana. It never runs past the next stop.
    if (grow < 1) { grow = Math.min(1, grow + dt / 1.6); dirty = true; }
    const drawn = monaAt * smooth(grow) + (1 - monaAt) * step(0.34, 0.52, p);
    const want = Math.floor(drawn * ROUTE_SEGS) * 36;
    if (route.geometry.drawRange.count !== want) { route.geometry.setDrawRange(0, want); dirty = true; }
    // Light follows attention: the Mona Lisa's lamp near her, the Cana's lamps brighten as you turn to it.
    // Closing time switches the room off in rows (side lamps, then the skylight, then the picture
    // lights, which stay faintly on); the torch comes up, then the beams draw in from their posts.
    if (night !== nightTarget) { night = reduced ? nightTarget : clamp(night + Math.sign(nightTarget - night) * dt / 2.2, 0, 1); dirty = true; }
    const off = (a: number) => step(a, a + 0.22, night);
    lights.wash.forEach((w, i) => { w.l.intensity = w.base * (1 - off(i * 0.1)); });
    lights.ambient.intensity = AMBIENT * (1 - 0.8 * off(0.25));
    for (const b of lights.baked) b.m.lightMapIntensity = b.base * (1 - 0.9 * off(0.2));
    lights.ceiling.color.copy(dayCeiling).lerp(nightCeiling, off(0.25));
    const pictureLight = 1 - 0.86 * off(0.42);
    lights.mona.intensity = (14 + 10 * (1 - Math.min(1, Math.abs(p - 0.3) / 0.2))) * pictureLight;
    const facingCana = step(0.36, 0.8, p);
    lights.skylightWash.intensity = (SKY_FILL - 0.15 * facingCana) * (1 - 0.82 * off(0.25));
    for (const l of lights.cana) l.intensity = (115 + 80 * facingCana) * pictureLight;
    torch.intensity = 15 * off(0.5); // soft: it should find the painting, not bleach it
    const draw = step(0.62, 0.98, night);
    lasers.group.visible = draw > 0;
    if (draw > 0) {
      for (const g of lasers.group.children) {
        const u = g.userData as { A?: THREE.Vector3; dir?: THREE.Vector3; len?: number };
        if (!u.A || !u.dir || !u.len) continue;
        const l = u.len * draw; g.scale.set(1, l, 1); g.position.copy(u.A).addScaledVector(u.dir, l / 2);
      }
      const pulse = reduced ? 1 : 0.82 + 0.18 * Math.sin(now / 160);
      lasers.beamMat.opacity = 0.9 * pulse; lasers.glowMat.opacity = 0.16 * pulse;
      if (!reduced && nightTarget === 1) dirty = true; // the beams pulse while the room is on screen
    }
    if (dirty || before !== p || previousYaw !== lookYaw || previousPitch !== lookPitch) { renderer.render(scene, camera); placePins(p); dirty = false; }
    const q = Math.round(p * 400) / 400; if (q !== shown) { shown = q; onProgress(q); }
    if (on) raf = requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) { last = performance.now(); dirty = true; raf = requestAnimationFrame(tick); } }, { rootMargin: '200px' });
  io.observe(section);
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); onFail(); });
  return () => {
    io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); api.pick = null; api.frameRect = null; api.setNight = null;
    scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.MeshStandardMaterial | undefined; mat?.map?.dispose(); mat?.dispose?.(); });
    renderer.dispose(); renderer.domElement.remove();
  };
}
