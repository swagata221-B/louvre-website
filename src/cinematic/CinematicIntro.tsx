import { useEffect, useRef, useState } from 'react';
import { useLouvre } from '../louvre/store';
import { isMuted, setMuted, sfx } from '../louvre/sound';
import { CameraRail, type CameraPose } from './rail';
import { MARKS, damp, ease, range, window4 } from './timeline';

// Louvre Guardian (the game) — its opening, rendered by the game's own engine.
// Scroll walks the duty chief from the Denon corridor through the doors of the
// Salle des États, past the Mona Lisa to the Cana, into the alarm, and ends on
// the gameplay camera. Reversible; Skip intro at any time.
// (The cinematic website "Louvre — Beyond the Frame" is a separate application.)

const SCROLL_SCREENS = 9;
const R0 = 0.445; // rail units: the corridor outside Room 711
const toRail = (p: number) => R0 + (1 - R0) * p;
const CHAPTERS: Array<{ numeral: string; label: string; at: number }> = [
  { numeral: 'I', label: 'The corridor', at: 0 },
  { numeral: 'II', label: 'Room 711', at: 0.2 },
  { numeral: 'III', label: 'The masterpieces', at: 0.3 },
  { numeral: 'IV', label: 'The breach', at: 0.6 },
  { numeral: 'V', label: 'Take control', at: 0.82 },
];
const RADIO: Array<{ at: number; time: string; text: string }> = [
  { at: 0.8, time: '21:47', text: 'Duty chief, are you in 711?' },
  { at: 0.835, time: '21:47', text: 'Humidity sensor beside the Cana is climbing fast.' },
  { at: 0.865, time: '21:48', text: 'The doors were propped open for the evening crowd. Check it before it gets worse.' },
];
const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fromRail = (r: number) => (r - R0) / (1 - R0);

export function CinematicIntro() {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panel = useLouvre(s => s.panel);
  const [leaving, setLeaving] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [active, setActive] = useState(0);
  const [label, setLabel] = useState<'mona' | 'cana' | 'control' | null>(null);
  const live = useRef({ target: 0, p: 0, mx: 0, my: 0, tmx: 0, tmy: 0, last: performance.now(), lastStep: 0, alarmed: false, radioed: new Set<number>(), done: false });
  const railRef = useRef<CameraRail | null>(null);

  const pose = useRef<CameraPose | null>(null);
  const reduced = useRef(reducedMotion());

  const finish = (_instant: boolean) => {
    const s = live.current;
    const store = useLouvre.getState();
    const engine = store.engine; const rail = railRef.current;
    if (s.done || !engine || !rail) return;
    s.done = true;
    setLeaving(true);
    const hand = () => { const current=useLouvre.getState();if(current.engine!==engine||!current.intro)return;engine.beginGameplayAt(rail.handoff.x, rail.handoff.z, rail.handoff.yaw);current.endIntro(); };
    // A click is an explicit request to enter gameplay, independent of scroll interpolation.
    hand();
  };

  useEffect(() => {
    const engine = useLouvre.getState().engine;
    const input = engine?.introRailInput();
    if (!engine || !input) return;
    railRef.current = new CameraRail(input, (x, z, m) => engine.isClear(1, x, z, m));
    engine.setCinematicPose(railRef.current.pose(R0));
  }, []);

  useEffect(() => {
    let raf = 0;
    const s = live.current;
    const root = rootRef.current!;
    const set = (name: string, v: number) => root.style.setProperty(name, v.toFixed(4));
    const frame = (now: number) => {
      if(s.done)return;
      const dt = Math.min(0.25, (now - s.last) / 1000); s.last = now;
      s.p = reduced.current ? s.target : damp(s.p, s.target, 6.5, dt);
      if (Math.abs(s.p - s.target) < 1e-4) s.p = s.target;
      s.mx = damp(s.mx, s.tmx, 3, dt); s.my = damp(s.my, s.tmy, 3, dt);
      const r = toRail(s.p);
      set('--title-o', 1 - range(s.p, 0.02, 0.08));
      set('--c-threshold', window4(r, 0.47, 0.5, 0.545, 0.56));
      const cm = window4(r, 0.6, 0.625, 0.672, 0.685); const cc = window4(r, 0.73, 0.75, 0.778, 0.79);
      set('--c-mona', cm);
      set('--c-cana', cc);
      const lb = cm > 0.5 ? 'mona' : cc > 0.5 ? 'cana' : r > 0.95 ? 'control' : null;
      setLabel(prev => (prev === lb ? prev : lb));
      set('--c-breach', window4(r, 0.79, 0.81, 0.895, 0.91));
      set('--c-control', ease(r, 0.94, 0.975));
      RADIO.forEach((x, i) => set(`--r${i}`, range(r, x.at, x.at + 0.012)));
      set('--dark', ease(r, ...MARKS.dusk));
      const alarm = r > MARKS.alarm ? range(r, MARKS.alarm, MARKS.alarm + 0.02) * (1 - range(r, 0.95, 0.99)) : 0;
      set('--alarm', alarm);
      set('--progress', s.p);
      const engine = useLouvre.getState().engine; const rail = railRef.current;
      if (engine && rail && !s.done) {
        pose.current = rail.pose(r, pose.current ?? undefined);
        const look = pose.current.look; const k = coarse() ? 0 : 0.35;
        look.x += s.mx * k; look.y -= s.my * k * 0.6;
        engine.setCinematicPose(pose.current);
        look.x -= s.mx * k; look.y += s.my * k * 0.6;
        engine.setIntroDoors(ease(r, ...MARKS.doors));
        const cana = engine.introRailInput()?.cana;
        engine.setMood(ease(r, ...MARKS.dusk) * (1 - range(r, 0.96, 1) * 0.6), alarm, cana ? { x: cana.x + (cana.standX - cana.x) * 0.3, y: 3, z: cana.z + (cana.standZ - cana.z) * 0.3 } : undefined);
      }
      if (r < 0.9 && Math.abs(s.p - s.lastStep) > 0.012) { if (s.p > s.lastStep) sfx.footstep(0.45); s.lastStep = s.p; }
      if (alarm > 0 && !s.alarmed) { s.alarmed = true; sfx.alarm(); }
      if (alarm === 0) s.alarmed = false;
      RADIO.forEach((x, i) => { if (r > x.at && !s.radioed.has(i)) { s.radioed.add(i); sfx.radio(); } if (r < x.at - 0.01) s.radioed.delete(i); });
      const a = CHAPTERS.reduce((acc, c, i) => (s.p >= c.at - 0.001 ? i : acc), 0);
      setActive(prev => (prev === a ? prev : a));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const el = scrollRef.current!; const root = rootRef.current!;
    const onScroll = () => { const max = el.scrollHeight - el.clientHeight; live.current.target = max > 0 ? el.scrollTop / max : 0; };
    const onPointer = (e: PointerEvent) => { live.current.tmx = (e.clientX / window.innerWidth - 0.5) * 2; live.current.tmy = (e.clientY / window.innerHeight - 0.5) * 2; };
    const onKey = (e: KeyboardEvent) => {
      if (useLouvre.getState().panel) return;
      if (e.key === 'Escape') { e.preventDefault(); finish(true); }
      if ((e.key === 'Enter' || e.key.toLowerCase() === 'e') && live.current.p > 0.9) { e.preventDefault(); finish(false); }
    };
    const onWheel = (e: WheelEvent) => {
      if (useLouvre.getState().panel) return;
      if (live.current.p > 0.995 && e.deltaY > 0) finish(false);
      if (e.target !== el && !el.contains(e.target as Node)) el.scrollTop += e.deltaY;
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointermove', onPointer);
    window.addEventListener('keydown', onKey);
    el.focus({ preventScroll: true });
    return () => { el.removeEventListener('scroll', onScroll); root.removeEventListener('wheel', onWheel); window.removeEventListener('pointermove', onPointer); window.removeEventListener('keydown', onKey); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const jumpTo = (p: number) => { const el = scrollRef.current!; el.scrollTo({ top: p * (el.scrollHeight - el.clientHeight), behavior: reduced.current ? 'auto' : 'smooth' }); };
  void fromRail;

  return (
    <div ref={rootRef} className={`ci ci-game ${leaving ? 'ci-leaving' : ''} ${label ? `show-${label}` : ''}`} inert={panel === 'inspect' || panel === 'explore' ? true : undefined}>
      <div className="ci-dark" aria-hidden="true" />
      <div className="ci-vignette" aria-hidden="true" />
      <header className="ci-top">
        <span className="ci-brand ci-brand-on">Louvre Guardian</span>
        <div className="ci-top-actions">
          <button type="button" className="ci-quiet" onClick={() => { const m = !muted; setMuted(m); setMutedState(m); }} aria-pressed={muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          <button type="button" className="ci-skip" onClick={() => finish(true)}>Skip intro</button>
        </div>
      </header>
      <section className="ci-game-title" aria-labelledby="ci-game-h">
        <p className="ci-kicker">Denon wing · Room 711</p>
        <h1 id="ci-game-h" className="ci-game-name">Your First Security Shift</h1>
        <p className="ci-tagline">Scroll to walk to Room 711.</p>
      </section>
      <p className="ci-caption ci-c-threshold">Salle des États, Room 711 — the largest room in the Louvre.</p>
      <aside className="ci-cartel ci-c-mona" aria-label="Mona Lisa label">
        <p className="ci-artist">Leonardo da Vinci</p>
        <p className="ci-work">Mona Lisa</p>
        <p className="ci-meta">c. 1503–1519. Oil on poplar panel, 77 × 53 cm</p>
        <button type="button" className="ci-look" onClick={() => useLouvre.getState().inspect('mona-lisa')}>Look closer</button>
      </aside>
      <aside className="ci-cartel ci-c-cana" aria-label="The Wedding Feast at Cana label">
        <p className="ci-artist">Paolo Veronese</p>
        <p className="ci-work">The Wedding Feast at Cana</p>
        <p className="ci-meta">1562–1563. Oil on canvas, 6.77 × 9.94 m</p>
        <button type="button" className="ci-look" onClick={() => useLouvre.getState().inspect('cana')}>Look closer</button>
      </aside>
      <div className="ci-cctv ci-c-breach" aria-hidden="true">
        <span className="ci-cctv-cam">CAM 711-A</span>
        <span className="ci-cctv-rec"><i /> REC</span>
        <span className="ci-cctv-sensor">RH sensor 711-C4 · rising</span>
      </div>
      <ol className="ci-radio ci-c-breach" aria-live="polite">
        {RADIO.map((x, i) => <li key={i} style={{ opacity: `var(--r${i})` }}><time>{x.time}</time><span className="ci-who">Control</span>{x.text}</li>)}
      </ol>
      <section className="ci-control ci-c-control">
        <p className="ci-control-line">The room is yours.</p>
        <button type="button" className="ci-take" onClick={() => finish(false)}>Take control</button>
        <p className="ci-keys">{coarse() ? 'Left thumb to move · Inspect appears beside paintings' : 'WASD to move · E to inspect · Tab for the control room'}</p>
      </section>
      <nav className="ci-chapters ci-chapters-on" aria-label="Chapters">
        {CHAPTERS.map((c, i) => (
          <button key={c.numeral} type="button" className={i === active ? 'on' : ''} onClick={() => jumpTo(c.at + 0.001)} aria-label={`Chapter ${c.numeral}: ${c.label}`}>
            <span className="ci-num">{c.numeral}</span><span className="ci-lab">{c.label}</span>
          </button>
        ))}
        <span className="ci-rail" aria-hidden="true"><i /></span>
      </nav>
      <div ref={scrollRef} className="ci-scroll" tabIndex={0} aria-label="Scroll to play the opening">
        <div style={{ height: `${SCROLL_SCREENS * 100}vh` }} />
      </div>
    </div>
  );
}
