import { useEffect, useMemo, useRef, useState } from 'react';
import { sound } from './sound';
import { DEFAULT_ENV, assess, conditionFilter, project, type Environment } from './conservation';
import { knowledgeFor, useHeritage, type ArtworkId } from './heritageStore';
import { MASTERPIECES, MASTERPIECE_IDS, type Hotspot } from './masterpieces';

const KIND_LABEL: Record<Hotspot['kind'], string> = { technique: 'Technique', history: 'History', composition: 'Composition', conservation: 'Conservation' };

export interface InspectorProps { id: ArtworkId | null; onClose: () => void; closeLabel?: string }

/** Living Masterpieces: zoom into a painting, open its details and try the conservation lab. */
export function ArtworkInspector({ id, onClose, closeLabel = 'Close' }: InspectorProps) {
  const knowledge = useHeritage(s => s.knowledge);
  const condition = useHeritage(s => (id ? s.artworks[id].condition : 100));
  const [tab, setTab] = useState<'about' | 'details' | 'lab'>('details');
  const [open, setOpen] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [env, setEnv] = useState<Environment>(DEFAULT_ENV);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const close = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [close]);
  useEffect(() => { setZoom(1); setPan({ x: 0, y: 0 }); setOpen(null); }, [id]);

  const art = id ? MASTERPIECES[id] : null;
  const k = id ? knowledgeFor(id, knowledge) : { found: 0, total: 0 };
  const a = useMemo(() => (art ? assess(env, art.support) : null), [env, art]);
  if (!art || !a) return null;

  const hotspot = art.hotspots.find(h => h.id === open) ?? null;
  const reveal = (h: Hotspot) => {
    setOpen(h.id); setTab('details');
    if (useHeritage.getState().discover(h.id)) sound.chime();
    // Zoom gently toward the detail.
    setZoom(z => Math.max(z, 1.8));
    setPan({ x: (50 - h.x) * 0.9, y: (50 - h.y) * 0.9 });
  };
  const clampPan = (x: number, y: number, z = zoom) => { const lim = 50 * (z - 1) / z + 2; return { x: Math.max(-lim * 2, Math.min(lim * 2, x)), y: Math.max(-lim * 2, Math.min(lim * 2, y)) }; };
  const projected = project(condition, env, art.support, 10);

  return (
    <section className="hx" role="dialog" aria-modal="true" aria-labelledby="hx-title">
      <div
        className="hx-stage"
        onWheel={e => { const z = Math.max(1, Math.min(5, zoom * (e.deltaY < 0 ? 1.15 : 0.87))); setZoom(z); setPan(p => clampPan(p.x, p.y, z)); }}
        onPointerDown={e => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; }}
        onPointerMove={e => { if (!drag.current || zoom <= 1) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setPan(clampPan(drag.current.px + (e.clientX - drag.current.x) / r.width * 100 / zoom * 1.2, drag.current.py + (e.clientY - drag.current.y) / r.height * 100 / zoom * 1.2)); }}
        onPointerUp={() => { drag.current = null; }}
      >
        <div className="hx-art" style={{ transform: `scale(${zoom}) translate(${pan.x / 2}%, ${pan.y / 2}%)`, aspectRatio: art.id === 'cana' ? '1280 / 870' : '960 / 1435' }}>
          <img src={art.image} alt={`${art.title} by ${art.artist}`} draggable={false} style={{ filter: tab === 'lab' ? conditionFilter(projected) : conditionFilter(condition) }} />
          {art.hotspots.map(h => (
            <button key={h.id} type="button" className={`hx-dot kind-${h.kind} ${knowledge.includes(h.id) ? 'seen' : ''} ${open === h.id ? 'open' : ''}`} style={{ left: `${h.x}%`, top: `${h.y}%`, transform: `translate(-50%, -50%) scale(${1 / zoom})` }} onPointerDown={e => e.stopPropagation()} onClick={() => reveal(h)} aria-label={`${KIND_LABEL[h.kind]}: ${h.title}`}>
              <span aria-hidden="true">{knowledge.includes(h.id) ? '✓' : '+'}</span>
            </button>
          ))}
        </div>
        <div className="hx-zoom">
          <button type="button" onClick={() => { const z = Math.min(5, zoom * 1.4); setZoom(z); }} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => { const z = Math.max(1, zoom / 1.4); setZoom(z); setPan(p => clampPan(p.x, p.y, z)); }} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Fit</button>
        </div>
      </div>

      <div className="hx-side">
        <button type="button" className="hx-close" onClick={close}>{closeLabel}</button>
        <p className="hx-artist">{art.artist}</p>
        <h2 id="hx-title" className="hx-title">{art.title}</h2>
        <p className="hx-meta">{art.date}. {art.medium}, {art.size}. Room {art.room}, Salle des États</p>

        <div className="hx-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'details'} onClick={() => setTab('details')}>Details {k.found}/{k.total}</button>
          <button role="tab" aria-selected={tab === 'about'} onClick={() => setTab('about')}>About</button>
          <button role="tab" aria-selected={tab === 'lab'} onClick={() => setTab('lab')}>Conservation lab</button>
        </div>

        {tab === 'details' && (
          <div className="hx-pane">
            {hotspot
              ? <article className="hx-detail"><p className={`hx-kind kind-${hotspot.kind}`}>{KIND_LABEL[hotspot.kind]}</p><h3>{hotspot.title}</h3><p>{hotspot.text}</p></article>
              : <p className="hx-hint">Tap the gold markers on the painting to discover its details. What you learn here helps you make better calls on duty.</p>}
            <ul className="hx-list">
              {art.hotspots.map(h => <li key={h.id}><button type="button" className={knowledge.includes(h.id) ? 'seen' : ''} onClick={() => reveal(h)}>{knowledge.includes(h.id) ? h.title : 'Undiscovered detail'}<small>{KIND_LABEL[h.kind]}</small></button></li>)}
            </ul>
          </div>
        )}

        {tab === 'about' && (
          <div className="hx-pane">
            <p>{art.summary}</p>
            <h3>How it is protected</h3>
            <ul className="hx-bullets">{art.protection.map(t => <li key={t}>{t}</li>)}</ul>
            <h3>Sources</h3>
            <ul className="hx-sources">{art.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}</ul>
            <p className="hx-small">{art.imageCredit}</p>
          </div>
        )}

        {tab === 'lab' && (
          <div className="hx-pane">
            <p className="hx-model">Educational model. The numbers are illustrative, chosen to show trade-offs — not real conservation thresholds.</p>
            <label className="hx-slider">Light on the painting <output>{env.lux} lux</output><input type="range" min={30} max={300} step={10} value={env.lux} onChange={e => setEnv({ ...env, lux: Number(e.target.value) })} /></label>
            <label className="hx-slider">Relative humidity <output>{env.rh}%</output><input type="range" min={30} max={75} step={1} value={env.rh} onChange={e => setEnv({ ...env, rh: Number(e.target.value) })} /></label>
            <label className="hx-slider">Crowd in the room <output>{env.crowd}%</output><input type="range" min={0} max={100} step={5} value={env.crowd} onChange={e => setEnv({ ...env, crowd: Number(e.target.value) })} /></label>
            <div className={`hx-gauge level-${a.level.replace(' ', '-')}`}>
              <p><strong>{a.level === 'stable' ? 'Stable' : a.level === 'watch' ? 'Watch closely' : 'At risk'}</strong> · humidity felt at the surface {a.effectiveRh.toFixed(0)}%</p>
              <div className="hx-bars">
                <span style={{ ['--v' as string]: a.humidity }}>Humidity</span>
                <span style={{ ['--v' as string]: a.light }}>Light</span>
                <span style={{ ['--v' as string]: a.crowd }}>Crowd</span>
              </div>
              <p>Simulated condition in 10 years: <strong>{projected.toFixed(0)}</strong> (now {condition}). The painting on the left shows that future.</p>
            </div>
            <button type="button" className="hx-reset" onClick={() => setEnv(DEFAULT_ENV)}>Reset to museum settings</button>
          </div>
        )}

        <p className="hx-living">Living Canvas · simulated condition <strong>{condition}</strong>/100. Your decisions on duty change it, and the painting in the gallery shows it.</p>
      </div>
    </section>
  );
}

/** Heritage Legacy Report: what the player learned, decided and preserved. */
export function HeritagePanel({ onClose, onInspect }: { onClose: () => void; onInspect: (id: ArtworkId) => void }) {
  const artworks = useHeritage(s => s.artworks);
  const knowledge = useHeritage(s => s.knowledge);
  const decisions = useHeritage(s => s.decisions);
  const sessions = useHeritage(s => s.sessions);
  const close = onClose;
  const last = decisions[decisions.length - 1];
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <section className="lv-panel hr" role="dialog" aria-labelledby="hr-title">
      <button className="lv-x" aria-label="Close" onClick={close}>✕</button>
      <h2 id="hr-title">Heritage report</h2>
      {last && <p className="hr-last">{last.correct ? 'Your call: ' : 'What happened: '}{last.text}{last.informed ? ' You made this decision knowing what the canvas needs.' : ''}</p>}
      <div className="hr-grid">
        {MASTERPIECE_IDS.map((id: ArtworkId) => {
          const st = artworks[id]; const k = knowledgeFor(id, knowledge);
          return (
            <article key={id} className="hr-art">
              <div className="hr-thumb" style={{ backgroundImage: `url(${MASTERPIECES[id].image})`, filter: conditionFilter(st.condition) }} />
              <div>
                <h3>{MASTERPIECES[id].title}</h3>
                <div className="hr-meter"><span>Simulated condition</span><b style={{ ['--v' as string]: st.condition / 100 }} /><em>{st.condition}</em></div>
                <div className="hr-meter"><span>Public access</span><b style={{ ['--v' as string]: st.access / 100 }} /><em>{st.access}</em></div>
                <p className="hr-k">Details discovered {k.found} of {k.total}</p>
                <button type="button" className="hr-look" onClick={() => onInspect(id)}>Look closer</button>
              </div>
            </article>
          );
        })}
      </div>
      {decisions.length > 0 && (
        <>
          <h3>Your decisions</h3>
          <ol className="hr-log">{decisions.slice(-6).reverse().map(d => <li key={d.at + d.choice}><span className={d.correct ? 'lv-good' : 'lv-bad'}>{d.correct ? 'Right call' : 'Costly call'}</span> {d.text}</li>)}</ol>
        </>
      )}
      <p className="hr-note">Condition and access are an educational simulation that carries over between visits ({sessions} {sessions === 1 ? 'shift' : 'shifts'} so far). They are not real data about the paintings.</p>
      <div className="lv-row">
        <button className="lv-primary" onClick={close}>Continue the shift</button>
        <button onClick={()=>{window.location.href=import.meta.env.BASE_URL+'#living-canvas';}}>Return to exhibition · see Living Canvas (ends this shift)</button>
        {confirmReset
          ? <button onClick={() => { useHeritage.getState().reset(); setConfirmReset(false); }}>Yes, reset conditions and discoveries</button>
          : <button onClick={() => setConfirmReset(true)}>Reset record</button>}
      </div>
    </section>
  );
}
