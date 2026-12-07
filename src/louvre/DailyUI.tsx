import { savedVerdicts } from './daily';
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../app/store';
import { DETECTIVE_NOTES, hitsFlaw, msToNextCase, shareText } from './daily';
import { useDaily } from './dailyStore';
import { loadImage, makePair } from './forgery';
import { ROOM_BY_ID } from './layout';
import { useLouvre } from './store';

const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const roomTitle = (id: string) => { const r = ROOM_BY_ID[id]; return r.number ? `Room ${r.number}` : r.name; };

/** Left-hand case file: suspects, clues, timer, mistakes. */
export function DailyHud() {
  const kase = useDaily(s => s.kase);
  const verdicts = useDaily(s => s.verdicts);
  const mistakes = useDaily(s => s.mistakes);
  const hints = useDaily(s => s.hints);
  const startedAt = useDaily(s => s.startedAt);
  const solvedAt = useDaily(s => s.solvedAt);
  const time = useLouvre(s => s.time);
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 760);
  if (!kase) return null;
  const store = useDaily.getState();
  const elapsed = (solvedAt ?? time) - startedAt;
  return (
    <aside className={`lv-side lv-daily ${collapsed ? 'collapsed' : ''}`}>
      <button className="lv-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Open case file' : 'Close case file'}>
        <span className="lv-kicker">{kase.practice ? 'Practice case' : `Forgery Hunt · Case #${kase.number}`}</span>
        <b>⏱ {fmt(elapsed)} · ✗ {mistakes + hints}</b>
        <i>{collapsed ? '▾' : '▴'}</i>
      </button>
      {!collapsed && <>
        <p className="lv-daily-intro">One of these three paintings is a forgery with a single mistake. Inspect each and compare it with the catalogue photo.</p>
        <ol className="lv-suspects">
          {kase.suspects.map((s, i) => (
            <li key={s.ark} className={`v-${verdicts[i] ?? 'open'}`}>
              <img src={`/artwork/collection/${s.ark}.jpg`} alt="" loading="lazy" />
              <div>
                <strong>Suspect {i + 1} · {roomTitle(s.room)}</strong>
                <small>{s.clue}</small>
                <span className="lv-verdict">{verdicts[i] === 'genuine' ? '✔ Genuine' : verdicts[i] === 'forgery' ? '🕵️ Forgery found!' : verdicts[i] === 'wrong' ? '✗ Not genuine — look again' : 'Not inspected'}</span>
              </div>
              {verdicts[i] !== 'genuine' && verdicts[i] !== 'forgery' && solvedAt === null && <button onClick={() => store.guideTo(i)}>🧭 Go</button>}
            </li>
          ))}
        </ol>
        <p className="lv-hint">Follow the purple GPS · walk up to the painting · press E / Inspect</p>
      </>}
    </aside>
  );
}

/** Side-by-side comparison: catalogue photo vs the painting on the wall. Tap the mistake. */
export function ForensicPanel() {
  const kase = useDaily(s => s.kase);
  const open = useDaily(s => s.open);
  const verdicts = useDaily(s => s.verdicts);
  const solvedAt = useDaily(s => s.solvedAt);
  const scanned = useDaily(s => s.scanned);
  const [compare,setCompare]=useState(false);
  const [split,setSplit]=useState(50);
  const comparisonRef=useRef<HTMLDivElement>(null);
  const compareBox=useRef<HTMLDivElement>(null);
  // The comparison opens below the two photographs, outside the visible part of the panel on
  // most screens; bring its slider into view so the button visibly does something.
  useEffect(()=>{if(!compare)return;const id=requestAnimationFrame(()=>compareBox.current?.scrollIntoView({block:'end',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));return()=>cancelAnimationFrame(id);},[compare]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [marks, setMarks] = useState<Array<{ x: number; y: number; ok: boolean }>>([]);
  const hinted = open!==null && scanned.includes(open);
  const catRef = useRef<HTMLDivElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const wallCanvas = useRef<HTMLCanvasElement | null>(null);
  const suspect = kase && open !== null ? kase.suspects[open] : null;

  useEffect(() => {
    if (!kase || open === null || !suspect) return;
    let cancelled = false;
    setReady(false); setMarks([]); setCompare(false);setSplit(50);setError('');
    loadImage(`/artwork/collection/${suspect.ark}.jpg`).then(img => {
      if (cancelled) return;
      const { catalogue, wall } = makePair(img, open === kase.forged ? kase.flaw : null);
      catalogue.className = 'lv-fx-img'; wall.className = 'lv-fx-img';
      catRef.current?.replaceChildren(catalogue);
      wallRef.current?.replaceChildren(wall);
      wallCanvas.current = wall;
      useDaily.getState().recordExamination(open);
      setReady(true);
    }).catch(() => setError('The photograph could not be loaded.'));
    return () => { cancelled = true; };
  }, [kase, open, suspect]);

  if (!kase || open === null || !suspect) return null;
  const store = useDaily.getState();
  const decided = verdicts[open] === 'genuine' || verdicts[open] === 'forgery' || solvedAt !== null;
  const onTap = (e: React.PointerEvent<HTMLDivElement>) => {
    const c = wallCanvas.current;
    if (!c || decided) return;
    const rect = c.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width; const y = (e.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const hit = open === kase.forged && hitsFlaw(kase.flaw, x, y, rect.width, rect.height);
    setMarks(m => [...m, { x, y, ok: hit }]);
    store.tap(open, hit);
  };
  const flaw = kase.flaw;
  const showComparison=()=>{setCompare(true);};
  return (
    <section className="lv-panel lv-forensic">
      <button className="lv-x" aria-label="Close" onClick={() => store.close()}>✕</button>
      <p className="lv-kicker">Suspect {open + 1} of 3 · {roomTitle(suspect.room)}</p>
      <h2>{suspect.title}</h2>
      <p className="lv-sub">{suspect.artist} · {suspect.year}</p>
      <div className="lv-fx-grid">
        <figure><figcaption>📘 Catalogue photograph</figcaption><div className="lv-fx-frame"><div ref={catRef} /></div></figure>
        <figure>
          <figcaption>🔍 On the wall — tap the mistake</figcaption>
          <div className="lv-fx-frame tap" onPointerDown={onTap}>
            <div ref={wallRef} />
            <div className="lv-fx-overlay">
              {marks.map((m, i) => <i key={i} className={m.ok ? 'ok' : 'no'} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} />)}
              {hinted && open === kase.forged && <b className="lv-fx-uv" style={{ left: `${Math.min(0.75, Math.max(0.25, flaw.x + 0.06)) * 100}%`, top: `${Math.min(0.75, Math.max(0.25, flaw.y - 0.05)) * 100}%` }} />}
              {hinted && open !== kase.forged && <p className="lv-fx-clean">UV scan: no retouching found.</p>}
            </div>
          </div>
        </figure>
      </div>
      {ready && <div className="lv-row lv-forensic-tools"><button aria-pressed={compare} onClick={()=>compare?setCompare(false):showComparison()}>{compare?'Close overlay comparison':'Compare by overlay'}</button><small>Match the details, not just the gallery lighting.</small></div>}
      {ready && compare && <div className="lv-fx-compare" ref={compareBox}><OverlayComparison catalogue={catRef.current?.querySelector('canvas')??null} wall={wallCanvas.current} split={split} holder={comparisonRef}/><label>Catalogue / wall comparison<input type="range" min={0} max={100} value={split} onChange={e=>setSplit(Number(e.target.value))}/></label><small>Use the wall photograph above to mark the suspicious detail.</small></div>}
      {error && <p className="lv-hint">{error}</p>}
      {!ready && !error && <p className="lv-hint">Loading photographs…</p>}
      <div className="lv-row">
        {!decided && verdicts[open] !== 'wrong' && <button className="lv-primary" disabled={!ready} onClick={() => store.markGenuine(open)}>✔ It’s genuine</button>}
        {!decided && <button disabled={!ready || hinted} onClick={() => store.useHint()}>UV scan ({hinted ? 'used' : 'costs 1'})</button>}
        <button onClick={() => store.close()}>{decided ? 'Close' : 'Back to the gallery'}</button>
      </div>
      <p className="lv-hint">Look for a flipped detail, a wrong colour, a smudge, a duplicated detail or a dark patch. The overlay and UV scan are simplified teaching tools, not real authentication methods.</p>
    </section>
  );
}

function OverlayComparison({catalogue,wall,split,holder}:{catalogue:HTMLCanvasElement|null;wall:HTMLCanvasElement|null;split:number;holder:React.RefObject<HTMLDivElement|null>}){
  useEffect(()=>{const el=holder.current;if(!el||!catalogue||!wall)return;const copy=(src:HTMLCanvasElement)=>{const c=document.createElement('canvas');c.width=src.width;c.height=src.height;c.getContext('2d')?.drawImage(src,0,0);return c;};el.replaceChildren(copy(catalogue),copy(wall));return()=>el.replaceChildren();},[catalogue,wall,holder]);
  return <div className="lv-fx-overlay-compare" ref={holder} style={{['--split' as string]:split+'%'}}/>;
}

export function DailyResultPanel() {
  const kase = useDaily(s => s.kase);
  const result = useDaily(s => s.result);
  const verdicts = useDaily(s => s.verdicts);
  const history = useDaily(s => s.history);
  const already = useDaily(s => s.alreadySolved);
  const examined=useDaily(s=>s.examined);
  const scanned=useDaily(s=>s.scanned);
  const [copied, setCopied] = useState(false);
  const [left, setLeft] = useState(msToNextCase());
  useEffect(() => { const id = setInterval(() => setLeft(msToNextCase()), 1000); return () => clearInterval(id); }, []);
  if (!kase || !result) return null;
  const text = shareText(kase, result, already ? savedVerdicts(result,kase.forged) : verdicts, history.streak);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setCopied(true); }
    } catch { /* cancelled */ }
  };
  const h = Math.floor(left / 3600000); const m = Math.floor((left % 3600000) / 60000); const s = Math.floor((left % 60000) / 1000);
  return (
    <section className="lv-panel lv-result">
      <p className="lv-kicker">{kase.practice ? 'Practice case' : `Forgery Hunt · Case #${kase.number}`}</p>
      <h2>{already ? 'You already solved today’s case' : 'Forgery exposed!'}</h2>
      <p className="lv-stars">{'★'.repeat(result.stars)}<span>{'★'.repeat(3 - result.stars)}</span></p>
      <div className="lv-heist-grid">
        <div><span>Time</span><strong>{fmt(result.seconds)}</strong></div>
        <div><span>Mistakes</span><strong>{result.mistakes}</strong></div>
        {!kase.practice && <div><span>Streak</span><strong>🔥 {history.streak}</strong></div>}
        {!kase.practice && <div><span>Best</span><strong>{history.best}</strong></div>}
      </div>
      {!already && <div className="lv-note"><strong>Case evidence</strong><p>{examined.length} of 3 paintings examined · {scanned.length} UV scans</p><p>Discrepancy identified: {DETECTIVE_NOTES[kase.flaw.kind].title}. This is a simulated comparison, not proof of authenticity in a real museum.</p></div>}
      {!kase.practice && <pre className="lv-share">{text}</pre>}
      <div className="lv-note"><strong>🔬 How real experts catch this: {DETECTIVE_NOTES[kase.flaw.kind].title}</strong><p>{DETECTIVE_NOTES[kase.flaw.kind].text}</p></div>
      {!kase.practice&&<p className="lv-hint">Next case in {h}h {String(m).padStart(2, '0')}m {String(s).padStart(2, '0')}s</p>}
      <div className="lv-col">
        {!kase.practice && <button className="lv-primary" onClick={share}>{copied ? '✓ Copied — paste it anywhere' : '📤 Share result'}</button>}
        <button onClick={() => useDaily.getState().practice()}>🎲 Play a practice case</button>
        <button onClick={() => useLouvre.getState().setPanel(null)}>Keep exploring the museum</button>
        <button onClick={() => useGameStore.getState().exitLouvre()}>Main menu</button>
      </div>
    </section>
  );
}
