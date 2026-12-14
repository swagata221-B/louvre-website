import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RoomView } from './RoomView';

// Room 711 in real 3D: one persistent three.js scene, with native scroll as the conductor.
// Scrolling walks the camera from the room's corner to the Mona Lisa, turns it round to
// face The Wedding Feast at Cana across the room, and walks up to the Cana. Dragging
// looks around; the view buttons jump between the same shots. The room is a simplified
// model, but every painting is hung at its real size, so the difference in scale is true.
// three.js is loaded only when the visitor approaches the room; it renders only while on
// screen, falls back to a still image without WebGL, and moves without easing for reduced motion.

/** Scroll positions of the shots (kept in step with SHOTS in room3dScene.ts). */
const VIEWS = [
  { id: 'room', label: 'Whole room', s: 0 },
  { id: 'mona', label: 'Mona Lisa', s: 0.3 },
  { id: 'turn', label: 'Turn around', s: 0.56 },
  { id: 'cana', label: 'The Cana', s: 0.8 },
  { id: 'close', label: 'Up close', s: 1 },
];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const near = (s: number, at: number, w = 0.075) => clamp(1 - Math.abs(s - at) / w, 0, 1);

export function Room3D({ children }: { children?: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const [s, setS] = useState(0);
  const look = useRef({ yaw: 0, pitch: 0, dragging: false, x: 0, y: 0, px: 0, py: 0 });

  useEffect(() => {
    const host = hostRef.current, section = sectionRef.current; if (!host || !section) return;
    let cleanup: (() => void) | null = null, cancelled = false;
    // Start loading three.js about one screen before the room comes into view.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      import('./room3dScene').then(m => { if (!cancelled) cleanup = m.mountRoom(host, section, look.current, setS, () => setFallback(true)); }).catch(() => setFallback(true));
    }, { rootMargin: '150% 0px' });
    io.observe(section);
    return () => { cancelled = true; io.disconnect(); cleanup?.(); };
  }, []);

  // Drag (mouse or a sideways finger) to look around; the view settles back when you let go.
  const down = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('a,button')) return; const L = look.current; L.dragging = true; L.x = e.clientX; L.y = e.clientY; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: React.PointerEvent) => {
    const L = look.current; const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    L.px = (e.clientX - r.left) / r.width - 0.5; L.py = (e.clientY - r.top) / r.height - 0.5;
    if (!L.dragging) return;
    L.yaw = clamp(L.yaw - (e.clientX - L.x) * 0.004, -0.9, 0.9); L.pitch = clamp(L.pitch + (e.clientY - L.y) * 0.003, -0.35, 0.35); L.x = e.clientX; L.y = e.clientY;
  };
  const up = () => { look.current.dragging = false; };
  const jump = (at: number) => {
    const el = sectionRef.current; if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({ top: top + at * (el.offsetHeight - innerHeight) + 1, behavior: reduced ? 'auto' : 'smooth' });
  };
  const active = VIEWS.reduce((best, sh, i) => (Math.abs(sh.s - s) < Math.abs(VIEWS[best].s - s) ? i : best), 0);

  return (
    <section ref={sectionRef} className="bf-room3d" aria-labelledby="bf-collection-title" style={{ height: '520vh' }}>
      <div className="bf-r3-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div ref={hostRef} className="bf-r3-canvas">{fallback && <RoomView />}</div>
        <div className="bf-r3-intro" style={{ opacity: 1 - clamp(s / 0.12, 0, 1), visibility: s > 0.13 ? 'hidden' : 'visible' }}>
          {children}
        </div>
        <p className="bf-r3-line" style={{ opacity: near(s, 0.3) }}><b>Mona Lisa.</b> <span>77 × 53 cm, behind glass in the middle of the room.</span></p>
        <p className="bf-r3-line" style={{ opacity: near(s, 0.56) }}><b>Now turn around.</b> <span>She faces the largest painting in the Louvre.</span></p>
        <p className="bf-r3-line" style={{ opacity: near(s, 0.8) }}><b>The Wedding Feast at Cana.</b> <span>6.77 × 9.94 m, with about 130 figures.</span></p>
        <p className="bf-r3-line" style={{ opacity: near(s, 1, 0.06) }}><b>Look closer.</b> <span>Scroll on to explore both paintings.</span></p>
        <p className="bf-r3-note">A simplified 3D model of the room. Every painting is shown at its real size. Drag to look around.</p>
        <nav className="bf-r3-views" aria-label="Views of Room 711">
          {VIEWS.map((sh, i) => <button key={sh.id} type="button" className={i === active ? 'on' : ''} aria-pressed={i === active} onClick={() => jump(sh.s)}>{sh.label}</button>)}
        </nav>
      </div>
    </section>
  );
}
