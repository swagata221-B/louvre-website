import { useEffect, useMemo, useRef, useState } from 'react';
import { MASTERPIECES } from '../heritage/masterpieces';
import { ROOM_711_WORKS } from './room711';

// The Guardian's catalogue: Room 711 as a hardcover book on a lamp-lit desk.
// Click the cover to open it; turn pages by clicking either half, dragging a page,
// using the buttons below, or the arrow keys. On narrow screens it is one page at a time.

interface Work { key: string; title: string; artist: string; date: string; facts: string; text?: string; image: string; record: string; recordLabel: string }

const ml = MASTERPIECES['mona-lisa'], cana = MASTERPIECES.cana;
const others = ROOM_711_WORKS;
const WORKS: Work[] = [
  { key: ml.id, title: ml.title, artist: ml.artist, date: ml.date, facts: `${ml.medium}. ${ml.size}.`, text: ml.summary, image: ml.image, record: ml.sources[0]?.url ?? '', recordLabel: 'Source: Louvre' },
  { key: cana.id, title: cana.title, artist: cana.artist, date: cana.date, facts: `${cana.medium}. ${cana.size}.`, text: cana.summary, image: cana.image, record: cana.sources[0]?.url ?? '', recordLabel: 'Source: Louvre' },
  ...others.map(w => ({
    key: w.ark, title: w.title, artist: w.artist ?? 'Unknown artist', date: w.year ?? 'Date unknown',
    facts: w.h && w.w ? `${w.h.toFixed(2)} × ${w.w.toFixed(2)} m.` : '',
    image: `/artwork/collection/${w.ark}.jpg`, record: `https://collections.louvre.fr/ark:/53355/cl${w.ark}`, recordLabel: 'Louvre collections record',
  })),
];

type Face = { kind: 'cover' } | { kind: 'endpaper' } | { kind: 'contents' } | { kind: 'text'; w: number } | { kind: 'image'; w: number } | { kind: 'both'; w: number } | { kind: 'end' } | { kind: 'blank' };

/** A leaf has a front (right-hand page) and a back (left-hand page once turned). */
function leavesFor(single: boolean): Array<[Face, Face]> {
  if (single) return [[{ kind: 'cover' }, { kind: 'blank' }], [{ kind: 'contents' }, { kind: 'blank' }], ...WORKS.map((_, w) => [{ kind: 'both', w }, { kind: 'blank' }] as [Face, Face]), [{ kind: 'end' }, { kind: 'blank' }]];
  const out: Array<[Face, Face]> = [[{ kind: 'cover' }, { kind: 'endpaper' }], [{ kind: 'contents' }, { kind: 'text', w: 0 }]];
  WORKS.forEach((_, w) => out.push([{ kind: 'image', w }, w + 1 < WORKS.length ? { kind: 'text', w: w + 1 } : { kind: 'end' }]));
  return out;
}
/** How many leaves must be turned to show a work. */
const leafOf = (w: number, single: boolean) => (single ? w + 2 : w + 2);

export function Catalogue({ playHref }: { playHref: string }) {
  const [single, setSingle] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches);
  const [turned, setTurned] = useState(0);
  const [drag, setDrag] = useState<{ leaf: number; angle: number } | null>(null);
  const [lean, setLean] = useState({ x: 0, y: 0 });
  const prev = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const leaves = useMemo(() => leavesFor(single), [single]);
  const n = leaves.length;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const q = matchMedia('(max-width: 760px)');
    const on = () => { setSingle(q.matches); setTurned(t => Math.min(t, 1)); };
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);

  const go = (t: number) => { prev.current = turned; setTurned(Math.max(0, Math.min(n - (single ? 1 : 0), t))); };
  const next = () => go(turned + 1);
  const back = () => go(turned - 1);
  const open = turned > 0;

  // Pages shown now, for the live label and for hiding the rest from screen readers.
  const rightFace = turned < n ? leaves[turned][0] : null;
  const leftFace = !single && turned > 0 ? leaves[turned - 1][1] : null;
  const label = (f: Face | null) => !f ? '' : f.kind === 'cover' ? 'Cover' : f.kind === 'contents' ? 'Contents' : f.kind === 'end' ? 'Last page' : 'w' in f ? WORKS[f.w].title : '';
  const where = turned === 0 ? 'Closed. Open the cover to read.' : [label(leftFace), label(rightFace)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');

  // Drag a page by its edge: the leaf follows the pointer, and turns if pulled past the middle.
  const start = (e: React.PointerEvent, side: 'right' | 'left') => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('a,button')) return;
    const leaf = side === 'right' ? turned : turned - 1;
    if (leaf < 0 || leaf >= n) return;
    const book = (e.currentTarget as HTMLElement).closest('.bf-book') as HTMLElement;
    const r = book.getBoundingClientRect(); const x0 = e.clientX; const w = single ? r.width : r.width / 2;
    let moved = false;
    const move = (ev: PointerEvent) => {
      const d = (x0 - ev.clientX) / (w * 1.6);
      if (Math.abs(x0 - ev.clientX) > 6) moved = true;
      const a = side === 'right' ? -Math.max(0, Math.min(1, d)) * 180 : -180 + Math.max(0, Math.min(1, -d)) * 180;
      setDrag({ leaf, angle: a });
    };
    const up = (ev: PointerEvent) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      setDrag(null);
      const d = (x0 - ev.clientX) / (w * 1.6);
      if (!moved) { if (side === 'right') next(); else back(); return; }
      if (side === 'right' && d > 0.35) next();
      if (side === 'left' && -d > 0.35) back();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  };

  const face = (f: Face, visible: boolean) => {
    const tab = visible ? undefined : -1;
    switch (f.kind) {
      case 'cover': return (
        <div className="bf-cover">
          <span className="bf-cover-rule" aria-hidden="true" />
          <p>Musée du Louvre</p>
          <h3>The Guardian’s Catalogue</h3>
          <p>Room 711 · Salle des États</p>
          <span className="bf-cover-rule" aria-hidden="true" />
          <small aria-hidden="true">Open the cover</small>
        </div>
      );
      case 'endpaper': return <div className="bf-endpaper"><p>This catalogue belongs to the night guard of Room 711.</p></div>;
      case 'contents': return (
        <div className="bf-page bf-contents">
          <h3>Contents</h3>
          <ol>{WORKS.map((w, i) => <li key={w.key}><button type="button" tabIndex={tab} onClick={() => go(leafOf(i, single))}><span>{w.title}</span><i>{w.artist}</i></button></li>)}</ol>
          <p className="bf-folio">i</p>
        </div>
      );
      case 'text': case 'both': {
        const w = WORKS[f.w];
        return (
          <div className={`bf-page bf-text${f.kind === 'both' ? ' bf-both' : ''}`}>
            <p className="bf-page-room">Room 711</p>
            <h3>{w.title}</h3>
            <p className="bf-page-by">{w.artist}, {w.date}</p>
            {w.facts && <p className="bf-page-facts">{w.facts}</p>}
            {f.kind === 'both' && <img src={w.image} alt={`${w.title} by ${w.artist}`} loading="lazy" draggable={false} />}
            <p className="bf-page-body">{w.text ?? 'Hangs in the Salle des États, as recorded in the Louvre collections database.'}</p>
            <a href={w.record} target="_blank" rel="noreferrer" tabIndex={tab}>{w.recordLabel}</a>
            <p className="bf-folio">{f.w * 2 + 1}</p>
          </div>
        );
      }
      case 'image': {
        const w = WORKS[f.w];
        return (
          <div className="bf-page bf-plate-page">
            <figure><img src={w.image} alt={`${w.title} by ${w.artist}`} loading="lazy" draggable={false} /><figcaption>Reproduction: Wikimedia Commons, public domain.</figcaption></figure>
            <p className="bf-folio">{f.w * 2 + 2}</p>
          </div>
        );
      }
      case 'end': return (
        <div className="bf-page bf-end">
          <h3>The doors close at six.</h3>
          <p>After that, Room 711 is yours to guard.</p>
          <a className="bf-btn" href={playHref} tabIndex={tab}>Become the Guardian</a>
        </div>
      );
      default: return <div className="bf-page" />;
    }
  };

  return (
    <section className="bf-cat" aria-labelledby="bf-cat-title"
      onPointerMove={e => { if (reduced) return; const r = e.currentTarget.getBoundingClientRect(); setLean({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 }); }}>
      <div className="bf-cat-head">
        <h2 id="bf-cat-title" className="bf-h2">The Guardian’s catalogue</h2>
        <p className="bf-lede">Every painting in Room 711, in one book. Open it and turn the pages.</p>
      </div>
      <div ref={stageRef} className={`bf-desk${open ? ' is-open' : ''}${single ? ' is-single' : ''}`}>
        <div className="bf-lamp" aria-hidden="true" />
        <div className="bf-prop bf-pencil" aria-hidden="true" />
        <div className="bf-prop bf-ticket" aria-hidden="true"><b>Musée du Louvre</b><span>Salle 711</span></div>
        <div className="bf-book-tilt" style={{ transform: `rotateX(${(16 - lean.y * 6).toFixed(2)}deg) rotateY(${(lean.x * 7).toFixed(2)}deg)` }}>
          <div className="bf-book" role="region" aria-roledescription="book" aria-label="The Guardian’s catalogue" tabIndex={0} onKeyDown={onKey}>
            {leaves.map(([front, backFace], i) => {
              const isTurned = i < turned;
              const dragging = drag?.leaf === i;
              const angle = dragging ? drag.angle : isTurned ? -180 : 0;
              const z = dragging ? n * 3 : isTurned ? i + 1 : n * 2 - i;
              const delay = reduced || dragging ? 0 : Math.abs(i - (isTurned ? prev.current : turned)) * 55;
              const showFront = i === turned, showBack = !single && i === turned - 1;
              return (
                <div key={i} className={`bf-leaf${isTurned ? ' is-turned' : ''}${dragging ? ' is-drag' : ''}${i === 0 ? ' is-cover' : ''}`}
                  style={{ zIndex: z, transform: `rotateY(${angle}deg)`, transitionDelay: `${delay}ms` }}>
                  <div className="bf-face bf-front" aria-hidden={!showFront} onPointerDown={e => showFront && start(e, 'right')}>{face(front, showFront)}<span className="bf-curl" aria-hidden="true" /></div>
                  <div className="bf-face bf-back" aria-hidden={!showBack} onPointerDown={e => showBack && start(e, 'left')}>{face(backFace, showBack)}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="bf-cat-nav">
        <button type="button" className="bf-btn bf-btn-ghost" onClick={back} disabled={turned === 0}>{turned === 1 ? 'Close the book' : 'Previous page'}</button>
        <p aria-live="polite">{where}</p>
        <button type="button" className="bf-btn" onClick={next} disabled={turned >= n - (single ? 1 : 0)}>{turned === 0 ? 'Open the book' : 'Next page'}</button>
      </div>
    </section>
  );
}
