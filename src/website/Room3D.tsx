import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RoomView } from './RoomView';
import { scrollToY } from './smooth';
import type { RoomApi, StopId } from './room3dTypes';
import { prepareFrame, throughTheFrame } from './throughFrame';
import { registerRoomWalk, setRoomStop } from './roomNav';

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
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const phaseAt = (s: number) => (s < 0.26 ? 'entrance' : s < 0.52 ? 'mona' : s < 0.76 ? 'across' : 'cana');

const ACTIONS = {
  entrance: { label: 'Walk to the Mona Lisa', at: 0.3, hash: 'room711-mona-lisa' },
  mona: { label: 'Look across the room', at: ACROSS, hash: 'room711-across' },
  across: { label: 'Walk to the Cana', at: 0.8, hash: 'room711-cana' },
  cana: { label: 'Inspect the Cana', exhibit: 'conservation' },
};
const HASHES: Record<string, number> = { 'room711-across': ACROSS, ...Object.fromEntries(STOPS.map(st => [st.hash, st.s])) };

export function Room3D({ children, playUrl }: { children?: ReactNode; playUrl?: string }) {
  // Night shift: the same room after closing. The lamps go out, a guard's torch follows your view and
  // security beams cross in front of both masterpieces; the next step becomes the game's night shift.
  const [night, setNight] = useState(false);
  const nightUsed = useRef(false);
  if (night) nightUsed.current = true;
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const [s, setS] = useState(0);
  const look = useRef({ yaw: 0, pitch: 0, dragging: false, x: 0, y: 0, x0: 0, y0: 0 });
  const api = useRef<RoomApi>({ pins: STOPS.map(st => ({ stop: st.id, el: null })), pick: null });

  useEffect(() => {
    const host = hostRef.current, section = sectionRef.current; if (!host || !section) return;
    let cleanup: (() => void) | null = null, cancelled = false;
    // Start loading three.js about one screen before the room comes into view.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      import('./room3dScene').then(m => { if (!cancelled) cleanup = m.mountRoom(host, section, look.current, api.current, () => {}, () => setFallback(true)); }).catch(() => setFallback(true));
    }, { rootMargin: '150% 0px' });
    io.observe(section);
    return () => { cancelled = true; io.disconnect(); cleanup?.(); };
  }, []);

  // The stops, captions and next action follow the scroll position directly, so they respond at once
  // even while three.js is still loading on a slow device, and work the same without WebGL.
  // The scene uses the same scroll position to drive the camera.
  useEffect(() => {
    const el = sectionRef.current; if (!el) return;
    const onScroll = () => { const r = el.getBoundingClientRect(); setS(clamp(-r.top / Math.max(1, r.height - (stageRef.current?.offsetHeight ?? innerHeight)), 0, 1)); };
    onScroll(); addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  /** Scroll position of the room at progress at. */
  const yOf = (at: number) => { const el = sectionRef.current; if (!el) return 0; return el.getBoundingClientRect().top + scrollY + at * (el.offsetHeight - (stageRef.current?.offsetHeight ?? innerHeight)) + 1; };
  const go = (at: number, hash?: string) => {
    if (hash && location.hash !== `#${hash}`) history.pushState(null, '', `#${hash}`);
    scrollToY(yOf(at), reducedMotion(), 1.35);
  };
  // Inspect the Cana: through the frame of the painting on the wall into its exhibit (throughFrame.ts).
  const goTo = (id: string) => {
    const el = document.getElementById(id); if (!el) return;
    history.pushState(null, '', `#${id}`);
    void throughTheFrame(
      api.current.frameRect?.() ?? null,
      () => scrollToY(el.getBoundingClientRect().top + scrollY, true),
      () => document.querySelector<HTMLElement>('.bf-layers-sec .bf-frame-target'),
      () => document.getElementById('bf-layers-title'),
    );
  };
  const goStop = (id: StopId) => { const st = STOPS.find(x => x.id === id)!; go(st.s, st.hash); };

  // The visitor map (Chapters menu) walks here too. From elsewhere on the page, it cuts to the stop
  // before the chosen one and lets the camera walk the last stretch of the route, so you see it move.
  const inRoom = useRef(false);
  const goRef = useRef(goStop); goRef.current = goStop;
  useEffect(() => {
    registerRoomWalk(id => {
      const order: StopId[] = ['entrance', 'mona', 'cana'];
      const i = order.indexOf(id);
      if (!inRoom.current && !reducedMotion()) {
        const from = STOPS.find(x => x.id === order[Math.max(0, i - 1)])!;
        scrollToY(yOf(from.s), true);
        requestAnimationFrame(() => requestAnimationFrame(() => goRef.current(id)));
      } else goRef.current(id);
    });
    return () => { registerRoomWalk(null); setRoomStop(null); };
  }, []);

  // Deep links and the back button: a room hash places the camera at that stop.
  useEffect(() => {
    // Coming back from far away (the exhibit, say) cuts straight to the stop rather than scrolling through everything between.
    const apply = (immediate: boolean) => { const at = HASHES[location.hash.slice(1)]; if (at === undefined) return; const y = yOf(at); scrollToY(y, immediate || reducedMotion() || Math.abs(y - scrollY) > innerHeight * 2); };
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
    const L = look.current;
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
  // Publish the stop for the map: only while the room fills most of the screen.
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = sectionRef.current; if (!el) return;
    const check = () => { const r = el.getBoundingClientRect(); setVisible(r.top <= innerHeight * 0.3 && r.bottom >= innerHeight * 0.7); };
    check(); addEventListener('scroll', check, { passive: true }); addEventListener('resize', check);
    return () => { removeEventListener('scroll', check); removeEventListener('resize', check); };
  }, []);
  useEffect(() => { inRoom.current = visible; setRoomStop(visible ? here : null); }, [visible, here]);
  useEffect(() => { if (phase === 'cana') prepareFrame(); }, [phase]);
  const action = ACTIONS[phase];
  useEffect(() => { api.current.setNight?.(night); }, [night]);
  const clock = useClock(night);

  return (
    <>
      <section ref={sectionRef} className="bf-room3d" aria-labelledby="bf-collection-title">
        {Object.entries(HASHES).map(([h, at]) => <span key={h} id={h} className="bf-r3-anchor" style={{ top: `calc(${at} * var(--bf-r3-travel) + 1px)` }} />)}
        <div ref={stageRef} className={`bf-r3-stage${night ? ' is-night' : ''}${fallback ? ' is-fallback' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div ref={hostRef} className="bf-r3-canvas">{fallback && <RoomView />}</div>
          <div className="bf-r3-pins" aria-hidden="true">
            {STOPS.map((st, i) => (
              <button key={st.id} ref={el => { api.current.pins[i].el = el; }} type="button" tabIndex={-1} className="bf-r3-pin" data-on="0" onClick={() => goStop(st.id)} />
            ))}
          </div>
          <h2 id="bf-collection-title" className="bf-r3-intro bf-h2" style={{ opacity: 1 - clamp(s / 0.14, 0, 1) }}>Inside Room 711</h2>
          {fallback && <p className="bf-r3-note">Room 711 illustration</p>}
          <button type="button" className="bf-r3-night" aria-pressed={night} onClick={() => setNight(n => !n)}>
            <span aria-hidden="true" className="bf-r3-night-dot" />{night ? 'Lights on' : 'Night shift'}
          </button>
          {/* Only the change of mode is announced; the ticking clock is not in a live region. */}
          <p className="bf-sr" aria-live="polite">{night ? 'Night shift on. The lamps are off and security beams guard both masterpieces.' : nightUsed.current ? 'Lights on. Room 711 is open again.' : ''}</p>
          {night && (
            <div className="bf-r3-cctv">
              <p className="bf-r3-cctv-tag"><i aria-hidden="true" /> Cam 711 · after closing · {clock}</p>
              <p className="bf-r3-cctv-line">The lamps are off. Beams guard both masterpieces until morning.</p>
            </div>
          )}
          <div className="bf-r3-dock">
            {night && playUrl
              ? <a className="bf-r3-action is-night" href={`${playUrl}?mode=night`}>Begin the night shift</a>
              : (
                <button type="button" className="bf-r3-action" onClick={() => ('exhibit' in action ? goTo(action.exhibit) : go(action.at, action.hash))}>
                  {action.label}
                </button>
              )}
            <nav className="bf-r3-stops" aria-label="Stops in Room 711">
              <ol>
                {STOPS.map(st => (
                  <li key={st.id}>
                    <a href={`#${st.hash}`} aria-label={st.full} aria-current={here === st.id ? 'location' : undefined} className={here === st.id ? 'on' : ''}
                      onClick={e => { e.preventDefault(); go(st.s, st.hash); }}>
                      {st.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </div>
      </section>
      {children}
    </>
  );
}

/** A live clock for the security-camera label, running only at night. */
function useClock(on: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!on) return;
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
