import { doorwayToGalerie } from './doorway';
import { scrollToY } from './smooth';

// The visit's camera moves, all made by scrolling the page, so the film, the 3D room and the
// browser's Back button stay in step. Reduced motion jumps straight to the destination.

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Page position of the film at progress p (0 = the courtyard, 1 = Room 711). */
const filmY = (p: number) => { const el = document.querySelector<HTMLElement>('.bf-film'); return el ? el.offsetTop + p * (el.offsetHeight - innerHeight) + 2 : 0; };
/** Film progress of the arrival under the pyramid (Hall Napoléon), where the visitor chooses a wing. */
export const HALL_AT = 0.405;
/** Film progress at the doors from the hall into the Denon galleries. */
const DOORS_AT = 0.545;

/** Enter the Louvre: through a doorway straight into the 3D Grande Galerie. */
export function enterLouvre() { doorwayToGalerie(); }
/** Scrolling on from the courtyard: the camera move through the pyramid into Hall Napoléon. */
export function toHall() { scrollToY(filmY(HALL_AT), reduced(), 3.2); }
/** Back to the arrival under the pyramid without the camera move (from the map). */
export function toArrival() { scrollToY(filmY(HALL_AT), true); }

/** Denon to Room 711: through the doors and down the 3D Grande Galerie into the Salle des États, ending at
 *  the entrance stop of the 3D room. Starts at the doors if the visitor is anywhere else. */
export function walkIntoRoom711() {
  const room = document.querySelector<HTMLElement>('.bf-room3d'); if (!room) return;
  const top = room.getBoundingClientRect().top + scrollY + 1;
  if (reduced()) { scrollToY(top, true); return; }
  const from = filmY(DOORS_AT);
  if (scrollY < from - 4 || scrollY > top) scrollToY(from, true);
  requestAnimationFrame(() => requestAnimationFrame(() => scrollToY(top, false, 9)));
}

/** The start of the 3D Grande Galerie: a short move from wherever the visitor is. */
export function toGalerie() {
  const el = document.querySelector<HTMLElement>('.bf-gg'); if (!el) return;
  scrollToY(el.getBoundingClientRect().top + scrollY + 1, reduced(), 2.4);
}
