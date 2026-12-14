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
const usable = (r: FrameRect | null): r is FrameRect =>
  !!r && r.width > 40 && r.height > 30 && r.left < innerWidth && r.top < innerHeight && r.left + r.width > 0 && r.top + r.height > 0;

/** Plays the transition. moveTo scrolls the page (immediately) to the exhibit; target finds its image. */
export async function throughTheFrame(from: FrameRect | null, moveTo: () => void, target: () => HTMLElement | null, focus: () => HTMLElement | null) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const land = () => { frame('done'); focus()?.focus({ preventScroll: true }); };
  frame('arrive');
  if (reduced) { moveTo(); await nextFrames(); land(); return; }

  const img = new Image(); img.src = MASTERPIECES.cana.image; img.alt = ''; img.className = 'bf-ttf-img'; img.decoding = 'sync';
  const ready = await Promise.race([img.decode().then(() => true, () => false), wait(400).then(() => false)]);
  const layer = document.createElement('div'); layer.className = 'bf-ttf'; layer.setAttribute('aria-hidden', 'true');
  const back = document.createElement('div'); back.className = 'bf-ttf-back'; layer.append(back);
  document.body.append(layer); holdScroll(true);
  const done = () => { layer.remove(); holdScroll(false); land(); };

  if (!ready || !usable(from)) {
    // A clean crossfade: dark over the room, move, dark away from the exhibit.
    await back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-in', fill: 'forwards' }).finished;
    moveTo(); await nextFrames();
    await back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-out', fill: 'forwards' }).finished;
    done(); return;
  }

  // 1 · The painting holds still while the gallery wall and frame fall away; it comes a little forward.
  Object.assign(img.style, css(from)); layer.append(img);
  const grow = 1.06, cx = from.left + from.width / 2, cy = from.top + from.height / 2;
  const near: FrameRect = { left: cx - (from.width * grow) / 2, top: cy - (from.height * grow) / 2, width: from.width * grow, height: from.height * grow };
  await Promise.all([
    back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).finished,
    img.animate([css(from), css(near)], { duration: 700, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).finished,
  ]);

  // 2 · Behind the curtain, the page moves to the exhibit; the painting glides onto its image there.
  moveTo(); await nextFrames();
  const t = target()?.getBoundingClientRect();
  if (!t || !usable(t)) {
    await Promise.all([img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished, back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' }).finished]);
    done(); return;
  }
  const to: FrameRect = { left: t.left, top: t.top, width: t.width, height: t.height };
  const glide = img.animate([css(near), css(to)], { duration: 900, easing: 'cubic-bezier(.65, 0, .25, 1)', fill: 'forwards' });
  await wait(450);
  // 3 · The exhibit fades in around the painting, then the copy hands over to the real image.
  await Promise.all([glide.finished, back.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' }).finished]);
  await img.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished;
  done();
}
