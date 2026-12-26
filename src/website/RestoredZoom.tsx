import { useEffect, useRef, useState } from 'react';

// The real painting after its 2024 cleaning, as a separate, zoomable reproduction. It appears only when the
// slot restore:liberty-2024 holds the file (scripts/fetch-hd-assets), so a missing image never shows a broken button.
const PREVIEW = '/images/restore/liberty-2024-1600.webp';
const FULL = '/images/restore/liberty-2024-4800.webp';
const SOURCE = 'https://commons.wikimedia.org/wiki/File:La_Libert%C3%A9_guidant_le_peuple_-_Eug%C3%A8ne_Delacroix_-_Mus%C3%A9e_du_Louvre_Peintures_RF_129_-_apr%C3%A8s_restauration_2024.jpg';

export function useRestoredAvailable(when: boolean) {
  const [ok, setOk] = useState(false);
  useEffect(() => { if (!when) return; const i = new Image(); i.onload = () => setOk(true); i.src = PREVIEW; }, [when]);
  return ok;
}

export function RestoredZoom({ onClose }: { onClose: () => void }) {
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 });
  const [full, setFull] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { close.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === '+' || e.key === '=') zoom(1.4); if (e.key === '-') zoom(1 / 1.4); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  // The 4800 px file loads only when the visitor zooms in.
  const zoom = (f: number) => setZ(v => { const s = Math.max(1, Math.min(8, v.s * f)); if (s > 1.3) setFull(true); return s === 1 ? { s, x: 0, y: 0 } : { ...v, s }; });
  return (
    <div className="bf-rz" role="dialog" aria-modal="true" aria-label="Liberty Leading the People after its 2024 restoration">
      <div className="bf-rz-view" onWheel={e => zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2)}
        onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: z.x, oy: z.y }; }}
        onPointerMove={e => { const d = drag.current; if (d && z.s > 1) setZ(v => ({ ...v, x: d.ox + (e.clientX - d.x) / v.s, y: d.oy + (e.clientY - d.y) / v.s })); }}
        onPointerUp={() => { drag.current = null; }} onDoubleClick={() => zoom(z.s > 1 ? 1 / z.s : 2.5)}>
        <img src={full ? FULL : PREVIEW} alt="Liberty Leading the People by Eugène Delacroix, after the 2024 restoration" draggable={false}
          style={{ transform: `scale(${z.s}) translate(${z.x}px, ${z.y}px)` }} />
      </div>
      <div className="bf-rz-bar">
        <p><strong>The painting today.</strong> A reproduction after the 2024 restoration, not the simulation. <a href={SOURCE} target="_blank" rel="noreferrer">Wikimedia Commons</a>, public-domain reproduction.</p>
        <div className="bf-rz-btns">
          <button type="button" onClick={() => zoom(1 / 1.4)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => zoom(1.4)} aria-label="Zoom in">+</button>
          <button type="button" ref={close} onClick={onClose}>Back to the restoration</button>
        </div>
      </div>
    </div>
  );
}
