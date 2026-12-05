import * as THREE from 'three';

// Procedural ceremonial double doors for the threshold of the Salle des États.
// They exist only during the opening sequence: the real doorway in the game
// layout is an open arch, so the doors are removed when the player takes control.
// The carved, gilded panels are painted into a canvas texture (no external asset).

let doorTexture: THREE.CanvasTexture | null = null;

function carvedPanelTexture() {
  if (doorTexture) return doorTexture;
  const w = 512; const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Dark walnut with vertical grain.
  const wood = ctx.createLinearGradient(0, 0, w, 0);
  wood.addColorStop(0, '#2b1a0f'); wood.addColorStop(0.5, '#3d2616'); wood.addColorStop(1, '#2a190e');
  ctx.fillStyle = wood; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i += 1) {
    ctx.strokeStyle = `rgba(${Math.random() > 0.5 ? '18,10,5' : '80,52,30'},${0.05 + Math.random() * 0.08})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    const x = Math.random() * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.7, x + 3, h); ctx.stroke();
  }
  const gold = (alpha = 1) => `rgba(201,162,74,${alpha})`;
  const moulding = (x: number, y: number, pw: number, ph: number) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 10; ctx.strokeRect(x + 4, y + 5, pw, ph);
    ctx.strokeStyle = gold(); ctx.lineWidth = 7; ctx.strokeRect(x, y, pw, ph);
    ctx.strokeStyle = gold(0.55); ctx.lineWidth = 2; ctx.strokeRect(x + 14, y + 14, pw - 28, ph - 28);
    // Corner leaves.
    ctx.fillStyle = gold(0.9);
    for (const [cx, cy] of [[x, y], [x + pw, y], [x, y + ph], [x + pw, y + ph]]) { ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill(); }
  };
  const rosette = (cx: number, cy: number, r: number) => {
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#f3dc95'); g.addColorStop(0.55, '#c9a24a'); g.addColorStop(1, '#6e5222');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,24,8,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.25, cy + Math.sin(a) * r * 0.25); ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2); ctx.stroke();
  };
  moulding(56, 60, w - 112, 300);
  rosette(w / 2, 210, 70);
  moulding(56, 400, w - 112, 120);
  moulding(56, 560, w - 112, 400);
  rosette(w / 2, 760, 54);
  // Laurel garland across the middle rail.
  ctx.strokeStyle = gold(0.85); ctx.lineWidth = 3;
  for (let i = 0; i < 9; i += 1) { const x = 90 + i * 42; ctx.beginPath(); ctx.ellipse(x, 460, 14, 6, (i % 2 ? 0.5 : -0.5), 0, Math.PI * 2); ctx.stroke(); }
  doorTexture = new THREE.CanvasTexture(canvas);
  doorTexture.colorSpace = THREE.SRGBColorSpace;
  doorTexture.anisotropy = 4;
  return doorTexture;
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,214,150,0)'); g.addColorStop(0.5, 'rgba(255,224,170,1)'); g.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
  const v = ctx.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, 'rgba(0,0,0,0.6)'); v.addColorStop(0.7, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = v; ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GrandDoors {
  group: THREE.Group;
  /** 0 = closed, 1 = fully open. */
  setOpen(t: number): void;
  dispose(): void;
}

/**
 * Doors set in a wall that runs along z at `x`, centred on `z`, opening toward −x.
 */
export function createGrandDoors(x: number, z: number, width: number, height: number): GrandDoors {
  const group = new THREE.Group();
  const tex = carvedPanelTexture();
  const leafMat = new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? '#ffffff' : '#3d2616', roughness: 0.48, metalness: 0.25 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: '#24160c', roughness: 0.7 });
  const leafW = width / 2 - 0.02; const depth = 0.14;
  const geo = new THREE.BoxGeometry(depth, height, leafW);
  // BoxGeometry face order: +x, −x, +y, −y, +z, −z; the decorated faces are ±x.
  const faceMats = [leafMat, leafMat, edgeMat, edgeMat, edgeMat, edgeMat];
  const pivots: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, z + side * width / 2);
    const leaf = new THREE.Mesh(geo, faceMats);
    leaf.position.set(0, height / 2, -side * leafW / 2);
    leaf.castShadow = true; leaf.receiveShadow = true;
    // Gilded handle.
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), new THREE.MeshStandardMaterial({ color: '#d8b25a', metalness: 0.9, roughness: 0.25 }));
    handle.position.set(depth / 2 + 0.06, height * 0.46, -side * (leafW - 0.25));
    pivot.add(leaf, handle);
    group.add(pivot);
    pivots.push(pivot);
  }
  // Light spilling through the gap as the doors part.
  const glowTex = glowTexture();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.1, height * 1.05),
    new THREE.MeshBasicMaterial({ map: glowTex ?? undefined, color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  glow.rotation.y = Math.PI / 2;
  glow.position.set(x - 0.4, height / 2, z);
  const light = new THREE.PointLight('#ffc983', 0, 22, 1.3);
  light.position.set(x - 2.5, height * 0.55, z);
  group.add(glow, light);

  return {
    group,
    setOpen(t) {
      const a = Math.max(0, Math.min(1, t));
      const angle = a * a * (3 - 2 * a) * 1.72; // ≈ 98°
      pivots[0].rotation.y = -angle; // leaf at z − w/2 swings toward −x
      pivots[1].rotation.y = angle;
      const spill = Math.sin(Math.min(1, a * 1.25) * Math.PI);
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.75 * spill;
      light.intensity = 40 * Math.min(1, a * 2) * (0.55 + 0.45 * spill);
    },
    dispose() {
      geo.dispose(); leafMat.dispose(); edgeMat.dispose();
      glow.geometry.dispose(); (glow.material as THREE.Material).dispose(); glowTex?.dispose();
      light.dispose();
    },
  };
}
