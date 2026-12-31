import { scrollToY } from './smooth';

// Enter the Louvre: the camera passes through a doorway into the Grande Galerie. Three layers move at
// their own speeds, the near door frame fastest, the wall and its arch next, the gallery beyond slowest,
// so the flat page reads as depth. Behind the doorway the page jumps to the gallery, whose
// first frame is the same picture, so the overlay can fade out over the live 3D gallery.

const POSTER = '/images/galerie/poster.webp';
const POSTER_PORTRAIT = '/images/galerie/poster-portrait.webp';
const DURATION = 2900;

// A stone wall with a round-headed doorway (1600 × 900, the hole centred at x 800).
const WALL = 'M0 0H1600V900H0Z M650 900V430A150 150 0 0 1 950 430V900Z';
const JAMB = 'M0 0H1600V900H0Z M610 900V420A190 190 0 0 1 990 420V900Z';

/** Fetch the gallery's still early (after the opening), so the doorway never opens onto an empty frame. */
export function prefetchDoorway() {
  const img = new Image(); img.decoding = 'async';
  img.src = innerWidth / innerHeight < 0.8 ? POSTER_PORTRAIT : POSTER;
  return img;
}
let warm: HTMLImageElement | null = null;
addEventListener('bf:opening-done', () => { warm ??= prefetchDoorway(); }, { once: true });

export function doorwayToGalerie(onArrive?: () => void) {
  const target = document.querySelector<HTMLElement>('.bf-gg');
  if (!target) return;
  const top = () => target.getBoundingClientRect().top + scrollY + 1;
  dispatchEvent(new Event('bf:preload-galerie'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.bf-door2')) { scrollToY(top(), true); onArrive?.(); return; }

  const portrait = innerWidth / innerHeight < 0.8;
  const el = document.createElement('div');
  el.className = 'bf-door2'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `
    <img class="bf-door2-far" src="${portrait ? POSTER_PORTRAIT : POSTER}" alt="" decoding="async">
    <div class="bf-door2-glow"></div>
    <svg class="bf-door2-wall" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="bf-d2-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a241d"/><stop offset=".55" stop-color="#1b1712"/><stop offset="1" stop-color="#0d0b08"/></linearGradient></defs>
      <path d="${WALL}" fill="url(#bf-d2-stone)" fill-rule="evenodd"/>
      <path d="M650 900V430A150 150 0 0 1 950 430V900" fill="none" stroke="#c9a24a" stroke-opacity=".55" stroke-width="3"/>
      <path d="M632 900V428A168 168 0 0 1 968 428V900" fill="none" stroke="#c9a24a" stroke-opacity=".2" stroke-width="1.5"/>
    </svg>
    <svg class="bf-door2-jamb" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><path d="${JAMB}" fill="#070605" fill-rule="evenodd"/></svg>
    <p class="bf-door2-cap"><span>Denon wing</span> The Grande Galerie</p>`;
  document.body.appendChild(el);
  let t0 = 0, jumped = false, ended = false;
  const jump = () => { if (!jumped) { jumped = true; scrollToY(top(), true); } };
  // The doorway finishes on time even when frames are scarce (a slow phone busy decoding the gallery):
  // timers back up the frame loop, so the visitor is never left behind the overlay.
  const finish = () => { if (ended) return; ended = true; jump(); el.classList.add('is-out'); onArrive?.(); setTimeout(() => el.remove(), 900); };
  // Start once the gallery's still is decoded (it usually is already), or after 1.2 s at most.
  const far = el.querySelector<HTMLImageElement>('.bf-door2-far')!;
  const begin = () => requestAnimationFrame(tick);
  warm ??= prefetchDoorway();
  const tick = (now: number) => {
    if (!t0) t0 = now;
    const k = Math.min(1, (now - t0) / DURATION), push = Math.pow(Math.max(0, (k - 0.18) / 0.82), 2.1);
    el.style.setProperty('--in', String(Math.min(1, k / 0.16)));
    el.style.setProperty('--push', String(push));
    el.style.setProperty('--cap', String(Math.max(0, Math.min(1, (k - 0.2) / 0.15)) * (1 - Math.max(0, (k - 0.7) / 0.15))));
    // Once the arch fills the screen, the page moves to the gallery behind it.
    if (push > 0.55) jump();
    if (ended) return;
    if (k < 1) requestAnimationFrame(tick);
    // Fade out only once the gallery has had two frames on screen after the jump.
    else requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(finish, 120)));
  };
  Promise.race([far.decode().catch(() => undefined), new Promise(r => setTimeout(r, 1200))]).then(() => {
    begin();
    setTimeout(jump, DURATION * 0.75);
    setTimeout(finish, DURATION + 1200);
  });
}
