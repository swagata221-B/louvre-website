import * as THREE from 'three';
import type { Highlight, PaintingStyle } from './data';

// Procedural, project-authored textures. Everything is drawn on canvases at
// runtime so the museum needs no texture downloads.

export function rng(seed: string | number) {
  let h = typeof seed === 'number' ? seed : [...seed].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261);
  return () => {
    h |= 0; h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;
const cache = new Map<string, THREE.Texture>();

function canvasTexture(key: string, size: number, draw: (ctx: Ctx, size: number) => void, repeat = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  cache.set(key, texture);
  return texture;
}

/**
 * A linear (non-colour) map derived from a colour texture's luminance, for
 * roughness or bump. `remap` turns luminance 0–1 into the output value 0–1.
 */
export function derivedMap(src: THREE.Texture, kind: string, remap: (l: number) => number) {
  const key = `${kind}:${src.uuid}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const image = src.image as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = image.width; canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.max(0, Math.min(255, Math.round(remap((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255) * 255)));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(data, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = src.anisotropy;
  texture.wrapS = src.wrapS; texture.wrapT = src.wrapT;
  cache.set(key, texture);
  return texture;
}

function noise(ctx: Ctx, size: number, amount: number, seed: string, alpha = 0.06) {
  const r = rng(seed);
  for (let i = 0; i < amount; i += 1) {
    const v = r() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    const s = 1 + r() * 3;
    ctx.fillRect(r() * size, r() * size, s, s);
  }
}

function veins(ctx: Ctx, size: number, seed: string, color: string, count = 7, width = 1.2) {
  const r = rng(seed);
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i += 1) {
    ctx.lineWidth = width * (0.4 + r());
    ctx.beginPath();
    let x = r() * size; let y = r() * size;
    ctx.moveTo(x, y);
    for (let k = 0; k < 18; k += 1) {
      x += (r() - 0.35) * size * 0.12; y += (r() - 0.5) * size * 0.12;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

export const TEX = {
  parquet: (tone: 'warm' | 'honey' = 'warm') => canvasTexture(`parquet-${tone}`, 1024, (ctx, s) => {
    // Basket-weave oak: each board gets its own tone, long grain lines with
    // gentle waviness, occasional figure, and a dark bevelled seam.
    const base = tone === 'warm' ? [122, 76, 44] : [158, 112, 66];
    ctx.fillStyle = 'rgb(46,27,15)'; ctx.fillRect(0, 0, s, s);
    const r = rng(`parquet${tone}`);
    const cell = s / 4;
    for (let by = 0; by < 4; by += 1) for (let bx = 0; bx < 4; bx += 1) {
      const horizontal = (bx + by) % 2 === 0;
      for (let p = 0; p < 4; p += 1) {
        const k = (r() - 0.5) * 30;
        const x = bx * cell + (horizontal ? 0 : p * cell / 4);
        const y = by * cell + (horizontal ? p * cell / 4 : 0);
        const w = horizontal ? cell : cell / 4; const h = horizontal ? cell / 4 : cell;
        const tone0 = [base[0] + k, base[1] + k * 0.8, base[2] + k * 0.5];
        const grad = horizontal ? ctx.createLinearGradient(x, y, x, y + h) : ctx.createLinearGradient(x, y, x + w, y);
        grad.addColorStop(0, `rgb(${tone0.map(c => c - 6)})`); grad.addColorStop(0.5, `rgb(${tone0.map(c => c + 5)})`); grad.addColorStop(1, `rgb(${tone0.map(c => c - 8)})`);
        ctx.fillStyle = grad; ctx.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
        ctx.save(); ctx.beginPath(); ctx.rect(x + 1.5, y + 1.5, w - 3, h - 3); ctx.clip();
        const across = horizontal ? h : w; const along = horizontal ? w : h;
        for (let g = 0; g < 18; g += 1) {
          const o = r() * across; const amp = 0.6 + r() * 2.2; const freq = 0.01 + r() * 0.03; const ph = r() * 6;
          const dark = r() > 0.35;
          ctx.strokeStyle = dark ? `rgba(48,26,12,${0.08 + r() * 0.16})` : `rgba(255,226,180,${0.04 + r() * 0.06})`;
          ctx.lineWidth = 0.6 + r() * 1.3; ctx.beginPath();
          for (let t = 0; t <= along; t += 8) {
            const q = o + Math.sin(t * freq + ph) * amp;
            if (horizontal) { if (t === 0) ctx.moveTo(x + t, y + q); else ctx.lineTo(x + t, y + q); } else if (t === 0) ctx.moveTo(x + q, y + t); else ctx.lineTo(x + q, y + t);
          }
          ctx.stroke();
        }
        if (r() > 0.7) { // a knot or flame figure
          const fx = x + w * (0.2 + r() * 0.6); const fy = y + h * (0.2 + r() * 0.6);
          for (let ring = 6; ring > 0; ring -= 1) { ctx.strokeStyle = `rgba(52,28,14,${0.05 + ring * 0.015})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(fx, fy, horizontal ? ring * 5 : ring * 1.6, horizontal ? ring * 1.6 : ring * 5, 0, 0, Math.PI * 2); ctx.stroke(); }
        }
        ctx.restore();
        // Bevel: a light top-left edge and a dark bottom-right edge.
        ctx.strokeStyle = 'rgba(255,228,190,.10)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 2, y + h - 2); ctx.lineTo(x + 2, y + 2); ctx.lineTo(x + w - 2, y + 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(30,15,6,.45)'; ctx.beginPath(); ctx.moveTo(x + w - 2, y + 2); ctx.lineTo(x + w - 2, y + h - 2); ctx.lineTo(x + 2, y + h - 2); ctx.stroke();
      }
    }
    noise(ctx, s, 9000, 'pq', 0.04);
  }),
  marbleCheck: () => canvasTexture('marble-check', 512, (ctx, s) => {
    const n = 4; const c = s / n;
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
      ctx.fillStyle = (x + y) % 2 ? '#e9e3d6' : '#3a3633';
      ctx.fillRect(x * c, y * c, c, c);
    }
    veins(ctx, s, 'mc1', 'rgba(120,110,100,.35)', 14);
    veins(ctx, s, 'mc2', 'rgba(255,255,255,.12)', 10);
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2;
    for (let i = 0; i <= n; i += 1) { ctx.beginPath(); ctx.moveTo(i * c, 0); ctx.lineTo(i * c, s); ctx.moveTo(0, i * c); ctx.lineTo(s, i * c); ctx.stroke(); }
  }),
  marbleLight: (tint = '#e8e1d3') => canvasTexture(`marble-light-${tint}`, 512, (ctx, s) => {
    ctx.fillStyle = tint; ctx.fillRect(0, 0, s, s);
    veins(ctx, s, `ml${tint}`, 'rgba(140,128,112,.32)', 12, 1.4);
    veins(ctx, s, `ml2${tint}`, 'rgba(90,80,70,.18)', 6, 0.8);
    ctx.strokeStyle = 'rgba(70,60,50,.28)'; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, s / 2 - 2, s / 2 - 2); ctx.strokeRect(s / 2 + 1, 1, s / 2 - 2, s / 2 - 2);
    ctx.strokeRect(1, s / 2 + 1, s / 2 - 2, s / 2 - 2); ctx.strokeRect(s / 2 + 1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
  }),
  stoneFlag: (tint = '#cbbfa8') => canvasTexture(`stone-flag-${tint}`, 512, (ctx, s) => {
    ctx.fillStyle = tint; ctx.fillRect(0, 0, s, s);
    const r = rng(`sf${tint}`);
    const rows = 4;
    for (let y = 0; y < rows; y += 1) {
      let x = -r() * 80;
      while (x < s) {
        const w = 90 + r() * 110; const k = (r() - 0.5) * 24;
        ctx.fillStyle = `rgba(${k > 0 ? 255 : 0},${k > 0 ? 250 : 0},${k > 0 ? 235 : 0},${Math.abs(k) / 160})`;
        ctx.fillRect(x, y * s / rows, w, s / rows);
        ctx.strokeStyle = 'rgba(60,50,40,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x, y * s / rows, w, s / rows);
        x += w;
      }
    }
    noise(ctx, s, 6000, `sfn${tint}`, 0.08);
  }),
  terrazzo: () => canvasTexture('terrazzo', 512, (ctx, s) => {
    ctx.fillStyle = '#d6cfc2'; ctx.fillRect(0, 0, s, s);
    const r = rng('tz');
    const cols = ['#8d8478', '#b7ab98', '#6e675e', '#efe9de', '#a2896a'];
    for (let i = 0; i < 2600; i += 1) { ctx.fillStyle = cols[Math.floor(r() * cols.length)]; const d = 1 + r() * 5; ctx.beginPath(); ctx.ellipse(r() * s, r() * s, d, d * (0.5 + r() * 0.5), r() * 3, 0, 7); ctx.fill(); }
  }),
  mosaic: () => canvasTexture('mosaic', 512, (ctx, s) => {
    const r = rng('mosaic');
    const t = 8;
    for (let y = 0; y < s; y += t) for (let x = 0; x < s; x += t) {
      const edge = x < 48 || y < 48 || x > s - 56 || y > s - 56;
      const inner = Math.hypot(x - s / 2, y - s / 2) < 110;
      const base = edge ? ((Math.floor(x / 24) + Math.floor(y / 24)) % 2 ? '#2d2a26' : '#c9b48a') : inner ? (Math.floor(Math.atan2(y - s / 2, x - s / 2) * 4) % 2 ? '#9b3b2a' : '#e2d3b0') : '#e8dcc2';
      ctx.fillStyle = base; ctx.fillRect(x + 0.6, y + 0.6, t - 1.2, t - 1.2);
      ctx.fillStyle = `rgba(0,0,0,${r() * 0.12})`; ctx.fillRect(x + 0.6, y + 0.6, t - 1.2, t - 1.2);
    }
  }),
  plaster: (color: string) => canvasTexture(`plaster-${color}`, 512, (ctx, s) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, s, s);
    const r = rng(`plw${color}`);
    for (let i = 0; i < 70; i += 1) { // soft trowel clouds
      const x = r() * s; const y = r() * s; const rad = 18 + r() * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad); const v = r() > 0.5 ? 255 : 0;
      g.addColorStop(0, `rgba(${v},${v},${v},${0.025 + r() * 0.03})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      ctx.fillStyle = g; for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { ctx.save(); ctx.translate(ox, oy); ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2); ctx.restore(); }
    }
    noise(ctx, s, 2600, `pl${color}`, 0.05);
  }),
  damask: (color: string, accent: string) => canvasTexture(`damask-${color}-${accent}`, 256, (ctx, s) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = accent;
    const motif = (cx: number, cy: number, sc: number) => {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.moveTo(0, -40);
      ctx.bezierCurveTo(22, -30, 26, -6, 8, 6); ctx.bezierCurveTo(26, 16, 20, 36, 0, 44);
      ctx.bezierCurveTo(-20, 36, -26, 16, -8, 6); ctx.bezierCurveTo(-26, -6, -22, -30, 0, -40); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill();
      ctx.restore();
    };
    motif(s / 4, s / 4, 1); motif(3 * s / 4, 3 * s / 4, 1); motif(3 * s / 4, s / 4 - s / 2, 1); motif(3 * s / 4, s / 4 + s / 2, 1);
    noise(ctx, s, 1500, `dm${color}`, 0.05);
  }),
  ashlar: (tint: string, rough: boolean) => canvasTexture(`ashlar-${tint}-${rough}`, 512, (ctx, s) => {
    ctx.fillStyle = tint; ctx.fillRect(0, 0, s, s);
    const r = rng(`as${tint}`);
    const rows = rough ? 6 : 5;
    const h = s / rows;
    for (let y = 0; y < rows; y += 1) {
      let x = (y % 2) * -h * 0.8;
      while (x < s) {
        const w = h * (rough ? 0.9 + r() * 1.4 : 2);
        const k = (r() - 0.5) * (rough ? 40 : 14);
        ctx.fillStyle = `rgba(${k > 0 ? '255,245,225' : '0,0,0'},${Math.abs(k) / 120})`;
        ctx.fillRect(x, y * h, w, h);
        ctx.strokeStyle = rough ? 'rgba(40,32,24,.6)' : 'rgba(70,60,48,.3)';
        ctx.lineWidth = rough ? 4 : 1.5; ctx.strokeRect(x, y * h, w, h);
        x += w;
      }
    }
    noise(ctx, s, rough ? 12000 : 4000, `asn${tint}`, rough ? 0.16 : 0.06);
  }),
  sandstone: () => canvasTexture('sandstone', 512, (ctx, s) => {
    ctx.fillStyle = '#c9a877'; ctx.fillRect(0, 0, s, s);
    const r = rng('sand');
    ctx.strokeStyle = 'rgba(90,60,30,.28)'; ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke(); }
    // A band of incised glyph-like marks (decorative, not real hieroglyphs).
    ctx.fillStyle = 'rgba(80,50,25,.45)';
    for (let col = 0; col < 16; col += 1) {
      for (let row = 0; row < 3; row += 1) {
        const x = col * 32 + 6; const y = 136 + row * 34;
        const kind = Math.floor(r() * 5);
        if (kind === 0) ctx.fillRect(x, y, 18, 4);
        else if (kind === 1) { ctx.beginPath(); ctx.arc(x + 9, y + 9, 7, 0, 7); ctx.fill(); }
        else if (kind === 2) { ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(x + 9, y); ctx.lineTo(x + 18, y + 18); ctx.fill(); }
        else if (kind === 3) { ctx.fillRect(x + 6, y, 5, 20); ctx.fillRect(x, y + 4, 18, 3); }
        else { ctx.beginPath(); ctx.ellipse(x + 9, y + 10, 9, 4, 0, 0, 7); ctx.fill(); }
      }
    }
    noise(ctx, s, 9000, 'sandn', 0.1);
  }),
  glazedBrick: () => canvasTexture('glazed-brick', 512, (ctx, s) => {
    const r = rng('gb');
    const bh = 32; const bw = 64;
    for (let y = 0; y < s; y += bh) for (let x = -(y / bh % 2) * bw / 2; x < s; x += bw) {
      const band = Math.floor(y / bh) % 8;
      const col = band === 0 ? '#e9d7a2' : band === 7 ? '#c58b2e' : ['#1d4f73', '#2a6b8c', '#245d7d'][Math.floor(r() * 3)];
      ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x + 3, y + 3, bw - 10, 4);
    }
  }),
  boiserie: (base: string, gilt: string) => canvasTexture(`boiserie-${base}-${gilt}`, 512, (ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = gilt; ctx.lineWidth = 6;
    ctx.strokeRect(40, 40, s / 2 - 80, s - 80); ctx.strokeRect(s / 2 + 40, 40, s / 2 - 80, s - 80);
    ctx.lineWidth = 2; ctx.strokeRect(54, 54, s / 2 - 108, s - 108); ctx.strokeRect(s / 2 + 54, 54, s / 2 - 108, s - 108);
    ctx.fillStyle = gilt;
    for (const cx of [s / 4, 3 * s / 4]) { ctx.beginPath(); ctx.ellipse(cx, 70, 26, 10, 0, 0, 7); ctx.fill(); }
    noise(ctx, s, 2000, `bo${base}`, 0.04);
  }),
  coffered: (base: string, gilt: string) => canvasTexture(`coffer-${base}`, 512, (ctx, s) => {
    ctx.fillStyle = gilt; ctx.fillRect(0, 0, s, s);
    const n = 2; const c = s / n;
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
      const g = ctx.createLinearGradient(x * c, y * c, x * c + c, y * c + c);
      g.addColorStop(0, base); g.addColorStop(1, '#0d0d0d');
      ctx.fillStyle = g; ctx.fillRect(x * c + 26, y * c + 26, c - 52, c - 52);
      ctx.fillStyle = base; ctx.fillRect(x * c + 44, y * c + 44, c - 88, c - 88);
      ctx.fillStyle = gilt; ctx.beginPath(); ctx.arc(x * c + c / 2, y * c + c / 2, 24, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let p = 0; p < 8; p += 1) { ctx.beginPath(); ctx.ellipse(x * c + c / 2 + Math.cos(p) * 14, y * c + c / 2 + Math.sin(p) * 14, 6, 3, p, 0, 7); ctx.fill(); }
    }
  }),
  fresco: () => canvasTexture('fresco', 1024, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s * 0.6);
    g.addColorStop(0, '#f6e8c4'); g.addColorStop(0.45, '#9ec1dc'); g.addColorStop(1, '#4c6f93');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    const r = rng('fresco');
    for (let i = 0; i < 60; i += 1) {
      ctx.fillStyle = `rgba(255,250,240,${0.12 + r() * 0.25})`;
      ctx.beginPath(); ctx.ellipse(r() * s, r() * s, 40 + r() * 120, 20 + r() * 50, r() * 3, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 14; i += 1) {
      const x = s / 2 + (r() - 0.5) * s * 0.7; const y = s / 2 + (r() - 0.5) * s * 0.7;
      ctx.fillStyle = ['#c98f6a', '#8a3b2b', '#e6c9a0', '#3e5a8a'][i % 4];
      ctx.beginPath(); ctx.ellipse(x, y, 14 + r() * 10, 30 + r() * 20, r() * 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8c9a6'; ctx.beginPath(); ctx.arc(x, y - 34, 9, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = '#c99a3c'; ctx.lineWidth = 34; ctx.strokeRect(17, 17, s - 34, s - 34);
    ctx.strokeStyle = '#6e4c1a'; ctx.lineWidth = 4; ctx.strokeRect(40, 40, s - 80, s - 80);
  }, false),
  skylight: () => canvasTexture('skylight', 256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#f4f2ea'); g.addColorStop(1, '#dfe6ea');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(80,90,100,.55)'; ctx.lineWidth = 6;
    for (let i = 0; i <= 4; i += 1) { ctx.beginPath(); ctx.moveTo(i * s / 4, 0); ctx.lineTo(i * s / 4, s); ctx.moveTo(0, i * s / 4); ctx.lineTo(s, i * s / 4); ctx.stroke(); }
  }),
  tapestry: () => canvasTexture('tapestry', 512, (ctx, s) => {
    ctx.fillStyle = '#5a4a32'; ctx.fillRect(0, 0, s, s);
    const r = rng('tap');
    ctx.fillStyle = '#3e5b3a'; ctx.fillRect(30, 30, s - 60, s - 60);
    for (let i = 0; i < 260; i += 1) { ctx.fillStyle = ['#6f8a4a', '#2d4a2e', '#a88a4a', '#7a3a2a', '#d8c79a'][Math.floor(r() * 5)]; ctx.beginPath(); ctx.ellipse(40 + r() * (s - 80), 40 + r() * (s - 80), 4 + r() * 10, 3 + r() * 8, r() * 3, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#b8954c'; ctx.lineWidth = 10; ctx.strokeRect(20, 20, s - 40, s - 40);
    for (let y = 0; y < s; y += 3) { ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.fillRect(0, y, s, 1); }
  }),
  canopy: () => canvasTexture('canopy', 256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = '#e8c56a'; ctx.lineWidth = 5;
    const n = 6; const c = s / n;
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
      ctx.beginPath(); ctx.moveTo(x * c, y * c); ctx.lineTo(x * c + c, y * c); ctx.lineTo(x * c + c / 2, y * c + c); ctx.closePath(); ctx.stroke();
    }
  }),
  facade: () => canvasTexture('facade', 1024, (ctx, s) => {
    // Four bays of a Louvre-style courtyard façade: rusticated arcade, piano nobile with
    // pedimented windows between paired columns, attic storey and cornice.
    const stone = ctx.createLinearGradient(0, 0, 0, s);
    stone.addColorStop(0, '#e6dcc6'); stone.addColorStop(1, '#cfc2a6');
    ctx.fillStyle = stone; ctx.fillRect(0, 0, s, s);
    const bay = s / 4; const r = rng('facade');
    const ground = s * 0.62; const noble = s * 0.24; const attic = s * 0.09;
    for (let y = ground; y < s; y += 22) { ctx.fillStyle = 'rgba(80,66,44,.28)'; ctx.fillRect(0, y, s, 2); }
    ctx.fillStyle = 'rgba(80,66,44,.35)'; ctx.fillRect(0, ground - 14, s, 14); ctx.fillRect(0, noble - 18, s, 18); ctx.fillRect(0, attic - 10, s, 10);
    ctx.fillStyle = '#f0e8d6'; ctx.fillRect(0, ground - 22, s, 8); ctx.fillRect(0, noble - 26, s, 8); ctx.fillRect(0, attic - 16, s, 6);
    for (let b = 0; b < 4; b += 1) {
      const cx = b * bay + bay / 2;
      // Arcade
      ctx.fillStyle = '#2b2a2c'; ctx.beginPath(); ctx.moveTo(cx - bay * 0.28, s); ctx.lineTo(cx - bay * 0.28, ground + 70); ctx.arc(cx, ground + 70, bay * 0.28, Math.PI, 0); ctx.lineTo(cx + bay * 0.28, s); ctx.fill();
      ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, ground + 70, bay * 0.3, Math.PI, 0); ctx.stroke();
      // Piano nobile window
      const wx = cx - bay * 0.16; const ww = bay * 0.32; const wy = noble + 40; const wh = ground - noble - 90;
      ctx.fillStyle = '#1f2a33'; ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = 'rgba(255,215,150,.18)'; ctx.fillRect(wx + 4, wy + wh * 0.55, ww - 8, wh * 0.45);
      ctx.strokeStyle = '#d9cdb0'; ctx.lineWidth = 3; for (let k = 1; k < 4; k += 1) { ctx.beginPath(); ctx.moveTo(wx, wy + wh * k / 4); ctx.lineTo(wx + ww, wy + wh * k / 4); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
      ctx.strokeStyle = '#f3ecdc'; ctx.lineWidth = 7; ctx.strokeRect(wx - 6, wy - 6, ww + 12, wh + 12);
      ctx.fillStyle = '#f3ecdc';
      if (b % 2) { ctx.beginPath(); ctx.moveTo(wx - 16, wy - 14); ctx.lineTo(wx + ww / 2, wy - 50); ctx.lineTo(wx + ww + 16, wy - 14); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(wx + ww / 2, wy - 12, ww / 2 + 14, Math.PI, 0); ctx.lineTo(wx + ww + 14, wy - 8); ctx.lineTo(wx - 14, wy - 8); ctx.fill(); }
      // Paired columns
      for (const side of [-1, 1]) for (const k of [0, 1]) {
        const px = b * bay + (side < 0 ? 10 + k * 22 : bay - 32 - k * 22);
        const g = ctx.createLinearGradient(px, 0, px + 16, 0); g.addColorStop(0, '#d8ccb0'); g.addColorStop(0.5, '#f6efe0'); g.addColorStop(1, '#c9bb9c');
        ctx.fillStyle = g; ctx.fillRect(px, noble - 10, 16, ground - noble - 10);
        ctx.fillStyle = '#efe6d2'; ctx.fillRect(px - 4, noble - 14, 24, 10); ctx.fillRect(px - 4, ground - 24, 24, 8);
      }
      // Attic window and sculpture niche
      ctx.fillStyle = '#26303a'; ctx.fillRect(cx - bay * 0.1, attic + 22, bay * 0.2, noble - attic - 70);
      ctx.strokeStyle = '#f0e8d6'; ctx.lineWidth = 5; ctx.strokeRect(cx - bay * 0.1 - 5, attic + 17, bay * 0.2 + 10, noble - attic - 60);
      if (r() > 0.4) { ctx.fillStyle = 'rgba(255,250,235,.55)'; ctx.beginPath(); ctx.ellipse(b * bay + 4, noble + 160, 10, 34, 0, 0, 7); ctx.fill(); }
    }
    // Roof line
    ctx.fillStyle = '#3d4650'; ctx.fillRect(0, 0, s, attic - 18);
    for (let b = 0; b < 8; b += 1) { ctx.fillStyle = '#e6dcc6'; ctx.fillRect(b * s / 8 + s / 16 - 14, 8, 28, attic - 30); ctx.fillStyle = '#1f262d'; ctx.fillRect(b * s / 8 + s / 16 - 8, 16, 16, attic - 42); }
    noise(ctx, s, 9000, 'facaden', 0.05);
  }),
  paving: () => canvasTexture('paving', 512, (ctx, s) => {
    ctx.fillStyle = '#cbc3b5'; ctx.fillRect(0, 0, s, s);
    const r = rng('paving');
    const n = 4; const c = s / n;
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
      const k = (r() - 0.5) * 22;
      ctx.fillStyle = `rgb(${203 + k},${195 + k},${181 + k})`; ctx.fillRect(x * c + 2, y * c + 2, c - 4, c - 4);
    }
    ctx.strokeStyle = 'rgba(70,64,56,.45)'; ctx.lineWidth = 3;
    for (let i = 0; i <= n; i += 1) { ctx.beginPath(); ctx.moveTo(i * c, 0); ctx.lineTo(i * c, s); ctx.moveTo(0, i * c); ctx.lineTo(s, i * c); ctx.stroke(); }
    noise(ctx, s, 7000, 'pavn', 0.08);
  }),
  sky: () => canvasTexture('sky-golden', 1024, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#1f3f72'); g.addColorStop(0.35, '#5f8fc4'); g.addColorStop(0.47, '#f2c48a'); g.addColorStop(0.5, '#ffd9a0'); g.addColorStop(0.53, '#c9a27a'); g.addColorStop(1, '#3a3330');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    const r = rng('clouds');
    for (let i = 0; i < 70; i += 1) {
      const y = s * (0.18 + r() * 0.28);
      ctx.fillStyle = `rgba(255,${200 + Math.floor(r() * 40)},${160 + Math.floor(r() * 60)},${0.08 + r() * 0.2})`;
      ctx.beginPath(); ctx.ellipse(r() * s, y, 60 + r() * 160, 8 + r() * 18, 0, 0, 7); ctx.fill();
    }
    const sun = ctx.createRadialGradient(s * 0.72, s * 0.47, 4, s * 0.72, s * 0.47, 90);
    sun.addColorStop(0, 'rgba(255,250,230,1)'); sun.addColorStop(0.2, 'rgba(255,220,150,.8)'); sun.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, s, s);
  }, false),
  concrete: (tint = '#d9d2c4') => canvasTexture(`concrete-${tint}`, 256, (ctx, s) => {
    ctx.fillStyle = tint; ctx.fillRect(0, 0, s, s); noise(ctx, s, 4000, `cc${tint}`, 0.06);
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, s, s);
  }),
};

// ── Painting atlas ──────────────────────────────────────────────────────────
const PALETTES = [
  ['#2b2118', '#6b4a2b', '#b08a52', '#e3cfa2', '#7a2a20', '#2f3f5a'],
  ['#1f2a33', '#4b6476', '#9db3bf', '#e8e0cc', '#6e7d5a', '#3a2c20'],
  ['#3a2a1c', '#8a5a2c', '#d6a85a', '#f0e2bc', '#2e4a3a', '#7d2f2a'],
  ['#20261c', '#3f5a33', '#89a25a', '#d8d2a4', '#8db2c9', '#4a3622'],
  ['#2a1a14', '#5a2a22', '#a8452e', '#e6b874', '#f4e8cc', '#24304a'],
  ['#14161c', '#2e3a4e', '#6a7f9a', '#c7c3b4', '#a07a4a', '#e6dcc4'],
  ['#3a2e22', '#74603f', '#b8a06a', '#ece0bc', '#5a7a8a', '#9a4a32'],
  ['#1a1410', '#3d2a1c', '#8c6a3a', '#d8b878', '#c9c0a8', '#4a1e1a'],
];
const STYLES: PaintingStyle[] = ['portrait', 'landscape', 'history', 'gold', 'interior', 'stilllife', 'seascape', 'pastoral', 'portrait', 'landscape'];

function brush(ctx: Ctx, r: () => number, x: number, y: number, rx: number, ry: number, color: string, alpha = 0.85) {
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), r() * Math.PI, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}

/** Paint an original, painterly composition evoking a genre (never a copy of a real work). */
export function paintCanvas(ctx: Ctx, x0: number, y0: number, w: number, h: number, style: PaintingStyle, palette: string[], seed: string) {
  const r = rng(seed);
  const P = (i: number) => palette[i % palette.length];
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  const sky = ctx.createLinearGradient(x0, y0, x0, y0 + h);
  const dabs = (n: number, area: [number, number, number, number], cols: number[], size: number, alpha = 0.6) => {
    for (let i = 0; i < n; i += 1) brush(ctx, r, area[0] + r() * area[2], area[1] + r() * area[3], size * (0.3 + r()), size * (0.2 + r() * 0.6), P(cols[Math.floor(r() * cols.length)]), alpha);
  };
  const figure = (cx: number, base: number, height: number, robe: string) => {
    const head = height * 0.13;
    brush(ctx, r, cx, base - height * 0.42, height * 0.17, height * 0.42, robe, 0.92);
    brush(ctx, r, cx, base - height + head, head * 0.75, head, '#d9b48e', 0.95);
  };
  if (style === 'gold') {
    ctx.fillStyle = '#b8892e'; ctx.fillRect(x0, y0, w, h);
    dabs(160, [x0, y0, w, h], [2, 3], w * 0.05, 0.25);
    ctx.fillStyle = 'rgba(255,230,150,.35)'; ctx.beginPath(); ctx.arc(x0 + w / 2, y0 + h * 0.3, w * 0.16, 0, 7); ctx.fill();
    figure(x0 + w / 2, y0 + h * 0.95, h * 0.78, P(5));
    for (const side of [-1, 1]) for (let k = 0; k < 3; k += 1) figure(x0 + w / 2 + side * w * (0.28 + k * 0.06), y0 + h * (0.42 + k * 0.2), h * 0.25, P(1 + k));
  } else if (style === 'landscape' || style === 'pastoral' || style === 'seascape') {
    sky.addColorStop(0, style === 'seascape' ? '#4a4a40' : '#9fb8cf'); sky.addColorStop(0.55, style === 'seascape' ? '#c9a865' : '#efe2c0'); sky.addColorStop(1, P(1));
    ctx.fillStyle = sky; ctx.fillRect(x0, y0, w, h);
    dabs(40, [x0, y0, w, h * 0.45], [3, 4], w * 0.12, 0.35);
    const horizon = y0 + h * (0.5 + r() * 0.15);
    ctx.fillStyle = style === 'seascape' ? '#2c3a3a' : P(3);
    ctx.beginPath(); ctx.moveTo(x0, horizon);
    for (let i = 0; i <= 10; i += 1) ctx.lineTo(x0 + w * i / 10, horizon - r() * h * 0.12);
    ctx.lineTo(x0 + w, y0 + h); ctx.lineTo(x0, y0 + h); ctx.fill();
    dabs(220, [x0, horizon, w, h - (horizon - y0)], [0, 1, 3, 5], w * 0.04, 0.55);
    if (style !== 'seascape') for (let t = 0; t < 4; t += 1) { const tx = x0 + r() * w; brush(ctx, r, tx, horizon - h * 0.12, w * 0.07, h * 0.16, P(0), 0.8); }
    else { ctx.fillStyle = P(1); ctx.beginPath(); ctx.moveTo(x0 + w * 0.15, y0 + h * 0.85); ctx.lineTo(x0 + w * 0.75, y0 + h * 0.8); ctx.lineTo(x0 + w * 0.5, y0 + h * 0.95); ctx.fill(); for (let k = 0; k < 9; k += 1) figure(x0 + w * (0.25 + k * 0.05), y0 + h * 0.86, h * 0.18, P(k % 4)); }
    if (style === 'pastoral') { figure(x0 + w * 0.42, y0 + h * 0.86, h * 0.36, P(4)); figure(x0 + w * 0.55, y0 + h * 0.86, h * 0.34, P(2)); }
  } else if (style === 'interior') {
    ctx.fillStyle = P(0); ctx.fillRect(x0, y0, w, h);
    const lg = ctx.createLinearGradient(x0, y0, x0 + w, y0);
    lg.addColorStop(0, 'rgba(255,240,200,.45)'); lg.addColorStop(0.6, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = P(3); ctx.fillRect(x0 + w * 0.05, y0 + h * 0.08, w * 0.18, h * 0.32);
    ctx.fillStyle = P(1); ctx.fillRect(x0, y0 + h * 0.72, w, h * 0.28);
    figure(x0 + w * 0.5, y0 + h * 0.95, h * 0.7, P(2));
    if (r() > 0.4) figure(x0 + w * 0.72, y0 + h * 0.95, h * 0.62, P(4));
    dabs(80, [x0, y0, w, h], [0, 5], w * 0.05, 0.25);
  } else if (style === 'stilllife') {
    ctx.fillStyle = P(0); ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = P(1); ctx.fillRect(x0, y0 + h * 0.62, w, h * 0.38);
    for (let i = 0; i < 9; i += 1) brush(ctx, r, x0 + w * (0.2 + r() * 0.6), y0 + h * (0.5 + r() * 0.15), w * (0.05 + r() * 0.06), w * (0.05 + r() * 0.05), P(2 + Math.floor(r() * 4)), 0.95);
    dabs(60, [x0, y0, w, h * 0.6], [0, 1], w * 0.08, 0.3);
  } else if (style === 'history') {
    sky.addColorStop(0, P(0)); sky.addColorStop(0.5, P(1)); sky.addColorStop(1, P(0));
    ctx.fillStyle = sky; ctx.fillRect(x0, y0, w, h);
    dabs(70, [x0, y0, w, h * 0.5], [1, 2, 3], w * 0.08, 0.35);
    const count = 7 + Math.floor(r() * 8);
    for (let i = 0; i < count; i += 1) figure(x0 + w * (0.08 + 0.84 * i / count) + (r() - 0.5) * w * 0.04, y0 + h * (0.88 + r() * 0.08), h * (0.38 + r() * 0.22), P(2 + Math.floor(r() * 4)));
    dabs(140, [x0, y0 + h * 0.75, w, h * 0.25], [0, 1, 2], w * 0.04, 0.5);
  } else if (style === 'nude') {
    ctx.fillStyle = P(0); ctx.fillRect(x0, y0, w, h);
    dabs(70, [x0, y0, w, h], [0, 1], w * 0.12, 0.4);
    ctx.fillStyle = P(3); ctx.fillRect(x0, y0 + h * 0.7, w, h * 0.3);
    brush(ctx, r, x0 + w * 0.5, y0 + h * 0.55, w * 0.2, h * 0.28, P(2), 0.95);
    brush(ctx, r, x0 + w * 0.5, y0 + h * 0.24, w * 0.09, h * 0.08, P(4), 0.95);
  } else {
    // portrait
    const bg = ctx.createRadialGradient(x0 + w * 0.5, y0 + h * 0.35, 5, x0 + w * 0.5, y0 + h * 0.4, h * 0.8);
    bg.addColorStop(0, P(1)); bg.addColorStop(1, P(0));
    ctx.fillStyle = bg; ctx.fillRect(x0, y0, w, h);
    dabs(40, [x0, y0, w, h], [0, 1], w * 0.15, 0.25);
    brush(ctx, r, x0 + w * 0.5, y0 + h * 0.85, w * 0.42, h * 0.38, P(4 + Math.floor(r() * 2)), 0.95);
    brush(ctx, r, x0 + w * 0.5, y0 + h * 0.36, w * 0.17, h * 0.15, '#dcb892', 0.97);
    brush(ctx, r, x0 + w * 0.5, y0 + h * 0.24, w * 0.2, h * 0.1, P(0), 0.85);
    brush(ctx, r, x0 + w * 0.5, y0 + h * 0.6, w * 0.08, h * 0.05, '#ecd9bd', 0.6);
  }
  // Craquelure and varnish
  ctx.globalAlpha = 0.05; ctx.strokeStyle = '#000';
  for (let i = 0; i < 30; i += 1) { ctx.beginPath(); ctx.moveTo(x0 + r() * w, y0 + r() * h); ctx.lineTo(x0 + r() * w, y0 + r() * h); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const varnish = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
  varnish.addColorStop(0, 'rgba(255,220,150,.10)'); varnish.addColorStop(1, 'rgba(60,30,0,.18)');
  ctx.fillStyle = varnish; ctx.fillRect(x0, y0, w, h);
  ctx.restore();
}

import collectionData from './collection.json';

// Real Louvre paintings, each recorded in a specific room of the museum
// (Wikidata location linked to the Louvre's collection ARK IDs). Each work hangs once.
export interface CollectionWork { ark: string; title: string; artist?: string; year?: string; room: string; w?: number; h?: number; ceiling?: boolean; atlas: number; u0: number; u1: number; v0: number; v1: number; a: number }
export const COLLECTION = (collectionData as { works: CollectionWork[] }).works;
export const COLLECTION_BY_ROOM = COLLECTION.reduce<Record<string, CollectionWork[]>>((acc, work) => { (acc[work.room] ||= []).push(work); return acc; }, {});
const atlases = new Map<number, THREE.Texture>();
let atlasHD = false;
let atlasGeneration = 0;
export function setAtlasQuality(hd: boolean) { atlasHD = hd; atlasGeneration++; }
// The 2K atlas already has fixed-size storage on the GPU, so a 4K image can't be written into it
// (WebGL rejects the upload and the wall keeps the 2K texture). dispose() frees that storage;
// three.js then re-creates the texture at the new size the next time it is drawn.
export function upgradeCollectionAtlases() {
  if(!atlasHD)return;
  const generation=atlasGeneration;
  for(const [index,target] of atlases){
    if(target.userData.hd || target.userData.pending===generation)continue;
    target.userData.pending=generation;
    new THREE.ImageLoader().load(`/artwork/collection/atlas-${index}.jpg`,image=>{if(atlasHD&&generation===atlasGeneration){target.image=image;target.dispose();target.needsUpdate=true;target.userData.hd=true;}if(target.userData.pending===generation)delete target.userData.pending;},undefined,()=>{if(target.userData.pending===generation)delete target.userData.pending;});
  }
}
export function collectionAtlas(index: number) {
  let t = atlases.get(index);
  if (!t) {
    t = new THREE.TextureLoader().load(`/artwork/collection/atlas-${index}-2k.jpg`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    atlases.set(index, t);
  }
  return t;
}

const highlightTextures = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();

export function highlightTexture(item: Highlight) {
  const hit = highlightTextures.get(item.id);
  if (hit) return hit;
  let texture: THREE.Texture;
  if (item.image) {
    texture = loader.load(item.image);
  } else {
    const [w, h] = item.size ?? [1, 1];
    const canvas = document.createElement('canvas');
    canvas.width = w >= h ? 1024 : Math.round(1024 * w / h);
    canvas.height = w >= h ? Math.round(1024 * h / w) : 1024;
    paintCanvas(canvas.getContext('2d')!, 0, 0, canvas.width, canvas.height, item.style ?? 'history', item.palette ?? PALETTES[0], item.id);
    texture = new THREE.CanvasTexture(canvas);
  }
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  highlightTextures.set(item.id, texture);
  return texture;
}

/** Room-number digits for door signs: a 10 × 1 strip of numerals. */
export function digitAtlas() {
  return canvasTexture('digits', 1024, (ctx, s) => {
    ctx.fillStyle = '#10161d'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#efe6cf'; ctx.font = `600 ${s * 0.085}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let d = 0; d < 10; d += 1) ctx.fillText(String(d), (d + 0.5) * s / 10, s * 0.06);
  }, false);
}

export function labelTexture(lines: string[], width = 512, height = 128, bg = '#efe6d2', fg = '#1d1b18') {
  const key = `label-${lines.join('|')}-${bg}-${width}x${height}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const fit = (text: string, size: number, weight: string) => {
    let px = size;
    do { ctx.font = `${weight} ${px}px Georgia, serif`; px -= 2; } while (ctx.measureText(text).width > width * 0.92 && px > 10);
  };
  fit(lines[0], height * (lines[1] ? 0.34 : 0.5), '600'); ctx.fillText(lines[0], width / 2, height * (lines[1] ? 0.36 : 0.52));
  if (lines[1]) { fit(lines[1], height * 0.22, '400'); ctx.fillText(lines[1], width / 2, height * 0.74); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, texture);
  return texture;
}
