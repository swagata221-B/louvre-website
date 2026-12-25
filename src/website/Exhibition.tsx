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
    <section ref={ref} className={`bf-story bf-story-${id}`} style={{ height: `${steps * 72}vh` }} aria-labelledby={`bf-${id}-title`}>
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

/** What humidity does to the Cana's layers, in one sentence for each band of the model. */
function humidityConsequence(rh: number) {
  if (rh > 58) return 'Damp air: the canvas and its glue swell and slacken, the stiff paint above cannot follow, and it starts to crack and lift.';
  if (rh < 42) return 'Dry air: the canvas tightens and the glue turns brittle, so the paint is pulled until it cracks.';
  return 'Close to the 50% the model aims for: the layers move together, so the painting barely changes.';
}

/** One exhibit, one painting. The Cana arrives whole, then opens into its six layers; the visitor
 *  picks one layer at a time. "Change the room" is its own view: the painting closes up again and the
 *  visitor sets the humidity and sees one simulated consequence ten years ahead.
 *  Room 711's "Inspect the Cana" lands here through the frame (throughFrame.ts): it sends 'bf-frame'
 *  events so the painting is whole while it arrives and opens once it has landed. */
export function Layers({ onPlay, livingCanvas }: { onPlay: string; livingCanvas: string }) {
  const ref = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<'layers' | 'room'>('layers');
  const [layer, setLayer] = useState(0);
  const [opened, setOpened] = useState(false);
  const [instant, setInstant] = useState(false);
  const arriving = useRef(false);
  const [env, setEnv] = useState<Environment>(DEFAULT_ENV);
  const [years, setYears] = useState(10);
  const condition = useHeritage(s => s.artworks.cana.condition);
  const informed = useHeritage(s => s.knowledge.includes(CANA_KNOWLEDGE));
  const a = useMemo(() => assess(env, 'canvas'), [env]);
  const future = project(condition, env, 'canvas', years);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // The painting opens into its layers a moment after it is in view (not while it is arriving).
  useEffect(() => {
    const el = stackRef.current; if (!el) return;
    let t = 0;
    const io = new IntersectionObserver(([e]) => {
      clearTimeout(t);
      if (e.isIntersecting && !arriving.current) t = window.setTimeout(() => setOpened(true), 450);
    }, { threshold: 0.6 });
    io.observe(el);
    const onFrame = (e: Event) => {
      const stage = (e as CustomEvent<string>).detail;
      if (stage === 'arrive') { arriving.current = true; clearTimeout(t); setInstant(true); setView('layers'); setOpened(false); }
      if (stage === 'done') { arriving.current = false; setInstant(false); t = window.setTimeout(() => setOpened(true), 350); }
    };
    addEventListener('bf-frame', onFrame);
    return () => { io.disconnect(); clearTimeout(t); removeEventListener('bf-frame', onFrame); };
  }, []);

  const pick = (i: number, focus = false) => { setLayer(i); setOpened(true); if (focus) tabs.current[i]?.focus(); };
  const onTabKey = (e: React.KeyboardEvent) => {
    const n = LAYERS.length; const keys: Record<string, number> = { ArrowRight: layer + 1, ArrowDown: layer + 1, ArrowLeft: layer - 1, ArrowUp: layer - 1, Home: 0, End: n - 1 };
    if (!(e.key in keys)) return; e.preventDefault(); pick((keys[e.key] + n) % n, true);
  };
  const e = view === 'layers' && opened ? 1 : 0;
  const L = LAYERS[layer];
  const last = layer === LAYERS.length - 1;
  return (
    <section ref={ref} className={`bf-layers-sec view-${view}${instant ? ' is-instant' : ''}`} data-layer={view === 'room' ? 'room' : L.key} aria-labelledby="bf-layers-title">
      <div className="bf-layers-stage" style={{ ['--e' as string]: e }}>
        <div className="bf-layers-copy">
          <h2 id="bf-layers-title" className="bf-h2" tabIndex={-1}>The painting remembers</h2>
          <div className="bf-ex-tabs" role="group" aria-label="Parts of this exhibit">
            <button type="button" aria-pressed={view === 'layers'} onClick={() => { setView('layers'); setOpened(true); }}>See the layers</button>
            <button type="button" aria-pressed={view === 'room'} onClick={() => setView('room')}>Change the room</button>
          </div>
          {view === 'layers' ? (
            <div className="bf-ex-layers">
              <div className="bf-layer-tabs" role="tablist" aria-label="Layers of the painting, from the surface down" onKeyDown={onTabKey}>
                {LAYERS.map((l, i) => (
                  <button key={l.key} ref={el => { tabs.current[i] = el; }} type="button" role="tab" id={`bf-layer-tab-${l.key}`} aria-selected={i === layer} aria-controls="bf-layer-panel"
                    tabIndex={i === layer ? 0 : -1} onClick={() => pick(i)}>
                    <span aria-hidden="true">{i + 1}</span>{l.name}
                  </button>
                ))}
              </div>
              <div className="bf-layer-panel" id="bf-layer-panel" role="tabpanel" aria-labelledby={`bf-layer-tab-${L.key}`}>
                <h3>{L.name}</h3>
                <p key={L.key}>{L.text}</p>
              </div>
              <p className="bf-layers-src">General workshop practice for a Venetian canvas, not a technical study of the Cana. The layers are an illustration.</p>
              <div className="bf-ex-cta">
                {last
                  ? <button type="button" className="bf-btn" onClick={() => setView('room')}>Change the room</button>
                  : <button type="button" className="bf-btn" onClick={() => pick(layer + 1)}>Next layer: {LAYERS[layer + 1].name}</button>}
              </div>
            </div>
          ) : (
            <div className="bf-ex-room">
              <label className="bf-slider bf-slider-main"><span id="bf-humidity-label">Relative humidity in the room</span><output>{env.rh}%</output>
                <input type="range" aria-labelledby="bf-humidity-label" min={30} max={75} value={env.rh} onChange={ev => setEnv({ ...env, rh: Number(ev.target.value) })} /></label>
              <div className={`bf-consequence v-${a.level.replace(' ', '-')}`} aria-live="polite">
                <p className="bf-sim-tag">Educational simulation</p>
                <p className="bf-consequence-main">Simulated condition <strong>{condition.toFixed(0)}</strong> today → <strong>{future.toFixed(0)}</strong> {years === 0 ? 'now' : `in ${years} year${years === 1 ? '' : 's'}`}</p>
                <p>{humidityConsequence(a.effectiveRh)}</p>
              </div>
              <details className="bf-more-cond">
                <summary>More conditions</summary>
                <label className="bf-slider"><span>Light on the painting</span><output>{env.lux} lux</output><input type="range" min={30} max={300} step={10} value={env.lux} onChange={ev => setEnv({ ...env, lux: Number(ev.target.value) })} /></label>
                <label className="bf-slider"><span>Visitors in the room</span><output>{env.crowd}%</output><input type="range" min={0} max={100} step={5} value={env.crowd} onChange={ev => setEnv({ ...env, crowd: Number(ev.target.value) })} /></label>
                <label className="bf-slider"><span>Look ahead</span><output>{years === 0 ? 'Now' : `${years} year${years === 1 ? '' : 's'}`}</output><input type="range" min={0} max={10} step={1} value={years} onChange={ev => setYears(Number(ev.target.value))} /></label>
              </details>
              <p className="bf-note">Illustrative numbers from a teaching model, not conservation science. Visitors add moisture too: humidity at the surface {a.effectiveRh.toFixed(0)}%.{informed ? ' You have already studied the Cana’s canvas.' : ''}</p>
              <div className="bf-ex-cta"><a className="bf-btn" href={onPlay}>Start your shift</a><a className="bf-link" href={livingCanvas}>See what your shifts changed</a></div>
            </div>
          )}
        </div>
        <div className="bf-stack-wrap" aria-hidden="true">
          <div ref={stackRef} className={e ? 'bf-stack is-interactive' : 'bf-stack'}>
            {LAYERS.map((l, i) => (
              <div key={l.key} className={`bf-plate bf-plate-${l.key}${e && i === layer ? ' is-on' : ''}${e && i !== layer ? ' is-dim' : ''}`} style={{ ['--i' as string]: i }} onClick={e ? () => pick(i) : undefined}>
                {l.key === 'paint' && <img className="bf-frame-target" src={MASTERPIECES.cana.image} alt="" style={view === 'room' ? { filter: conditionFilter(future) } : undefined} />}
                {e && i === layer ? <span className="bf-plate-tag">{l.name}</span> : null}
              </div>
            ))}
          </div>
          {view === 'room' && <p className="bf-ex-label">The Cana {years === 0 ? 'today' : `in ${years} year${years === 1 ? '' : 's'}`} at {env.rh}% humidity (simulation)</p>}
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
  // After closing: the visitor closes the museum, the lights go out bank by bank from the far end of the
  // gallery, and the night shift begins with a torch that follows the pointer or finger.
  const [stage, setStage] = useState<'open' | 'closing' | 'night' | 'handover'>('open');
  const [hold, setHold] = useState(0);
  const holdRef = useRef<{ raf: number; t0: number } | null>(null);
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const el = ref.current; if (!el) return;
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
  }, [reduced]);

  // The closing sequence: a flicker, then eight banks of lights switch off towards the visitor.
  const close = () => {
    const el = ref.current; if (!el || stage !== 'open') return;
    setStage('closing');
    if (reduced) { el.style.setProperty('--out', '1'); el.style.setProperty('--dark', '1'); setStage('night'); return; }
    const steps = [[300, 0.06], [700, 0.18], [1050, 0.3], [1400, 0.42], [1750, 0.55], [2100, 0.68], [2450, 0.82], [2800, 1]];
    el.style.setProperty('--flicker', '1'); setTimeout(() => el.style.setProperty('--flicker', '0'), 260);
    for (const [t, v] of steps) setTimeout(() => { el.style.setProperty('--out', String(v)); sound.lightsOff(); }, t);
    setTimeout(() => { el.style.setProperty('--dark', '1'); setStage('night'); }, 3300);
  };
  const startHold = () => {
    if (stage !== 'open') return;
    const t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / 900); setHold(k); if (k >= 1) { holdRef.current = null; setHold(0); close(); } else holdRef.current = { raf: requestAnimationFrame(step), t0 }; };
    holdRef.current = { raf: requestAnimationFrame(step), t0 };
  };
  const endHold = () => { if (holdRef.current) { cancelAnimationFrame(holdRef.current.raf); holdRef.current = null; setHold(0); } };

  // Into the game: the torch narrows, the radio speaks, then Louvre Guardian opens.
  const handover = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduced) return;
    e.preventDefault(); setStage('handover');
    const el = ref.current; el?.style.setProperty('--out', '1'); el?.style.setProperty('--dark', '1');
    setTimeout(() => { location.href = href; }, 2300);
  };

  return (
    <section ref={ref} className="bf-invite" data-stage={stage} aria-labelledby="bf-invite-title" onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); aim.current = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, t: performance.now() }; }}>
      <div className="bf-invite-bg" aria-hidden="true"><div className="bf-ac-night" /></div>
      <div className="bf-ac-signs" aria-hidden="true"><i className="bf-ac-exit" /><i className="bf-ac-exit is-r" /><i className="bf-ac-led" /></div>
      <div className="bf-torch" aria-hidden="true" />
      <p className="bf-torch-hint" aria-hidden="true">{stage === 'open' ? 'The last visitors are leaving.' : 'Night shift. Move your torch along the gallery.'}</p>
      <div className="bf-invite-body">
        <p className="bf-ac-kicker">{stage === 'open' ? 'Closing time' : 'When the museum sleeps'}</p>
        <p className="bf-triad"><span>Discover art</span><span>Understand art</span><span>Protect art</span></p>
        <h2 id="bf-invite-title" className="bf-monument">Become the Guardian</h2>
        <p className="bf-lede">Your first shift begins in Room 711. A humidity alarm has gone off near the Cana. Can you protect the painting without turning visitors away?</p>
        <div className="bf-ac-row">
          {stage === 'open' && (
            <button type="button" className="bf-ac-close" style={{ ['--hold' as string]: hold }}
              onPointerDown={startHold} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } }}
              aria-describedby="bf-ac-howto">
              <span className="bf-ac-ring" aria-hidden="true" />Close the museum
            </button>
          )}
          <a className="bf-btn bf-btn-big" href={href} onClick={handover}>Start your shift</a>
        </div>
        {stage === 'open' && <p id="bf-ac-howto" className="bf-ac-howto">Press and hold to switch off the galleries.</p>}
        <p className="bf-note">Opens Louvre Guardian, a separate playable 3D game. It loads only now, when you choose to play.</p>
      </div>
      <p className="bf-ac-radio" role="status" aria-live="polite">{stage === 'handover' ? 'Control to all posts: humidity alarm, Room 711. Guard, take the Denon wing.' : stage === 'night' ? 'The galleries are dark. Cameras and night lights only.' : ''}</p>
    </section>
  );
}
