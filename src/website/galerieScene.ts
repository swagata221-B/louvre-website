import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GALERIE_WORKS, type GalleryWork } from './galerie';
import { FERRONNIERE, GALERIE_SHOTS, hangY, type AnyWork, type GalerieApi } from './galerieTypes';

// The three.js half of the Grande Galerie, loaded on demand by GrandeGalerie.tsx.
// The architecture comes from public/models/galerie.glb (modelled and lit in Blender, light baked
// with Cycles into the lightmaps under public/images/galerie). Surfaces use tiling PBR materials;
// the paintings are hung here from galerie.ts at their real sizes. Scrolling drives the camera along
// the shot list; a painting can be inspected close up; the view leans gently toward the pointer.

interface Layout { L: number; W: number; HW: number; screens: number[]; door: number; lightmaps: Record<string, number> }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const damp = (c: number, t: number, l: number, dt: number) => c + (t - c) * (1 - Math.exp(-l * dt));

export function shotAt(s: number) {
  let i = 0; while (i < GALERIE_SHOTS.length - 2 && s > GALERIE_SHOTS[i + 1].s) i++;
  const a = GALERIE_SHOTS[i], b = GALERIE_SHOTS[i + 1];
  const t = smooth(clamp((s - a.s) / (b.s - a.s), 0, 1));
  const l = (x: number, y: number) => x + (y - x) * t;
  return { pos: [l(a.pos[0], b.pos[0]), l(a.pos[1], b.pos[1]), l(a.pos[2], b.pos[2])] as [number, number, number], yaw: l(a.yaw, b.yaw), pitch: l(a.pitch, b.pitch), fov: l(a.fov, b.fov) };
}

/** Where each painting hangs: one featured work per bay at its shot, the rest spaced along both walls of its bay. */
export function hangPlan(lay: { W: number; screens: number[]; door: number }) {
  const bay = 30, half = lay.W / 2 - 0.04;
  const out: { work: AnyWork; x: number; z: number; side: -1 | 1; featured?: string }[] = [];
  const featured = GALERIE_SHOTS.filter(s => s.work);
  const rooms = ['710', '712', '716'];
  rooms.forEach((room, b) => {
    const z0 = -bay * b - 2.5, z1 = -bay * (b + 1) + 2.5;
    const taken: { side: number; a: number; c: number }[] = [];
    for (const f of featured.filter(f => f.room === room)) {
      const w = f.work === FERRONNIERE.ark ? FERRONNIERE : GALERIE_WORKS.find(x => x.ark === f.work)!;
      out.push({ work: w, x: f.side! * half, z: f.at!, side: f.side!, featured: f.id });
      taken.push({ side: f.side!, a: f.at! + w.w / 2 + 1.6, c: f.at! - w.w / 2 - 1.6 });
    }
    if (b === rooms.length - 1) taken.push({ side: -1, a: lay.door + 3, c: lay.door - 3 });
    const rest = GALERIE_WORKS.filter(w => w.room === room && !featured.some(f => f.work === w.ark));
    for (const side of [1, -1] as const) {
      const mine = rest.filter((_, i) => (i % 2 === 0) === (side === 1));
      // Free stretches of this wall, then works spread evenly with equal gaps.
      const blocks = taken.filter(t => t.side === side).sort((p, q) => q.a - p.a);
      const spans: [number, number][] = []; let top = z0;
      for (const t of blocks) { if (top - t.a > 1) spans.push([top, t.a]); top = Math.min(top, t.c); }
      if (top - z1 > 1) spans.push([top, z1]);
      const total = spans.reduce((s, [a, c]) => s + (a - c), 0);
      const need = mine.reduce((s, w) => s + w.w, 0);
      const gap = Math.max(0.8, (total - need) / (mine.length + spans.length));
      let si = 0, cursor = spans[0]?.[0] ?? z0;
      for (const w of mine) {
        while (si < spans.length && cursor - gap - w.w < spans[si][1]) { si++; cursor = spans[si]?.[0] ?? z1; }
        if (si >= spans.length) break;
        const zc = cursor - gap - w.w / 2; out.push({ work: w, x: side * half, z: zc, side }); cursor = zc - w.w / 2;
      }
    }
  });
  return out;
}

export function mountGalerie(host: HTMLElement, section: HTMLElement, look: { yaw: number; pitch: number; dragging: boolean; px: number; py: number }, api: GalerieApi, onFail: () => void) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch { onFail(); return () => {}; }
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfd6dd');
  scene.fog = new THREE.Fog('#ddd6ca', 45, 160);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 200);
  // Every texture goes through one manager, so the reflection probe is captured only once the lightmaps
  // and surfaces have loaded (a probe taken earlier would reflect a dark gallery).
  const manager = new THREE.LoadingManager();
  let modelReady = false, texturesReady = false, probed = false;
  manager.onLoad = () => { texturesReady = true; captureProbe(); };
  const loader = new THREE.TextureLoader(manager);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let dirty = true, disposed = false;
  const tex = (url: string, srgb: boolean, repeat = 1) => {
    const t = loader.load(url, () => { dirty = true; }); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = aniso; return t;
  };
  const pbr = (name: string, tile: number, srgb = true) => ({ map: tex(`/images/galerie/tex/${name}-albedo.webp`, srgb, 1 / tile), normalMap: tex(`/images/galerie/tex/${name}-normal.webp`, false, 1 / tile), roughnessMap: tex(`/images/galerie/tex/${name}-rough.webp`, false, 1 / tile) });

  const group = new THREE.Group(); scene.add(group);
  const paintings: THREE.Mesh[] = [];
  const pictureMats: THREE.MeshBasicMaterial[] = [];
  const featuredMats = new Map<string, THREE.MeshBasicMaterial>();
  const giltProps = pbr('gilt', 0.8);
  const gilt = new THREE.MeshStandardMaterial({ ...giltProps, color: '#d6bb86', metalness: 1, roughness: 0.62, envMapIntensity: 0.85 });

  fetch('/images/galerie/galerie.json').then(r => r.json()).then((lay: Layout) => {
    if (disposed) return;
    const lm = (fam: string) => { const t = loader.load(`/images/galerie/lm-${fam}.webp`, () => { dirty = true; }); t.colorSpace = THREE.SRGBColorSpace; t.channel = 1; t.flipY = false; return t; };
    // Baked light carries the gallery; lightMapIntensity restores each family's true level (see export_gg.py).
    const K = 0.62;
    const fam = (f: string, k = 1) => ({ lightMap: lm(f), lightMapIntensity: lay.lightmaps[f] * K * k });
    // Materials by name and lightmap family, both read from the Blender material name ("Floor_floor", "Dado_stone").
    const make: Record<string, (f: string) => THREE.Material> = {
      Floor: f => new THREE.MeshStandardMaterial({ ...pbr('parquet', 0.88), ...fam(f), color: '#b49c86', roughness: 0.9, envMapIntensity: 0.6, normalScale: new THREE.Vector2(0.6, 0.6) }),
      Wall: f => new THREE.MeshStandardMaterial({ ...pbr('plaster', 2.2), ...fam(f), color: '#f3efe9', roughness: 1, envMapIntensity: 0.15 }),
      Dado: f => new THREE.MeshStandardMaterial({ ...pbr('marble', 1.4), ...fam(f), color: '#6b5d52', roughness: 0.8, envMapIntensity: 0.6 }),
      Vault: f => new THREE.MeshStandardMaterial({ ...pbr('plaster', 2.6), ...fam(f), color: '#f4efe6', roughness: 1, envMapIntensity: 0.12 }),
      // The columns take their light from the gallery's own reflection probe (smooth, like daylight on marble) rather than the lightmap.
      Marble: () => new THREE.MeshStandardMaterial({ ...pbr('marble', 1.1), color: '#ece8e1', roughness: 0.62, envMapIntensity: 1.35 }),
      Bench: f => new THREE.MeshStandardMaterial({ ...fam(f, 0.6), color: '#5a1a1e', roughness: 0.9, envMapIntensity: 0.15 }),
      Gilt: () => gilt,
      Glass: () => new THREE.MeshBasicMaterial({ color: '#f5f8fc' }),
      Doorway: () => new THREE.MeshBasicMaterial({ color: '#f1cf98' }),
    };
    const mats: Record<string, THREE.Material> = {};
    const endWall = new THREE.MeshStandardMaterial({ ...pbr('plaster', 2.2), color: '#eee5d7', roughness: 1, envMapIntensity: 1.9, side: THREE.DoubleSide });
    const matFor = (blenderName: string) => {
      const [base, famName = 'walls'] = blenderName.split('.')[0].split('_');
      const key = `${base}_${famName}`;
      return (mats[key] ??= (make[base] ?? make.Wall)(lay.lightmaps[famName] ? famName : 'walls'));
    };
    const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
    gl.load('/models/galerie.glb', g => {
      if (disposed) return;
      g.scene.traverse(o => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        m.material = matFor((Array.isArray(m.material) ? m.material[0] : m.material).name);
        // The end walls take their light from the reflection probe (their share of the vault's lightmap is too bright).
        if (m.name.startsWith('end_')) m.material = endWall;
      });
      group.add(g.scene);
      hangAll(lay);
      // Test hook, like the game's window.__louvre: lets browser tests read the scene.
      (window as unknown as { __galerie?: unknown }).__galerie = { scene, renderer, camera, mats, redraw: () => { dirty = true; } };
      modelReady = true; captureProbe();
      dirty = true;
    }, undefined, () => onFail());
    // A neutral HDRI fills reflections until the probe is ready.
    new EXRLoader().load('/hdri/lobby.exr', t => { if (disposed) return; t.mapping = THREE.EquirectangularReflectionMapping; if (!scene.environment) scene.environment = t; dirty = true; });
  }).catch(() => onFail());

  // Reflections of the gallery itself: one environment probe from the middle bay.
  function captureProbe() {
    if (probed || !modelReady || !texturesReady || disposed) return;
    probed = true;
    requestAnimationFrame(() => {
      if (disposed) return;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const probe = new THREE.CubeCamera(0.1, 120, new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }));
      probe.position.set(0, 2.2, -45); scene.add(probe); probe.update(renderer, scene); scene.remove(probe);
      scene.environment = pmrem.fromCubemap(probe.renderTarget.texture).texture; probe.renderTarget.dispose(); pmrem.dispose();
      dirty = true;
    });
  }

  // The doorway to Room 711 (a simplified transition): a portal standing out from the wall, its reveal
  // leading the eye to the lit Salle des États (a cinematic reconstruction image) set into the wall.
  function doorway(lay: Layout) {
    const g = new THREE.Group(); const w = 3.6, h = 5.2, depth = 0.9;
    const view = tex('/images/cinematic/23_salle_des_etats-960.webp', true); view.wrapS = view.wrapT = THREE.ClampToEdgeWrapping; view.repeat.set(1, 1);
    const room = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: view, color: '#fff3e0', fog: false }));
    room.position.set(0, h / 2, 0.08); g.add(room);
    const reveal = new THREE.MeshStandardMaterial({ ...pbr('marble', 1.2), color: '#d9d2c6', roughness: 0.7, envMapIntensity: 0.9 });
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.5, h + 0.4, depth), reveal); side.position.set(sx * (w / 2 + 0.25), (h + 0.4) / 2, depth / 2); g.add(side);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.7, depth), reveal); lintel.position.set(0, h + 0.75, depth / 2); g.add(lintel);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.18, depth + 0.2), gilt); cornice.position.set(0, h + 1.19, depth / 2); g.add(cornice);
    g.position.set(-lay.W / 2 + 0.01, 0, lay.door); g.rotation.y = Math.PI / 2;
    group.add(g);
  }

  // At the far end the gallery continues beyond these three bays: a closed pair of doors.
  function farDoors(lay: Layout) {
    const g = new THREE.Group(); const w = 3.4, h = 5.4;
    const wood = new THREE.MeshStandardMaterial({ color: '#3a2618', roughness: 0.55, envMapIntensity: 0.7 });
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.04, h, 0.12), wood); leaf.position.set(sx * w / 4, h / 2, 0.06); g.add(leaf);
      for (const y of [1.4, 3.7]) { const panel = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.5, y < 2 ? 1.6 : 2.4, 0.04), gilt); panel.position.set(sx * w / 4, y, 0.14); panel.scale.set(1, 1, 1); g.add(panel); }
    }
    const frame = (bw: number, bh: number, x: number, y: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.3), gilt); b.position.set(x, y, 0.15); g.add(b); };
    frame(w + 0.6, 0.3, 0, h + 0.15); frame(0.3, h, -w / 2 - 0.15, h / 2); frame(0.3, h, w / 2 + 0.15, h / 2);
    g.position.set(0, 0, -lay.L + 3.02);
    group.add(g);
  }

  function hangAll(lay: Layout) {
    doorway(lay); farDoors(lay);
    for (const p of hangPlan(lay)) {
      const w = p.work; const g = new THREE.Group();
      const url = 'image' in w ? w.image : `/artwork/collection/${w.ark}.jpg`;
      const map = tex(url, true); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; map.repeat.set(1, 1);
      const mat = new THREE.MeshBasicMaterial({ map, color: '#e6e1d8' }); pictureMats.push(mat);
      if (p.featured) featuredMats.set(p.featured, mat);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), mat); pic.position.z = 0.05; pic.userData.work = w; pic.userData.feature = p.featured; g.add(pic); paintings.push(pic);
      const f = Math.max(0.07, Math.min(0.22, Math.max(w.w, w.h) * 0.045)), d = 0.09;
      const bar = (bw: number, bh: number, x: number, y: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d), gilt); b.position.set(x, y, d / 2); g.add(b); };
      bar(w.w + f * 2, f, 0, w.h / 2 + f / 2); bar(w.w + f * 2, f, 0, -w.h / 2 - f / 2); bar(f, w.h, -w.w / 2 - f / 2, 0); bar(f, w.h, w.w / 2 + f / 2, 0);
      g.position.set(p.x, hangY(w), p.z);
      g.rotation.y = p.side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(g);
    }
    dirty = true;
  }

  // Inspection: fly to a painting and hold, until closed.
  let inspect: { pos: THREE.Vector3; look: THREE.Vector3; fov: number } | null = null; let blend = 0;
  api.inspect = (mesh: unknown) => {
    const m = (mesh ?? null) as THREE.Mesh | null;
    if (!m) { inspect = null; dirty = true; return; }
    const w = m.userData.work as AnyWork; const c = new THREE.Vector3(); m.getWorldPosition(c);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion()));
    const fov = 40, dist = Math.max(w.h * 1.25, w.w * 1.25 / camera.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    inspect = { pos: c.clone().addScaledVector(n, Math.max(0.9, dist)), look: c, fov }; dirty = true;
  };
  api.pick = (x: number, y: number) => {
    const r = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObjects(paintings, false)[0];
    return hit ? { mesh: hit.object, work: hit.object.userData.work as AnyWork } : null;
  };
  api.findWork = (ark: string) => paintings.find(p => (p.userData.work as AnyWork).ark === ark) ?? null;

  const resize = () => { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); dirty = true; };
  resize(); const ro = new ResizeObserver(resize); ro.observe(host);
  // On screen or not, measured every frame: an observer's first report can arrive after a jump (the doorway)
  // and leave the gallery thinking it is still off screen.
  let visible = false;
  let p = 0, last = performance.now(), raf = 0, lx = 0, ly = 0, lookYaw = 0, lookPitch = 0, announced = false;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (disposed) return;
    const r = section.getBoundingClientRect();
    const onScreen = r.bottom > 0 && r.top < innerHeight;
    if (onScreen !== visible) { visible = onScreen; dirty = true; }
    if (!visible) return;
    const target = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1);
    const np = reduced ? target : damp(p, target, 5, dt);
    if (Math.abs(np - p) > 1e-5) { p = np; dirty = true; }
    // The view leans gently toward the pointer (a few degrees), or follows a drag.
    const tyaw = look.dragging ? look.yaw : reduced ? 0 : -look.px * 0.06, tpitch = look.dragging ? look.pitch : reduced ? 0 : -look.py * 0.035;
    const nlx = damp(lookYaw, tyaw, 4, dt), nly = damp(lookPitch, tpitch, 4, dt);
    if (Math.abs(nlx - lookYaw) + Math.abs(nly - lookPitch) > 1e-5) { lookYaw = nlx; lookPitch = nly; dirty = true; }
    const want = inspect ? 1 : 0; if (blend !== want) { blend = reduced ? want : clamp(blend + Math.sign(want - blend) * dt / 0.9, 0, 1); dirty = true; }
    api.progress?.(p);
    if (!dirty) return; dirty = false;
    const c = shotAt(p); const yaw = c.yaw + lookYaw * (1 - blend), pitch = c.pitch + lookPitch * (1 - blend);
    camPos.set(...c.pos); camLook.set(c.pos[0] + Math.sin(yaw) * Math.cos(pitch), c.pos[1] + Math.sin(pitch), c.pos[2] + Math.cos(yaw) * Math.cos(pitch));
    let fov = c.fov;
    if (inspect || blend > 0) {
      const k = smooth(blend);
      if (inspect) { camPos.lerp(inspect.pos, k); camLook.lerp(inspect.look, k); fov = c.fov + (inspect.fov - c.fov) * k; }
    }
    camera.position.copy(camPos); camera.lookAt(camLook);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // Artwork reveals: the featured painting of each bay comes up to full light as the camera turns to it.
    for (const sh of GALERIE_SHOTS) if (sh.work) { const m = featuredMats.get(sh.id); if (m) { const k = 1 - clamp(Math.abs(p - sh.s) / 0.06, 0, 1); m.color.setRGB(0.9 + 0.1 * k, 0.88 + 0.12 * k, 0.85 + 0.15 * k); } }
    renderer.render(scene, camera);
    if (!announced && modelReady) { announced = true; api.ready?.(); }
    if (lx !== host.clientWidth || ly !== host.clientHeight) { lx = host.clientWidth; ly = host.clientHeight; }
  };
  raf = requestAnimationFrame(frame);
  return () => {
    disposed = true; cancelAnimationFrame(raf); ro.disconnect();
    api.inspect = null; api.pick = null; api.findWork = null;
    scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); const mm = m.material as THREE.Material & { map?: THREE.Texture }; mm.map?.dispose(); mm.dispose(); } });
    renderer.dispose(); renderer.domElement.remove();
  };
}

