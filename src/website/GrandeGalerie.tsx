import { useEffect, useRef, useState } from 'react';
import { GALERIE_WORKS, recordUrl } from './galerie';
import { FERRONNIERE, GALERIE_SHOTS, type AnyWork, type GalerieApi } from './galerieTypes';
import { holdScroll, scrollToY } from './smooth';

// The Grande Galerie in 3D: a scroll-driven film along three of its nine bays (rooms 710, 712, 716).
// Scrolling moves the camera from the vault and its skylights down the gallery; one painting in each
// bay is revealed as the camera turns to it; any painting can be inspected close up; the walk ends at
// the doorway to Room 711. three.js loads only when the gallery approaches (galerieScene.ts).

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const BAYS = [
  { room: '710', label: 'First bay', line: 'The Renaissance, around 1500', from: 0.06, to: 0.3 },
  { room: '712', label: 'Third bay', line: 'Barocci, the Carracci and the turn of 1600', from: 0.36, to: 0.6 },
  { room: '716', label: 'Fourth and fifth bays', line: 'Albani, the Carracci and Bononi', from: 0.66, to: 0.9 },
];
const workOf = (ark: string): AnyWork => (ark === FERRONNIERE.ark ? FERRONNIERE : GALERIE_WORKS.find(w => w.ark === ark)!);
const linkOf = (w: AnyWork) => ('record' in w ? w.record : recordUrl(w.ark));

export function GrandeGalerie({ onEnterRoom }: { onEnterRoom: () => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const api = useRef<GalerieApi>({ inspect: null, pick: null, findWork: null });
  const look = useRef({ yaw: 0, pitch: 0, dragging: false, px: 0, py: 0, x0: 0, y0: 0, moved: false });
  const [s, setS] = useState(0);
  const [fallback, setFallback] = useState(false);
  const [open, setOpen] = useState<AnyWork | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  // The gallery starts loading before it is reached (two screens ahead), or at once when the visitor
  // heads for it from the map; until its first frame a still of the same render stands in.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const host = hostRef.current, section = sectionRef.current; if (!host || !section) return;
    let cleanup: (() => void) | null = null, cancelled = false, started = false;
    api.current.ready = () => setReady(true);
    const start = () => {
      if (started) return; started = true; io.disconnect();
      import('./galerieScene').then(m => { if (!cancelled) cleanup = m.mountGalerie(host, section, look.current, api.current, () => setFallback(true)); }).catch(() => setFallback(true));
    };
    // Building the scene is heavy (model, textures, shaders). Begin two screens ahead, when the main thread is idle,
    // so the film's last chapter above keeps its frame rate; the poster covers any wait.
    const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) idle(start); }, { rootMargin: '200% 0px' });
    io.observe(section);
    addEventListener('bf:preload-galerie', start);
    return () => { cancelled = true; io.disconnect(); removeEventListener('bf:preload-galerie', start); cleanup?.(); };
  }, []);
  useEffect(() => {
    const el = sectionRef.current; if (!el) return;
    const on = () => { const r = el.getBoundingClientRect(); setS(Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight)))); };
    on(); addEventListener('scroll', on, { passive: true }); addEventListener('resize', on);
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); };
  }, []);
  // Inspecting holds the page still; Escape or Close returns to the walk.
  useEffect(() => {
    holdScroll(!!open);
    if (open) { closeRef.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }
  }, [open]);

  const yOf = (at: number) => { const el = sectionRef.current!; return el.getBoundingClientRect().top + scrollY + at * (el.offsetHeight - innerHeight) + 1; };
  const go = (at: number) => scrollToY(yOf(at), reducedMotion(), 1.7);
  const inspectWork = (w: AnyWork) => {
    returnTo.current = document.activeElement as HTMLElement | null;
    const mesh = api.current.findWork?.(w.ark); if (mesh) api.current.inspect?.(mesh);
    setOpen(w); openedAt.current = performance.now();
  };
  const openedAt = useRef(0);
  const close = () => {
    if (performance.now() - openedAt.current < 400) return;   // the click of the tap that opened it
    api.current.inspect?.(null); setOpen(null); returnTo.current?.focus({ preventScroll: true }); };

  const onPointerMove = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect(); const L = look.current;
    L.px = ((e.clientX - r.left) / r.width) * 2 - 1; L.py = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (L.dragging) { const dx = e.clientX - L.x0, dy = e.clientY - L.y0; if (Math.hypot(dx, dy) > 6) L.moved = true; L.yaw = Math.max(-0.9, Math.min(0.9, -dx / r.width * 1.6)); L.pitch = Math.max(-0.35, Math.min(0.35, -dy / r.height * 0.9)); }
  };
  const onPointerDown = (e: React.PointerEvent) => { if (open) return; const L = look.current; L.dragging = true; L.moved = false; L.x0 = e.clientX; L.y0 = e.clientY; L.yaw = 0; L.pitch = 0; };
  const onPointerUp = (e: React.PointerEvent) => {
    const L = look.current; const wasDrag = L.moved; L.dragging = false; L.yaw = 0; L.pitch = 0;
    // A tap on a button is the button's: picking the painting behind it as well would open the inspect panel
    // under the finger, and on a phone the tap's click would land on its close button.
    if (open || wasDrag || (e.target as HTMLElement).closest('button, a, input')) return;
    const hit = api.current.pick?.(e.clientX, e.clientY); if (hit) inspectWork(hit.work);
  };

  const feature = GALERIE_SHOTS.find(sh => sh.work && Math.abs(s - sh.s) < 0.045);
  const fw = feature?.work ? workOf(feature.work) : null;
  const bay = BAYS.find(b => s >= b.from && s <= b.to && !feature);
  const atDoor = s > 0.95;
  return (
    <section ref={sectionRef} id="grande-galerie" className="bf-gg" aria-labelledby="bf-gg-title">
      <div className={`bf-gg-stage${fallback ? ' is-fallback' : ''}${open ? ' is-inspecting' : ''}`}
        onPointerMove={onPointerMove} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerLeave={() => { look.current.px = 0; look.current.py = 0; look.current.dragging = false; }}>
        <div ref={hostRef} className="bf-gg-canvas" aria-hidden="true" />
        {fallback && <img className="bf-gg-still" src="/images/cinematic/19_grand_gallery-960.webp" alt="The Grande Galerie, a cinematic reconstruction" />}
        {!fallback && (
          <picture className="bf-gg-poster" data-hide={ready ? '' : undefined} aria-hidden="true">
            <source media="(max-aspect-ratio: 3/4)" srcSet="/images/galerie/poster-portrait.webp" />
            <img src="/images/galerie/poster.webp" alt="" decoding="async" />
          </picture>
        )}

        <div className="bf-gg-title" data-on={s < 0.07 ? '' : undefined}>
          <p className="bf-gg-kicker">Denon wing · Level 1 · Rooms 710 to 716</p>
          <h2 id="bf-gg-title"><span>The Grande</span> <span>Galerie</span></h2>
          <p className="bf-gg-lede">Italian painting under the skylights. Scroll to walk the gallery.</p>
        </div>
        {BAYS.map(b => (
          <p key={b.room} className="bf-gg-bay" data-on={bay === b ? '' : undefined}><b>Room {b.room} · {b.label}</b> <span>{b.line}</span></p>
        ))}
        {GALERIE_SHOTS.filter(sh => sh.work).map(sh => { const w = workOf(sh.work!); const on = feature === sh && !open; return (
          <div key={sh.id} className={`bf-gg-reveal is-${sh.side === 1 ? 'right' : 'left'}`} data-on={on ? '' : undefined} aria-hidden={!on}>
            <p className="bf-gg-kicker">Room {w.room}</p>
            <h3>{w.title}</h3>
            <p className="bf-gg-by">{w.artist} · {w.date}</p>
            <button type="button" className="bf-btn" tabIndex={on ? 0 : -1} onClick={() => inspectWork(w)}>Look closer</button>
          </div>
        ); })}
        <div className="bf-gg-door" data-on={atDoor && !open ? '' : undefined} aria-hidden={!atDoor}>
          <p className="bf-gg-kicker">Next door</p>
          <h3>Room 711 · Salle des États</h3>
          <p className="bf-gg-by">The Mona Lisa and The Wedding Feast at Cana.</p>
          <button type="button" className="bf-btn" tabIndex={atDoor ? 0 : -1} onClick={onEnterRoom}>Enter Room 711</button>
        </div>

        {open && (
          <div className="bf-gg-inspect" role="dialog" aria-modal="false" aria-labelledby="bf-gg-inspect-title">
            <p className="bf-gg-kicker">Room {open.room} · Grande Galerie</p>
            <h3 id="bf-gg-inspect-title">{open.title}</h3>
            <p className="bf-gg-by">{open.artist}</p>
            <p className="bf-gg-date">{open.date}</p>
            <div className="bf-gg-inspect-actions">
              <a className="bf-link" href={linkOf(open)} target="_blank" rel="noreferrer">{'record' in open ? 'On the Louvre’s website' : 'Louvre collections record'} <span aria-hidden="true">↗</span></a>
              <button ref={closeRef} type="button" className="bf-btn" onClick={close}>Back to the gallery</button>
            </div>
          </div>
        )}

        <nav className="bf-gg-dock" aria-label="Grande Galerie">
          {BAYS.map(b => <button key={b.room} type="button" aria-current={bay === b || (fw?.room === b.room) ? 'step' : undefined} onClick={() => go(b.from + 0.02)}>Room {b.room}</button>)}
          <button type="button" aria-current={atDoor ? 'step' : undefined} onClick={() => go(1)}>Doorway</button>
          <details className="bf-gg-all">
            <summary>All paintings</summary>
            <ul>{[FERRONNIERE as AnyWork, ...GALERIE_WORKS].map(w => <li key={w.ark}><button type="button" onClick={() => inspectWork(w)}><b>{w.title}</b> <span>{w.artist} · Room {w.room}</span></button></li>)}</ul>
          </details>
        </nav>
        <p className="bf-gg-note">Simplified reconstruction: three of the nine bays, with paintings the Louvre lists in rooms 710, 712 and 716. Their order on the walls, the proportions and the doorway to Room 711 are this film’s.</p>
      </div>
    </section>
  );
}
