import { useCallback, useEffect, useRef, useState } from 'react';
import { CleaningMask, RETOUCH, autoPath, type Dab, type Tool } from './restore';
import { createRenderer, type RestoreRenderer } from './restoreGL';
import { RestoredZoom, useRestoredAvailable } from './RestoredZoom';
import { scrollToY } from './smooth';

// A slot of its own (restore:liberty), so a higher-resolution scan can replace it without touching the game's copy.
const IMAGE = '/images/restore/liberty.webp';
const ASPECT = 2048 / 1621;
const LOUVRE_STORY = 'https://www.louvre.fr/decouvrir/vie-du-musee/la-restauration-de-la-liberte-rend-justice-au-travail-d-un-coloriste-de-genie';
const RADIUS: Record<Tool, number> = { brush: 0.085, swab: 0.055, uv: 0.05 };
const STRENGTH: Record<Tool, number> = { brush: 0.55, swab: 0.42, uv: 0 };

type Phase = 'waiting' | 'dust' | 'varnish' | 'finale' | 'done';

const TOOLS: { id: Tool; name: string; does: string }[] = [
  { id: 'brush', name: 'Soft brush', does: 'Lifts the surface dust' },
  { id: 'swab', name: 'Solvent swab', does: 'Thins the old varnish' },
  { id: 'uv', name: 'UV lamp', does: 'Shows what the eye misses' },
];

// The side panel explains; the single instruction lives on the painting itself (the cue, below).
const HINT: Record<string, string> = {
  start: 'Grime and yellowed varnish hide Delacroix’s colours.',
  dustFirst: 'Dust first: the solvent cannot reach varnish under dirt.',
  brushing: 'The soft brush lifts the dust a little with each pass.',
  dustDone: 'The dust is off. Beneath it, the varnish has turned yellow.',
  tryUv: 'Under ultraviolet light, old varnish glows green and later retouches stay dark.',
  found: 'Dark strokes in the folds: retouches added long after Delacroix. They dissolve with the varnish.',
  finale: 'The last of the varnish comes away.',
  done: 'Left of the line, the simulated surface. Right of it, the photograph.',
};

declare global { interface Window { __restore?: { cov: () => { dust: number; varnish: number; retouch: number }; phase: () => Phase } } }

export function Restore() {
  const sectionRef = useRef<HTMLElement>(null), frameRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const [phase, setPhase] = useState<Phase>('waiting');
  const [cov, setCov] = useState({ dust: 0, varnish: 0, retouch: 0 });
  const [hint, setHint] = useState(HINT.start);
  const [split, setSplit] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [auto, setAuto] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const live = useRef({ tool: null as Tool | null, phase: 'waiting' as Phase, split: -1, mouse: [0.5, 0.45] as [number, number], over: false,
    down: false, userSplit: false, last: null as Dab | null, intro: 0, light: [0.15, 0.4] as [number, number], auto: false, uvSeen: false, uvHinted: false, kick: () => {} });
  const mask = useRef<CleaningMask | null>(null);
  live.current.tool = tool; live.current.split = split; live.current.auto = auto;

  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = useCallback((p: Phase) => { live.current.phase = p; setPhase(p); }, []);

  useEffect(() => {
    const canvas = canvasRef.current, frame = frameRef.current, section = sectionRef.current; if (!canvas || !frame || !section) return;
    const m = mask.current = new CleaningMask(ASPECT);
    let gl: RestoreRenderer | null = null;
    try { gl = createRenderer(canvas, ASPECT, RETOUCH); } catch { gl = null; }
    if (!gl) { setFailed(true); return; }
    const r = gl;
    let raf = 0, last = performance.now(), running = false, sweep: { layer: 'dust' | 'varnish'; t: number; dur: number } | null = null, uvTarget = 0, lens = 0, glide = -1;
    const img = new Image(); img.decoding = 'async'; img.src = IMAGE;
    img.onload = () => { r.setImage(img); kick(); };
    const size = () => { const b = frame.getBoundingClientRect(); r.resize(b.width, b.height, Math.min(devicePixelRatio || 1, 1.75)); kick(); };
    const ro = new ResizeObserver(() => size());

    const L = live.current;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      let busy = false;
      if (L.phase === 'waiting' && L.intro < 1) { L.intro = Math.min(1, L.intro + dt / 2.6); busy = true; }
      // The lamp drifts in from the left during the opening, then follows the visitor.
      const want: [number, number] = L.intro < 1 ? [0.1 + 0.8 * L.intro, 0.35 + 0.1 * Math.sin(L.intro * 3)] : L.over ? L.mouse : [0.5, 0.3];
      L.light = [L.light[0] + (want[0] - L.light[0]) * Math.min(1, dt * 6), L.light[1] + (want[1] - L.light[1]) * Math.min(1, dt * 6)];
      if (Math.abs(want[0] - L.light[0]) + Math.abs(want[1] - L.light[1]) > 0.002) busy = true;
      if (sweep) {
        sweep.t = Math.min(1, sweep.t + dt / sweep.dur); m.sweep(sweep.layer, sweep.t); busy = true;
        if (sweep.t >= 1) { const done = sweep.layer; sweep = null; if (done === 'dust') { go('varnish'); setHint(HINT.dustDone); setTool(cur => cur === 'brush' ? 'swab' : cur); } else { go('done'); setHint(HINT.done); glide = 0; } }
      }
      if (glide >= 0 && L.userSplit) glide = -1;
      if (glide >= 0) { glide = Math.min(1, glide + dt / 1.6); const s = 0.98 - 0.48 * (1 - Math.pow(1 - glide, 3)); setSplit(s); L.split = s; if (glide >= 1) glide = -1; busy = true; }
      uvTarget = L.tool === 'uv' && L.over ? 1 : 0;
      lens += (uvTarget - lens) * Math.min(1, dt * 10); if (Math.abs(uvTarget - lens) > 0.01) busy = true;
      if (m.dry(dt)) busy = true;
      if (m.dirty) {
        r.setMask(m.pack(), m.w, m.h);
        const c = m.coverage(); setCov(c);
        if (L.phase === 'dust' && c.dust > 0.72 && !sweep) sweep = { layer: 'dust', t: 0, dur: reduced ? 0.01 : 1 };
        if (L.phase === 'varnish' && c.varnish > 0.22 && !L.uvHinted && !L.uvSeen) { L.uvHinted = true; setHint(HINT.tryUv); }
        if (L.phase === 'varnish' && c.varnish > 0.62 && !sweep) { go('finale'); setHint(HINT.finale); sweep = { layer: 'varnish', t: 0, dur: reduced ? 0.01 : 2.2 }; }
      }
      if (L.tool === 'uv' && L.over && !L.uvSeen && L.phase !== 'waiting') {
        const [u, v] = L.mouse;
        if (u > 0.49 && u < 0.63 && v > 0.33 && v < 0.64 && m.coverage().retouch < 0.9) { L.uvSeen = true; setHint(HINT.found); setTimeout(() => setTool(cur => cur === 'uv' && live.current.phase === 'varnish' ? 'swab' : cur), 2600); }
      }
      // The instrument in the conservator's hand follows the work, the user's or the automatic cleaning's.
      frame.style.setProperty('--ix', `${(L.mouse[0] * 100).toFixed(2)}%`); frame.style.setProperty('--iy', `${(L.mouse[1] * 100).toFixed(2)}%`);
      frame.dataset.hand = L.over && L.tool ? (L.down || L.auto ? 'work' : 'hover') : '';
      r.draw({ mouse: L.mouse, light: L.light, radius: RADIUS[L.tool ?? 'brush'] * radiusScale(), tool: 0, intro: L.intro,
        split: L.split, cursor: L.over && (L.tool === 'brush' || L.tool === 'swab') ? 1 : 0, lens });
      if (busy || L.down) raf = requestAnimationFrame(tick); else running = false;
    };
    const radiusScale = () => { const w = frame.clientWidth; return Math.max(1, Math.min(1.5, 560 / Math.max(w, 1))); };
    const kick = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); } };
    L.kick = kick;
    ro.observe(frame); size();

    const io = new IntersectionObserver(([e]) => { if (e.intersectionRatio > 0.35 && L.phase === 'waiting') { if (reduced) L.intro = 1; kick(); io.disconnect(); setTimeout(() => { if (L.phase === 'waiting') { go('dust'); setTool('brush'); setHint(HINT.brushing); } }, reduced ? 0 : 2600); } }, { threshold: [0, 0.35, 0.6] });
    io.observe(frame);

    const at = (e: PointerEvent): Dab => { const b = canvas.getBoundingClientRect(); return { u: (e.clientX - b.left) / b.width, v: (e.clientY - b.top) / b.height }; };
    const work = (a: Dab, b: Dab) => {
      const t = L.tool; if (!t || t === 'uv' || L.phase === 'waiting' || L.phase === 'finale') return;
      const blocked = m.stroke(t, a, b, RADIUS[t] * radiusScale(), STRENGTH[t]);
      if (blocked && t === 'swab') setHint(HINT.dustFirst);
    };
    const move = (e: PointerEvent) => { const p = at(e); L.mouse = [p.u, p.v]; L.over = true; if (L.down && L.last) { work(L.last, p); L.last = p; } kick(); };
    const down = (e: PointerEvent) => { if (!L.tool) return; L.down = true; canvas.setPointerCapture(e.pointerId); const p = at(e); L.last = p; L.mouse = [p.u, p.v]; L.over = true; work(p, p); kick(); };
    const up = () => { L.down = false; L.last = null; if (matchMedia('(hover: none)').matches) L.over = false; kick(); };
    const leave = () => { if (!L.down) { L.over = false; kick(); } };
    canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', leave);
    window.__restore = { cov: () => m.coverage(), phase: () => L.phase };
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); r.dispose(); delete window.__restore;
      for (const [k, f] of [['pointermove', move], ['pointerdown', down], ['pointerup', up], ['pointercancel', up], ['pointerleave', leave]] as const) canvas.removeEventListener(k, f as EventListener); };
  }, [go, reduced]);

  // The automatic cleaning, for keyboard users and anyone who would rather watch: brush, lamp, swab.
  useEffect(() => {
    if (!auto) return; const m = mask.current; if (!m) return;
    const L = live.current; let stop = false, raf = 0;
    const plan: { tool: Tool; path: Dab[] }[] = [];
    // Each pass repeats, a little offset, until its layer is done: the brush until the dust sweeps away,
    // the swab until the last of the varnish comes off by itself.
    if (L.phase === 'dust' || L.phase === 'waiting') plan.push({ tool: 'brush', path: [...autoPath(8, 0.03), ...autoPath(7, 0.08)] });
    plan.push({ tool: 'uv', path: Array.from({ length: 50 }, (_, i) => ({ u: 0.5 + 0.08 * Math.sin(i / 7), v: 0.36 + 0.26 * i / 49 })) });
    plan.push({ tool: 'swab', path: [...autoPath(10, 0.03), ...autoPath(9, 0.07)] });
    let step = 0, i = 0, prev: Dab | null = null;
    const run = () => {
      if (stop) return;
      if (L.phase === 'finale' || L.phase === 'done') { setAuto(false); L.over = false; return; }
      if (L.phase === 'waiting') { raf = requestAnimationFrame(run); return; }
      const s = plan[step]; if (!s) { setAuto(false); return; }
      if (s.tool === 'swab' && L.phase === 'dust') { raf = requestAnimationFrame(run); return; }
      if (L.tool !== s.tool) { setTool(s.tool); L.tool = s.tool; prev = null; }
      for (let k = 0; k < 2 && i < s.path.length; k++, i++) {
        const p = s.path[i]; L.mouse = [p.u, p.v]; L.over = true;
        if (s.tool !== 'uv' && prev) m.stroke(s.tool, prev, p, RADIUS[s.tool], STRENGTH[s.tool]);
        prev = p;
      }
      L.kick();
      if (i >= s.path.length) { i = 0; prev = null; const again = (s.tool === 'brush' && L.phase === 'dust') || (s.tool === 'swab' && L.phase === 'varnish'); if (!again) step++; }
      raf = requestAnimationFrame(run);
    };
    raf = requestAnimationFrame(run);
    return () => { stop = true; cancelAnimationFrame(raf); };
  }, [auto]);

  const pick = (t: Tool) => {
    setTool(t);
    if (t === 'swab' && live.current.phase === 'dust' && cov.dust < 0.5) setHint(HINT.dustFirst);
    if (t === 'brush' && live.current.phase === 'dust') setHint(HINT.brushing);
  };

  const restart = () => {
    const m = mask.current; if (!m) return;
    m.dust.fill(0); m.varnish.fill(0); m.wet.fill(0);
    for (let i = 0; i < m.retouch.length; i++) m.retouch[i] = m.retouchArea[i] ? 0 : 1;
    m.dirty = true; Object.assign(live.current, { uvSeen: false, uvHinted: false, userSplit: false });
    setSplit(-1); live.current.split = -1; setTool('brush'); go('dust'); setHint(HINT.brushing); live.current.kick();
  };

  const pct = (x: number) => Math.round(x * 100);
  const restoredReady = useRestoredAvailable(phase === 'done');
  // On to After Closing: the visitor who has saved one painting is asked to watch over the rest tonight.
  const toClosing = () => { const el = document.querySelector<HTMLElement>('.bf-invite'); if (el) scrollToY(el.getBoundingClientRect().top + scrollY + 1, reduced, 2.2); };
  // One verb on the painting itself, for the step at hand.
  const cue = phase === 'waiting' || phase === 'finale' ? '' : phase === 'done' ? 'Drag to compare'
    : phase === 'dust' ? (tool === 'brush' ? 'Drag to lift the dust' : 'Pick up the soft brush')
    : tool === 'uv' ? 'Scan the folds of Liberty’s dress' : tool === 'swab' ? 'Drag to dissolve the varnish' : 'Take the solvent swab';
  const finished = phase === 'done';

  return (
    <section id="restore" ref={sectionRef} className="bf-rs" data-phase={phase} data-tool={tool ?? ''} aria-labelledby="bf-rs-title">
        <div className="bf-rs-side">
        <header className="bf-rs-head">
          <p className="bf-rs-kicker">Room 700 · Salle Mollien</p>
          <h2 id="bf-rs-title" className="bf-rs-title"><span>Restore</span> <span>a masterpiece</span></h2>
          <p className="bf-rs-lede">Delacroix’s <i>Liberty Leading the People</i> spent decades under yellowed varnish and grime. Clean it the way conservators work: dust first, then varnish, a little at a time.</p>
        </header>
          <p className="bf-rs-hint" role="status" aria-live="polite">{hint}</p>
          <div className="bf-rs-tools" role="toolbar" aria-label="Conservation tools">
            {TOOLS.map(t => (
              <button key={t.id} type="button" className={`bf-rs-tool is-${t.id}`} aria-pressed={tool === t.id} disabled={phase === 'waiting' || phase === 'finale' || finished && t.id !== 'uv'}
                data-next={(phase === 'dust' && t.id === 'brush' && !tool) || (phase === 'varnish' && t.id === 'swab' && tool !== 'swab') ? '' : undefined}
                onClick={() => pick(t.id)}>
                <ToolIcon id={t.id} />
                <span className="bf-rs-tool-name">{t.name}</span>
                <span className="bf-rs-tool-does">{t.does}</span>
                {t.id !== 'uv' && <span className="bf-rs-meter" aria-hidden="true"><i style={{ width: `${pct(t.id === 'brush' ? cov.dust : cov.varnish)}%` }} /></span>}
              </button>
            ))}
          </div>
          <div className="bf-rs-actions">
            {!finished && <button type="button" className="bf-link" disabled={auto || phase === 'waiting' || phase === 'finale'} onClick={() => setAuto(true)}>{auto ? 'Cleaning…' : 'Clean it for me'}</button>}
            {finished && <button type="button" className="bf-link" onClick={restart}>Start again</button>}
          </div>
          {finished && (
            <div className="bf-rs-fact">
              <p>The real cleaning took the painting off the wall from September 2023 to May 2024, the first since 1949. Conservators thinned the varnish back to Delacroix’s surface and removed retouches added to the dress in 1949.</p>
              <a className="bf-link" href={LOUVRE_STORY} target="_blank" rel="noreferrer">Read the Louvre’s account (in French)</a>
              {restoredReady && <button type="button" className="bf-link bf-rs-zoom" onClick={() => setZoomOpen(true)}>View the restored painting</button>}
              <button type="button" className="bf-btn bf-rs-next" onClick={toClosing}>The museum is closing</button>
            </div>
          )}
        </div>
        <div className="bf-rs-frame" ref={frameRef}>
          {!failed && <canvas ref={canvasRef} className="bf-rs-canvas" role="img"
            aria-label={finished ? 'Liberty Leading the People, cleaned, beside the surface as found' : `Liberty Leading the People under simulated dust and varnish. Dust cleared ${pct(cov.dust)} percent, varnish ${pct(cov.varnish)} percent.`} />}
          {failed && <Fallback />}
          {split >= 0 && !failed && <>
            <span className="bf-rs-tag is-before" style={{ left: `${split * 100}%` }}>Simulated surface</span>
            <span className="bf-rs-tag is-after" style={{ left: `${split * 100}%` }}>Photograph</span>
            <input className="bf-rs-split" type="range" min={0} max={100} value={Math.round(split * 100)} aria-label="Compare the simulated surface with the photograph"
              onChange={e => { const s = Number(e.target.value) / 100; live.current.userSplit = true; setSplit(s); live.current.split = s; live.current.kick(); }} />
          </>}
          {!failed && (tool === 'brush' || tool === 'swab') && <Instrument tool={tool} soil={cov.varnish} />}
          {phase === 'finale' && <div className="bf-rs-flash" aria-hidden="true" />}
          {!failed && <p className="bf-rs-cue" aria-hidden="true" key={cue}>{cue}</p>}
          {finished && !failed && <p className="bf-rs-payoff" aria-hidden="true">Cleaned</p>}
        </div>

      {zoomOpen && <RestoredZoom onClose={() => setZoomOpen(false)} />}
      <p className="bf-rs-note">Educational simulation. The dust, varnish and retouches are drawn by this page over a photograph of the painting taken before its 2024 cleaning. The comparison shows the kind of change cleaning makes, not the Louvre’s result.</p>
    </section>
  );
}

/** The brush or swab in hand over the canvas. The swab's cotton picks up the yellowed varnish as it works, as a real one does. */
function Instrument({ tool, soil }: { tool: 'brush' | 'swab'; soil: number }) {
  if (tool === 'brush') return (
    <svg className="bf-rs-hand is-brush" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M44 76 L110 10 L116 16 L50 82 Z" fill="#7a4a24" /><path d="M46 74 L110 10 L112 12 L48 76 Z" fill="#a8703f" />
      <path d="M30 86 L44 72 L54 82 L40 96 Z" fill="#b9b2a4" /><path d="M31 87 L44 74 L46 76 L33 89 Z" fill="#e8e3d8" />
      <path d="M30 86 L40 96 L14 116 Q6 118 6 110 Z" fill="#e5d3ae" /><path d="M30 86 L22 98 L10 112" stroke="#b79c6c" strokeWidth="1" fill="none" /><path d="M36 92 L22 106" stroke="#b79c6c" strokeWidth="1" fill="none" />
    </svg>);
  const cotton = `color-mix(in srgb, #b07f2a ${Math.round(Math.min(1, soil * 1.7) * 88)}%, #f5f0e4)`;
  return (
    <svg className="bf-rs-hand is-swab" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M20 98 L112 6 L116 10 L24 102 Z" fill="#d8bf8f" /><path d="M20 98 L112 6 L113.5 7.5 L21.5 99.5 Z" fill="#efdcb5" />
      <ellipse cx="15" cy="105" rx="15" ry="9" transform="rotate(-45 15 105)" fill={cotton} stroke="#00000033" strokeWidth=".8" /><ellipse cx="11" cy="102" rx="6" ry="3.5" transform="rotate(-45 11 102)" fill="#fff" opacity=".3" />
    </svg>);
}

function ToolIcon({ id }: { id: Tool }) {
  if (id === 'brush') return <svg className="bf-rs-ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M20 4l8 8-9 9-8-8z" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M11 13l8 8c-2 5-8 7-15 7 0-7 2-13 7-15z" fill="currentColor" opacity=".35" /></svg>;
  if (id === 'swab') return <svg className="bf-rs-ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 24L24 8" stroke="currentColor" strokeWidth="1.5" /><ellipse cx="26" cy="6" rx="4" ry="2.6" transform="rotate(-45 26 6)" fill="currentColor" opacity=".55" /><ellipse cx="6" cy="26" rx="4" ry="2.6" transform="rotate(-45 6 26)" fill="currentColor" opacity=".55" /></svg>;
  return <svg className="bf-rs-ico" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="13" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M12 22h8M13 26h6" stroke="currentColor" strokeWidth="1.5" /><circle cx="16" cy="13" r="3" fill="currentColor" opacity=".5" /></svg>;
}

/** Without WebGL: the same comparison, with the varnish approximated by a colour filter on the photograph. */
function Fallback() {
  const [s, setS] = useState(50);
  return (
    <div className="bf-rs-fallback">
      <img src={IMAGE} alt="Liberty Leading the People, by Eugène Delacroix" />
      <img src={IMAGE} alt="" className="bf-rs-aged" style={{ clipPath: `inset(0 ${100 - s}% 0 0)` }} />
      <input className="bf-rs-split" type="range" min={0} max={100} value={s} aria-label="Compare the simulated varnish with the photograph" onChange={e => setS(Number(e.target.value))} />
    </div>
  );
}
