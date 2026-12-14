import { useEffect, useRef, useState } from 'react';
import { MASTERPIECES } from '../heritage/masterpieces';
import { damp } from './motion';

// "Is she watching you?" A close-up of the Mona Lisa's face whose eyes follow the pointer.
// The effect is drawn live on a canvas over a photograph of the painting: only the irises
// move, inside the eye openings, and a button shows the painting unchanged at any time.

/** Face crop in source-image pixels (the reproduction is 960 × 1435). */
const CROP = { x: 300, y: 220, w: 340, h: 300 };
/** Eye openings (almond shapes) and irises, in source-image pixels. */
const EYES = [
  { cx: 395, cy: 331, hw: 17, up: 6.5, lo: 6, ix: 396, iy: 331.5, ir: 8 },
  { cx: 491, cy: 331, hw: 17, up: 6.5, lo: 6, ix: 491, iy: 332, ir: 8 },
];
/** Largest iris movement, in source pixels. */
const MAX = { x: 3, y: 1.3 };

function almond(ctx: CanvasRenderingContext2D, e: (typeof EYES)[number]) {
  const cx = e.cx - CROP.x, cy = e.cy - CROP.y;
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) { const t = (i / 24) * Math.PI; const x = cx - e.hw * Math.cos(t), y = cy - e.up * Math.sin(t); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  for (let i = 1; i <= 24; i++) { const t = Math.PI + (i / 24) * Math.PI; ctx.lineTo(cx - e.hw * Math.cos(t), cy - e.lo * Math.sin(t)); }
  ctx.closePath();
}

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Prepares the three layers once: the face, the eyes without irises, and the irises alone. */
function prepare(img: HTMLImageElement) {
  const { w, h } = CROP;
  const face = canvas(w, h); const fc = face.getContext('2d')!;
  fc.drawImage(img, CROP.x, CROP.y, w, h, 0, 0, w, h);
  // Eye-opening mask, slightly feathered.
  const mask = canvas(w, h); const mc = mask.getContext('2d')!;
  mc.filter = 'blur(0.6px)'; mc.fillStyle = '#000';
  for (const e of EYES) { almond(mc, e); mc.fill(); }
  // Eyes without irises: each row of the opening blends the colour at its two ends.
  const plate = canvas(w, h); const pc = plate.getContext('2d')!;
  pc.drawImage(face, 0, 0);
  const src = fc.getImageData(0, 0, w, h); const out = pc.getImageData(0, 0, w, h); const m = mc.getImageData(0, 0, w, h).data;
  for (const e of EYES) {
    const y0 = Math.floor(e.cy - e.up - CROP.y) - 1, y1 = Math.ceil(e.cy + e.lo - CROP.y) + 1;
    for (let y = y0; y <= y1; y++) {
      let l = -1, r = -1;
      for (let x = Math.floor(e.cx - e.hw - CROP.x) - 2; x <= Math.ceil(e.cx + e.hw - CROP.x) + 2; x++) if (m[(y * w + x) * 4 + 3] > 127) { if (l < 0) l = x; r = x; }
      if (l < 0 || r - l < 6) continue;
      const avg = (a: number, b: number, k: number) => { let s = 0; for (let x = a; x < b; x++) s += src.data[(y * w + x) * 4 + k]; return s / (b - a); };
      const cl = [0, 1, 2].map(k => avg(l + 1, l + 4, k)), cr = [0, 1, 2].map(k => avg(r - 3, r, k));
      for (let x = l; x <= r; x++) { const t = (x - l) / (r - l); for (let k = 0; k < 3; k++) out.data[(y * w + x) * 4 + k] = cl[k] * (1 - t) + cr[k] * t; }
    }
  }
  pc.putImageData(out, 0, 0);
  // Irises alone, with soft edges: both discs go into one mask, applied once.
  const discs = canvas(w, h); const dc = discs.getContext('2d')!;
  for (const e of EYES) {
    const g = dc.createRadialGradient(e.ix - CROP.x, e.iy - CROP.y, 0, e.ix - CROP.x, e.iy - CROP.y, e.ir);
    g.addColorStop(0, '#000'); g.addColorStop(0.72, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    dc.fillStyle = g; dc.fillRect(e.ix - CROP.x - e.ir, e.iy - CROP.y - e.ir, e.ir * 2, e.ir * 2);
  }
  const iris = canvas(w, h); const ic = iris.getContext('2d')!;
  ic.drawImage(face, 0, 0);
  ic.globalCompositeOperation = 'destination-in';
  ic.drawImage(discs, 0, 0);
  return { face, plate, iris, mask, eyes: canvas(w, h) };
}

export function MonaGaze() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const aim = useRef({ x: 0, y: 0 });
  const [still, setStill] = useState(false);
  const stillRef = useRef(still); stillRef.current = still;

  useEffect(() => {
    const el = sectionRef.current, cv = canvasRef.current; if (!el || !cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let layers: ReturnType<typeof prepare> | null = null;
    let raf = 0, on = false, last = performance.now(), gx = 0, gy = 0, drawn = '';
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { try { layers = prepare(img); } catch { layers = null; } drawn = ''; if (on) raf = requestAnimationFrame(tick); };
    img.src = MASTERPIECES['mona-lisa'].image;

    const draw = (dx: number, dy: number) => {
      if (!layers) return;
      const key = stillRef.current ? 'still' : `${dx.toFixed(2)},${dy.toFixed(2)}`;
      if (key === drawn) return; drawn = key;
      ctx.drawImage(layers.face, 0, 0);
      if (stillRef.current) return;
      const ec = layers.eyes.getContext('2d')!;
      ec.globalCompositeOperation = 'source-over';
      ec.clearRect(0, 0, CROP.w, CROP.h);
      ec.drawImage(layers.plate, 0, 0);
      ec.drawImage(layers.iris, dx, dy);
      ec.globalCompositeOperation = 'destination-in';
      ec.drawImage(layers.mask, 0, 0);
      ctx.drawImage(layers.eyes, 0, 0);
    };
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      const tx = aim.current.x * MAX.x, ty = aim.current.y * MAX.y;
      gx = reduced ? tx : damp(gx, tx, 10, dt); gy = reduced ? ty : damp(gy, ty, 10, dt);
      draw(gx, gy);
      if (on) raf = requestAnimationFrame(tick);
    };
    // Where is the pointer, seen from her eyes? Anywhere on the screen counts.
    const look = (clientX: number, clientY: number) => {
      const r = cv.getBoundingClientRect();
      const s = r.width / CROP.w;
      const ex = r.left + ((EYES[0].ix + EYES[1].ix) / 2 - CROP.x) * s, ey = r.top + ((EYES[0].iy + EYES[1].iy) / 2 - CROP.y) * s;
      aim.current = { x: Math.tanh((clientX - ex) / (r.width * 0.55)), y: Math.tanh((clientY - ey) / (r.width * 0.55)) };
    };
    const onMove = (e: PointerEvent) => look(e.clientX, e.clientY);
    const io = new IntersectionObserver(([entry]) => {
      on = entry.isIntersecting; cancelAnimationFrame(raf);
      if (on) el.classList.add('ring-in'); // the word ring turns in once, then stays still
      if (on) { last = performance.now(); window.addEventListener('pointermove', onMove, { passive: true }); raf = requestAnimationFrame(tick); }
      else window.removeEventListener('pointermove', onMove);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); img.onload = null; };
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] };
    const v = d[e.key]; if (!v) return;
    e.preventDefault();
    const a = aim.current; aim.current = { x: Math.max(-1, Math.min(1, a.x + v[0])), y: Math.max(-1, Math.min(1, a.y + v[1])) };
  };

  return (
    <section ref={sectionRef} className="bf-gaze" aria-labelledby="bf-gaze-title">
      <div className="bf-gaze-copy">
        <p className="bf-room">The Mona Lisa effect</p>
        <h2 id="bf-gaze-title" className="bf-h2">Is she watching you?</h2>
        <p className="bf-lede">Many visitors feel her eyes follow them across the room. Psychologists call this the Mona Lisa effect: a face that looks straight out of a picture seems to look at you wherever you stand.</p>
        <p className="bf-gaze-p">Yet when researchers tested the painting itself, viewers judged that she looks about 15 degrees to their right, past them rather than into their eyes. <a className="bf-link" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6327345/" target="_blank" rel="noreferrer">Horstmann &amp; Loth, i-Perception, 2019</a></p>
        <p className="bf-gaze-try">Move your pointer, or drag a finger. On this page, her eyes really do follow you.</p>
        <button type="button" className="bf-btn bf-gaze-toggle" aria-pressed={still} onClick={() => setStill(s => !s)}>{still ? 'Let her eyes follow me' : 'Show the painting unchanged'}</button>
        <p className="bf-note">A digital effect drawn on a photograph of the painting. Only this close-up moves; the painting does not.</p>
      </div>
      <figure className="bf-gaze-art">
        <svg className="bf-gaze-ring" viewBox="0 0 200 200" aria-hidden="true">
          <defs><path id="bf-ring-path" d="M100 100 m-88 0 a88 88 0 1 1 176 0 a88 88 0 1 1 -176 0" /></defs>
          <text><textPath href="#bf-ring-path" textLength="550" lengthAdjust="spacing">Is she watching you · the Mona Lisa effect · Room 711 ·</textPath></text>
        </svg>
        <canvas ref={canvasRef} width={CROP.w} height={CROP.h} tabIndex={0} role="img" onKeyDown={onKey}
          aria-label="Close-up of the Mona Lisa's face. Her eyes follow your pointer; arrow keys move them too." />
        <figcaption>Leonardo da Vinci, Mona Lisa (detail)</figcaption>
      </figure>
    </section>
  );
}
