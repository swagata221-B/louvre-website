// The cleaning model behind "Restore a masterpiece". Plain arrays, no DOM, so it can be tested on its own.
// Channels per cell, all 0..1: dust removed, varnish removed, later retouch removed, wetness of the swab.

export type Tool = 'brush' | 'swab' | 'uv';

export const MASK_W = 512;

export interface Dab { u: number; v: number }

/** The later retouches the Louvre's 2024 cleaning removed sat in the folds of Liberty's dress.
 *  Here they are simulated as strokes along those folds, in painting coordinates (0..1). */
export const RETOUCH: [number, number, number, number][] = [
  [0.505, 0.40, 0.522, 0.47], [0.528, 0.37, 0.540, 0.45], [0.552, 0.44, 0.538, 0.53],
  [0.566, 0.40, 0.582, 0.48], [0.590, 0.47, 0.604, 0.55],
];

function segDist(px: number, py: number, [ax, ay, bx, by]: [number, number, number, number], aspect: number) {
  const dx = (bx - ax) * aspect, dy = by - ay, qx = (px - ax) * aspect, qy = py - ay;
  const t = Math.max(0, Math.min(1, (qx * dx + qy * dy) / (dx * dx + dy * dy)));
  return Math.hypot(qx - t * dx, qy - t * dy);
}

export class CleaningMask {
  readonly w: number; readonly h: number; readonly aspect: number;
  readonly dust: Float32Array; readonly varnish: Float32Array; readonly retouch: Float32Array; readonly wet: Float32Array;
  /** Cells that carry a simulated retouch; the rest count as already clear of it. */
  readonly retouchArea: Uint8Array;
  readonly bytes: Uint8Array;
  private retouchCells = 0;
  dirty = true;

  constructor(aspect: number, w = MASK_W) {
    this.aspect = aspect; this.w = w; this.h = Math.round(w / aspect);
    const n = this.w * this.h;
    this.dust = new Float32Array(n); this.varnish = new Float32Array(n); this.retouch = new Float32Array(n); this.wet = new Float32Array(n);
    this.retouchArea = new Uint8Array(n); this.bytes = new Uint8Array(n * 4);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const u = (x + 0.5) / this.w, v = (y + 0.5) / this.h, i = y * this.w + x;
      const near = Math.min(...RETOUCH.map(s => segDist(u, v, s, aspect)));
      if (near < 0.012) { this.retouchArea[i] = 1; this.retouchCells++; } else this.retouch[i] = 1;
    }
  }

  /** One touch of the tool at (u, v), radius r in painting widths. Returns what blocked it, if anything. */
  dab(tool: Tool, u: number, v: number, r: number, strength = 0.16): 'dust-first' | null {
    if (tool === 'uv') return null;
    const { w, h } = this, cx = u * w, cy = v * h, rr = r * w;
    let blocked = 0, touched = 0;
    const x0 = Math.max(0, Math.floor(cx - rr)), x1 = Math.min(w - 1, Math.ceil(cx + rr));
    const y0 = Math.max(0, Math.floor(cy - rr)), y1 = Math.min(h - 1, Math.ceil(cy + rr));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rr; if (d >= 1) continue;
      // The swab's touch fades softly to its edge, so passes blend instead of leaving parallel bands.
      const a = strength * (tool === 'swab' ? (1 - d * d) * (1 - d * d) * 1.35 : (1 - d * d) * (0.6 + 0.4 * (1 - d))), i = y * w + x;
      touched++;
      if (tool === 'brush') { this.dust[i] += (1 - this.dust[i]) * a; continue; }
      // Solvent only reaches varnish once the dust above it is gone; it softens retouches more slowly.
      const reach = Math.max(0, Math.min(1, (this.dust[i] - 0.45) / 0.4));
      if (reach < 0.5) blocked++;
      this.varnish[i] += (1 - this.varnish[i]) * a * reach;
      if (this.varnish[i] > 0.7 && this.retouchArea[i]) this.retouch[i] += (1 - this.retouch[i]) * a * 0.45;
      this.wet[i] = Math.min(1, this.wet[i] + a * 2.5 * Math.max(reach, 0.3));
    }
    this.dirty = true;
    return touched && blocked / touched > 0.6 ? 'dust-first' : null;
  }

  /** A stroke from one point to the next, spaced so the swab overlaps itself. */
  stroke(tool: Tool, a: Dab, b: Dab, r: number, strength?: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot((b.u - a.u) * this.aspect, b.v - a.v) / (r * 0.35)));
    let blocked: 'dust-first' | null = null;
    for (let s = 1; s <= steps; s++) blocked = this.dab(tool, a.u + (b.u - a.u) * s / steps, a.v + (b.v - a.v) * s / steps, r, strength) ?? blocked;
    return blocked;
  }

  /** The swab dries; returns true while anything is still wet. */
  dry(dt: number) {
    let any = false; const k = Math.exp(-dt * 1.6);
    for (let i = 0; i < this.wet.length; i++) if (this.wet[i] > 0.004) { this.wet[i] *= k; any = true; } else this.wet[i] = 0;
    if (any) this.dirty = true;
    return any;
  }

  /** Clears whatever is left of a layer, with a ragged front moving left to right (t from 0 to 1). */
  sweep(layer: 'dust' | 'varnish', t: number) {
    const arr = layer === 'dust' ? this.dust : this.varnish;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x, edge = x / this.w + 0.08 * Math.sin(y * 0.09) + 0.05 * Math.sin(y * 0.031 + x * 0.02);
      const k = Math.max(0, Math.min(1, (t * 1.3 - edge) / 0.15));
      if (k > arr[i]) arr[i] = k;
      if (layer === 'varnish' && this.retouchArea[i] && k > this.retouch[i]) this.retouch[i] = k;
    }
    this.dirty = true;
  }

  coverage() {
    let d = 0, v = 0, r = 0; const n = this.dust.length;
    for (let i = 0; i < n; i++) { d += this.dust[i]; v += Math.min(this.varnish[i], this.dust[i]); if (this.retouchArea[i]) r += this.retouch[i]; }
    return { dust: d / n, varnish: v / n, retouch: this.retouchCells ? r / this.retouchCells : 1 };
  }

  /** RGBA bytes for the texture: dust, varnish, wetness, retouch. */
  pack() {
    const b = this.bytes;
    for (let i = 0, j = 0; i < this.dust.length; i++, j += 4) {
      b[j] = this.dust[i] * 255; b[j + 1] = this.varnish[i] * 255; b[j + 2] = this.wet[i] * 255; b[j + 3] = this.retouch[i] * 255;
    }
    this.dirty = false;
    return b;
  }
}

/** A swab path for the automatic demonstration: back-and-forth passes down the canvas. */
export function autoPath(rows = 7, margin = 0.04): Dab[] {
  const pts: Dab[] = [];
  for (let r = 0; r < rows; r++) {
    const v = margin + (1 - 2 * margin) * (r + 0.5) / rows, ltr = r % 2 === 0;
    for (let s = 0; s <= 24; s++) { const t = s / 24; pts.push({ u: ltr ? margin + t * (1 - 2 * margin) : 1 - margin - t * (1 - 2 * margin), v: v + 0.02 * Math.sin(t * 9) }); }
  }
  return pts;
}
