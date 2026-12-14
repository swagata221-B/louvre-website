import { useEffect, useRef } from 'react';

// A gold ring that trails the mouse pointer and opens up over anything you can click.
// Decorative only: the normal cursor stays visible, and it is off for touch screens
// and for reduced motion.
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof matchMedia !== 'function') return;
    if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let x = -100, y = -100, tx = -100, ty = -100, raf = 0, last = performance.now();
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY; el.classList.add('on');
      const hit = (e.target as Element | null)?.closest?.('a, button, [role="button"], input, label, .bf-face, canvas[tabindex]');
      el.classList.toggle('hot', !!hit);
    };
    const leave = () => el.classList.remove('on');
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      const k = 1 - Math.exp(-18 * dt); x += (tx - x) * k; y += (ty - y) * k;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      raf = requestAnimationFrame(tick);
    };
    addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); };
  }, []);
  return <div ref={ref} className="bf-cursor" aria-hidden="true"><i /></div>;
}
