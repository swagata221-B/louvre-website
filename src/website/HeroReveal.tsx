import { useEffect, useRef, useState } from 'react';

// The opening: a dark field with LOUVRE cut out of it, the photograph of the Cour Napoléon showing
// through the letters. A light passes over them, then the letters open around the pyramid until the
// photograph fills the screen and the title arrives. One orchestrated moment; any scroll, key or tap
// finishes it at once, and reduced motion skips it.

const HOLD = 1300, OPEN = 1600;

export function HeroReveal({ stage }: { stage: React.RefObject<HTMLDivElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const el = ref.current, st = stage.current; if (!el || !st) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => { st.dataset.reveal = 'done'; setGone(true); dispatchEvent(new Event('bf:opening-done')); };
    if (reduced || scrollY > 40) { finish(); return; }
    st.dataset.reveal = 'on';
    let raf = 0, t0 = 0, origin = [0.5, 0.6], ended = false;
    const W = () => el.clientWidth, H = () => el.clientHeight;

    // The mask: opaque everywhere except the letters, drawn with the page's own Cinzel.
    const draw = () => {
      const w = W(), h = H(), dpr = Math.min(devicePixelRatio || 1, 2);
      const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const g = c.getContext('2d')!; g.scale(dpr, dpr);
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out';
      const portrait = w / h < 0.8, lines = portrait ? ['LOU', 'VRE'] : ['LOUVRE'];
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      let size = portrait ? w * 0.42 : w * 0.25;
      g.font = `700 ${size}px Cinzel, Georgia, serif`;
      const widest = Math.max(...lines.map(l => g.measureText(l).width)), fit = (portrait ? 0.9 : 0.94) * w / widest;
      size *= Math.min(1, fit); g.font = `700 ${size}px Cinzel, Georgia, serif`;
      const lineH = size * 0.86, total = lineH * lines.length, top = h * (portrait ? 0.62 : 0.6) - total / 2;
      lines.forEach((l, i) => g.fillText(l, w / 2, top + lineH * (i + 0.86)));
      // The letters open around the pyramid: the nearest point of a letter to the pyramid's tip.
      const px = g.getImageData(0, 0, c.width, c.height).data, at = (x: number, y: number) => px[(Math.round(y * dpr) * c.width + Math.round(x * dpr)) * 4 + 3] < 128;
      const tx = w * 0.5, ty = h * 0.58; let best = [tx, ty], bd = 1e9;
      for (let y = top; y < top + total; y += 6) for (let x = 0; x < w; x += 6) if (at(x, y)) { const d = (x - tx) ** 2 + (y - ty) ** 2; if (d < bd) { bd = d; best = [x, y]; } }
      origin = [best[0] / w, best[1] / h];
      const url = c.toDataURL();
      el.style.setProperty('-webkit-mask-image', `url(${url})`); el.style.maskImage = `url(${url})`;
    };
    const scale = (s: number) => {
      const w = W(), h = H(), [ox, oy] = origin;
      const size = `${w * s}px ${h * s}px`, pos = `${ox * w * (1 - s)}px ${oy * h * (1 - s)}px`;
      el.style.setProperty('-webkit-mask-size', size); el.style.maskSize = size;
      el.style.setProperty('-webkit-mask-position', pos); el.style.maskPosition = pos;
    };
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); el.style.opacity = '0'; el.parentElement?.classList.add('is-done'); dispatchEvent(new Event('bf:opening-done')); st.dataset.reveal = 'done'; setTimeout(() => setGone(true), 700); };
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const t = now - t0;
      el.parentElement?.style.setProperty('--sweep', String(Math.min(1, t / HOLD)));
      if (t > HOLD) { const k = Math.min(1, (t - HOLD) / OPEN), e = k * k * k; scale(1 + e * 55); el.style.opacity = String(1 - Math.max(0, (k - 0.75) / 0.25)); if (k >= 1) return end(); }
      raf = requestAnimationFrame(tick);
    };
    // Draw at once (the letters wait under the loader), then start when the loader's glass parts.
    let drawn = false, cue = !document.querySelector('.bf-loader');
    const start = () => { if (drawn && cue && !raf && !ended) raf = requestAnimationFrame(tick); };
    const onCue = () => { cue = true; start(); };
    addEventListener('bf:loader-open', onCue, { once: true });
    const ready = () => { draw(); scale(1); drawn = true; start(); };
    // Wait for Cinzel, so the letters are the site's own.
    (document.fonts?.load('700 100px Cinzel') ?? Promise.resolve()).then(ready, ready);
    const skip = () => end();
    addEventListener('wheel', skip, { passive: true, once: true }); addEventListener('keydown', skip, { once: true });
    addEventListener('touchstart', skip, { passive: true, once: true }); addEventListener('pointerdown', skip, { once: true });
    return () => { cancelAnimationFrame(raf); removeEventListener('bf:loader-open', onCue); removeEventListener('wheel', skip); removeEventListener('keydown', skip); removeEventListener('touchstart', skip); removeEventListener('pointerdown', skip); };
  }, [stage]);

  if (gone) return null;
  return <div className="bf-reveal-wrap" aria-hidden="true"><div className="bf-reveal-sheen" /><div ref={ref} className="bf-reveal" /></div>;
}
