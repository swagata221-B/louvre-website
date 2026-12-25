import { useEffect, useMemo, useRef, useState } from 'react';
import { holdScroll } from './smooth';
import { PLAN_SOURCE, STOPS, WINGS, levelLabel, mapHash, placeLine, stopById, type Level, type MuseumStop, type Wing } from './museum';
import type { PalaceApi } from './palaceTypes';

// Explore the Louvre: the whole museum on one schematic plan. Pick a wing, a floor and a stop;
// every stop opens an overview with a picture, one line, one thing to notice and the Louvre's
// own page. Room 711 opens in 3D. The map lives in the URL (#louvre, #louvre-denon,
// #louvre-room-711), so refresh, deep links and the browser's Back button all work.

type WingId = Exclude<Wing, 'Pyramid'>;
/** Where each wing's name sits on the 3D model, in plan coordinates. */
const WING_LABELS: Array<[WingId, [number, number]]> = [['Richelieu', [40, 3]], ['Denon', [22, 50]], ['Sully', [86, 3]]];
const LEVELS: Level[] = [2, 1, 0, -1, -2];

export function MuseumMap({ wing: wingProp, stop: stopProp, onClose, onWalkInto, onArrival, onGalerie }: {
  wing?: WingId; stop?: string;
  onClose: () => void;
  /** Leave the map and walk into Room 711 in 3D. */
  onWalkInto: () => void;
  /** Leave the map at the arrival under the pyramid. */
  onArrival: () => void;
  /** Leave the map at the start of the 3D Grande Galerie. */
  onGalerie: () => void;
}) {
  const stop = stopProp ? stopById(stopProp) : undefined;
  const wing: WingId | undefined = wingProp ?? (stop && stop.wing !== 'Pyramid' ? stop.wing : undefined);
  const [level, setLevel] = useState<Level | null>(stop ? stop.level : null);
  useEffect(() => { if (stop) setLevel(stop.level); }, [stop]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const detailRef = useRef<HTMLHeadingElement>(null);

  // Focus moves into the map when it opens, and to the stop's title when a stop is chosen.
  useEffect(() => { titleRef.current?.focus(); }, []);
  useEffect(() => { if (stop) detailRef.current?.focus(); }, [stop]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);
  // The page behind holds still while the map is open; focus returns to whatever opened it.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; holdScroll(true);
    return () => { document.body.style.overflow = prev; holdScroll(false); if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true }); };
  }, []);

  const go = (r: { wing?: string; stop?: string }) => openMapRoute(r);

  // The palace in 3D: loaded on demand over the schematic plan, which stays as the fallback. Choosing a wing
  // (here, in the list or on the model) lights it and moves the camera in; the stops ride on the model.
  const planRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef(new Map<string, HTMLButtonElement>());
  const labelRefs = useRef(new Map<string, HTMLSpanElement>());
  const palace = useRef<PalaceApi | null>(null);
  const [is3d, setIs3d] = useState(false);
  const [night, setNight] = useState(false);
  useEffect(() => {
    const host = planRef.current; if (!host) return;
    let cancelled = false;
    import('./palaceScene').then(m => {
      if (cancelled) return;
      const api = m.mountPalace(host, w => { setLevel(null); go({ wing: w }); }, () => setIs3d(false));
      if (!api) return;
      palace.current = api; setIs3d(true);
      api.onFrame = () => {
        for (const s of STOPS) { const el = pinRefs.current.get(s.id); if (!el) continue; const p = api.project(s.at[0], s.at[1]); el.style.left = `${p.x}%`; el.style.top = `${p.y}%`; el.style.visibility = p.x < 1 || p.x > 99 || p.y < 1 || p.y > 99 ? 'hidden' : ''; }
        for (const [w, xy] of WING_LABELS) { const el = labelRefs.current.get(w); if (!el) continue; const p = api.project(xy[0], xy[1]); el.style.left = `${p.x}%`; el.style.top = `${p.y}%`; el.style.opacity = p.x < 4 || p.x > 96 || p.y < 4 || p.y > 96 ? '0' : ''; }
      };
    }).catch(() => setIs3d(false));
    return () => { cancelled = true; palace.current?.dispose(); palace.current = null; };
  }, []);
  useEffect(() => { palace.current?.setWing(wing); }, [wing, is3d]);
  useEffect(() => { palace.current?.setNight(night); }, [night, is3d]);
  const visible = useMemo(() => STOPS.filter(s => (!wing || s.wing === wing || s.wing === 'Pyramid') && (level === null || s.level === level)), [wing, level]);
  const inList = (s: MuseumStop) => visible.includes(s);

  return (
    <div ref={dialogRef} className="bf-lm" role="dialog" aria-modal="true" aria-labelledby="bf-lm-title">
      <div className="bf-lm-head">
        <h2 id="bf-lm-title" ref={titleRef} tabIndex={-1}>Explore the Louvre</h2>
        <p className="bf-lm-sub">Three wings, five floors. <span className="bf-lm-key3d">3D</span> you can walk in · <span className="bf-lm-keyov">Overview</span> picture and notes</p>
        <button type="button" className="bf-lm-close" onClick={onClose}>Close map</button>
      </div>

      <div className="bf-lm-body">
        <div ref={planRef} className={`bf-lm-plan${is3d ? ' is-3d' : ''}`}>
          {is3d && <button type="button" className="bf-lm-night" aria-pressed={night} onClick={() => setNight(n => !n)}>{night ? 'Back to daylight' : 'When the museum sleeps'}</button>}
          {is3d && WING_LABELS.map(([w]) => <span key={w} ref={el => { if (el) labelRefs.current.set(w, el); }} className={`bf-lm-3dlabel${wing === w ? ' on' : ''}`} aria-hidden="true">{w}</span>)}
          <svg viewBox="0 0 100 64" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
            <rect className="bf-lmp-seine" x="0" y="59.5" width="100" height="4.5" />
            <text className="bf-lmp-river" x="12" y="62.8">Seine</text>
            {/* Richelieu (north), Denon with the Grande Galerie (south, along the river), Sully around the Cour Carrée (east). */}
            <g className={`bf-lmp-wing${wing === 'Richelieu' ? ' on' : ''}`}><rect x="28" y="5" width="44" height="14" rx="1" /><rect className="bf-lmp-court" x="38" y="8" width="11" height="8" /><rect className="bf-lmp-court" x="51" y="8" width="11" height="8" /><text x="30" y="4">Richelieu</text></g>
            <g className={`bf-lmp-wing${wing === 'Denon' ? ' on' : ''}`}><rect x="28" y="44" width="44" height="10.5" rx="1" /><rect x="1" y="54.5" width="71" height="4.2" rx=".6" /><text x="60" y="43">Denon</text><text className="bf-lmp-small" x="4" y="53.4">Grande Galerie, along the Seine</text></g>
            <g className={`bf-lmp-wing${wing === 'Sully' ? ' on' : ''}`}><path d="M74 5h24v53H74z M79 10v43h14V10z" fillRule="evenodd" /><text x="80" y="4">Sully</text><text className="bf-lmp-small" x="80.5" y="32">Cour Carrée</text></g>
            <text className="bf-lmp-small" x="34" y="27">Cour Napoléon</text>
            <path className="bf-lmp-pyramid" d="M50 27.5l5 8h-10z" />
          </svg>
          {STOPS.map(s => (
            <button key={s.id} type="button" tabIndex={-1} ref={el => { if (el) pinRefs.current.set(s.id, el); }}
              className={`bf-lm-pin is-${s.kind}${s.id === stop?.id ? ' is-on' : ''}${inList(s) ? '' : ' is-dim'}`}
              style={{ left: `${s.at[0]}%`, top: `${(s.at[1] / 64) * 100}%` }}
              aria-label={`${s.title}, ${placeLine(s)}`} onClick={() => go({ stop: s.id })}>
              <i aria-hidden="true">{s.kind === '3d' ? '3D' : ''}</i>
            </button>
          ))}
          <p className="bf-lm-plan-note">{is3d ? 'Simplified 3D model, not to scale. Choose a wing on the model or in the list.' : 'Schematic, not to scale.'} <a href={PLAN_SOURCE.url} target="_blank" rel="noreferrer">Official plan</a></p>
        </div>

        <div className="bf-lm-side">
          {stop ? <StopDetail stop={stop} headingRef={detailRef} onBack={() => go({ wing })} onWalk={id => go({ stop: id })} onWalkInto={stop.id === 'grande-galerie' ? onGalerie : onWalkInto} onArrival={onArrival} />
            : (
              <>
                <nav className="bf-lm-wings" aria-label="Wings">
                  {WINGS.map(w => (
                    <button key={w.id} type="button" aria-pressed={wing === w.id} onClick={() => { setLevel(null); go({ wing: w.id }); }}>
                      <strong>{w.id}</strong><span>{w.line}</span>
                    </button>
                  ))}
                </nav>
                {wing && <p className="bf-lm-where">{wing === 'Denon' ? 'Walk the Grande Galerie into Room 711, where the Mona Lisa faces The Wedding Feast at Cana. Both in 3D.' : `In ${wing}, each stop opens an overview with the Louvre’s own page.`}</p>}
                <div className="bf-lm-levels" role="group" aria-label="Floor">
                  <button type="button" aria-pressed={level === null} onClick={() => setLevel(null)}>All floors</button>
                  {LEVELS.map(l => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>)}
                </div>
                <ul className="bf-lm-list" aria-label={wing ? `${wing} stops` : 'All stops'}>
                  {visible.length ? visible.map(s => (
                    <li key={s.id}><button type="button" onClick={() => go({ stop: s.id })}>
                      <span className={`bf-lm-tag is-${s.kind}`}>{s.kind === '3d' ? '3D' : 'Overview'}</span>
                      <strong>{s.title}</strong><small>{placeLine(s)}</small>
                    </button></li>
                  )) : <li className="bf-lm-empty">No stops on {level !== null ? levelLabel(level) : 'this floor'} yet. Try All floors.</li>}
                </ul>
              </>
            )}
        </div>
      </div>
      <p className="bf-lm-foot">An unofficial student reconstruction, not affiliated with the Musée du Louvre. Rooms and levels from the Louvre’s pages and its <a href={PLAN_SOURCE.url} target="_blank" rel="noreferrer">visitor plan (May 2026)</a>.</p>
    </div>
  );
}

function StopDetail({ stop, headingRef, onBack, onWalk, onWalkInto, onArrival }: {
  stop: MuseumStop; headingRef: React.RefObject<HTMLHeadingElement | null>;
  onBack: () => void; onWalk: (id: string) => void; onWalkInto: () => void; onArrival: () => void;
}) {
  const neighbours = stop.walk.map(stopById).filter((s): s is MuseumStop => !!s);
  return (
    <article className="bf-lm-stop" aria-labelledby="bf-lm-stop-title">
      <button type="button" className="bf-lm-back" onClick={onBack}>All stops in {stop.wing === 'Pyramid' ? 'the museum' : stop.wing}</button>
      {stop.image ? (
        <figure className="bf-lm-photo"><img src={stop.image.src} alt={stop.image.alt} decoding="async" /><figcaption>{stop.image.credit}</figcaption></figure>
      ) : (
        <div className="bf-lm-nophoto"><span>{stop.wing}</span><strong>{stop.room ? `Room ${stop.room}` : stop.title}</strong><small>No photograph in this overview. The Louvre’s page has pictures.</small></div>
      )}
      <p className="bf-lm-place"><span className={`bf-lm-tag is-${stop.kind}`}>{stop.kind === '3d' ? '3D' : 'Overview'}</span> {placeLine(stop)}</p>
      <h3 id="bf-lm-stop-title" ref={headingRef} tabIndex={-1}>{stop.title}</h3>
      <p>{stop.line}</p>
      <p className="bf-lm-notice"><b>Notice</b> {stop.notice}</p>
      <div className="bf-lm-actions">
        {stop.kind === '3d' && <button type="button" className="bf-btn" onClick={onWalkInto}>{stop.id === 'grande-galerie' ? 'Walk the Grande Galerie' : `Walk into Room ${stop.room}`}</button>}
        {stop.id === 'hall-napoleon' && <button type="button" className="bf-btn" onClick={onArrival}>Watch the arrival</button>}
        <a className="bf-link" href={stop.source.url} target="_blank" rel="noreferrer">{stop.source.label} <span aria-hidden="true">↗</span></a>
      </div>
      {neighbours.length > 0 && (
        <div className="bf-lm-next"><p>Walk on to</p>{neighbours.map(n => <button key={n.id} type="button" onClick={() => onWalk(n.id)}>{n.title}<small>{n.room ? `Room ${n.room}` : levelLabel(n.level)}</small></button>)}</div>
      )}
    </article>
  );
}

/** Opens the map (or moves within it) as a new history entry, counting how deep into the map the visitor is,
 *  so closing it can step back to exactly where they were before opening it. */
export function openMapRoute(r: { wing?: string; stop?: string }) {
  const h = mapHash(r);
  if (location.hash === h) return;
  const depth = ((history.state as { louvreDepth?: number } | null)?.louvreDepth ?? 0) + 1;
  history.pushState({ louvreDepth: depth }, '', h);
  dispatchEvent(new HashChangeEvent('hashchange'));
}
/** Leaves the map: back through the map's own history entries, or (opened from a link or a refresh) drop the map from the URL. */
export function closeMap() {
  const depth = (history.state as { louvreDepth?: number } | null)?.louvreDepth ?? 0;
  if (depth > 0) { history.go(-depth); return; }
  history.replaceState(null, '', location.pathname + location.search);
  dispatchEvent(new HashChangeEvent('hashchange'));
}
