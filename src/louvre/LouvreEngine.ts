import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { animatePerson, createPerson } from '../world/createRoom711';
import { clearCharacters, driveRig, loadCharacters, tickCharacters, type CharacterRig } from './characters';
import { GAIT_SPEED, Locomotion, angleDelta } from './locomotion';
import { sfx } from './sound';
import { COLLECTIONS, LEVELS, type Level } from './data';
import { ROOM_BY_ID, STAIRS, findPath, neighbours, roomAt, roomCentre, roomsOnLevel, stairsInRoom, walkable, type PathStep } from './layout';
import { THEMES } from './themes';
import { buildLevel, setNightMaterials, setSkyMood, type Anchor, type LevelWorld } from './world';

const HEMI_DAY = new THREE.Color('#fff7ea'); const HEMI_EVENING = new THREE.Color('#ffcb94');
export type LightingMood = 'day' | 'evening' | 'night' | 'alarm';
const LIGHTING: Record<LightingMood, { dark: number; warm: number; alarm: number; sky: 'day' | 'evening' | 'night' }> = {
  day: { dark: 0, warm: 0, alarm: 0, sky: 'day' },
  evening: { dark: 0.25, warm: 0.8, alarm: 0, sky: 'evening' },
  night: { dark: 0.85, warm: 0, alarm: 0, sky: 'night' },
  alarm: { dark: 0.6, warm: 0, alarm: 1, sky: 'night' },
};
import { crowdTime } from './crowd';
import { labelTexture, setAtlasQuality, upgradeCollectionAtlases } from './textures';
import type { CameraPose, RailInput } from '../cinematic/rail';
import { createGrandDoors, type GrandDoors } from '../cinematic/doors';
import { DOORS } from './layout';
import { doorHeight } from './world';

export type Quality = 'low' | 'medium' | 'high';
export type EngineMode = 'tour' | 'security' | 'story' | 'daily';

export interface PlayerSnapshot {
  level: Level; room: string; x: number; z: number; yaw: number; camYaw: number; gait: string;
  anchor: Anchor | null;
  stairs: Array<{ id: string; name: string; toLevel: Level }>;
  nearSeal: string | null;
  watcherNear: number;
}
export interface GuardSnapshot { id: string; level: Level; room: string; x: number; z: number; moving: boolean }

export interface EngineCallbacks {
  onPlayer(snapshot: PlayerSnapshot): void;
  onGuards(guards: GuardSnapshot[]): void;
  onGuardArrived(id: string, room: string): void;
  onAutoWalkDone(): void;
  onLoading(text: string | null, progress: number): void;
  onCaught(by: 'watcher' | 'phantom'): void;
  /** Day Shift chase: the accomplice bolts, is stopped, or gets away. */
  onPursuit?(event: 'start' | 'distance' | 'caught' | 'escaped', id: string, distance: number): void;
  onLevelChanged(level: Level): void;
}

interface Walker {
  id: string; level: Level; room: string; x: number; z: number; yaw: number;
  path: PathStep[]; speed: number; home: string; idle: number; responding: boolean;
  model: THREE.Group; phase: number;
}

interface Watcher { model: THREE.Group; level: Level; x: number; z: number; yaw: number; frozen: boolean }

const FIXED = 1 / 60;
const tmpV = new THREE.Vector3();

export class LouvreEngine {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private ao: GTAOPass | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.08, 220);
  private levels = new Map<Level, LevelWorld>();
  private level: Level = -2;
  private visibleLevel: Level = -2;
  private keys = new Set<string>();
  private player = createPerson('#2f3a48', '#c18f6a', 1, true);
  private pos = new THREE.Vector3(0, 0, 10);
  private velocity = new THREE.Vector3();
  private yaw = Math.PI;
  private camYaw = Math.PI;
  private pitch = 0.18;
  private camDist = 4.6;
  private firstPerson = false;
  private wasFirstPerson = false;
  private viewEase = 0;
  // GTA-style locomotion state
  private loco = new Locomotion();
  private facing = Math.PI;
  private speed = 0;
  private walkToggle = false;
  private jumpY = 0;
  private vy = 0;
  private lastLook = -10;
  private sprintBlend = 0;
  private camTarget = new THREE.Vector3(0, 1.5, 10);
  private shake = 0;
  private padSprint = false;
  private touchMove = { x: 0, y: 0 };
  private dragging = false;
  private autoPath: PathStep[] | null = null;
  private walkers = new Map<string, Walker>();
  private markers = new Map<string, { group: THREE.Group; level: Level }>();
  private seals = new Map<string, { mesh: THREE.Group; level: Level; x: number; z: number }>();
  private uv = false;
  private chevrons: THREE.InstancedMesh;
  private beacon: THREE.Mesh;
  private routeLevel: Level | null = null;
  private routeCount = 0;
  private watchers: Watcher[] = [];
  private watchersOn = false;
  private phantom: { model: THREE.Group; level: Level; x: number; z: number; until: number } | null = null;
  private feedRoom: string | null = null;
  private suspects = new Map<string, { group: THREE.Group; level: Level; room: string; x: number; z: number; tx: number; tz: number; wait: number; phase: number; real: boolean; flee: PathStep[] | null; fleeT: number; ping: number; legs: number }>();
  private paused = false;
  private ready = false;
  private disposed = false;
  private raf = 0;
  private last = performance.now();
  private acc = 0;
  private time = 0;
  private snapshotTimer = 0;
  private guardTimer = 0;
  private lightTimer = 0;
  private caughtCooldown = 0;
  private flicker = 0;
  private hemi = new THREE.HemisphereLight('#fff7ea', '#5a4a3a', 1.15);
  private sun = new THREE.DirectionalLight('#fff1d6', 0.9);
  private roomLights: THREE.PointLight[] = [];
  private spot = new THREE.SpotLight('#fff1d8', 0, 16, 0.42, 0.6, 1.2);
  private torch = new THREE.SpotLight('#fff3dc', 0, 28, 0.5, 0.45, 1.1);
  private torchOn = true;
  private torchNear = 1;
  private outdoor = false;
  private blob: THREE.Mesh;
  private frustum = new THREE.Frustum();
  // Cinematic opening: an externally driven camera, an after-hours mood and ceremonial doors.
  private cine: CameraPose | null = null;
  private mood = { dark: 0, alarm: 0, at: new THREE.Vector3() };
  private hemiBase = 1;
  private alarmLight = new THREE.PointLight('#ff3b30', 0, 18, 1.4);
  private nightTint = new THREE.Color('#6f86b8');
  private warmTint = new THREE.Color('#ffae66');
  private lighting: LightingMood = 'day';
  private missing: { anchor: Anchor; sign: THREE.Group } | null = null;
  private grandDoors: GrandDoors | null = null;
  private projMat = new THREE.Matrix4();

  constructor(private container: HTMLElement, private callbacks: EngineCallbacks, private mode: EngineMode, private quality: Quality) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { antialias: quality !== 'high', powerPreference: 'high-performance' });
    if (!context) throw new Error('WebGL 2 is unavailable');
    this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: quality !== 'high' });
    // Phones and tablets: cap resolution harder to keep a steady frame rate and cool battery.
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? (quality === 'high' ? 1.5 : quality === 'medium' ? 1.25 : 1) : quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMappingExposure = mode === 'story' ? 0.95 : 0.92;
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = mode === 'story' ? 0.1 : 0.4;

    if (quality !== 'low') {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality === 'high' ? 4 : 0 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      if (quality === 'high') {
        const ao = new GTAOPass(this.scene, this.camera, 1, 1);
        ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
        ao.blendIntensity = 0.85;
        this.ao = ao;
        this.composer.addPass(ao);
      }
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), mode === 'story' ? 0.55 : 0.12, 0.6, mode === 'story' ? 0.6 : 1.05);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.scene.add(this.hemi, this.sun, this.sun.target, this.spot, this.spot.target);
    this.sun.position.set(40, 80, 30);
    this.sun.shadow.mapSize.set(quality === 'high' ? 4096 : 2048, quality === 'high' ? 4096 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -90, right: 90, top: 70, bottom: -70, near: 10, far: 400 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    for (let i = 0; i < 5; i += 1) {
      const light = new THREE.PointLight('#fff1dc', 0, 26, 1.4);
      this.roomLights.push(light);
      this.scene.add(light);
    }
    this.scene.add(this.torch, this.torch.target, this.alarmLight);
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.scene.add(this.player, this.blob);
    const chevron = new THREE.Shape();
    chevron.moveTo(-0.32, -0.18); chevron.lineTo(0, 0.14); chevron.lineTo(0.32, -0.18); chevron.lineTo(0.32, -0.02); chevron.lineTo(0, 0.3); chevron.lineTo(-0.32, -0.02); chevron.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevron); chevGeo.rotateX(-Math.PI / 2);
    this.chevrons = new THREE.InstancedMesh(chevGeo, new THREE.MeshBasicMaterial({ color: '#c77dff', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), 400);
    this.chevrons.count = 0; this.chevrons.frustumCulled = false; this.chevrons.renderOrder = 3;
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#c77dff', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.beacon.visible = false;
    this.scene.add(this.chevrons, this.beacon);
    setAtlasQuality(quality === 'high');
    setNightMaterials(mode === 'story');

    this.bind();
    this.resize();
    void this.load();
  }

  // ── Loading ───────────────────────────────────────────────────────────────
  private async load() {
    this.callbacks.onLoading('Dressing the guards and visitors…', 0.02);
    await loadCharacters(this.quality);
    if (this.disposed) return;
    const order: Level[] = [-2, 1, 0, -1, 2];
    for (let i = 0; i < order.length; i += 1) {
      const level = order[i];
      this.callbacks.onLoading(`Building ${level === -2 ? 'the Hall Napoléon' : `Level ${level}`}…`, i / order.length);
      await new Promise(resolve => setTimeout(resolve, 30));
      if (this.disposed) return;
      const world = buildLevel(level, this.quality);
      world.group.visible = false;
      this.scene.add(world.group);
      this.levels.set(level, world);
      if (this.mode === 'story') world.visitors.crowd.group.visible = false;
    }
    this.callbacks.onLoading('Lighting the galleries…', 0.98);
    await new Promise(resolve => setTimeout(resolve, 30));
    if (this.disposed) return;
    this.ready = true;
    this.showLevel(this.level);
    // Compile the visible gallery, not the entire hidden museum.
    this.renderer.compile(this.scene, this.camera);
    this.callbacks.onLoading(null, 1);
    this.last=performance.now();
    this.raf=requestAnimationFrame(this.loop);
  }

  get isReady() { return this.ready; }

  private showLevel(level: Level) {
    this.outdoor = false;
    for (const [l, world] of this.levels) world.group.visible = l === level;
    const world = this.levels.get(level);
    if (world) {
      this.scene.background = this.mode === 'story' ? new THREE.Color(level === -2 ? '#0b1626' : '#05070a') : world.background;
      const fog = world.fog.clone();
      if (this.mode === 'story') { fog.color.set('#05070a'); fog.near = 6; fog.far = 46; }
      this.scene.fog = fog;
    }
    this.visibleLevel = level;
    for (const w of this.walkers.values()) w.model.visible = w.level === level;
    for (const m of this.markers.values()) m.group.visible = m.level === level;
    for (const s of this.seals.values()) s.mesh.visible = s.level === level;
    for (const s of this.suspects.values()) s.group.visible = s.level === level;
    for (const w of this.watchers) w.model.visible = this.watchersOn && w.level === level;
    if (this.phantom) this.phantom.model.visible = this.phantom.level === level;
    const sunny = level === -2 && this.mode !== 'story';
    this.sun.intensity = sunny ? 0.9 : this.mode === 'story' ? 0.05 : 0.55;
    this.hemi.intensity = this.mode === 'story' ? 0.12 : level === -2 ? 0.7 : 0.62;
    this.hemiBase = this.hemi.intensity;
    this.lightTimer = 0;
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  private bind() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.resize);
    this.renderer.domElement.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointermove', this.onMove);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
  }
  private onKeyDown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
    const k = e.key.toLowerCase();
    if (this.paused) return;
    if (k === 'v' && !e.repeat) this.firstPerson = !this.firstPerson;
    if (k === 'c' && !e.repeat) this.walkToggle = !this.walkToggle;
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && this.autoPath) this.stopAutoWalk();
    this.keys.add(k);
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
  private onBlur = () => { this.keys.clear(); this.dragging = false; };
  private onDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return; // touch screens use the on-screen joystick + swipe layer
    this.dragging = true;
    // GTA-style free look: the first click captures the mouse; Esc releases it.
    if (e.button === 0 && !this.paused && !this.feedRoom && document.pointerLockElement !== this.renderer.domElement) {
      void this.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
    }
  };
  private onUp = () => { this.dragging = false; };
  private onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const locked = document.pointerLockElement === this.renderer.domElement;
    if ((!locked && !this.dragging) || this.feedRoom || this.paused) return;
    const k = locked ? 0.0024 : 0.0042;
    if (e.movementX || e.movementY) this.lastLook = this.time;
    this.yaw -= e.movementX * k;
    this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * k * 0.8, this.firstPerson ? -1.2 : -0.45, this.firstPerson ? 1.2 : 1.05);
  };
  private onWheel = (e: WheelEvent) => { this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.004, 2.2, 11); };

  /** Space: jump (only when grounded). */
  jump() {
    if (this.paused || this.feedRoom || this.jumpY > 0 || this.autoPath) return;
    this.vy = this.sprintBlend > 0.5 ? 4.6 : 4.1;
    this.jumpY = 0.001;
    sfx.step();
  }
  /** On-screen joystick (phones / tablets): x = right, y = forward, each −1…1. */
  setTouchMove(x: number, y: number) { this.touchMove.x = x; this.touchMove.y = y; if ((x || y) && this.autoPath) this.stopAutoWalk(); }
  /** Swipe-to-look on touch screens (pixels moved). */
  touchLook(dx: number, dy: number) {
    if (this.paused || this.feedRoom) return;
    this.lastLook = this.time;
    this.yaw -= dx * 0.0062;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0042, this.firstPerson ? -1.2 : -0.45, this.firstPerson ? 1.2 : 1.05);
  }
  setTouchSprint(on: boolean) { if (on) this.keys.add('touch-sprint'); else this.keys.delete('touch-sprint'); }
  toggleWalk() { this.walkToggle = !this.walkToggle; }
  /** Current gait name for the HUD. */
  get gaitLabel() { return this.walkToggle ? 'Walk' : this.sprintBlend > 0.5 ? 'Sprint' : 'Jog'; }

  /** Xbox / PlayStation controller: left stick moves, right stick looks, A jumps, RT or B sprints, L3 toggles walk. */
  private readPad(dt: number): { x: number; y: number } | null {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = [...pads].find(Boolean);
    if (!pad) return null;
    const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
    const lx = dz(pad.axes[0] ?? 0); const ly = dz(pad.axes[1] ?? 0);
    const rx = dz(pad.axes[2] ?? 0); const ry = dz(pad.axes[3] ?? 0);
    if (rx || ry) {
      this.lastLook = this.time;
      this.yaw -= rx * 2.6 * dt;
      this.pitch = THREE.MathUtils.clamp(this.pitch + ry * 1.6 * dt, this.firstPerson ? -1.2 : -0.45, this.firstPerson ? 1.2 : 1.05);
    }
    const pressed = (i: number) => !!pad.buttons[i]?.pressed;
    if (pressed(0)) this.jump();
    if (pressed(10) && !this.padSprint) this.walkToggle = !this.walkToggle;
    this.padSprint = pressed(10);
    if (pressed(7) || pressed(1)) this.keys.add('pad-sprint'); else this.keys.delete('pad-sprint');
    return lx || ly ? { x: lx, y: -ly } : { x: 0, y: 0 };
  }
  private resize = () => {
    const w = this.container.clientWidth || window.innerWidth; const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloom?.resolution.set(w / 2, h / 2);
    this.ao?.setSize(w, h);
  };

  // ── Public API ────────────────────────────────────────────────────────────
  teleport(roomId: string, x?: number, z?: number, yaw?: number) {
    const room = ROOM_BY_ID[roomId];
    if (!room) return;
    const [cx, cz] = roomCentre(room);
    let tx = x ?? cx; let tz = z ?? cz;
    if (!walkable(room.level, tx, tz)) {
      // Spiral out from the requested point to the nearest free spot.
      outer: for (let r = 0.5; r < 12; r += 0.5) for (let a = 0; a < Math.PI * 2; a += 0.4) {
        const px = tx + Math.cos(a) * r; const pz = tz + Math.sin(a) * r;
        if (walkable(room.level, px, pz)) { tx = px; tz = pz; break outer; }
      }
    }
    this.pos.set(tx, 0, tz);
    this.velocity.set(0, 0, 0);
    this.speed = 0; this.jumpY = 0; this.vy = 0;
    if (yaw !== undefined) { this.yaw = yaw; this.camYaw = yaw; this.facing = yaw; }
    this.camTarget.set(tx, 1.5, tz);
    this.autoPath = null;
    this.setLevel(room.level);
  }

  private setLevel(level: Level) {
    if (this.level !== level) { this.level = level; this.callbacks.onLevelChanged(level); }
    if (!this.feedRoom) this.showLevel(level);
  }

  autoWalkTo(roomId: string, x?: number, z?: number) {
    const from = roomAt(this.level, this.pos.x, this.pos.z);
    if (!from) return false;
    const path = findPath(from.id, roomId, x, z);
    if (!path) return false;
    this.autoPath = path;
    return true;
  }
  stopAutoWalk() { this.autoPath = null; }
  get autoWalking() { return this.autoPath !== null; }

  useStair(stairId: string) {
    const room = roomAt(this.level, this.pos.x, this.pos.z);
    if (!room) return;
    const option = stairsInRoom(room.id).find(o => o.stair.id === stairId);
    if (!option) return;
    this.pos.set(option.there.x, 0, option.there.z + 2.2);
    if (!walkable(option.there.level, this.pos.x, this.pos.z)) this.pos.set(option.there.x, 0, option.there.z - 2.2);
    this.setLevel(option.there.level);
  }

  setFeed(roomId: string | null) {
    this.feedRoom = roomId;
    if (roomId) this.releaseMouse();
    const level = roomId ? ROOM_BY_ID[roomId].level : this.level;
    this.showLevel(level);
  }

  setPaused(paused: boolean) { this.paused = paused; if (paused) { this.keys.clear(); this.releaseMouse(); } }
  releaseMouse() { if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock(); }
  setTorch(on: boolean) { this.torchOn = on; }
  toggleView() { this.firstPerson = !this.firstPerson; }
  triggerFlicker(seconds = 2.5) { this.flicker = seconds; }

  setCameraStatus(roomId: string, online: boolean) {
    const room = ROOM_BY_ID[roomId];
    const world = room && this.levels.get(room.level);
    const index = world?.cameraIndex.get(roomId);
    if (!world || index === undefined) return;
    world.cameraLeds.setColorAt(index, new THREE.Color(online ? '#38e07a' : '#ff3b30'));
    if (world.cameraLeds.instanceColor) world.cameraLeds.instanceColor.needsUpdate = true;
  }

  getAnchor(id: string) {
    for (const world of this.levels.values()) { const a = world.anchors.find(item => item.id === id); if (a) return a; }
    return undefined;
  }

  /** Thief sightings: look-alikes in several rooms, only the real one wears the yellow hat. */
  /** A run of walkable steps toward a room a few doors away from the guard (stairs end the run). */
  private fleeRoute(s: { room: string; level: Level; x: number; z: number }): PathStep[] {
    const seen = new Map<string, number>([[s.room, 0]]); const queue = [s.room];
    while (queue.length) {
      const r = queue.shift()!; const d = seen.get(r)!;
      if (d >= 4) continue;
      for (const e of neighbours(r)) { const to = ROOM_BY_ID[e.to]; if (to && to.level === s.level && !seen.has(e.to)) { seen.set(e.to, d + 1); queue.push(e.to); } }
    }
    let best = s.room; let score = -Infinity;
    for (const [r, d] of seen) {
      if (d < 2) continue;
      const [cx, cz] = roomCentre(ROOM_BY_ID[r]);
      const sc = Math.hypot(cx - this.pos.x, cz - this.pos.z) + d * 4 + Math.random() * 6;
      if (sc > score) { score = sc; best = r; }
    }
    const path = best === s.room ? [] : findPath(s.room, best) ?? [];
    const cut = path.findIndex(p => p.kind !== 'walk');
    const run = cut === -1 ? path : path.slice(0, cut);
    if (run.length) return run;
    // No door on this level to run through: dodge to the far side of the room instead.
    const [x0, x1, z0, z1] = ROOM_BY_ID[s.room].rect;
    let bx = s.x; let bz = s.z; let far = -1;
    for (let i = 0; i < 24; i += 1) {
      const x = x0 + 1 + Math.random() * (x1 - x0 - 2); const z = z0 + 1 + Math.random() * (z1 - z0 - 2);
      // Prefer spots on the far side, so he never runs back past the guard.
      const away = (x - s.x) * (s.x - this.pos.x) + (z - s.z) * (s.z - this.pos.z);
      const d = Math.hypot(x - this.pos.x, z - this.pos.z) + (away > 0 ? 8 : -8);
      if (d > far && walkable(s.level, x, z, 0.5)) { far = d; bx = x; bz = z; }
    }
    return [{ kind: 'walk', level: s.level, x: bx, z: bz, room: s.room }];
  }

  setSuspects(list: Array<{ id: string; room: string; real: boolean; look?: { hat: 'yellow' | 'dark'; tube: boolean } }>) {
    const ids = new Set(list.map(s => s.id));
    for (const [id, s] of this.suspects) if (!ids.has(id)) { this.scene.remove(s.group); this.suspects.delete(id); }
    for (const item of list) {
      if (this.suspects.has(item.id)) continue;
      const room = ROOM_BY_ID[item.room];
      const group = createPerson('#2e6b4a', '#d6a77e', 1);
      const yellow = item.look ? item.look.hat === 'yellow' : item.real;
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 14), new THREE.MeshStandardMaterial({ color: yellow ? '#ffd21f' : '#3b3f46', emissive: yellow ? '#5a4600' : '#000000', roughness: 0.6 }));
      const top = (group.userData.height as number | undefined) ?? 1.83;
      hat.position.y = top + 0.03;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), hat.material);
      brim.position.y = top - 0.02;
      group.add(hat, brim);
      if (item.look?.tube) {
        // A cardboard drawing tube carried under the arm: the second identifying trait.
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.85, 10), new THREE.MeshStandardMaterial({ color: '#b58a52', roughness: 0.85 }));
        tube.position.set(0.24, top * 0.6, 0.02); tube.rotation.z = 0.35;
        group.add(tube);
      }
      const [cx, cz] = roomCentre(room);
      const [fx, fz] = this.freeNear(room.level, cx + 2, cz - 1);
      group.position.set(fx, 0, fz);
      this.scene.add(group);
      group.visible = room.level === this.visibleLevel;
      this.suspects.set(item.id, { group, level: room.level, room: item.room, x: fx, z: fz, tx: fx, tz: fz, wait: 2, phase: 0, real: item.real, flee: null, fleeT: 0, ping: 0, legs: 0 });
    }
  }

  // Guards
  spawnGuard(id: string, home: string) {
    if (this.walkers.has(id)) return;
    const room = ROOM_BY_ID[home];
    const [cx, cz] = roomCentre(room);
    const model = createPerson('#1f2b3a', ['#c18f6a', '#8a5a3c', '#e9c4a2', '#5a3a28'][this.walkers.size % 4], 1, true);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24), new THREE.MeshBasicMaterial({ color: '#59a8ff', transparent: true, opacity: 0.75, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    model.add(ring);
    this.scene.add(model);
    const spot = this.freeNear(room.level, cx + 1.5, cz + 1.5);
    this.walkers.set(id, { id, level: room.level, room: home, x: spot[0], z: spot[1], yaw: 0, path: [], speed: 1.3, home, idle: 2, responding: false, model, phase: Math.random() * 6 });
    model.visible = room.level === this.visibleLevel;
  }

  dispatchGuard(id: string, roomId: string) {
    const w = this.walkers.get(id);
    if (!w) return;
    const room = ROOM_BY_ID[roomId];
    const [cx, cz] = roomCentre(room);
    const path = findPath(w.room, roomId, cx + (Math.random() - 0.5) * 2, cz + (Math.random() - 0.5) * 2);
    if (!path) return;
    w.path = path; w.speed = 4.6; w.responding = true;
  }

  recallGuard(id: string) {
    const w = this.walkers.get(id);
    if (!w) return;
    w.responding = false; w.speed = 1.3;
    w.path = findPath(w.room, w.home) ?? [];
  }

  setIncidentMarkers(list: Array<{ id: string; room: string; severity: 'low' | 'medium' | 'high' }>) {
    const ids = new Set(list.map(i => i.id));
    for (const [id, m] of this.markers) if (!ids.has(id)) { this.scene.remove(m.group); this.markers.delete(id); }
    for (const item of list) {
      if (this.markers.has(item.id)) continue;
      const room = ROOM_BY_ID[item.room];
      const [cx, cz] = roomCentre(room);
      const color = item.severity === 'high' ? '#ff3b30' : item.severity === 'medium' ? '#ff9f1a' : '#ffd23f';
      const group = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, Math.min(room.height, 9), 20, 1, true),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.position.y = Math.min(room.height, 9) / 2;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
      const culprit = createPerson(['#7a2e2e', '#3f5a3a', '#d9c9a7', '#5a4a6e'][Math.floor(Math.random() * 4)], '#d8a982', 1);
      culprit.position.set(1.1, 0, 0.3);
      group.add(beam, ring, culprit);
      const [fx, fz] = this.freeNear(room.level, cx, cz);
      group.position.set(fx, 0, fz);
      group.userData = { ring, beam };
      this.scene.add(group);
      group.visible = room.level === this.visibleLevel;
      this.markers.set(item.id, { group, level: room.level });
    }
  }

  /** GTA-style GPS: chevrons along the route on the current level and a beacon at the destination. */
  setRoute(level: Level | null, points: Array<[number, number]>, beacon: [number, number] | null) {
    this.routeLevel = level;
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3(1, 1, 1); const p = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < points.length - 1 && n < 400; i += 1) {
      const [ax, az] = points[i]; const [bx, bz] = points[i + 1];
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.01) continue;
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(bx - ax, bz - az) + Math.PI);
      for (let t = i === 0 ? 1.2 : 0.6; t < len && n < 400; t += 1.4) {
        p.set(ax + (bx - ax) * t / len, 0.06, az + (bz - az) * t / len);
        m.compose(p, q, sc); this.chevrons.setMatrixAt(n++, m);
      }
    }
    this.routeCount = n;
    this.chevrons.count = n;
    this.chevrons.instanceMatrix.needsUpdate = true;
    this.chevrons.visible = level === this.visibleLevel && !this.feedRoom;
    if (beacon) { this.beacon.position.set(beacon[0], 7, beacon[1]); this.beacon.visible = level === this.visibleLevel; } else this.beacon.visible = false;
  }

  setUV(on: boolean) { this.uv = on; this.torch.color.set(on ? '#8f5bff' : '#fff3dc'); }

  setSeals(list: Array<{ id: string; room: string; x: number; z: number; letter?: string }>) {
    const ids = new Set(list.map(s => s.id));
    for (const [id, s] of this.seals) if (!ids.has(id)) { this.scene.remove(s.mesh); this.seals.delete(id); }
    for (const seal of list) {
      if (this.seals.has(seal.id)) continue;
      const room = ROOM_BY_ID[seal.room];
      const group = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: '#b48cff', emissive: '#8a4dff', emissiveIntensity: 2.4, metalness: 0.4, roughness: 0.2 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 10, 40), mat);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 32), mat);
      ring2.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#d9c2ff', emissiveIntensity: 3 }));
      const glow = new THREE.PointLight('#9a6bff', 6, 7, 1.6);
      group.add(ring, ring2, core, glow);
      if (seal.letter) {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = '#c9a6ff'; ctx.font = '700 88px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = '#8a4dff'; ctx.shadowBlur = 18; ctx.fillText(seal.letter, 64, 70);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
        sprite.scale.set(0.7, 0.7, 0.7); sprite.position.y = 0.85;
        group.userData.letter = sprite;
        group.add(sprite);
      }
      group.position.set(seal.x, 1.3, seal.z);
      group.userData = { ring, ring2 };
      this.scene.add(group);
      group.visible = room.level === this.visibleLevel;
      this.seals.set(seal.id, { mesh: group, level: room.level, x: seal.x, z: seal.z });
    }
  }

  /** Marble figures that move only while nobody is looking at them. */
  setWatchers(on: boolean) {
    this.watchersOn = on;
    if (on && !this.watchers.length) {
      for (const level of LEVELS) {
        for (let i = 0; i < 3; i += 1) {
          const model = createPerson('#e9e3d6', '#efe8dc', 1.05);
          model.traverse(o => { if (o instanceof THREE.Mesh) o.material = WATCHER_MAT; });
          const eyes = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: '#b48cff' }));
          eyes.position.set(0.035, ((model.userData.height as number | undefined) ?? 1.83) - 0.1, 0.1);
          const eyes2 = eyes.clone(); eyes2.position.x = -0.035;
          model.add(eyes, eyes2);
          this.scene.add(model);
          this.watchers.push({ model, level, x: 0, z: 0, yaw: 0, frozen: true });
          this.respawnWatcher(this.watchers[this.watchers.length - 1]);
        }
      }
    }
    for (const w of this.watchers) w.model.visible = on && w.level === this.visibleLevel;
  }

  private respawnWatcher(w: Watcher) {
    const rooms = roomsOnLevel(w.level).filter(r => r.id !== roomAt(this.level, this.pos.x, this.pos.z)?.id);
    for (let tries = 0; tries < 30; tries += 1) {
      const room = rooms[Math.floor(Math.random() * rooms.length)];
      const [cx, cz] = roomCentre(room);
      if (w.level === this.level && Math.hypot(cx - this.pos.x, cz - this.pos.z) < 22) continue;
      if (walkable(w.level, cx, cz)) { w.x = cx; w.z = cz; break; }
    }
    w.model.position.set(w.x, 0, w.z);
  }

  showPhantom(roomId: string, seconds = 6) {
    const room = ROOM_BY_ID[roomId];
    if (!this.phantom) {
      const model = createPerson('#0b0b0f', '#1a1a1f', 1.12);
      model.traverse(o => { if (o instanceof THREE.Mesh) o.material = PHANTOM_MAT; });
      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#e8e2d2', emissive: '#6b5d40', emissiveIntensity: 0.6 }));
      const top = (model.userData.height as number | undefined) ?? 1.83;
      mask.position.set(0, top - 0.1, 0.04); mask.scale.set(1, 1.2, 0.6);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff2a2a' }));
      eye.position.set(0.04, top - 0.08, 0.11); const eye2 = eye.clone(); eye2.position.x = -0.04;
      model.add(mask, eye, eye2);
      this.scene.add(model);
      this.phantom = { model, level: room.level, x: 0, z: 0, until: 0 };
    }
    const [cx, cz] = roomCentre(room);
    const [fx, fz] = this.freeNear(room.level, cx, cz);
    Object.assign(this.phantom, { level: room.level, x: fx, z: fz, until: this.time + seconds });
    this.phantom.model.position.set(fx, 0, fz);
    this.phantom.model.visible = room.level === this.visibleLevel;
  }

  private freeNear(level: Level, x: number, z: number): [number, number] {
    for (let r = 0; r < 10; r += 0.5) for (let a = 0; a < Math.PI * 2; a += 0.5) {
      const px = x + Math.cos(a) * r; const pz = z + Math.sin(a) * r;
      if (walkable(level, px, pz, 0.6)) return [px, pz];
    }
    return [x, z];
  }

  // ── Simulation ────────────────────────────────────────────────────────────
  private stepTowards(p: { x: number; z: number }, tx: number, tz: number, dist: number) {
    const dx = tx - p.x; const dz = tz - p.z; const d = Math.hypot(dx, dz);
    if (d <= dist) { p.x = tx; p.z = tz; return { arrived: true, dx, dz }; }
    p.x += dx / d * dist; p.z += dz / d * dist;
    return { arrived: false, dx, dz };
  }

  private update(dt: number) {
    if (this.paused || !this.ready) return;
    this.time += dt;
    const wasLevel = this.level;

    // Player — GTA-style: input is relative to the camera, the character turns
    // smoothly toward it and carries momentum; Shift sprints, C walks, Space jumps.
    const pad = this.readPad(dt);
    let fwd = Number(this.keys.has('w') || this.keys.has('arrowup')) - Number(this.keys.has('s') || this.keys.has('arrowdown'));
    let side = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
    let analog = 1;
    if (pad && (pad.x || pad.y) && !fwd && !side) { fwd = pad.y; side = pad.x; analog = Math.min(1, Math.hypot(pad.x, pad.y)); }
    if ((this.touchMove.x || this.touchMove.y) && !fwd && !side) { fwd = this.touchMove.y; side = this.touchMove.x; analog = Math.min(1, Math.hypot(fwd, side)); }
    if (this.cine) { fwd = 0; side = 0; }
    const turn = this.cine ? 0 : Number(this.keys.has('j')) - Number(this.keys.has('l'));
    if (turn && !this.feedRoom) { this.yaw += turn * 2.4 * dt; this.lastLook = this.time; }
    this.camYaw = this.camYaw + angleDelta(this.camYaw, this.yaw) * (1 - Math.exp(-28 * dt));

    let inputDir: number | null = null;
    let targetSpeed = 0;
    const sprinting = (this.keys.has('shift') || this.keys.has('pad-sprint') || this.keys.has('touch-sprint')) && !this.walkToggle;
    if (this.autoPath && !this.feedRoom) {
      const step = this.autoPath[0];
      if (!step) { this.autoPath = null; this.callbacks.onAutoWalkDone(); }
      else if (step.kind === 'stair') {
        this.pos.set(step.to.x, 0, step.to.z + 2.2);
        if (!walkable(step.to.level, this.pos.x, this.pos.z)) this.pos.z -= 4.4;
        this.setLevel(step.to.level);
        this.camTarget.set(this.pos.x, 1.5, this.pos.z);
        this.autoPath.shift();
      } else {
        const dx = step.x - this.pos.x; const dz = step.z - this.pos.z; const d = Math.hypot(dx, dz);
        if (d < 0.45) this.autoPath.shift();
        else { inputDir = Math.atan2(dx, dz); targetSpeed = this.mode === 'tour' || this.mode === 'daily' ? 3.6 : 5.2; }
      }
    } else if (!this.feedRoom && (fwd || side)) {
      // Camera-relative stick direction (W = away from the camera).
      const cx = Math.sin(this.camYaw); const cz = Math.cos(this.camYaw);
      const vx = cx * fwd - cz * side; const vz = cz * fwd + cx * side;
      inputDir = Math.atan2(vx, vz);
      const gait = this.walkToggle ? 'walk' : sprinting ? 'sprint' : 'jog';
      targetSpeed = GAIT_SPEED[gait] * (gait === 'walk' ? 1 : THREE.MathUtils.clamp(analog, 0.35, 1));
    }

    const grounded = this.jumpY <= 0;
    const prevFacing = this.facing;
    if (inputDir !== null) {
      const diff = angleDelta(this.facing, inputDir);
      // Turn faster when slow; a hard reverse plants the feet and pivots.
      const turnRate = (grounded ? 1 : 0.35) * (this.speed < 2 ? 13 : this.speed < 5 ? 9.5 : 6.5);
      this.facing += THREE.MathUtils.clamp(diff, -turnRate * dt, turnRate * dt);
      if (Math.abs(diff) > 2.2 && this.speed > 3) targetSpeed *= 0.25;
    }
    const prevSpeed = this.speed;
    const accel = targetSpeed > this.speed ? (this.speed < 1 ? 14 : 9) : (inputDir === null ? 11 : 7);
    if (grounded) this.speed += (targetSpeed - this.speed) * (1 - Math.exp(-accel * dt));
    this.sprintBlend += ((sprinting && this.speed > 5 ? 1 : 0) - this.sprintBlend) * (1 - Math.exp(-5 * dt));
    this.velocity.set(Math.sin(this.facing) * this.speed, 0, Math.cos(this.facing) * this.speed);

    const nx = this.pos.x + this.velocity.x * dt; const nz = this.pos.z + this.velocity.z * dt;
    const ignore = this.autoPath !== null;
    if (ignore || walkable(this.level, nx, nz)) { this.pos.x = nx; this.pos.z = nz; }
    else if (walkable(this.level, nx, this.pos.z)) { this.pos.x = nx; this.speed *= 0.97; }
    else if (walkable(this.level, this.pos.x, nz)) { this.pos.z = nz; this.speed *= 0.97; }
    else this.speed *= 0.4; // bumped head-on into a wall or plinth

    // Jump arc and landing.
    if (this.jumpY > 0) {
      this.vy -= 13.5 * dt;
      this.jumpY += this.vy * dt;
      if (this.jumpY <= 0) { this.jumpY = 0; this.vy = 0; this.shake = 0.12; this.speed *= 0.8; sfx.land(); }
    }

    // Camera drifts back behind the player while running without mouse input.
    const pushingAway = inputDir !== null && Math.abs(angleDelta(this.camYaw, inputDir)) < 1.0;
    if (pushingAway && this.time - this.lastLook > 1.6 && this.speed > 1.2 && !this.firstPerson && !this.autoPath) {
      const behind = angleDelta(this.yaw, this.facing);
      if (Math.abs(behind) < 2.3) this.yaw += behind * (1 - Math.exp(-0.9 * dt * Math.min(1.4, this.speed / 4)));
    }

    const footfall = this.loco.update(this.player, {
      dt, speed: this.speed, sprint: this.sprintBlend, turnRate: angleDelta(prevFacing, this.facing) / Math.max(dt, 1e-4),
      accel: (this.speed - prevSpeed) / Math.max(dt, 1e-4), air: this.jumpY, vy: this.vy, time: this.time,
    });
    if (footfall && !this.firstPerson && this.feedRoom === null) sfx.footstep(this.sprintBlend > 0.5 ? 1 : this.speed > 2.5 ? 0.7 : 0.4);
    else if (footfall && this.firstPerson) sfx.footstep(0.5);
    this.player.rotation.y = this.facing;
    this.player.position.set(this.pos.x, Math.max(0, this.loco.bob), this.pos.z);
    this.player.visible = !this.firstPerson || this.feedRoom !== null;
    this.blob.position.set(this.pos.x, 0.02, this.pos.z);
    const blobScale = 1 / (1 + this.jumpY * 0.8);
    this.blob.scale.setScalar(blobScale);
    if (this.cine) this.player.visible = false;
    this.blob.visible = this.player.visible;

    // Guards
    for (const w of this.walkers.values()) this.updateWalker(w, dt);
    this.guardTimer -= dt;
    if (this.guardTimer <= 0) {
      this.guardTimer = 0.25;
      this.callbacks.onGuards([...this.walkers.values()].map(w => ({ id: w.id, level: w.level, room: w.room, x: w.x, z: w.z, moving: w.path.length > 0 })));
    }

    // Visitors on the visible level
    const world = this.levels.get(this.visibleLevel);
    if (world && this.mode !== 'story') this.updateVisitors(world, dt);

    // Markers & seals animation
    if (this.routeCount) {
      (this.chevrons.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.35 * Math.sin(this.time * 4);
      this.chevrons.visible = this.routeLevel === this.visibleLevel && !this.feedRoom;
    }
    if (this.beacon.visible) (this.beacon.material as THREE.MeshBasicMaterial).opacity = 0.14 + 0.08 * Math.sin(this.time * 2.5);
    for (const m of this.markers.values()) {
      const { ring, beam } = m.group.userData as { ring: THREE.Mesh; beam: THREE.Mesh };
      const s = 1 + 0.25 * Math.sin(this.time * 5);
      ring.scale.set(s, s, s);
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.08 * Math.sin(this.time * 3);
    }
    for (const s of this.seals.values()) {
      const { ring, ring2, letter } = s.mesh.userData as { ring: THREE.Mesh; ring2: THREE.Mesh; letter?: THREE.Sprite };
      const near = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
      s.mesh.visible = s.level === this.visibleLevel && (this.mode !== 'story' || this.uv || near < 4.5);
      if (letter) letter.visible = this.uv;
      ring.rotation.y += dt * 1.4; ring2.rotation.z += dt * 2.1;
      s.mesh.position.y = 1.3 + Math.sin(this.time * 2) * 0.12;
    }

    for (const [id, s] of this.suspects) {
      // The real accomplice runs when the guard gets close: a chase, not a fight.
      const gap = s.level === this.level ? Math.hypot(s.x - this.pos.x, s.z - this.pos.z) : Infinity;
      if (this.mode === 'security' && s.real && !s.flee && gap < 8) {
        s.flee = this.fleeRoute(s); s.fleeT = 0; s.legs = 0; s.wait = 0;
        this.callbacks.onPursuit?.('start', id, gap);
      }
      if (s.flee) {
        s.fleeT += dt; s.ping -= dt;
        if (gap < 1.3) { this.callbacks.onPursuit?.('caught', id, gap); s.flee = null; continue; }
        if (gap > 34 || s.fleeT > 35) { this.callbacks.onPursuit?.('escaped', id, gap); s.flee = null; s.wait = 9999; s.group.visible = false; continue; }
        if (s.ping <= 0) { s.ping = 0.25; this.callbacks.onPursuit?.('distance', id, gap); }
        if (!s.flee.length) { s.flee = this.fleeRoute(s); s.legs += 1; }
        const step = s.flee[0];
        // A burst at the start, then just under the guard's sprint (7.4 m/s): you only close the gap by sprinting and cutting corners.
        const speed = s.fleeT < 0.8 ? 7.8 : gap < 3 ? 7.0 : 6.4;
        if (step && step.kind === 'walk') {
          const res = this.stepTowards(s, step.x, step.z, dt * speed);
          if (Math.hypot(res.dx, res.dz) > 0.01) s.group.rotation.y = Math.atan2(res.dx, res.dz);
          if (res.arrived) { s.room = step.room; s.flee.shift(); }
        } else s.flee.shift();
        if (driveRig(s.group, dt, { speed, sprint: 1 }) === null) { s.phase += dt * 12; animatePerson(s.group, s.phase, 1.3); }
        s.group.position.set(s.x, 0, s.z);
        continue;
      }
      if (s.wait > 0) { s.wait -= dt; if (driveRig(s.group, dt, { speed: 0 }) === null) animatePerson(s.group, 0, 0); }
      else {
        const res = this.stepTowards(s, s.tx, s.tz, dt * 0.9);
        s.phase += dt * 5; if (driveRig(s.group, dt, { speed: 0.9 }) === null) animatePerson(s.group, s.phase, 0.5);
        if (Math.hypot(res.dx, res.dz) > 0.01) s.group.rotation.y = Math.atan2(res.dx, res.dz);
        if (res.arrived) {
          s.wait = 2 + Math.random() * 4;
          const [x0, x1, z0, z1] = ROOM_BY_ID[s.room].rect;
          const tx = x0 + 1.5 + Math.random() * (x1 - x0 - 3); const tz = z0 + 1.5 + Math.random() * (z1 - z0 - 3);
          if (walkable(s.level, tx, tz, 0.4)) { s.tx = tx; s.tz = tz; }
        }
      }
      s.group.position.set(s.x, 0, s.z);
    }

    // Watchers & phantom
    let watcherNear = 99;
    this.caughtCooldown = Math.max(0, this.caughtCooldown - dt);
    if (this.watchersOn) {
      this.camera.updateMatrixWorld();
      this.projMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.projMat);
      for (const w of this.watchers) {
        if (w.level !== this.level) continue;
        const d = Math.hypot(w.x - this.pos.x, w.z - this.pos.z);
        watcherNear = Math.min(watcherNear, d);
        tmpV.set(w.x, 1.2, w.z);
        const seen = !this.feedRoom && this.frustum.containsPoint(tmpV) && (this.torchOn || d < 7);
        w.frozen = seen;
        if (!seen && d < 40) {
          const step = this.stepTowards(w, this.pos.x, this.pos.z, dt * (d > 18 ? 4.5 : 2.6));
          if (!walkable(w.level, w.x, w.z, 0.3)) { w.x -= step.dx / Math.max(0.001, Math.hypot(step.dx, step.dz)) * dt * 2.6; }
          w.yaw = Math.atan2(this.pos.x - w.x, this.pos.z - w.z);
        }
        w.model.position.set(w.x, 0, w.z);
        w.model.rotation.y = w.yaw;
        if (d < 1.1 && this.caughtCooldown <= 0) {
          this.caughtCooldown = 4;
          this.callbacks.onCaught('watcher');
          this.respawnWatcher(w);
        } else if (d > 60) this.respawnWatcher(w);
      }
    }
    if (this.phantom) {
      const visible = this.time < this.phantom.until && this.phantom.level === this.visibleLevel;
      this.phantom.model.visible = visible;
      this.phantom.model.position.y = 0.05 + Math.sin(this.time * 2) * 0.05;
      this.phantom.model.rotation.y = Math.atan2(this.camera.position.x - this.phantom.x, this.camera.position.z - this.phantom.z);
      if (visible && this.phantom.level === this.level && Math.hypot(this.phantom.x - this.pos.x, this.phantom.z - this.pos.z) < 1.4 && this.caughtCooldown <= 0) {
        this.caughtCooldown = 4; this.phantom.until = 0; this.callbacks.onCaught('phantom');
      }
    }

    const hereRoom = this.feedRoom ? ROOM_BY_ID[this.feedRoom] : roomAt(this.level, this.pos.x, this.pos.z);
    const outdoor = hereRoom?.collection === 'courtyard';
    if (outdoor !== this.outdoor) this.applyOutdoor(outdoor);

    this.updateCamera(dt);
    this.updateLights(dt);

    this.snapshotTimer -= dt;
    if (this.snapshotTimer <= 0 || wasLevel !== this.level) {
      this.snapshotTimer = 0.08;
      const room = roomAt(this.level, this.pos.x, this.pos.z);
      // Nearest artwork wins, so walking up to any painting inspects that painting.
      let anchor: Anchor | null = null; let best = Infinity;
      for (const a of this.levels.get(this.level)?.anchors ?? []) {
        const d = Math.min(Math.hypot(a.standX - this.pos.x, a.standZ - this.pos.z), Math.hypot(a.x - this.pos.x, a.z - this.pos.z) + 0.4);
        if (d < 3.4 && d < best) { best = d; anchor = a; }
      }
      const stairs = room ? stairsInRoom(room.id).filter(o => Math.hypot(o.here.x - this.pos.x, o.here.z - this.pos.z) < 3.2).map(o => ({ id: o.stair.id, name: o.stair.name, toLevel: o.there.level })) : [];
      let nearSeal: string | null = null;
      for (const [id, s] of this.seals) if (s.level === this.level && Math.hypot(s.x - this.pos.x, s.z - this.pos.z) < 3.1) nearSeal = id;
      this.callbacks.onPlayer({ level: this.level, room: room?.id ?? '', x: this.pos.x, z: this.pos.z, yaw: this.facing, camYaw: this.camYaw, gait: this.gaitLabel, anchor, stairs, nearSeal, watcherNear });
    }
  }

  private applyOutdoor(outdoor: boolean) {
    this.outdoor = outdoor;
    const world = this.levels.get(this.visibleLevel);
    if (outdoor && this.mode !== 'story') {
      this.scene.fog = new THREE.Fog('#e9d3b0', 120, 520);
      this.sun.color.set('#ffd9a6'); this.sun.intensity = 2.6;
      this.sun.position.set(130, 70, 85); this.sun.target.position.set(8, 0, 0);
      this.sun.castShadow = this.quality !== 'low';
      this.hemi.color.set('#cfe2ff'); this.hemi.groundColor.set('#a08a6a'); this.hemi.intensity = 0.9;
      this.renderer.toneMappingExposure = 0.95;
      for (const mesh of world?.group.children ?? []) { mesh.castShadow = true; mesh.receiveShadow = true; }
    } else {
      this.sun.castShadow = false;
      this.sun.color.set('#fff1d6'); this.sun.position.set(40, 80, 30);
      this.hemi.color.set('#fff7ea'); this.hemi.groundColor.set('#5a4a3a');
      this.renderer.toneMappingExposure = this.mode === 'story' ? 0.95 : 0.92;
      this.showLevel(this.visibleLevel);
    }
  }

  private updateWalker(w: Walker, dt: number) {
    const step = w.path[0];
    if (!step) {
      if (driveRig(w.model, dt, { speed: 0 }) === null) animatePerson(w.model, 0, 0);
      w.idle -= dt;
      if (w.idle <= 0 && !w.responding) {
        // Patrol: wander to a random point in the post room or a neighbour.
        const target = Math.random() < 0.7 ? w.room : w.home;
        const room = ROOM_BY_ID[target];
        const [x0, x1, z0, z1] = room.rect;
        const tx = x0 + 1.5 + Math.random() * (x1 - x0 - 3); const tz = z0 + 1.5 + Math.random() * (z1 - z0 - 3);
        if (walkable(room.level, tx, tz)) w.path = findPath(w.room, target, tx, tz) ?? [];
        w.idle = 3 + Math.random() * 6;
      }
    } else if (step.kind === 'stair') {
      w.level = step.to.level; w.room = step.to.room; w.x = step.to.x; w.z = step.to.z + 1.8;
      w.path.shift();
      w.model.visible = w.level === this.visibleLevel;
    } else {
      const res = this.stepTowards(w, step.x, step.z, dt * w.speed);
      if (Math.hypot(res.dx, res.dz) > 0.01) w.yaw = Math.atan2(res.dx, res.dz);
      if (res.arrived) {
        w.room = step.room; w.path.shift();
        if (!w.path.length && w.responding) { w.responding = false; w.speed = 1.3; this.callbacks.onGuardArrived(w.id, w.room); }
      }
      w.phase += dt * w.speed * 2.2;
      if (driveRig(w.model, dt, { speed: w.speed }) === null) animatePerson(w.model, w.phase, Math.min(1.3, w.speed / 3));
    }
    w.model.position.set(w.x, 0, w.z);
    w.model.rotation.y = w.yaw;
  }

  private updateVisitors(world: LevelWorld, dt: number) {
    const { crowd, agents } = world.visitors;
    for (const a of agents) {
      if (a.wait > 0) { a.wait -= dt; continue; }
      const res = this.stepTowards(a, a.tx, a.tz, dt * a.speed);
      if (!walkable(world.level, a.x, a.z, 0.25)) { a.x -= res.dx * 0.02; a.z -= res.dz * 0.02; a.wait = 0.5; a.tx = a.x; a.tz = a.z; }
      if (res.arrived) {
        a.wait = 2 + Math.random() * 7;
        const [x0, x1, z0, z1] = ROOM_BY_ID[a.room].rect;
        if (a.crowd) { a.tx = a.crowd.x + (Math.random() - 0.5) * a.crowd.rx * 2; a.tz = a.crowd.z + (Math.random() - 0.5) * a.crowd.rz * 2; }
        else { a.tx = x0 + 1.3 + Math.random() * (x1 - x0 - 2.6); a.tz = z0 + 1.3 + Math.random() * (z1 - z0 - 2.6); }
        if (!walkable(world.level, a.tx, a.tz, 0.3)) { a.tx = a.x; a.tz = a.z; }
        // While pausing, look at the artwork or the nearest wall.
        if (a.crowd) a.yaw = Math.atan2(a.crowd.fx - a.x, a.crowd.fz - a.z);
        else {
          const d = [a.z - z0, x1 - a.x, z1 - a.z, a.x - x0];
          const i = d.indexOf(Math.min(...d));
          a.yaw = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][i];
        }
      }
    }
    crowd.setView?.(this.camera.position.x, this.camera.position.z);
    crowd.sync(dt);
  }

  private updateCamera(dt: number) {
    if (this.cine) {
      this.camera.position.copy(this.cine.pos);
      this.camera.lookAt(this.cine.look);
      if (Math.abs(this.camera.fov - this.cine.fov) > 0.01) { this.camera.fov = this.cine.fov; this.camera.updateProjectionMatrix(); }
      return;
    }
    if (this.feedRoom) {
      const world = this.levels.get(ROOM_BY_ID[this.feedRoom].level);
      const mount = world?.cctv.get(this.feedRoom);
      if (mount) {
        const sweep = Math.sin(this.time * 0.35) * 0.25;
        const dir = new THREE.Vector3().subVectors(mount.target, mount.position);
        dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, sweep);
        // Sit just in front of the camera housing, or the feed shows the inside of its own dome.
        this.camera.position.copy(mount.position).addScaledVector(dir.clone().normalize(), 0.45);
        this.camera.lookAt(mount.position.clone().add(dir));
        this.camera.fov = 72; this.camera.updateProjectionMatrix();
      }
      return;
    }
    // Sprinting widens the lens and pulls the camera back a touch, like GTA.
    const fov = 60 + this.sprintBlend * 9;
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-6 * dt)); this.camera.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt);
    const shakeY = this.shake > 0 ? Math.sin(this.time * 70) * this.shake * 0.25 : 0;
    if (this.firstPerson !== this.wasFirstPerson) { this.viewEase = 0.35; this.wasFirstPerson = this.firstPerson; }
    this.viewEase = Math.max(0, this.viewEase - dt);
    if (this.firstPerson) {
      const headBob = this.loco.bob * 0.7 + this.jumpY;
      // Eyes sit just below the top of this guard's head, whatever their height.
      const eye = ((this.player.userData.height as number | undefined) ?? 1.78) * 0.935;
      const y = eye + headBob + shakeY;
      // Dolly into the head when switching from third person instead of cutting.
      if (this.viewEase > 0) this.camera.position.lerp(new THREE.Vector3(this.pos.x, y, this.pos.z), 1 - Math.exp(-16 * dt));
      else this.camera.position.set(this.pos.x, y, this.pos.z);
      this.camera.lookAt(this.pos.x + Math.sin(this.camYaw) * 5, y - Math.sin(this.pitch) * 5, this.pos.z + Math.cos(this.camYaw) * 5);
      return;
    }
    // Smoothed follow point (slight lag sells the motion) with an over-the-shoulder offset.
    this.camTarget.x += (this.pos.x - this.camTarget.x) * (1 - Math.exp(-14 * dt));
    this.camTarget.z += (this.pos.z - this.camTarget.z) * (1 - Math.exp(-14 * dt));
    this.camTarget.y += (1.55 + this.jumpY * 0.6 - this.camTarget.y) * (1 - Math.exp(-10 * dt));
    const rx = -Math.cos(this.camYaw); const rz = Math.sin(this.camYaw); // camera's right
    const shoulder = 0.42;
    const pivotX = this.camTarget.x + rx * shoulder; const pivotZ = this.camTarget.z + rz * shoulder;
    const shoulderClear = walkable(this.level, pivotX, pivotZ, 0.35);
    const baseX = shoulderClear ? pivotX : this.camTarget.x; const baseZ = shoulderClear ? pivotZ : this.camTarget.z;
    const target = new THREE.Vector3(baseX, this.camTarget.y + shakeY, baseZ);
    const ox = -Math.sin(this.camYaw); const oz = -Math.cos(this.camYaw);
    const want = this.camDist + this.sprintBlend * 0.7;
    let d = 0.4;
    while (d < want && walkable(this.level, baseX + ox * (d + 0.35), baseZ + oz * (d + 0.35), 0.25)) d += 0.2;
    const room = roomAt(this.level, this.pos.x, this.pos.z);
    const maxY = room ? room.height - 0.6 : 6;
    const horiz = Math.cos(this.pitch) * d;
    const desired = new THREE.Vector3(baseX + ox * horiz, THREE.MathUtils.clamp(target.y + 0.12 + Math.sin(this.pitch) * d, 0.35, maxY), baseZ + oz * horiz);
    // Pull in instantly when blocked, ease out when the way clears.
    const closer = desired.distanceTo(target) < this.camera.position.distanceTo(target);
    this.camera.position.lerp(desired, 1 - Math.exp(-(closer ? 30 : 9) * dt));
    if (this.pitch < 0) target.y += -this.pitch * 2.2;
    this.camera.lookAt(target);
    // Against a wall the boom collapses: hide the body so it never fills the screen.
    if (d < 1.4) { this.player.visible = false; this.blob.visible = false; }
  }

  private updateLights(dt: number) {
    this.flicker = Math.max(0, this.flicker - dt);
    const flick = this.flicker > 0 ? (Math.random() > 0.55 ? 0.1 : 1) : 1;
    this.lightTimer -= dt;
    const viewLevel = this.visibleLevel;
    const useCam = this.feedRoom || this.cine;
    const cx = useCam ? this.camera.position.x : this.pos.x; const cz = useCam ? this.camera.position.z : this.pos.z;
    if (this.lightTimer <= 0) {
      this.lightTimer = 0.35;
      const rooms = roomsOnLevel(viewLevel)
        .map(room => ({ room, d: Math.hypot(roomCentre(room)[0] - cx, roomCentre(room)[1] - cz) }))
        .sort((a, b) => a.d - b.d).slice(0, this.roomLights.length);
      this.roomLights.forEach((light, i) => {
        const entry = rooms[i];
        if (!entry) { light.userData.base = 0; return; }
        const [rx, rz] = roomCentre(entry.room);
        const theme = THEMES[COLLECTIONS[entry.room.collection].theme];
        light.position.set(rx, entry.room.height - 1.2, rz);
        light.color.set(this.mode === 'story' ? '#6d86b8' : theme.light);
        light.userData.color = light.color.clone();
        light.distance = Math.max(18, Math.hypot(entry.room.rect[1] - entry.room.rect[0], entry.room.rect[3] - entry.room.rect[2]) * 0.9);
        light.userData.base = this.mode === 'story' ? 1.4 : 16 * (entry.room.height > 9 ? 1.5 : 1);
      });
      // Spotlight the nearest highlight.
      const anchor = this.levels.get(viewLevel)?.anchors.filter(a => a.item.shape !== 'space')
        .map(a => ({ a, d: Math.hypot(a.x - cx, a.z - cz) })).sort((p, q) => p.d - q.d)[0];
      if (anchor && anchor.d < 22) {
        this.spot.position.set(anchor.a.standX, Math.min(ROOM_BY_ID[anchor.a.room].height - 0.6, 6.5), anchor.a.standZ);
        this.spot.target.position.set(anchor.a.x, anchor.a.y ?? 1.6, anchor.a.z);
        this.spot.userData.base = this.mode === 'story' ? 8 : 34;
      } else this.spot.userData.base = 0;
    }
    const preset = LIGHTING[this.lighting];
    const dark = Math.max(this.mood.dark, preset.dark);
    const warm = preset.warm * (1 - this.mood.dark);
    for (const light of this.roomLights) {
      light.intensity = THREE.MathUtils.lerp(light.intensity, (this.outdoor ? 0 : light.userData.base ?? 0) * flick * (1 - 0.72 * dark) * (1 - 0.12 * warm), 1 - Math.exp(-6 * dt));
      if (light.userData.color) light.color.copy(light.userData.color).lerp(this.warmTint, warm).lerp(this.nightTint, dark * 0.85);
    }
    if (!this.outdoor) {
      this.hemi.intensity = this.hemiBase * (1 - 0.7 * dark) * (1 - 0.25 * warm);
      this.hemi.color.copy(HEMI_DAY).lerp(HEMI_EVENING, warm);
      if (this.mode !== 'story') this.scene.environmentIntensity = 0.4 * (1 - 0.8 * preset.dark) * (1 - 0.4 * warm);
      this.renderer.toneMappingExposure = (this.mode === 'story' ? 0.95 : 0.92) * (1 - 0.18 * dark);
    }
    const alarm = Math.max(this.mood.alarm, preset.alarm);
    if (this.mood.alarm > 0) this.alarmLight.position.copy(this.mood.at);
    else if (preset.alarm > 0) this.alarmLight.position.set(this.pos.x, 3.2, this.pos.z);
    this.alarmLight.intensity = alarm > 0 ? alarm * 26 * (0.35 + 0.65 * Math.max(0, Math.sin(this.time * 5.5))) : 0;
    this.spot.intensity = THREE.MathUtils.lerp(this.spot.intensity, (this.spot.userData.base ?? 0) * flick, 1 - Math.exp(-4 * dt));
    if (this.mode === 'story') {
      const on = this.torchOn && !this.feedRoom;
      const dir = new THREE.Vector3(Math.sin(this.camYaw), -0.12 - (this.firstPerson ? Math.sin(this.pitch) : 0), Math.cos(this.camYaw));
      // Dim the beam when something solid is close in front (a plinth, a wall): at full power
      // pale marble a metre away burned to white. March the floor plan along the beam.
      let reach = 8;
      for (let d = 0.6; d < 8; d += 0.4) if (!walkable(this.level, this.pos.x + dir.x * d, this.pos.z + dir.z * d, 0.05)) { reach = d; break; }
      const near = THREE.MathUtils.clamp(Math.pow(reach / 5, 1.4), 0.12, 1);
      this.torchNear = THREE.MathUtils.lerp(this.torchNear, near, 1 - Math.exp(-8 * dt));
      this.torch.intensity = on ? 46 * this.torchNear * (this.flicker > 0 ? flick : 1) : 0;
      this.torch.position.set(this.pos.x + dir.x * 0.3, 1.5, this.pos.z + dir.z * 0.3);
      this.torch.target.position.set(this.pos.x + dir.x * 8, 1.5 + dir.y * 8, this.pos.z + dir.z * 8);
    }
  }

  private nextAtlasUpgrade = 0;
  private loop = (now: number) => {
    if(this.disposed)return;
    if(this.quality==='high' && !this.cine && now>this.nextAtlasUpgrade){this.nextAtlasUpgrade=now+15000;upgradeCollectionAtlases();}
    crowdTime.value = now / 1000;
    this.acc += Math.min((now - this.last) / 1000, 0.25);
    this.last = now;
    let steps = 0;
    while (this.acc >= FIXED && steps < 8) { this.update(FIXED); tickCharacters(FIXED); this.acc -= FIXED; steps += 1; }
    if (steps >= 8) this.acc = 0;
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };

  // ── Cinematic opening API ─────────────────────────────────────────────────
  /** Data the camera rail needs, read from the live world (null until loaded). */
  introRailInput(): RailInput | null {
    const mona = this.getAnchor('mona-lisa'); const cana = this.getAnchor('cana');
    if (!this.ready || !mona || !cana) return null;
    const mount = this.levels.get(1)?.cctv.get('711');
    return {
      mona: { x: mona.x, z: mona.z, standX: mona.standX, standZ: mona.standZ, y: mona.y ?? 1.75 },
      cana: { x: cana.x, z: cana.z, standX: cana.standX, standZ: cana.standZ, y: cana.y ?? 3.6 },
      cctv: mount ? { position: [mount.position.x, mount.position.y, mount.position.z], target: [mount.target.x, mount.target.y, mount.target.z] } : null,
      follow: { distance: this.camDist, pitch: 0.18, height: 1.55, shoulder: 0.42 },
    };
  }

  /** Floor test on a level, for planning camera moves. */
  isClear(level: Level, x: number, z: number, margin: number) { return walkable(level, x, z, margin); }

  /** Drive the camera from outside (null hands it back to the player rig). */
  setCinematicPose(pose: CameraPose | null) {
    if (!pose) { this.cine = null; return; }
    if (!this.cine) this.cine = { level: pose.level, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: pose.fov };
    this.cine.level = pose.level; this.cine.pos.copy(pose.pos); this.cine.look.copy(pose.look); this.cine.fov = pose.fov;
    if (this.ready && pose.level !== this.visibleLevel) this.showLevel(pose.level);
    if (this.grandDoors) this.grandDoors.group.visible = this.visibleLevel === 1;
  }


  /** Upper-body gesture on the player's guard (answering the radio, reaching toward a painting). */
  playerGesture(name: 'idle_radio' | 'interact', seconds: number) {
    (this.player.userData.rig as CharacterRig | undefined)?.playGesture(name, seconds);
  }

  /** Lighting mood for free roam and the day shift: day, evening, night or an alarm drill. */
  setLighting(mood: LightingMood) {
    if (this.mode === 'story') return;
    this.lighting = mood;
    setSkyMood(LIGHTING[mood].sky);
  }
  getLighting() { return this.lighting; }

  /**
   * Day Shift theft: the main work in a gallery leaves its frame or plinth and a
   * notice takes its place. null puts it back. Returns the work's title.
   */
  setMissing(roomId: string | null): string | null {
    if (this.missing) {
      const { anchor, sign } = this.missing;
      if (anchor.mesh) anchor.mesh.visible = true;
      if (anchor.object) anchor.object.visible = true;
      sign.removeFromParent();
      sign.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.MeshBasicMaterial).map?.dispose(); (o.material as THREE.Material).dispose(); } });
      this.missing = null;
    }
    if (!roomId) return null;
    const candidates: Anchor[] = [];
    for (const world of this.levels.values()) for (const a of world.anchors) if (a.room === roomId && (a.mesh || a.object)) candidates.push(a);
    // Prefer the room's highlight sculpture or crown; otherwise its largest painting.
    const area = (a: Anchor) => { const g = a.mesh?.geometry as THREE.PlaneGeometry | undefined; return g?.parameters ? g.parameters.width * g.parameters.height : 0; };
    const anchor = candidates.find(a => a.object) ?? candidates.sort((a, b) => area(b) - area(a))[0];
    const world = anchor && this.levels.get(anchor.level);
    if (!anchor || !world) return null;
    if (anchor.mesh) anchor.mesh.visible = false;
    if (anchor.object) anchor.object.visible = false;
    const sign = new THREE.Group();
    const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.42), new THREE.MeshBasicMaterial({ map: labelTexture(['Temporarily removed', 'Security investigation in progress'], 768, 360, '#f3efe6', '#1d1b18') }));
    if (anchor.mesh) {
      // On the empty wall, where the canvas hung.
      notice.position.copy(anchor.mesh.position); notice.rotation.copy(anchor.mesh.rotation);
      notice.position.x += Math.sin(anchor.mesh.rotation.y) * 0.02; notice.position.z += Math.cos(anchor.mesh.rotation.y) * 0.02;
    } else {
      // A free-standing notice on the empty plinth, facing the visitor path.
      const yaw = anchor.facing + Math.PI;
      notice.position.set(anchor.x, 1.35, anchor.z); notice.rotation.y = yaw;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), new THREE.MeshBasicMaterial({ color: '#2b2b2b' }));
      post.position.set(anchor.x, 0.75, anchor.z); sign.add(post);
      // Yellow tape around the plinth.
      const tape = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.025, 6, 40), new THREE.MeshBasicMaterial({ color: '#f2c230' }));
      tape.rotation.x = Math.PI / 2; tape.position.set(anchor.x, 0.95, anchor.z); sign.add(tape);
    }
    sign.add(notice);
    world.group.add(sign);
    this.missing = { anchor, sign };
    return anchor.item.title;
  }

  /** A pulsing alarm light in the middle of a room (null switches it off). */
  setRoomAlarm(roomId: string | null, strength = 0.7) {
    const room = roomId ? ROOM_BY_ID[roomId] : null;
    if (!room) { this.setMood(this.mood.dark, 0); return; }
    const [x, z] = roomCentre(room);
    this.setMood(this.mood.dark, strength, { x, y: 3.2, z });
  }

  /** After-hours darkness (0–1) and a pulsing alarm light (0–1) at a point. */
  setMood(dark: number, alarm = 0, at?: { x: number; y: number; z: number }) {
    this.mood.dark = THREE.MathUtils.clamp(dark, 0, 1);
    this.mood.alarm = THREE.MathUtils.clamp(alarm, 0, 1);
    if (at) this.mood.at.set(at.x, at.y, at.z);
  }

  /** Ceremonial doors on the Salle des États (Room 711) threshold; null removes them. */
  setIntroDoors(open: number | null) {
    if (open === null) {
      if (this.grandDoors) { this.scene.remove(this.grandDoors.group); this.grandDoors.dispose(); this.grandDoors = null; }
      return;
    }
    if (!this.grandDoors) {
      const door = DOORS.find(d => d.id === '700~711');
      if (!door) return;
      this.grandDoors = createGrandDoors(door.x, door.z, door.width, doorHeight(door));
      this.scene.add(this.grandDoors.group);
    }
    this.grandDoors.group.visible = this.visibleLevel === 1;
    this.grandDoors.setOpen(open);
  }

  /** Living Canvas: tint a masterpiece in the world by its simulated condition (0–100). */
  setArtworkCondition(id: string, condition: number) {
    const mesh = this.getAnchor(id)?.mesh;
    if (!mesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const wear = THREE.MathUtils.clamp((100 - condition) / 60, 0, 1);
    mat.color.set('#ffffff').lerp(new THREE.Color('#b59a6a'), wear * 0.75);
    mat.roughness = 0.6 + wear * 0.3;
  }

  /** End the opening: place the Guardian where the rail ends and give back control. */
  beginGameplayAt(x: number, z: number, yaw: number) {
    const [fx, fz] = this.freeNear(1, x, z);
    this.setIntroDoors(null);
    this.setMood(0, 0);
    this.teleport('711', fx, fz, yaw);
    this.camTarget.set(fx, 1.55, fz);
    this.pitch = 0.18;
    this.cine = null;
  }

  dispose() {
    this.disposed = true;
    clearCharacters();
    this.releaseMouse();
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointermove', this.onMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.onDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    setNightMaterials(false);
    this.setIntroDoors(null);
    this.composer?.dispose();
    this.renderer.dispose();
    this.container.removeChild(this.renderer.domElement);
  }
}

const WATCHER_MAT = new THREE.MeshStandardMaterial({ color: '#ece6da', roughness: 0.4, metalness: 0.05 });
const PHANTOM_MAT = new THREE.MeshStandardMaterial({ color: '#070709', roughness: 0.95, emissive: '#12020a', emissiveIntensity: 0.6 });

export { STAIRS };
