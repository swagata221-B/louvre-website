import { RoomView } from './RoomView';
import { useEffect, useRef, useState } from 'react';
import { sound } from '../heritage/sound';
import { HeroReveal } from './HeroReveal';
import { enterLouvre, walkIntoRoom711 } from './journey';
import { openMapRoute } from './MuseumMap';
import { FILM_CHAPTERS, SHOTS, chapterAt, damp, ease, easeIn, range, window4, passageAt } from './motion';

// Louvre — Beyond the Frame: the film.
// A pinned stage plays a photographic shot list as the page scrolls:
// the real Louvre photograph → the approach (cinematic reconstruction) → a light
// wash through the pyramid's glass → Hall Napoléon → the doors, built from one
// canonical reconstruction whose two leaves turn on their hinges → through the
// doorway into the galleries. Layers move at different depths with the pointer.

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Film() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(0);
  const reduced = useRef(reducedMotion());
  useEffect(() => { if (typeof matchMedia !== 'function') return; const mq = matchMedia('(prefers-reduced-motion: reduce)'); const change = () => { reduced.current = mq.matches; }; mq.addEventListener('change', change); return () => mq.removeEventListener('change', change); }, []);

  useEffect(() => {
    let raf = 0;
    const st = { p: 0, mx: 0, my: 0, tmx: 0, tmy: 0, last: performance.now(), lastStep: 0, creaked: false, shimmered: false };
    const stage = stageRef.current!;
    let previous = -1;
    const showNear = (p: number) => {
      const group = p < .07 ? 0 : p < .30 ? 1 : p < .43 ? 2 : p < .54 ? 3 : p < .74 ? 4 : 5;
      if (previous === group) return;
      previous = group;
      // Keep the lightweight shots available; defer the heavy door layers until the visitor approaches them.
      stage.classList.toggle('bf-door-ready', p > .30 && p < .82);
    };
    const set = (k: string, v: number | string) => stage.style.setProperty(k, typeof v === 'number' ? v.toFixed(4) : v);
    const onPointer = (e: PointerEvent) => { if (e.pointerType === 'touch') return; st.tmx = (e.clientX / window.innerWidth - 0.5) * 2; st.tmy = (e.clientY / window.innerHeight - 0.5) * 2; };
    window.addEventListener('pointermove', onPointer);
    const frame = (now: number) => {
      // A long frame (a 3D scene building, a slow machine) may move the film up to a quarter-second at once, so it catches up instead of lagging behind the scroll.
      const dt = Math.min(0.25, Math.max(0, (now - st.last) / 1000)); st.last = now;
      const el = sectionRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        const target = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - window.innerHeight)));
        st.p = reduced.current ? target : damp(st.p, target, 7, dt);
        if (Math.abs(st.p - target) < 1e-4) st.p = target;
      }
      st.mx = damp(st.mx, reduced.current ? 0 : st.tmx, 3, dt); st.my = damp(st.my, reduced.current ? 0 : st.tmy, 3, dt);
      const p = st.p; const motion = reduced.current ? 0 : 1;
      showNear(p);
      const passage = passageAt(p);
      set('--corridor-o', passage.corridor);
      set('--corridor-s', 1.02 + passage.push * 0.42 * motion);
      set('--mid-o', passage.corridor * ease(p, 0.48, 0.505));
      set('--mid-s', 1 + range(p, 0.48, 0.53) * 0.08 * motion);
      set('--room-o', passage.room);
      set('--room-s', 1.02 + range(p, 0.86, 1) * 0.18 * motion);
      set('--c-corridor', window4(p, 0.45, 0.465, 0.50, 0.52));
      set('--c-room', window4(p, 0.88, 0.91, 0.94, 0.97));
      set('--mx', st.mx); set('--my', st.my);

      // I. The real photograph and the title.
      set('--l0-o', 1 - ease(p, ...SHOTS.photoToApproach));
      set('--l0-s', 1 + ease(p, 0, SHOTS.photoToApproach[1], easeIn) * 0.5 * motion);
      const titleOut = ease(p, 0.025, 0.09, easeIn);
      set('--title-o', 1 - titleOut);
      set('--title-spread', `${(0.06 + titleOut * 1.1 * motion).toFixed(3)}em`);
      set('--title-blur', `${(titleOut * 6 * motion).toFixed(2)}px`);
      set('--cue', 1 - range(p, 0.005, 0.03));

      // II. The approach, pushing into the pyramid's entrance; a wash of light through the glass.
      const l1 = ease(p, ...SHOTS.photoToApproach) * (1 - ease(p, 0.355, 0.39));
      set('--l1-o', l1);
      set('--l1-s', 1.04 + ease(p, SHOTS.approach[0], SHOTS.pyramidWash[2], easeIn) * 1.65 * motion);
      const wash1 = window4(p, ...SHOTS.pyramidWash);

      // III. Hall Napoléon: a slow walk forward.
      const l2 = ease(p, 0.355, 0.39) * (1 - ease(p, 0.435, 0.46));
      set('--l2-o', l2);
      set('--l2-s', 1.03 + range(p, SHOTS.hall[0], SHOTS.hall[1]) * 0.32 * motion);

      // IV. The doors.
      const l3 = ease(p, 0.515, SHOTS.hallCut[1]) * (1 - range(p, SHOTS.through[1] - 0.015, SHOTS.through[1]));
      const open = ease(p, ...SHOTS.doorsOpen);
      const through = ease(p, ...SHOTS.through, easeIn);
      set('--l3-o', l3);
      set('--door-open', open);
      set('--door-angle', `${(open * 84).toFixed(2)}deg`);
      set('--door-s', 1 + range(p, SHOTS.hallCut[1], SHOTS.through[0]) * 0.12 * motion + through * 2.9 * motion);
      const wash2 = window4(p, SHOTS.through[1] - 0.035, SHOTS.through[1] - 0.012, SHOTS.through[1] - 0.006, SHOTS.through[1] + 0.008) * 0.85;

      // V. The galleries.
      const l4 = range(p, SHOTS.through[1] - 0.015, SHOTS.through[1]);
      set('--l4-o', l4);
      set('--l4-s', 1.08 + range(p, SHOTS.through[1], 1) * 0.42 * motion);
      set('--outro', ease(p, 0.965, 1) * 0.55);

      set('--wash', Math.max(wash1 * 0.30, wash2 * 0.32));
      set('--dip', window4(p, 0.518, 0.526, 0.529, 0.541) * 0.12);
      set('--ai-o', Math.max(l1, l2, l3, l4, passage.corridor, passage.room));

      // Captions.
      set('--c-approach', window4(p, 0.15, 0.18, 0.28, 0.32));
      set('--c-hall', window4(p, 0.40, 0.41, 0.435, 0.45));
      set('--c-doors', window4(p, 0.55, 0.565, 0.61, 0.635));
      set('--c-gallery', window4(p, 0.76, 0.79, 0.86, 0.89));
      set('--c-outro', ease(p, 0.975, 0.995));
      set('--progress', p);

      // Environmental sound follows the walk (forward only, after the visitor turns sound on).
      const walking = (p > 0.15 && p < 0.33) || (p > 0.41 && p < 0.51) || (p > 0.66 && p < 0.95);
      if (walking && Math.abs(p - st.lastStep) > 0.0075) { if (p > st.lastStep) sound.footstep(0.4); st.lastStep = p; }
      if (open > 0.03 && !st.creaked) { st.creaked = true; sound.door(); }
      if (open < 0.005) st.creaked = false;
      if (wash1 > 0.5 && !st.shimmered) { st.shimmered = true; sound.shimmer(); }
      if (wash1 < 0.05 && p < SHOTS.pyramidWash[0]) st.shimmered = false;

      const c = chapterAt(p);
      setChapter(prev => (prev === c ? prev : c));
      if (visible) raf = requestAnimationFrame(frame);
    };
    // The film only animates while it is on screen.
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; cancelAnimationFrame(raf); if (visible) { st.last = performance.now(); raf = requestAnimationFrame(frame); } });
    if (sectionRef.current) io.observe(sectionRef.current);
    raf = requestAnimationFrame(frame);
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener('pointermove', onPointer); };
  }, []);

  const jumpTo = (at: number) => {
    const el = sectionRef.current; if (!el) return;
    const top = el.offsetTop + at * (el.offsetHeight - window.innerHeight) + 2;
    window.scrollTo({ top, behavior: reduced.current ? 'auto' : 'smooth' });
  };

  return (
    <section ref={sectionRef} className="bf-film" aria-label="The film: from the courtyard to the galleries">
      <div ref={stageRef} className="bf-stage">
        <div className="bf-layers" aria-hidden="true">
          <div className="bf-shot bf-shot-photo" />
          {/* The giant word sits behind the palace: with "lighten", the lit façades and the pyramid are brighter than the letters and show in front of them, while the dark sky lets the letters through. */}
          <div className="bf-giant"><span>Louvre</span></div>
          <div className="bf-shot bf-shot-approach" />
          <div className="bf-shot bf-shot-hall" />
          <div className="bf-shot bf-shot-corridor" />
          <div className="bf-shot bf-shot-mid" />
          <div className="bf-doors">
            <div className="bf-door-stage">
              <div className="bf-door-room"><div className="bf-door-room-img" /><div className="bf-door-room-light" /></div>
              <div className="bf-door-hinges">
                <div className="bf-leaf bf-leaf-l"><div className="bf-leaf-face" /><div className="bf-leaf-edge" /><div className="bf-leaf-shade" /></div>
                <div className="bf-leaf bf-leaf-r"><div className="bf-leaf-face" /><div className="bf-leaf-edge" /><div className="bf-leaf-shade" /></div>
              </div>
              <div className="bf-door-frame" />
              <div className="bf-door-spill" />
            </div>
          </div>
          <div className="bf-shot bf-shot-gallery" />
          <div className="bf-shot bf-shot-room"><RoomView /></div>
          <div className="bf-motes" />
          <div className="bf-wash" />
          <div className="bf-dip" />
          <div className="bf-outro" />
          <div className="bf-vignette" />
          <div className="bf-shade" />
        </div>
        <HeroReveal stage={stageRef} />
        <p className="bf-ai">Cinematic reconstruction · not a photograph</p>

        <div className="bf-title">
          <p className="bf-kicker">Paris, a few minutes before closing</p>
          <h1 className="bf-name"><span>Louvre</span><span>Beyond the Frame</span></h1>
          <p className="bf-tagline">Discover the art. Uncover its secrets. Protect its legacy.</p>
        </div>
        <p className="bf-cue" aria-hidden="true">Scroll to walk in<i /></p>
        <div className="bf-enter-row">
          <button type="button" className="bf-enter" tabIndex={chapter === 0 ? 0 : -1} onClick={enterLouvre}>Enter the Louvre</button>
          <button type="button" className="bf-enter-map" tabIndex={chapter === 0 ? 0 : -1} onClick={() => openMapRoute({})}>Choose your journey</button>
        </div>
        {/* Under the pyramid: every visit starts with a choice of wing. Denon follows the film into Room 711. */}
        <div className="bf-hall-choice" data-on={chapter === 2 ? '' : undefined} aria-hidden={chapter !== 2}>
          <p className="bf-hall-kicker">Hall Napoléon · under the pyramid</p>
          <p className="bf-hall-q">Where to?</p>
          <div className="bf-hall-wings">
            <button type="button" className="is-main" tabIndex={chapter === 2 ? 0 : -1} onClick={() => { dispatchEvent(new Event('bf:preload-galerie')); walkIntoRoom711(); }}><strong>Denon</strong><span>Room 711: the Mona Lisa and the Cana, in 3D</span></button>
            <button type="button" tabIndex={chapter === 2 ? 0 : -1} onClick={() => openMapRoute({ wing: 'Sully' })}><strong>Sully</strong><span>The Great Sphinx, the Venus de Milo</span></button>
            <button type="button" tabIndex={chapter === 2 ? 0 : -1} onClick={() => openMapRoute({ wing: 'Richelieu' })}><strong>Richelieu</strong><span>Cour Marly, Napoleon III Apartments</span></button>
          </div>
        </div>

        <p className="bf-caption bf-c-approach"><b>The last light.</b> <span>Visitors cross the Cour Napoléon as the pyramid glows above the entrance hall.</span></p>
        <p className="bf-caption bf-c-hall"><b>Beneath the glass.</b> <span>Hall Napoléon. The stairs lead up to the galleries.</span></p>
        <p className="bf-caption bf-c-corridor"><b>Into the palace.</b> <span>Follow the passage into the old royal rooms.</span></p>
        <p className="bf-caption bf-c-room"><b>Room 711.</b> <span>Salle des États. Two masterpieces, facing one another.</span></p>
        <p className="bf-caption bf-c-doors"><b>Beyond these doors.</b> <span>The Grande Galerie.</span></p>
        <p className="bf-caption bf-c-gallery"><b>Nearly empty.</b> <span>Take your time.</span></p>
        <p className="bf-outro-line"><b>Two masterpieces are waiting.</b> <span>Scroll on to meet them.</span></p>

        <a className="bf-skip-film" href="#exhibition">Skip to exhibition <span aria-hidden="true">→</span></a>
        <nav className="bf-chapters" aria-label="Film chapters">
          {FILM_CHAPTERS.map((c, i) => (
            <button key={c.id} type="button" className={i === chapter ? 'on' : ''} onClick={() => jumpTo(c.at + 0.002)} aria-current={i === chapter ? 'step' : undefined}>
              {/* The accessible name is the visible text plus a hidden "Chapter" prefix (WCAG 2.5.3). */}
              <span className="bf-sr">Chapter </span><span className="bf-num">{c.numeral}</span><span className="bf-sr">: </span><span className="bf-lab">{c.label}</span>
            </button>
          ))}
          <span className="bf-rail" aria-hidden="true"><i /></span>
        </nav>
      </div>
    </section>
  );
}
