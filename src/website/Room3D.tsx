import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RoomView } from './RoomView';
import { scrollToY } from './smooth';
import type { RoomApi, StopId } from './room3dTypes';

// Room 711 in real 3D: one persistent three.js scene, with native scroll as the conductor.
// The visit has three stops: the entrance, the Mona Lisa, and The Wedding Feast at Cana,
// which hangs opposite her. Scrolling walks the camera between them; the stop buttons, the
// gold pins, the gold route on the floor and the paintings themselves all take you to a stop.
// Every way of moving is a scroll to a position, so scrolling back, the back button and
// deep links (#room711-mona-lisa) all agree. The room is a simplified model, but every
// painting is hung at its real size. three.js loads only when the visitor approaches the
// room, renders only while on screen, falls back to a still image without WebGL, and
// changes view without easing for reduced motion.

const STOPS: { id: StopId; label: string; full: string; s: number; hash: string }[] = [
  { id: 'entrance', label: 'Entrance', full: 'Entrance', s: 0, hash: 'room711-entrance' },
  { id: 'mona', label: 'Mona Lisa', full: 'Mona Lisa', s: 0.3, hash: 'room711-mona-lisa' },
  { id: 'cana', label: 'The Cana', full: 'The Wedding Feast at Cana', s: 0.8, hash: 'room711-cana' },
];
/** Scroll position where the camera has turned from the Mona Lisa to face the Cana (SHOTS 'turn'). */
const ACROSS = 0.56;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const near = (s: number, at: number, w = 0.075) => clamp(1 - Math.abs(s - at) / w, 0, 1);
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const phaseAt = (s: number) => (s < 0.15 ? 'entrance' : s < 0.43 ? 'mona' : s < 0.68 ? 'across' : 'cana');

type Action = { label: string; go?: number; hash?: string; to?: string; primary?: boolean };
const ACTIONS: Record<ReturnType<typeof phaseAt>, Action[]> = {
  entrance: [{ label: 'Walk to the Mona Lisa', go: 0.3, hash: 'room711-mona-lisa', primary: true }],
  mona: [{ label: 'Look across the room', go: ACROSS, hash: 'room711-across', primary: true }, { label: 'Inspect the Mona Lisa', to: 'mona-story' }],
  across: [{ label: 'Walk to the Cana', go: 0.8, hash: 'room711-cana', primary: true }, { label: 'Back to the Mona Lisa', go: 0.3, hash: 'room711-mona-lisa' }],
  cana: [{ label: 'Inspect the Cana', to: 'conservation', primary: true }],
};
const HASHES: Record<string, number> = { 'room711-across': ACROSS, ...Object.fromEntries(STOPS.map(st => [st.hash, st.s])) };

export function Room3D({ children }: { children?: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const [s, setS] = useState(0);
  const look = useRef({ yaw: 0, pitch: 0, dragging: false, x: 0, y: 0, px: 0, py: 0, x0: 0, y0: 0 });
  const api = useRef<RoomApi>({ pins: STOPS.map(st => ({ stop: st.id, el: null })), pick: null, avoid: null });

  useEffect(() => {
    const host = hostRef.current, section = sectionRef.current; if (!host || !section) return;
    let cleanup: (() => void) | null = null, cancelled = false;
    // Start loading three.js about one screen before the room comes into view.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      import('./room3dScene').then(m => { if (!cancelled) cleanup = m.mountRoom(host, section, look.current, api.current, setS, () => setFallback(true)); }).catch(() => setFallback(true));
    }, { rootMargin: '150% 0px' });
    io.observe(section);
    return () => { cancelled = true; io.disconnect(); cleanup?.(); };
  }, []);

  // Without WebGL there is no scene to report progress, so follow the scroll here instead.
  useEffect(() => {
    if (!fallback) return;
    const el = sectionRef.current; if (!el) return;
    const onScroll = () => { const r = el.getBoundingClientRect(); setS(clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1)); };
    onScroll(); addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [fallback]);

  /** Scroll position of the room at progress at. */
  const yOf = (at: number) => { const el = sectionRef.current; if (!el) return 0; return el.getBoundingClientRect().top + scrollY + at * (el.offsetHeight - innerHeight) + 1; };
  const go = (at: number, hash?: string) => {
    if (hash && location.hash !== `#${hash}`) history.pushState(null, '', `#${hash}`);
    scrollToY(yOf(at), reducedMotion());
  };
  const goTo = (id: string) => {
    const el = document.getElementById(id); if (!el) return;
    history.pushState(null, '', `#${id}`);
    scrollToY(el.getBoundingClientRect().top + scrollY, reducedMotion());
  };
  const goStop = (id: StopId) => { const st = STOPS.find(x => x.id === id)!; go(st.s, st.hash); };

  // Deep links and the back button: a room hash places the camera at that stop.
  useEffect(() => {
    const apply = (immediate: boolean) => { const at = HASHES[location.hash.slice(1)]; if (at !== undefined) scrollToY(yOf(at), immediate || reducedMotion()); };
    const t = window.setTimeout(() => apply(true), 60);
    const onPop = () => apply(false);
    addEventListener('popstate', onPop);
    return () => { clearTimeout(t); removeEventListener('popstate', onPop); };
  }, []);

  // Drag (mouse or a sideways finger) to look around; the view settles back when you let go.
  // A tap that does not drag picks what is under it: a stop ring, the route or a painting.
  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('a,button')) return;
    const L = look.current; L.dragging = true; L.x = L.x0 = e.clientX; L.y = L.y0 = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const L = look.current; const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    L.px = (e.clientX - r.left) / r.width - 0.5; L.py = (e.clientY - r.top) / r.height - 0.5;
    if (!L.dragging) {
      if (e.pointerType === 'mouse' && stageRef.current) stageRef.current.style.cursor = api.current.pick?.(e.clientX, e.clientY) ? 'pointer' : '';
      return;
    }
    L.yaw = clamp(L.yaw - (e.clientX - L.x) * 0.004, -0.9, 0.9); L.pitch = clamp(L.pitch + (e.clientY - L.y) * 0.003, -0.35, 0.35); L.x = e.clientX; L.y = e.clientY;
  };
  const up = (e: React.PointerEvent) => {
    const L = look.current; if (!L.dragging) return; L.dragging = false;
    if (e.type === 'pointerup' && Math.hypot(e.clientX - L.x0, e.clientY - L.y0) < 6) { const hit = api.current.pick?.(e.clientX, e.clientY); if (hit) goStop(hit); }
  };

  const phase = phaseAt(s);
  const here = phase === 'across' ? 'mona' : phase;
  const actions = ACTIONS[phase];

  return (
    <section ref={sectionRef} className="bf-room3d" aria-labelledby="bf-collection-title" style={{ height: '520vh' }}>
      {Object.entries(HASHES).map(([h, at]) => <span key={h} id={h} className="bf-r3-anchor" style={{ top: `calc(${at} * (520vh - 100vh) + 1px)` }} />)}
      <div ref={stageRef} className="bf-r3-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div ref={hostRef} className="bf-r3-canvas">{fallback && <RoomView />}</div>
        <div className="bf-r3-pins" aria-hidden="true">
          {STOPS.map((st, i) => (
            <button key={st.id} ref={el => { api.current.pins[i].el = el; }} type="button" tabIndex={-1} className="bf-r3-pin" data-on="0" onClick={() => goStop(st.id)}>
              <span>{st.full}</span>
            </button>
          ))}
        </div>
        <div ref={el => { api.current.avoid = el; }} className="bf-r3-intro" style={{ opacity: 1 - clamp(s / 0.12, 0, 1), visibility: s > 0.13 ? 'hidden' : 'visible' }}>
          {children}
        </div>
        <p className="bf-r3-line" style={{ opacity: near(s, 0.3) }}><b>Mona Lisa.</b> <span>77 × 53 cm, behind glass in the middle of the room.</span></p>
        <p className="bf-r3-line" style={{ opacity: near(s, ACROSS) }}><b>Across the room.</b> <span>She faces the largest painting in the Louvre.</span></p>
        <p className="bf-r3-line" style={{ opacity: near(s, 0.8) }}><b>The Wedding Feast at Cana.</b> <span>6.77 × 9.94 m, with about 130 figures.</span></p>
        <p className="bf-r3-line" style={{ opacity: near(s, 1, 0.06) }}><b>Look closer.</b> <span>Inspect the Cana to see its layers and what threatens them.</span></p>
        <p className="bf-r3-note">{fallback
          ? 'An illustration of Room 711: this browser could not show the 3D model. The stops and buttons still take you through the room.'
          : 'A simplified 3D model of the room. Every painting is shown at its real size. Tap the gold route, a ring or a painting to walk there; drag to look around.'}</p>
        <div className="bf-r3-dock">
          <div className="bf-r3-actions" role="group" aria-label="Next in Room 711">
            {actions.map(a => (
              <button key={a.label} type="button" className={a.primary ? 'primary' : ''} onClick={() => (a.to ? goTo(a.to) : go(a.go!, a.hash))}>
                {a.label}
              </button>
            ))}
          </div>
          <nav className="bf-r3-stops" aria-label="Stops in Room 711">
            <ol>
              {STOPS.map((st, i) => (
                <li key={st.id}>
                  <a href={`#${st.hash}`} aria-label={st.full} aria-current={here === st.id ? 'location' : undefined} className={here === st.id ? 'on' : ''}
                    onClick={e => { e.preventDefault(); go(st.s, st.hash); }}>
                    <i aria-hidden="true">{i + 1}</i> {st.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>
    </section>
  );
}
