import { loadStudy, practiceLocked, STUDY_CHANGE } from './study';
import { RoomView } from './RoomView';
import { useEffect, useMemo, useRef, useState } from 'react';
import { sound } from '../heritage/sound';
import { DEFAULT_ENV, assess, conditionFilter, project, type Environment } from '../heritage/conservation';
import { CANA_KNOWLEDGE, knowledgeFor, useHeritage, type ArtworkId } from '../heritage/heritageStore';
import { ARTISTS, QUIZ, SUGGESTED, TIMELINE, askGuide, type GuideAnswer } from '../heritage/learning';
import { MASTERPIECES, type Hotspot } from '../heritage/masterpieces';
import { damp } from './motion';

// The exhibition: each painting is shown floor-to-ceiling, as in an immersive
// projection room, and scrolling walks the eye from one detail to the next.

const KIND: Record<Hotspot['kind'], string> = { technique: 'Technique', history: 'History', composition: 'Composition', conservation: 'Conservation' };

/** Scroll progress through a tall section (0 at its top, 1 when its end reaches the bottom of the screen). */
function useSectionProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0; let cur = 0; let last = performance.now();
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = (now: number) => {
      // A rAF timestamp can be a little earlier than performance.now() on the first frame: never step backwards.
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      const el = ref.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const target = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
        cur = reduced ? target : damp(cur, target, 8, dt);
        setP(prev => (Math.abs(prev - cur) < 0.0005 ? prev : cur));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return [ref, p] as const;
}

export function ArtworkStory({ id, onInspect, intro }: { id: ArtworkId; onInspect: (id: ArtworkId) => void; intro: string }) {
  const art = MASTERPIECES[id];
  const artist = ARTISTS[id === 'mona-lisa' ? 0 : 1];
  const steps = art.hotspots.length + 2;
  const [ref, p] = useSectionProgress<HTMLElement>();
  const step = Math.min(steps - 1, Math.floor(p * steps * 0.999));
  const hotspot = step >= 1 && step <= art.hotspots.length ? art.hotspots[step - 1] : null;
  const knowledge = useHeritage(s => s.knowledge);
  const condition = useHeritage(s => s.artworks[id].condition);
  // A detail counts as discovered once it has been on screen for a moment, not when scrolled past.
  useEffect(() => {
    if (!hotspot) return;
    const t = window.setTimeout(() => { const r = ref.current?.getBoundingClientRect(); if (!document.hidden && r && r.top <= 2 && r.bottom >= window.innerHeight - 2 && useHeritage.getState().discover(hotspot.id)) sound.chime(); }, 900);
    return () => window.clearTimeout(t);
  }, [hotspot]);
  const k = knowledgeFor(id, knowledge);
  const zoom = hotspot ? (id === 'cana' ? 2.6 : 2.1) : 1;
  const tx = hotspot ? (50 - hotspot.x) : 0; const ty = hotspot ? (50 - hotspot.y) : 0;
  const wide = id === 'cana';
  const goToDetail = (index: number) => { const el = ref.current; if (!el) return; const progress = index === 0 ? 0 : (index + 0.25) / steps; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + progress * Math.max(0, el.offsetHeight - window.innerHeight), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  return (
    <section ref={ref} className={`bf-story bf-story-${id}`} style={{ height: `${steps * 100}vh` }} aria-labelledby={`bf-${id}-title`}>
      <div className="bf-story-stage">
        <div className="bf-projection" aria-hidden="true"><RoomView /></div>
        <div className="bf-projection-floor" aria-hidden="true" />
        <figure className={`bf-canvas ${wide ? 'wide' : 'tall'} ${hotspot ? 'zoomed' : ''} ${step === 0 ? 'intro' : ''}`}>
          <div className="bf-canvas-move" style={{ transform: `scale(${zoom}) translate(${tx * (wide ? 0.85 : 0.8)}%, ${ty * 0.8}%)` }}>
            <img src={art.image} alt={`${art.title} by ${art.artist}`} style={{ filter: conditionFilter(condition) }} draggable={false} />
            {art.hotspots.map((h, i) => (
              <span key={h.id} className={`bf-mark ${hotspot?.id === h.id ? 'on' : ''} ${knowledge.includes(h.id) ? 'seen' : ''}`} style={{ left: `${h.x}%`, top: `${h.y}%`, transform: `translate(-50%, -50%) scale(${1 / zoom})` }} aria-hidden="true">{i + 1}</span>
            ))}
          </div>
        </figure>

        <div className={`bf-story-text ${step === 0 ? 'show' : ''}`}>
          <p className="bf-room">Room {art.room}, Salle des États</p>
          <h2 id={`bf-${id}-title`} className="bf-monument">{art.title}</h2>
          <p className="bf-byline">{artist.name}, {art.date}</p>
          <p className="bf-lede">{intro}</p>
          <p className="bf-facts">{art.medium}, {art.size}</p>
        </div>
        {art.hotspots.map((h, i) => (
          <div key={h.id} className={`bf-detail ${hotspot?.id === h.id ? 'show' : ''} kind-${h.kind}`} aria-hidden={hotspot?.id !== h.id}>
            <p className="bf-detail-n">{String(i + 1).padStart(2, '0')} <span>{KIND[h.kind]}</span></p>
            <h3>{h.title}</h3>
            <p>{h.text}</p>
          </div>
        ))}
        <div className={`bf-story-end ${step === steps - 1 ? 'show' : ''}`} aria-hidden={step !== steps - 1}>
          <h3>How it is protected</h3>
          <ul>{art.protection.map(t => <li key={t}>{t}</li>)}</ul>
          <div className="bf-row">
            <button type="button" className="bf-btn" tabIndex={step === steps - 1 ? 0 : -1} onClick={() => onInspect(id)}>Open the painting</button>
            <span className="bf-count">{k.found} of {k.total} details discovered</span>
          </div>
        </div>
        <nav className="bf-detail-nav" aria-label={`${art.title} details`}><button type="button" onClick={() => goToDetail(Math.max(0, step - 1))} disabled={step === 0} aria-label="Previous detail">←</button><span>{step + 1} / {steps}</span><button type="button" onClick={() => goToDetail(Math.min(steps - 1, step + 1))} disabled={step === steps - 1} aria-label="Next detail">→</button><button type="button" onClick={() => onInspect(id)}>Inspect</button></nav>
      </div>
    </section>
  );
}

export function Conservation({ onPlay }: { onPlay: string }) {
  const [env, setEnv] = useState<Environment>(DEFAULT_ENV);
  const condition = useHeritage(s => s.artworks.cana.condition);
  const informed = useHeritage(s => s.knowledge.includes(CANA_KNOWLEDGE));
  const a = useMemo(() => assess(env, 'canvas'), [env]);
  const future = project(condition, env, 'canvas', 10);
  return (
    <section className="bf-cons" aria-labelledby="bf-cons-title">
      <div className="bf-cons-art">
        <img src={MASTERPIECES.cana.image} alt="The Wedding Feast at Cana, shown as it might age under these settings" style={{ filter: conditionFilter(future) }} />
        <div className="bf-condition-meter" role="meter" aria-label="Simulated future condition" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(future)}><span style={{width: `${Math.max(0,Math.min(100,future))}%`}} /></div>
        <p className="bf-cons-caption">The Cana in ten years at these settings: simulated condition <strong>{future.toFixed(0)}</strong> / 100</p>
      </div>
      <div className="bf-cons-text">
        <h2 id="bf-cons-title" className="bf-h2">The painting remembers</h2>
        <p className="bf-lede">A canvas nearly ten metres wide slackens and tightens as the air turns damp or dry. Light fades pigments. A packed room adds moisture. Try changing the light, humidity and number of visitors to see how the model responds.</p>
        <label className="bf-slider"><span>Light on the painting</span><output>{env.lux} lux</output><input type="range" min={30} max={300} step={10} value={env.lux} onChange={e => setEnv({ ...env, lux: Number(e.target.value) })} /></label>
        <label className="bf-slider"><span>Relative humidity</span><output>{env.rh}%</output><input type="range" min={30} max={75} value={env.rh} onChange={e => setEnv({ ...env, rh: Number(e.target.value) })} /></label>
        <label className="bf-slider"><span>Visitors in the room</span><output>{env.crowd}%</output><input type="range" min={0} max={100} step={5} value={env.crowd} onChange={e => setEnv({ ...env, crowd: Number(e.target.value) })} /></label>
        <p className={`bf-verdict v-${a.level.replace(' ', '-')}`}>{a.level === 'stable' ? 'Stable' : a.level === 'watch' ? 'Watch closely' : 'At risk'}<span>humidity felt at the surface {a.effectiveRh.toFixed(0)}%</span></p>
        <p className="bf-note">An educational model with illustrative numbers, not conservation science. In the security simulation, your decisions change this painting’s condition — and it stays changed on your next visit.{informed ? ' You have already learned what this canvas needs.' : ''}</p>
        <a className="bf-link" href={onPlay}>See it in the simulation</a>
      </div>
    </section>
  );
}

export function Timeline() {
  const [ref, p] = useSectionProgress<HTMLElement>();
  const trackRef = useRef<HTMLOListElement>(null);
  const [shift, setShift] = useState(0);
  useEffect(() => {
    const el = trackRef.current; if (!el) return;
    const max = Math.max(0, el.scrollWidth - window.innerWidth + 64);
    setShift(-p * max);
  }, [p]);
  return (
    <section ref={ref} className="bf-time" style={{ height: '360vh' }} aria-labelledby="bf-time-title">
      <div className="bf-time-stage">
        <h2 id="bf-time-title" className="bf-h2">Five centuries in one room</h2>
        <ol ref={trackRef} className="bf-time-track" style={{ transform: `translate3d(${shift}px, 0, 0)` }}>
          {TIMELINE.map(t => (
            <li key={t.year + t.text} className={t.artwork ? `on-${t.artwork}` : ''}>
              {t.artwork && <img src={MASTERPIECES[t.artwork].image} alt="" />}
              <time>{t.year}</time>
              <p>{t.text}</p>
              <a href={t.sources[0].url} target="_blank" rel="noreferrer">{t.sources[0].label}</a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Guide() {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Array<{ q: string; a: GuideAnswer }>>([]);
  const ask = async (text: string) => {
    const question = text.trim(); if (!question || busy) return;
    setBusy(true); setQ('');
    try {
      const a = await askGuide(question);
      setLog(l => [...l.slice(-3), { q: question, a }]);
    } catch { setQ(question); } finally { setBusy(false); }
  };
  return (
    <section className="bf-guide" aria-labelledby="bf-guide-title">
      <div className="bf-guide-art" aria-hidden="true" style={{ backgroundImage: `url(${MASTERPIECES['mona-lisa'].image})` }} />
      <div className="bf-guide-body">
        <h2 id="bf-guide-title" className="bf-h2">Ask the museum guide</h2>
        <p className="bf-note">Ask about the two paintings, their artists or conservation. The answers come from the exhibition notes, with links to the sources.</p>
        <div className="bf-chips">{SUGGESTED.map(s => <button key={s} type="button" onClick={() => void ask(s)}>{s}</button>)}</div>
        <div className="bf-log" aria-live="polite">
          {log.map((e, i) => (
            <div key={i} className="bf-turn">
              <p className="bf-q">{e.q}</p>
              <p className="bf-a">{e.a.text}</p>
              {e.a.passages[0] && <p className="bf-src">From {e.a.passages[0].title} · <a href={e.a.passages[0].source.url} target="_blank" rel="noreferrer">{e.a.passages[0].source.label}</a></p>}
            </div>
          ))}
        </div>
        <form className="bf-ask" onSubmit={e => { e.preventDefault(); void ask(q); }}>
          <label htmlFor="bf-q" className="bf-sr">Ask the museum guide</label>
          <input id="bf-q" value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about the paintings, the artists or how they are protected" maxLength={300} />
          <button type="submit" className="bf-btn" disabled={busy || !q.trim()}>{busy ? 'Looking…' : 'Ask'}</button>
        </form>
      </div>
    </section>
  );
}

export function Quiz() {
  const [i, setI] = useState(0); const [picked, setPicked] = useState<number | null>(null); const [score, setScore] = useState(0);
  const [locked,setLocked]=useState(()=>practiceLocked(loadStudy()));
  useEffect(()=>{const sync=()=>{const next=practiceLocked(loadStudy());setLocked(next);if(next){setI(0);setPicked(null);setScore(0);}};window.addEventListener(STUDY_CHANGE,sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener(STUDY_CHANGE,sync);window.removeEventListener('storage',sync);};},[]);
  if(locked)return <section className="bf-quiz" aria-labelledby="bf-quiz-title"><h2 id="bf-quiz-title" className="bf-h2">Practice quiz paused</h2><p className="bf-lede">Finish your optional learning assessment first. The practice quiz reveals answers, so it stays hidden until you submit the post-test or leave the study.</p><a className="bf-btn" href="#learning-study">Return to assessment</a></section>;
  if (i >= QUIZ.length) {
    return (
      <section className="bf-quiz" aria-labelledby="bf-quiz-title">
        <h2 id="bf-quiz-title" className="bf-h2">{score} of {QUIZ.length}</h2>
        <p className="bf-lede">{score === QUIZ.length ? 'All correct. Ready for your first shift?' : 'Scroll back through the paintings, then try again.'}</p>
        <button type="button" className="bf-btn" onClick={() => { setI(0); setPicked(null); setScore(0); }}>Try again</button>
      </section>
    );
  }
  const qq = QUIZ[i];
  return (
    <section className="bf-quiz" aria-labelledby="bf-quiz-title">
      <p className="bf-count">Test your eye · {i + 1} of {QUIZ.length}</p>
      <h2 id="bf-quiz-title" className="bf-quiz-q">{qq.prompt}</h2>
      <div className="bf-options">
        {qq.options.map((o, n) => (
          <button key={o} type="button" disabled={picked !== null} className={picked === null ? '' : n === qq.answer ? 'right' : n === picked ? 'wrong' : ''}
            onClick={() => { setPicked(n); if (n === qq.answer) { setScore(s => s + 1); sound.chime(); } else sound.error(); }}>{o}</button>
        ))}
      </div>
      {picked !== null && (
        <div className="bf-explain" role="status">
          <p><strong>{picked === qq.answer ? 'Right.' : 'Not quite.'}</strong> {qq.explain}</p>
          <button type="button" className="bf-btn" onClick={() => { setI(i + 1); setPicked(null); }}>{i + 1 < QUIZ.length ? 'Next question' : 'See your score'}</button>
        </div>
      )}
    </section>
  );
}

export function Invitation({ href }: { href: string }) {
  return (
    <section className="bf-invite" aria-labelledby="bf-invite-title">
      <div className="bf-invite-bg" aria-hidden="true" />
      <div className="bf-invite-body">
        <p className="bf-triad"><span>Discover art</span><span>Understand art</span><span>Protect art</span></p>
        <h2 id="bf-invite-title" className="bf-monument">Become the Guardian</h2>
        <p className="bf-lede">Your first shift begins in Room 711. A humidity alarm has gone off near the Cana. Can you protect the painting without turning visitors away?</p>
        <a className="bf-btn bf-btn-big" href={href}>Play the Security Simulation</a>
        <p className="bf-note">Opens Louvre Guardian, a separate playable 3D game. It loads only now, when you choose to play.</p>
      </div>
    </section>
  );
}
