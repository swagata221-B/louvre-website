import type { Flaw } from './daily';

/** Load a same-origin artwork image. */
export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/**
 * Paint the forger's single mistake onto a copy of the painting: a mirrored detail,
 * a wrong colour, a smudged-out detail, a duplicated detail or a dark retouch.
 * The edit is feathered so it blends in like real overpainting.
 */
export function applyFlaw(src: HTMLCanvasElement, flaw: Flaw) {
  const W = src.width; const H = src.height;
  const R = Math.max(10, Math.round(flaw.r * Math.min(W, H)));
  const cx = Math.round(flaw.x * W); const cy = Math.round(flaw.y * H);
  const size = R * 2;
  const patch = canvasOf(size, size);
  const p = patch.getContext('2d')!;
  const x0 = cx - R; const y0 = cy - R;
  switch (flaw.kind) {
    case 'mirror':
      // The detail is painted back-to-front.
      p.save(); p.translate(size, 0); p.scale(-1, 1); p.drawImage(src, x0, y0, size, size, 0, 0, size, size); p.restore();
      break;
    case 'clone': {
      const sx = Math.round(flaw.sx * (W - size)); const sy = Math.round(flaw.sy * (H - size));
      p.drawImage(src, sx, sy, size, size, 0, 0, size, size);
      break;
    }
    default: {
      p.drawImage(src, x0, y0, size, size, 0, 0, size, size);
      const img = p.getImageData(0, 0, size, size);
      const d = img.data;
      if (flaw.kind === 'hue') {
        // Rotate hue by ~95° with a small saturation lift: the forger mixed the wrong pigment.
        // (150° plus a 1.7× boost painted an electric-blue blob that gave the answer away at a glance.)
        const a = (95 * Math.PI) / 180; const cosA = Math.cos(a); const sinA = Math.sin(a);
        const m = [
          cosA + (1 - cosA) / 3, (1 - cosA) / 3 - Math.sqrt(1 / 3) * sinA, (1 - cosA) / 3 + Math.sqrt(1 / 3) * sinA,
          (1 - cosA) / 3 + Math.sqrt(1 / 3) * sinA, cosA + (1 - cosA) / 3, (1 - cosA) / 3 - Math.sqrt(1 / 3) * sinA,
          (1 - cosA) / 3 - Math.sqrt(1 / 3) * sinA, (1 - cosA) / 3 + Math.sqrt(1 / 3) * sinA, cosA + (1 - cosA) / 3,
        ];
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i]; const g = d[i + 1]; const b = d[i + 2];
          let nr = m[0] * r + m[1] * g + m[2] * b; let ng = m[3] * r + m[4] * g + m[5] * b; let nb = m[6] * r + m[7] * g + m[8] * b;
          const l = (nr + ng + nb) / 3; nr = l + (nr - l) * 1.25; ng = l + (ng - l) * 1.25; nb = l + (nb - l) * 1.25;
          d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
        }
      } else if (flaw.kind === 'shade') {
        let mean = 0; for (let i = 0; i < d.length; i += 4) mean += d[i] + d[i + 1] + d[i + 2];
        mean /= (d.length / 4) * 3;
        const k = mean > 90 ? 0.6 : 1.7; // darken bright areas, lift dark ones (softened so it needs a real comparison)
        for (let i = 0; i < d.length; i += 4) { d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
      } else if (flaw.kind === 'blur') {
        // Heavy box blur: a detail has been painted out.
        const tmp = new Uint8ClampedArray(d);
        const rad = Math.max(4, Math.round(R / 3.5));
        for (let pass = 0; pass < 2; pass += 1) {
          for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
            let r = 0, g = 0, b = 0, n = 0;
            for (let k = -rad; k <= rad; k += 2) {
              const xx = Math.min(size - 1, Math.max(0, pass ? x : x + k)); const yy = Math.min(size - 1, Math.max(0, pass ? y + k : y));
              const j = (yy * size + xx) * 4; r += tmp[j]; g += tmp[j + 1]; b += tmp[j + 2]; n += 1;
            }
            const i = (y * size + x) * 4; d[i] = r / n; d[i + 1] = g / n; d[i + 2] = b / n;
          }
          tmp.set(d);
        }
      }
      p.putImageData(img, 0, 0);
    }
  }
  // Feather the edit into the painting.
  p.globalCompositeOperation = 'destination-in';
  const grad = p.createRadialGradient(R, R, R * 0.55, R, R, R);
  grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  p.fillStyle = grad; p.fillRect(0, 0, size, size);
  const out = canvasOf(W, H);
  const o = out.getContext('2d')!;
  o.drawImage(src, 0, 0);
  o.drawImage(patch, x0, y0);
  return out;
}

/** Draw the painting at a working size; returns the catalogue copy and the wall copy. */
export function makePair(img: HTMLImageElement, flaw: Flaw | null, max = 720) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const W = Math.round(img.naturalWidth * k); const H = Math.round(img.naturalHeight * k);
  const catalogue = canvasOf(W, H);
  catalogue.getContext('2d')!.drawImage(img, 0, 0, W, H);
  const wall = flaw ? applyFlaw(catalogue, flaw) : canvasOf(W, H);
  if (!flaw) wall.getContext('2d')!.drawImage(catalogue, 0, 0);
  // The wall photo is taken under gallery lights: warmer, with a soft vignette.
  const w = wall.getContext('2d')!;
  w.globalCompositeOperation = 'soft-light';
  w.fillStyle = 'rgba(255,200,140,0.18)'; w.fillRect(0, 0, W, H);
  w.globalCompositeOperation = 'source-over';
  const v = w.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.28)');
  w.fillStyle = v; w.fillRect(0, 0, W, H);
  return { catalogue, wall };
}
