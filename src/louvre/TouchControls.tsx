import { useEffect, useRef, useState } from 'react';
import { useLouvre } from './store';

/** True on phones and tablets (or any device whose main pointer is a finger). */
export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return coarse || (navigator.maxTouchPoints > 0 && !(typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches));
}

export function useTouch() {
  const [touch, setTouch] = useState(isTouchDevice);
  useEffect(() => {
    // A finger touching the screen switches to touch controls even on hybrid laptops.
    const on = (e: PointerEvent) => { if (e.pointerType === 'touch') setTouch(true); else if (e.pointerType === 'mouse') setTouch(isTouchDevice()); };
    window.addEventListener('pointerdown', on, { passive: true });
    return () => window.removeEventListener('pointerdown', on);
  }, []);
  return touch;
}

const buzz = (ms = 12) => { try { navigator.vibrate?.(ms); } catch { /* optional */ } };

/**
 * Mobile controls in the style of mobile GTA / open-world games: a floating joystick
 * wherever the left thumb lands, swipe anywhere else to look, and big thumb buttons.
 */
export function TouchControls() {
  const engine = useLouvre(s => s.engine);
  const player = useLouvre(s => s.player);
  const panel = useLouvre(s => s.panel);
  const mode = useLouvre(s => s.mode);
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const [sprint, setSprint] = useState(false);
  const stickId = useRef<number | null>(null);
  const looks = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => () => { engine?.setTouchMove(0, 0); engine?.setTouchSprint(false); }, [engine]);
  useEffect(() => { if (panel) { engine?.setTouchMove(0, 0); setStick(null); stickId.current = null; looks.current.clear(); } }, [panel, engine]);

  const R = 56; // joystick radius in px
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const w = window.innerWidth;
    if (stickId.current === null && e.clientX < w * 0.45) {
      stickId.current = e.pointerId;
      setStick({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    } else looks.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === stickId.current && stick) {
      let dx = e.clientX - stick.x; let dy = e.clientY - stick.y;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      setStick({ ...stick, dx, dy });
      engine?.setTouchMove(dx / R, -dy / R);
      return;
    }
    const last = looks.current.get(e.pointerId);
    if (last) {
      engine?.touchLook(e.clientX - last.x, e.clientY - last.y);
      looks.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === stickId.current) { stickId.current = null; setStick(null); engine?.setTouchMove(0, 0); }
    looks.current.delete(e.pointerId);
  };

  if (panel) return null;
  const store = useLouvre.getState();
  const act = player && (player.anchor || player.nearSeal || player.stairs.length > 0);
  const actLabel = player?.nearSeal ? 'Take seal' : player?.anchor ? (mode === 'tour' ? 'Learn' : 'Inspect') : player?.stairs.length ? 'Stairs' : '';
  return (
    <>
      <div className="lv-touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {stick
          ? <div className="lv-stick" style={{ left: stick.x - R, top: stick.y - R, width: R * 2, height: R * 2 }}><i style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} /></div>
          : <div className="lv-stick ghost"><i /><span>Move</span></div>}
      </div>
      {act && <button className="lv-act" onClick={() => { buzz(); store.interact(); }}>👆 {actLabel}</button>}
      <div className="lv-tbtns">
        <button className={`lv-tbtn ${sprint ? 'on' : ''}`} onClick={() => { buzz(); const v = !sprint; setSprint(v); engine?.setTouchSprint(v); }}>🏃<small>Sprint</small></button>
        <button className="lv-tbtn" onClick={() => { buzz(20); engine?.jump(); }}>⤒<small>Jump</small></button>
        <button className="lv-tbtn sm" onClick={() => { buzz(); store.setPanel('map'); }}>🗺<small>Map</small></button>
        <button className="lv-tbtn sm" onClick={() => { buzz(); engine?.toggleView(); }}>👁<small>View</small></button>
        {mode === 'story' && <button className="lv-tbtn sm" onClick={() => { buzz(); store.toggleUV(); }}>🟣<small>UV</small></button>}
        {mode === 'security' && <button className="lv-tbtn sm" onClick={() => { buzz(); store.setPanel('console'); }}>📺<small>CCTV</small></button>}
      </div>
    </>
  );
}
