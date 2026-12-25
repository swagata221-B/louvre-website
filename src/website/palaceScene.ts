import * as THREE from 'three';

// The palace in 3D for the museum map: an architectural model of the Louvre's three wings, seen from above
// the Seine. Choosing a wing lights it and the camera moves in; the other wings step back. The model is a
// simplified massing study (stone fronts with rows of windows, slate mansard roofs, corner pavilions, the
// glass pyramid), built in the plan's own units so the map's stops land on it. Loaded on demand by
// MuseumMap.tsx; the flat schematic plan stays underneath as the fallback and for screen readers.

import type { PalaceApi, PalaceWing } from './palaceTypes';
export type { PalaceApi, PalaceWing };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const damp = (c: number, t: number, l: number, dt: number) => c + (t - c) * (1 - Math.exp(-l * dt));
const W = (x: number) => x - 50, Z = (y: number) => y - 32;

function facadeTexture(aniso: number) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#e3d8c3'; g.fillRect(0, 0, 512, 128);
  // Stone courses, a cornice and a plinth.
  g.fillStyle = 'rgba(120,100,70,.10)'; for (let y = 8; y < 128; y += 9) g.fillRect(0, y, 512, 1);
  g.fillStyle = '#cbbd9f'; g.fillRect(0, 0, 512, 7); g.fillRect(0, 118, 512, 10);
  // Two storeys of tall windows between pilasters.
  for (let x = 0; x < 512; x += 32) {
    g.fillStyle = 'rgba(150,128,92,.35)'; g.fillRect(x, 7, 3, 111);
    for (const [y, h] of [[18, 40], [70, 38]] as const) {
      g.fillStyle = '#3c4656'; g.fillRect(x + 10, y, 13, h);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + 16, y, 1, h); g.fillRect(x + 10, y + h * 0.45, 13, 1);
      g.fillStyle = '#d7cab0'; g.fillRect(x + 8, y - 3, 17, 3);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
/** The same fronts at night: only the windows, lit from inside. */
function windowGlow(aniso: number) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128);
  for (let x = 0, i = 0; x < 512; x += 32, i++) for (const [y, h] of [[18, 40], [70, 38]] as const) {
    const lit = (i * 7 + y) % 5 !== 0; if (!lit) continue;
    g.fillStyle = y < 50 ? '#ffd58a' : '#ffc46a'; g.fillRect(x + 10, y, 13, h);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
function slateTexture(aniso: number) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!;
  g.fillStyle = '#4b5663'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 256, 1);
  // Dormers along the roof.
  for (let x = 6; x < 256; x += 16) { g.fillStyle = '#d9ccb1'; g.fillRect(x, 30, 7, 14); g.fillStyle = '#323a46'; g.fillRect(x + 2, 33, 3, 9); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}

/** A truncated pyramid: the mansard roof on top of a block, its slopes facing out. */
function mansard(w: number, d: number, h: number, inset: number) {
  const a = w / 2, b = d / 2, ai = Math.max(0.05, a - inset), bi = Math.max(0.05, b - inset);
  const v = [-a, 0, -b, a, 0, -b, a, 0, b, -a, 0, b, -ai, h, -bi, ai, h, -bi, ai, h, bi, -ai, h, bi];
  const faces = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]];
  const pos: number[] = [], uv: number[] = [];
  for (const [i, j, k, l] of faces) {
    const len = Math.hypot(v[j * 3] - v[i * 3], v[j * 3 + 2] - v[i * 3 + 2]) || 1;
    const p = (n: number) => [v[n * 3], v[n * 3 + 1], v[n * 3 + 2]];
    pos.push(...p(i), ...p(j), ...p(k), ...p(i), ...p(k), ...p(l));
    uv.push(0, 0, len / 6, 0, len / 6, 1, 0, 0, len / 6, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

export function mountPalace(host: HTMLElement, onPickWing: (w: PalaceWing) => void, onFail: () => void): PalaceApi | null {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { onFail(); return null; }
  const small = matchMedia('(max-width: 760px)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !small; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'bf-lm-3d'; renderer.domElement.setAttribute('aria-hidden', 'true');
  host.prepend(renderer.domElement);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#0b1424', 150, 280);
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 600);

  // Ground: paved courts, the Tuileries garden to the west, the Seine to the south.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ color: '#cfc7b6', roughness: 0.95 }));
  (ground.material as THREE.MeshStandardMaterial).userData.base = new THREE.Color('#cfc7b6');
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
  const garden = new THREE.Mesh(new THREE.PlaneGeometry(70, 54), new THREE.MeshStandardMaterial({ color: '#7f8f62', roughness: 1 }));
  garden.rotation.x = -Math.PI / 2; garden.position.set(W(-36), 0, Z(31)); garden.receiveShadow = true; scene.add(garden);
  const seine = new THREE.Mesh(new THREE.PlaneGeometry(700, 22), new THREE.MeshStandardMaterial({ color: '#4f6c86', roughness: 0.35, metalness: 0.1 }));
  seine.rotation.x = -Math.PI / 2; seine.position.set(0, 0.01, Z(71)); scene.add(seine);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(700, 0.6, 1.2), new THREE.MeshStandardMaterial({ color: '#bdb29c', roughness: 0.9 }));
  quay.position.set(0, 0.3, Z(60)); scene.add(quay);

  const facade = facadeTexture(aniso), slate = slateTexture(aniso), glowTex = windowGlow(aniso);
  const walls: THREE.MeshStandardMaterial[] = [];
  const wingParts: Record<PalaceWing, THREE.MeshStandardMaterial[]> = { Richelieu: [], Denon: [], Sully: [] };
  const pickables: THREE.Mesh[] = [];
  const block = (wing: PalaceWing, x0: number, y0: number, x1: number, y1: number, h = 3.4, roof = 1.8) => {
    const w = Math.abs(x1 - x0), d = Math.abs(y1 - y0), cx = W((x0 + x1) / 2), cz = Z((y0 + y1) / 2);
    const tex = facade.clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 14)), 1);
    const gt = glowTex.clone(); gt.needsUpdate = true; gt.repeat.copy(tex.repeat);
    const wall = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: '#ffffff', emissiveMap: gt, emissiveIntensity: 0 });
    wall.userData.base = new THREE.Color('#ffffff'); walls.push(wall);
    const cap = new THREE.MeshStandardMaterial({ color: '#d6cbb5', roughness: 0.9, emissive: '#000000' }); cap.userData.base = cap.color.clone();
    // Box faces: +x, -x, +y, -y, +z, -z; the top is under the roof.
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [wall, wall, cap, cap, wall, wall]);
    body.position.set(cx, h / 2, cz); body.castShadow = body.receiveShadow = true; body.userData.wing = wing; scene.add(body); pickables.push(body);
    const rt = slate.clone(); rt.needsUpdate = true; rt.repeat.set(1, 1);
    const rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.6, metalness: 0.15, emissive: '#000000' }); rm.userData.base = rm.color.clone();
    const r = new THREE.Mesh(mansard(w, d, roof, Math.min(w, d) * 0.42), rm);
    r.position.set(cx, h, cz); r.castShadow = true; r.userData.wing = wing; scene.add(r); pickables.push(r);
    wingParts[wing].push(wall, cap, rm);
  };
  const pavilion = (wing: PalaceWing, x: number, y: number, s: number, h: number, dome = false) => {
    block(wing, x - s / 2, y - s / 2, x + s / 2, y + s / 2, h, dome ? 0.6 : 2.6);
    if (dome) {
      const m = new THREE.MeshStandardMaterial({ color: '#46515d', roughness: 0.5, metalness: 0.3, emissive: '#000000' }); m.userData.base = m.color.clone();
      const d = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.12, s * 0.48, 3.2, 4, 1), m);
      d.rotation.y = Math.PI / 4; d.position.set(W(x), h + 0.6 + 1.6, Z(y)); d.castShadow = true; d.userData.wing = wing; scene.add(d); pickables.push(d); wingParts[wing].push(m);
    }
  };
  // Richelieu (north): a long range on the rue de Rivoli with two inner courts, and its pavilion on the Cour Napoléon.
  block('Richelieu', 28, 5, 72, 8); block('Richelieu', 28, 16, 72, 19);
  block('Richelieu', 28, 8, 38, 16); block('Richelieu', 49, 8, 51, 16); block('Richelieu', 62, 8, 72, 16);
  pavilion('Richelieu', 50, 18.5, 6, 5.2, true);
  // Denon (south): the range on the Cour Napoléon, the Grande Galerie along the Seine, and the Pavillon Denon.
  block('Denon', 28, 44, 72, 47.5); block('Denon', 28, 51, 72, 54.5); block('Denon', 28, 47.5, 34, 51); block('Denon', 66, 47.5, 72, 51);
  block('Denon', 1, 54.5, 72, 58.7, 3.0, 1.5);
  pavilion('Denon', 50, 45.5, 6, 5.2, true); pavilion('Denon', 3, 56.6, 5, 4.6);
  // Sully (east): the Cour Carrée, with the Pavillon de l'Horloge on its west side.
  block('Sully', 74, 5, 98, 10); block('Sully', 74, 53, 98, 58); block('Sully', 74, 10, 79, 53); block('Sully', 93, 10, 98, 53);
  pavilion('Sully', 76.5, 31.5, 7, 6.2, true);

  // The pyramid: glass over a steel frame, with its three small sisters.
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe0ef', roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.62, emissive: '#2a3a4a', emissiveIntensity: 0.4 });
  const pyr = (x: number, y: number, side: number) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(side / Math.SQRT2, side * 0.64, 4, 1), glass);
    m.rotation.y = Math.PI / 4; m.position.set(W(x), side * 0.32, Z(y)); m.castShadow = true; scene.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: '#8fa3b6' }));
    e.rotation.copy(m.rotation); e.position.copy(m.position); scene.add(e);
  };
  pyr(50, 31.5, 7.5); pyr(50, 25.5, 2.2); pyr(44, 33.5, 2.2); pyr(56, 33.5, 2.2);
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(20, 14), new THREE.MeshStandardMaterial({ color: '#7d93a6', roughness: 0.12, metalness: 0.3 }));
  basin.rotation.x = -Math.PI / 2; basin.position.set(W(50), 0.02, Z(31.5)); scene.add(basin);

  // Light: a low winter sun from the south-west, a cool sky above.
  const hemi = new THREE.HemisphereLight('#dbe6f7', '#6b5d48', 1.1); scene.add(hemi);
  // At night the pyramid is lit from within, and lamps line the courts.
  const pyrLight = new THREE.PointLight('#ffc978', 0, 40, 1.6); pyrLight.position.set(W(50), 2.2, Z(31.5)); scene.add(pyrLight);
  const sun = new THREE.DirectionalLight('#ffe6c4', 2.4); sun.position.set(-60, 70, 50); sun.castShadow = !small;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 50, bottom: -50, near: 10, far: 220 }); sun.shadow.bias = -0.0004;
  scene.add(sun);

  // Camera: an overview from above the Seine, or a closer view of one wing.
  const VIEWS: Record<'all' | PalaceWing, { look: [number, number, number]; dist: number; yaw: number; pitch: number }> = {
    all: { look: [2, 0, 4], dist: 138, yaw: -0.38, pitch: 0.78 },
    Richelieu: { look: [W(50), 2, Z(12)], dist: 76, yaw: -0.25, pitch: 0.78 },
    Denon: { look: [W(40), 2, Z(51)], dist: 92, yaw: -0.45, pitch: 0.66 },
    Sully: { look: [W(84), 2, Z(31)], dist: 104, yaw: -0.7, pitch: 0.8 },
  };
  let view = VIEWS.all, wing: PalaceWing | undefined, hover: PalaceWing | undefined;
  let night = 0, nightTarget = 0;
  const DAY = { sun: new THREE.Color('#ffe6c4'), sky: new THREE.Color('#dbe6f7'), gnd: new THREE.Color('#6b5d48') };
  const NIGHT = { sun: new THREE.Color('#a9bdf5'), sky: new THREE.Color('#41527c'), gnd: new THREE.Color('#2a2730') };
  const GLASS_DAY = new THREE.Color('#2a3a4a'), GLASS_NIGHT = new THREE.Color('#ffc978');
  const groundMat = ground.material as THREE.MeshStandardMaterial;
  const applyNight = (n: number) => {
    sun.color.lerpColors(DAY.sun, NIGHT.sun, n); sun.intensity = 2.4 + (0.75 - 2.4) * n;
    sun.position.set(-60 + 120 * n, 70 - 20 * n, 50 - 90 * n);
    hemi.color.lerpColors(DAY.sky, NIGHT.sky, n); hemi.groundColor.lerpColors(DAY.gnd, NIGHT.gnd, n); hemi.intensity = 1.1 + (0.9 - 1.1) * n;
    for (const w of walls) w.emissiveIntensity = Math.max(0, n - 0.25) / 0.75 * 1.25;
    glass.emissive.lerpColors(GLASS_DAY, GLASS_NIGHT, n); glass.emissiveIntensity = 0.4 + n * 1.8; glass.opacity = 0.62 + n * 0.25;
    pyrLight.intensity = n * 60;
    groundMat.color.copy(groundMat.userData.base).multiplyScalar(1 - 0.35 * n);
    (scene.fog as THREE.Fog).color.set('#0b1424');
  };
  const cur = { lx: view.look[0], ly: view.look[1], lz: view.look[2], dist: view.dist, yaw: view.yaw, pitch: view.pitch };
  let glow: Record<PalaceWing, number> = { Richelieu: 0, Denon: 0, Sully: 0 };
  const placeCamera = () => {
    const portrait = camera.aspect < 1 ? 1.25 / camera.aspect : 1;
    const d = cur.dist * portrait;
    camera.position.set(cur.lx + Math.sin(cur.yaw) * Math.cos(cur.pitch) * d, cur.ly + Math.sin(cur.pitch) * d, cur.lz + Math.cos(cur.yaw) * Math.cos(cur.pitch) * d);
    camera.lookAt(cur.lx, cur.ly, cur.lz);
  };
  const resize = () => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); dirty = true; };
  let dirty = true; resize(); const ro = new ResizeObserver(resize); ro.observe(host);

  // Pointer: hover lights a wing, a click chooses it.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const wingAt = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return ray.intersectObjects(pickables, false)[0]?.object.userData.wing as PalaceWing | undefined;
  };
  const onMove = (e: PointerEvent) => { const w = wingAt(e); if (w !== hover) { hover = w; renderer.domElement.style.cursor = w ? 'pointer' : ''; dirty = true; } };
  const onClick = (e: PointerEvent) => { const w = wingAt(e); if (w) onPickWing(w); };
  renderer.domElement.addEventListener('pointermove', onMove); renderer.domElement.addEventListener('click', onClick as EventListener);

  const GILT = new THREE.Color('#c9a24a'), GILT_TINT = new THREE.Color('#f2cf7c'), tmp = new THREE.Color();
  let raf = 0, last = performance.now(), disposed = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const k = reduced ? 1 : 1 - Math.exp(-3.2 * dt);
    let moving = false;
    for (const [key, target] of [['lx', view.look[0]], ['ly', view.look[1]], ['lz', view.look[2]], ['dist', view.dist], ['yaw', view.yaw], ['pitch', view.pitch]] as const) {
      const c = cur[key]; const n = reduced ? target : c + (target - c) * k; if (Math.abs(n - c) > 1e-4) { cur[key] = n; moving = true; }
    }
    { const n = reduced ? nightTarget : clamp(night + Math.sign(nightTarget - night) * dt / 3.2, Math.min(night, nightTarget), Math.max(night, nightTarget)); if (n !== night) { night = n; applyNight(n); moving = true; } }
    for (const w of ['Richelieu', 'Denon', 'Sully'] as PalaceWing[]) {
      const want = w === wing ? 1 : w === hover ? 0.45 : wing ? -0.35 : 0;
      const n = reduced ? want : damp(glow[w], want, 6, dt);
      if (Math.abs(n - glow[w]) > 1e-3) { glow = { ...glow, [w]: n }; moving = true; }
    }
    if (!moving && !dirty) return; dirty = false;
    for (const w of ['Richelieu', 'Denon', 'Sully'] as PalaceWing[]) {
      const g = glow[w];
      for (const m of wingParts[w]) {
        if (!m.emissiveMap) m.emissive.copy(GILT).multiplyScalar(Math.max(0, g) * (0.42 - 0.2 * night));
        tmp.copy(m.userData.base as THREE.Color);
        if (g > 0) tmp.lerp(GILT_TINT, g * 0.55 * (1 - 0.55 * night)); else tmp.multiplyScalar(1 + g);
        m.color.copy(tmp);
      }
    }
    placeCamera(); renderer.render(scene, camera); onFrame?.();
  };
  let onFrame: (() => void) | undefined;
  raf = requestAnimationFrame(frame);

  const v3 = new THREE.Vector3();
  const api: PalaceApi & { onFrame?: () => void } = {
    setWing(w) { wing = w; view = w ? VIEWS[w] : VIEWS.all; dirty = true; },
    setNight(on) { nightTarget = on ? 1 : 0; dirty = true; },
    project(x, y) { v3.set(W(x), 3.6, Z(y)).project(camera); return { x: (v3.x + 1) * 50, y: (1 - v3.y) * 50, behind: v3.z > 1 }; },
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect();
      renderer.domElement.removeEventListener('pointermove', onMove); renderer.domElement.removeEventListener('click', onClick as EventListener);
      scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.LineSegments).isLineSegments) { m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of mats) { (mm as THREE.MeshStandardMaterial).map?.dispose(); mm.dispose(); } } });
      facade.dispose(); slate.dispose(); glowTex.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
  Object.defineProperty(api, 'onFrame', { set(fn: () => void) { onFrame = fn; dirty = true; } });
  void disposed; void clamp;
  return api;
}
