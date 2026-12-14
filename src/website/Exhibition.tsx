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

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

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


/** How the Mona Lisa is composed: lines a visitor can draw over the painting one at a time.
 *  Each says whether it is something you can see or a reading of it, and where it comes from. */
const ML_RATIO = 1435 / 960; // height / width of the reproduction, so the lines are drawn without stretching
const LOUVRE_FOCUS_LANDSCAPE = 'https://focus.louvre.fr/en/node/42';
const LOUVRE_TEACHING_FILE = 'https://api-www.louvre.fr/sites/default/files/2024-09/Dossier%20p%C3%A9dagogique%20Joconde.pdf';
type CompLine = { id: string; label: string; kind: 'Observation' | 'Interpretation'; text: string; source: { label: string; url: string }; d: string; dots: [number, number][]; tag: [number, number, string] };
const COMPOSITION: CompLine[] = [
  { id: 'pose', label: 'Pose', kind: 'Interpretation',
    text: 'She sits turned three-quarters, arms folded, hands crossed in front. Head and hands are often read as the points of a pyramid, which gives the figure its calm. The triangle is our drawing, not Leonardo’s.',
    source: { label: 'Louvre teaching file on the Mona Lisa, p. 4 (pose)', url: LOUVRE_TEACHING_FILE },
    d: 'M50 9 L22 89 L80 89 Z', dots: [[50, 9], [22, 89], [80, 89]], tag: [50, 6, 'Pose'] },
  { id: 'horizon', label: 'Horizon', kind: 'Observation',
    text: 'The lake on the right is continued by another lake on the left, and together they set the horizon level with her gaze.',
    source: { label: 'Louvre, Focus: the landscape (“The lakes”)', url: LOUVRE_FOCUS_LANDSCAPE },
    d: 'M2 25 L98 25', dots: [[2, 25], [98, 25]], tag: [86, 22.5, 'Horizon'] },
  { id: 'bridge', label: 'Bridge', kind: 'Interpretation',
    text: 'On the right, a bridge over the river seems to continue the line of her left shoulder. This is the Louvre’s reading of the landscape.',
    source: { label: 'Louvre, Focus: the landscape (“The bridge”)', url: LOUVRE_FOCUS_LANDSCAPE },
    d: 'M66 49 L93 44.5', dots: [[66, 49], [93, 44.5]], tag: [84, 41.5, 'Bridge'] },
];
const scaleY = (d: string) => d.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_, x, y) => `${x} ${(Number(y) * ML_RATIO).toFixed(2)}`);

function CompositionLines({ on, pick }: { on: boolean; pick: string | null }) {
  return (
    <div className={`bf-sketch ${on ? 'on' : ''}`} aria-hidden="true">
      <svg viewBox={`0 0 100 ${100 * ML_RATIO}`} preserveAspectRatio="none">
        {COMPOSITION.map(l => <path key={l.id} d={scaleY(l.d)} pathLength={1} className={on && pick === l.id ? 'drawn' : ''} />)}
      </svg>
      {COMPOSITION.map(l => (
        <span key={l.id} className={on && pick === l.id ? 'drawn' : ''}>
          {l.dots.map(([x, y]) => <i key={`${x}-${y}`} className="bf-sketch-dot" style={{ left: `${x}%`, top: `${y}%` }} />)}
          <b className="bf-sketch-label" style={{ left: `${l.tag[0]}%`, top: `${l.tag[1]}%` }}>{l.tag[2]}</b>
        </span>
      ))}
    </div>
  );
}

export function ArtworkStory({ id, onInspect, intro }: { id: ArtworkId; onInspect: (id: ArtworkId) => void; intro: string }) {
  const art = MASTERPIECES[id];
  const artist = ARTISTS[id === 'mona-lisa' ? 0 : 1];
  // The Mona Lisa gets one more step: Leonardo's composition, drawn over the painting like a sketch.
  const hasSketch = id === 'mona-lisa';
  const steps = art.hotspots.length + 2 + (hasSketch ? 1 : 0);
  const sketchStep = hasSketch ? art.hotspots.length + 1 : -1;
  const [compPick, setCompPick] = useState<string | null>(null);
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
  // The painting arrives in horizontal bands that slide together as you scroll in, and is always whole once it settles.
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveal = reduced ? 1 : smooth(0, 0.6 / steps, p);
  const BANDS = 7;
  const goToDetail = (index: number) => { const el = ref.current; if (!el) return; const progress = index === 0 ? 0 : (index + 0.25) / steps; window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + progress * Math.max(0, el.offsetHeight - window.innerHeight), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  return (
    <section ref={ref} className={`bf-story bf-story-${id}`} style={{ height: `${steps * 100}vh` }} aria-labelledby={`bf-${id}-title`}>
      <div className="bf-story-stage">
        <div className="bf-projection" aria-hidden="true"><RoomView /></div>
        <div className="bf-projection-floor" aria-hidden="true" />
        <figure className={`bf-canvas ${wide ? 'wide' : 'tall'} ${hotspot ? 'zoomed' : ''} ${step === 0 ? 'intro' : ''}`}>
          <div className="bf-canvas-move" style={{ transform: `scale(${zoom}) translate(${tx * (wide ? 0.85 : 0.8)}%, ${ty * 0.8}%)` }}>
            <img src={art.image} alt={`${art.title} by ${art.artist}`} style={{ filter: conditionFilter(condition), opacity: reveal < 1 ? 0 : 1 }} draggable={false} />
            {reveal < 1 && (
              <div className="bf-bands" aria-hidden="true" style={{ filter: conditionFilter(condition) }}>
                {Array.from({ length: BANDS }, (_, i) => {
                  const r = smooth(i * 0.05, 0.62 + i * 0.05, reveal);
                  const dir = i % 2 ? 1 : -1;
                  return <span key={i} style={{ backgroundImage: `url(${art.image})`, clipPath: `inset(${(i * 100) / BANDS}% 0 ${100 - ((i + 1) * 100) / BANDS}% 0)`, transform: `translate3d(${(dir * (1 - r) * (38 + i * 7)).toFixed(2)}%, 0, 0)`, opacity: (0.25 + r * 0.75).toFixed(3) }} />;
                })}
              </div>
            )}
            {hasSketch && <CompositionLines on={step === sketchStep} pick={compPick} />}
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
        {hasSketch && (() => {
          const on = step === sketchStep, line = COMPOSITION.find(l => l.id === compPick);
          return (
            <div className={`bf-detail bf-comp ${on ? 'show' : ''} kind-composition`} aria-hidden={!on} inert={!on}>
              <p className="bf-detail-n">{String(art.hotspots.length + 1).padStart(2, '0')} <span>{KIND.composition}</span></p>
              <h3>How Leonardo composed the portrait</h3>
              <div className="bf-comp-pick" role="group" aria-label="Draw a line over the painting">
                <button type="button" aria-pressed={!compPick} onClick={() => setCompPick(null)}>Original</button>
                {COMPOSITION.map(l => <button key={l.id} type="button" aria-pressed={compPick === l.id} onClick={() => setCompPick(l.id)}>{l.label}</button>)}
              </div>
              {line ? (
                <div className="bf-comp-note" aria-live="polite">
                  <p className={`bf-comp-kind ${line.kind.toLowerCase()}`}>{line.kind}</p>
                  <p>{line.text}</p>
                  <p className="bf-comp-src">Source: <a href={line.source.url} target="_blank" rel="noreferrer">{line.source.label}</a></p>
                </div>
              ) : (
                <p className="bf-comp-hint" aria-live="polite">The painting as it is. Choose a line to draw it over the reproduction; the lines are our annotations, not marks on the painting.</p>
              )}
            </div>
          );
        })()}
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

/** What a Venetian painting on canvas is usually made of, from the surface down. General workshop practice, not a technical study of the Cana. */
const LAYERS = [
  { key: 'varnish', name: 'Varnish', text: 'A clear resin film over everything. It deepens the colours and protects the paint, but it yellows with age, so restorers can take it off and lay a fresh one.' },
  { key: 'paint', name: 'Paint', text: 'Pigments ground in oil, laid on in several passes: opaque colour first, then thin, see-through glazes that make shadows glow.' },
  { key: 'ground', name: 'Ground', text: 'A smooth preparation of chalk or gypsum mixed with animal glue. It fills the weave so the brush glides, and its tone shows through the paint.' },
  { key: 'size', name: 'Size', text: 'A thin coat of animal glue that seals the fibres, so the oil in the paint does not rot the cloth.' },
  { key: 'canvas', name: 'Canvas', text: 'Woven linen. A picture as wide as the Cana could not come from one loom, so canvases this size were sewn together from strips.' },
  { key: 'stretcher', name: 'Wooden frame', text: 'Timber bars hold the canvas taut from behind. Wood, glue and linen all swell in damp air, and not by the same amount.' },
] as const;

/** One exhibit, one painting: the Cana comes apart into its layers, settles back together,
 *  then the visitor changes the room around it and sees the simulated condition years ahead. */
export function Layers({ onPlay, livingCanvas }: { onPlay: string; livingCanvas: string }) {
  const [ref, p] = useSectionProgress<HTMLElement>();
  const lp = Math.min(1, p / 0.62);
  const roomPhase = p > 0.68;
  const explode = smooth(0.02, 0.2, lp) * (1 - smooth(0.62, 0.7, p));
  const active = roomPhase || lp < 0.22 ? -1 : Math.min(LAYERS.length - 1, Math.floor(((lp - 0.22) / 0.7) * LAYERS.length));
  const [env, setEnv] = useState<Environment>(DEFAULT_ENV);
  const [years, setYears] = useState(10);
  const condition = useHeritage(s => s.artworks.cana.condition);
  const informed = useHeritage(s => s.knowledge.includes(CANA_KNOWLEDGE));
  const a = useMemo(() => assess(env, 'canvas'), [env]);
  const future = project(condition, env, 'canvas', years);
  const go = (at: number) => {
    const el = ref.current; if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + at * (el.offsetHeight - window.innerHeight), behavior: 'smooth' });
  };
  const jump = (i: number) => go((0.22 + ((i + 0.5) / LAYERS.length) * 0.7) * 0.62);
  return (
    <section ref={ref} className="bf-layers-sec" style={{ height: '470vh' }} data-layer={roomPhase ? 'room' : active < 0 ? 'none' : LAYERS[active].key} aria-labelledby="bf-layers-title">
      <div className="bf-layers-stage" style={{ ['--e' as string]: explode.toFixed(3) }}>
        <div className="bf-layers-copy">
          <h2 id="bf-layers-title" className="bf-h2">The painting remembers</h2>
          <div className="bf-ex-tabs" role="group" aria-label="Parts of this exhibit">
            <button type="button" aria-pressed={!roomPhase} onClick={() => go(0.12)}>1 · See the layers</button>
            <button type="button" aria-pressed={roomPhase} onClick={() => go(0.8)}>2 · Change the room</button>
          </div>
          {!roomPhase ? (
            <>
              <p className="bf-lede">What you see is only the top few tenths of a millimetre. Underneath, a painting on canvas is a stack of very different materials.</p>
              <ol className="bf-layer-list">
                {LAYERS.map((l, i) => (
                  <li key={l.key} className={i === active ? 'is-on' : ''} aria-current={i === active ? 'step' : undefined}>
                    <button type="button" onClick={() => jump(i)}><span className="bf-layer-n" aria-hidden="true">{i + 1}</span>{l.name}</button>
                    <p>{l.text}</p>
                  </li>
                ))}
              </ol>
              <p className={`bf-layers-end${lp > 0.93 ? ' is-on' : ''}`}>When the air changes, every layer moves its own way. Where they pull against each other, the paint cracks.</p>
            </>
          ) : (
            <div className="bf-ex-room">
              <p className="bf-lede">Now change the room around it and look ahead.</p>
              <label className="bf-slider"><span>Light on the painting</span><output>{env.lux} lux</output><input type="range" min={30} max={300} step={10} value={env.lux} onChange={e => setEnv({ ...env, lux: Number(e.target.value) })} /></label>
              <label className="bf-slider"><span>Relative humidity</span><output>{env.rh}%</output><input type="range" min={30} max={75} value={env.rh} onChange={e => setEnv({ ...env, rh: Number(e.target.value) })} /></label>
              <label className="bf-slider"><span>Visitors in the room</span><output>{env.crowd}%</output><input type="range" min={0} max={100} step={5} value={env.crowd} onChange={e => setEnv({ ...env, crowd: Number(e.target.value) })} /></label>
              <label className="bf-slider bf-years"><span>Look ahead</span><output>{years === 0 ? 'Now' : `${years} year${years === 1 ? '' : 's'}`}</output><input type="range" min={0} max={10} step={1} value={years} onChange={e => setYears(Number(e.target.value))} /></label>
              <p className={`bf-verdict v-${a.level.replace(' ', '-')}`}>{a.level === 'stable' ? 'Stable' : a.level === 'watch' ? 'Watch closely' : 'At risk'}<span>simulated condition {future.toFixed(0)} / 100 · humidity at the surface {a.effectiveRh.toFixed(0)}%</span></p>
              <p className="bf-note">An educational simulation with illustrative numbers, not conservation science.{informed ? ' You have already studied the Cana’s canvas.' : ''}</p>
              <div className="bf-ex-cta"><a className="bf-btn" href={onPlay}>Play the conservation mission</a><a className="bf-link" href={livingCanvas}>See what your shifts changed</a></div>
            </div>
          )}
        </div>
        <div className="bf-stack-wrap" aria-hidden="true">
          <div className="bf-stack">
            {LAYERS.map((l, i) => (
              <div key={l.key} className={`bf-plate bf-plate-${l.key}${i === active ? ' is-on' : ''}${active >= 0 && i !== active ? ' is-dim' : ''}`} style={{ ['--i' as string]: i }}>
                {l.key === 'paint' && <img src={MASTERPIECES.cana.image} alt="" style={roomPhase ? { filter: conditionFilter(future) } : undefined} />}
                <span className="bf-plate-tag">{l.name}</span>
              </div>
            ))}
          </div>
          {roomPhase && <p className="bf-ex-label">The Cana {years === 0 ? 'today' : `in ${years} year${years === 1 ? '' : 's'}`} at these settings (simulation)</p>}
        </div>
      </div>
    </section>
  );
}

export function Timeline() {
  const [ref, p] = useSectionProgress<HTMLElement>();
  const ringRef = useRef<HTMLOListElement>(null);
  const [radius, setRadius] = useState(560);
  const n = TIMELINE.length;
  const step = 360 / n;
  useEffect(() => {
    const measure = () => {
      const li = ringRef.current?.querySelector('li'); if (!li) return;
      setRadius(Math.round(li.offsetWidth / 2 / Math.tan(Math.PI / n) + 28));
    };
    measure(); addEventListener('resize', measure);
    return () => removeEventListener('resize', measure);
  }, [n]);
  // Each card rests at the front for a moment before the ring moves on.
  const raw = p * (n - 1);
  const turn = Math.floor(raw) + smooth(0.3, 0.7, raw - Math.floor(raw));
  const front = Math.min(n - 1, Math.max(0, Math.round(turn)));
  // Moving keyboard focus to a card turns the ring to it.
  const focusItem = (i: number) => {
    const el = ref.current; if (!el || i === front) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (i / (n - 1)) * (el.offsetHeight - window.innerHeight) });
  };
  return (
    <section ref={ref} className="bf-time" style={{ height: '420vh' }} aria-labelledby="bf-time-title">
      <div className="bf-time-stage">
        <h2 id="bf-time-title" className="bf-h2">Five centuries in one room</h2>
        <p className="bf-time-count" aria-hidden="true"><b>{TIMELINE[front].year}</b><span>{front + 1} / {n}</span></p>
        <div className="bf-ring-view">
          <ol ref={ringRef} className="bf-ring" style={{ transform: `translateZ(${-radius}px) rotateY(${(-turn * step).toFixed(2)}deg)` }}>
            {TIMELINE.map((t, i) => {
              const d = Math.abs(i - turn);
              return (
                <li key={t.year + t.text} onFocus={() => focusItem(i)}
                  className={`${t.artwork ? `on-${t.artwork}` : ''}${i === front ? ' is-front' : ''}`}
                  style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)`, opacity: Math.max(0, 1 - d * 0.32).toFixed(3) }}>
                  {t.artwork && <img src={MASTERPIECES[t.artwork].image} alt="" />}
                  <time>{t.year}</time>
                  <p>{t.text}</p>
                  <a href={t.sources[0].url} target="_blank" rel="noreferrer">{t.sources[0].label}</a>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="bf-ring-bar" aria-hidden="true"><i style={{ transform: `scaleX(${p.toFixed(3)})` }} /></div>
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
  const ref = useRef<HTMLElement>(null);
  const aim = useRef({ x: 0.62, y: 0.45, t: -1e9 });
  // A guard's torch: it follows the pointer or finger, and drifts slowly along the gallery when left alone.
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0; let on = false; let x = 0.62; let y = 0.45; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      const a = aim.current; const idle = now - a.t > 2500;
      const tx = idle && !reduced ? 0.6 + Math.sin(now / 2600) * 0.22 : a.x;
      const ty = idle && !reduced ? 0.48 + Math.sin(now / 1900) * 0.1 : a.y;
      x = reduced ? tx : damp(x, tx, 6, dt); y = reduced ? ty : damp(y, ty, 6, dt);
      el.style.setProperty('--tx', `${(x * 100).toFixed(2)}%`); el.style.setProperty('--ty', `${(y * 100).toFixed(2)}%`);
      if (on) raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; cancelAnimationFrame(raf); if (on) { last = performance.now(); raf = requestAnimationFrame(tick); } });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section ref={ref} className="bf-invite" aria-labelledby="bf-invite-title" onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); aim.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, t: performance.now() }; }}>
      <div className="bf-invite-bg" aria-hidden="true" />
      <div className="bf-torch" aria-hidden="true" />
      <p className="bf-torch-hint" aria-hidden="true">Night shift. Move your torch along the gallery.</p>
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
