import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// Smooth, weighted wheel scrolling like the animated sites in the references.
// Only for a mouse or trackpad: touch keeps the phone's own scrolling, and
// anyone who asks for reduced motion keeps the browser's normal scroll.
let lenis: Lenis | null = null;

export function startSmoothScroll(): () => void {
  if (typeof window === 'undefined' || typeof matchMedia !== 'function') return () => {};
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(pointer: fine)').matches) return () => {};
  lenis = new Lenis({ duration: 1.15, smoothWheel: true, anchors: true, allowNestedScroll: true });
  let raf = 0;
  const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  return () => { cancelAnimationFrame(raf); lenis?.destroy(); lenis = null; };
}

/** Pause smooth scrolling while a dialog is open. */
export function holdScroll(hold: boolean) { if (!lenis) return; if (hold) lenis.stop(); else lenis.start(); }

/** Scroll to a page position through the one scroll controller: Lenis when it runs, the browser otherwise. */
export function scrollToY(y: number, immediate = false, duration?: number) {
  if (lenis) {
    const timing = duration === undefined ? {} : { duration, easing: (t: number) => (1 - Math.cos(Math.PI * t)) / 2 };
    lenis.scrollTo(y, { immediate, force: true, ...timing });
    return;
  }
  if (immediate || duration === undefined) { window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' }); return; }
  glide(y, duration);
}

// A timed scroll for touch screens (where Lenis does not run), so a camera move through the film keeps
// its pacing on phones too. Any touch, wheel or key from the visitor hands control straight back.
let glideId = 0;
function glide(y: number, duration: number) {
  const id = ++glideId, y0 = scrollY, t0 = performance.now();
  const stop = () => { glideId++; off(); };
  const off = () => { removeEventListener('touchstart', stop); removeEventListener('wheel', stop); removeEventListener('keydown', stop); };
  addEventListener('touchstart', stop, { passive: true }); addEventListener('wheel', stop, { passive: true }); addEventListener('keydown', stop);
  const step = (now: number) => {
    if (id !== glideId) return;
    const t = Math.min(1, (now - t0) / (duration * 1000));
    window.scrollTo(0, y0 + (y - y0) * (1 - Math.cos(Math.PI * t)) / 2);
    if (t < 1) requestAnimationFrame(step); else off();
  };
  requestAnimationFrame(step);
}
