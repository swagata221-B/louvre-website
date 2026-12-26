import { useEffect, useState } from 'react';

// Opening loader: the glass pyramid seen from above. Gold lines draw its edges and
// lattice, the name settles in, then the four glass faces part along the pyramid's
// edges and reveal the film. It is decorative only: it never blocks the page
// (pointer-events: none), any key, click, scroll or touch opens it at once, it
// plays once per visit, and it is skipped when reduced motion is requested.

type Phase = 'draw' | 'open' | 'done';
const KEY = 'bf-loader-seen';

function firstPhase(): Phase {
  if (typeof window === 'undefined') return 'done';
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return 'done';
  try { if (sessionStorage.getItem(KEY)) return 'done'; } catch { /* storage may be unavailable */ }
  return 'draw';
}

export function Loader() {
  const [phase, setPhase] = useState<Phase>(firstPhase);
  useEffect(() => {
    if (phase !== 'draw') return;
    try { sessionStorage.setItem(KEY, '1'); } catch { /* ignore */ }
    const open = () => setPhase(p => (p === 'draw' ? 'open' : p));
    const t = setTimeout(open, 1700);
    const events = ['keydown', 'pointerdown', 'wheel', 'touchstart'] as const;
    events.forEach(e => addEventListener(e, open, { passive: true, once: true }));
    return () => { clearTimeout(t); events.forEach(e => removeEventListener(e, open)); };
  }, [phase]);
  useEffect(() => {
    if (phase !== 'open') return;
    // The film's opening (the letters of LOUVRE) starts as the glass faces part.
    dispatchEvent(new Event('bf:loader-open'));
    const t = setTimeout(() => setPhase('done'), 1100);
    return () => clearTimeout(t);
  }, [phase]);
  if (phase === 'done') return null;
  const rings = [0.22, 0.44, 0.66, 0.88];
  return (
    <div className={`bf-loader is-${phase}`} aria-hidden="true">
      {(['t', 'r', 'b', 'l'] as const).map(s => <div key={s} className={`bf-ld-face bf-ld-${s}`} />)}
      <svg className="bf-ld-lines" viewBox="0 0 100 100" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100" y2="100" pathLength={1} />
        <line x1="100" y1="0" x2="0" y2="100" pathLength={1} />
        {rings.map((r, i) => <rect key={r} x={50 - 50 * r} y={50 - 50 * r} width={100 * r} height={100 * r} pathLength={1} style={{ animationDelay: `${0.35 + i * 0.12}s` }} />)}
      </svg>
      <div className="bf-ld-name"><b>Louvre</b><span>Beyond the Frame</span></div>
    </div>
  );
}
