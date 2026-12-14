import { MASTERPIECES } from '../heritage/masterpieces';
import { holdScroll } from './smooth';

// "Through the Frame": Inspect the Cana in Room 711 turns the painting on the gallery wall into the
// same image at the top of "The painting remembers". A copy of the real reproduction is laid exactly
// over the painting in the 3D room; the gallery fades away around it while it comes forward; the page
// moves to the exhibit underneath; then the copy glides onto the exhibit's image and hands over to it.
// The image is never redrawn or recoloured, so its proportions and colours stay the same throughout.
// Without the painting's position (no WebGL) or a decoded image, it is a plain crossfade; with reduced
// motion it is an immediate change. Layers listens for 'bf-frame' events to keep the painting whole
// while it arrives and to open it into its layers once it has landed.

export interface FrameRect { left: number; top: number; width: number; height: number }

const frame = (stage: 'arrive' | 'done') => window.dispatchEvent(new CustomEvent('bf-frame', { detail: stage }));
const nextFrames = () => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const css = (r: FrameRect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
const transformFrom = (from: FrameRect, to: FrameRect) =>
  `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`;
const usable = (r: FrameRect | null): r is FrameRect =>
  !!r && r.width > 40 && r.height > 30 && r.left < innerWidth && r.top < innerHeight && r.left + r.width > 0 && r.top + r.height > 0;

let prepared: HTMLImageElement | null = null, decoded: Promise<boolean> | null = null;
const makeImage = () => { const img = new Image(); img.src = MASTERPIECES.cana.image; img.alt = ''; img.className = 'bf-ttf-img'; return img; };
/** Decode the travelling copy ahead of time (when the visitor reaches the Cana), so the shot starts at once. */
export function prepareFrame() { if (prepared) return; prepared = makeImage(); decoded = prepared.decode().then(() => true, () => false); }

/** Plays the transition. moveTo scrolls the page (immediately) to the exhibit; target finds its image. */
export async function throughTheFrame(from: FrameRect | null, moveTo: () => void, target: () => HTMLElement | null, focus: () => HTMLElement | null) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const land = () => { frame('done'); focus()?.focus({ preventScroll: true }); };
  frame('arrive');
  if (reduced) { moveTo(); await nextFrames(); land(); return; }

  const img = prepared ?? makeImage(); prepared = null; decoded ??= img.decode().then(() => true, () => false);
  const ready = await Promise.race([decoded, wait(400).then(() => false)]); decoded = null;
  const layer = document.createElement('div'); layer.className = 'bf-ttf'; layer.setAttribute('aria-hidden', 'true');
  const back = document.createElement('div'); back.className = 'bf-ttf-back'; layer.append(back);
  document.body.append(layer); holdScroll(true);
  let destination: HTMLElement | null = null;
  let originalVisibility = '';
  let moved = false;
  const move = () => { moveTo(); moved = true; };
  const fade = (fromOpacity: number, toOpacity: number, duration: number, delay = 0) =>
    back.animate([{ opacity: fromOpacity }, { opacity: toOpacity }], { duration, delay, easing: 'ease-in-out', fill: 'both' }).finished;

  try {
    if (!ready || !usable(from)) {
      await fade(0, 1, 200);
      move();
      await nextFrames();
      await fade(1, 0, 260);
      return;
    }

    Object.assign(img.style, css(from));
    layer.append(img);
    const grow = 1.035;
    const near: FrameRect = {
      left: from.left - from.width * (grow - 1) / 2,
      top: from.top - from.height * (grow - 1) / 2,
      width: from.width * grow,
      height: from.height * grow,
    };
    const closeUp = transformFrom(from, near);
    await Promise.all([
      fade(0, 1, 220),
      img.animate([{ transform: 'none' }, { transform: closeUp }], { duration: 220, easing: 'ease-out', fill: 'forwards' }).finished,
    ]);

    move();
    await nextFrames();
    destination = target();
    const to = destination?.getBoundingClientRect();
    if (!destination || !to || !usable(to)) {
      destination = null;
      await Promise.all([
        img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished,
        fade(1, 0, 260),
      ]);
      return;
    }

    // Keep a single image visible while it moves. Swap to the destination
    // only after the floating copy has reached its exact position.
    // Hide the whole layer stack, not just the image: its pale under-layers would otherwise show as a ghost.
    destination = (destination.closest('.bf-stack') as HTMLElement | null) ?? destination;
    originalVisibility = destination.style.visibility;
    destination.style.visibility = 'hidden';
    await Promise.all([
      img.animate([{ transform: closeUp }, { transform: transformFrom(from, to) }], {
        duration: 560, easing: 'cubic-bezier(.2, .65, .25, 1)', fill: 'forwards',
      }).finished,
      fade(1, 0, 440, 120),
    ]);
  } catch {
    if (!moved) move();
  } finally {
    if (destination) destination.style.visibility = originalVisibility;
    layer.remove();
    holdScroll(false);
    land();
  }
}
