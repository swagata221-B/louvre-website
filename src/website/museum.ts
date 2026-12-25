// The whole Louvre as this website knows it: one registry of stops used by the museum map,
// its keyboard and list navigation, and the #louvre-… deep links.
//
// Rooms, wings and levels are taken from the Louvre's own pages (each stop links its source),
// cross-checked with the visitor plan dated May 2026. The map drawing is schematic, not to scale.
// The Grande Galerie and Room 711 can be walked in 3D; every other stop opens an overview.

export type Wing = 'Denon' | 'Sully' | 'Richelieu' | 'Pyramid';
export type Level = -2 | -1 | 0 | 1 | 2;
export type StopKind = '3d' | 'overview';

export interface MuseumStop {
  id: string;
  title: string;
  wing: Wing;
  level: Level;
  /** Room number on the Louvre's plan, when it has one. */
  room?: string;
  kind: StopKind;
  /** One line: what this place is. */
  line: string;
  /** One thing to notice there. */
  notice: string;
  image?: { src: string; alt: string; credit: string; photo: boolean };
  /** The Louvre's own page for this place (or the official plan). */
  source: { label: string; url: string };
  /** Neighbouring stops you can walk to on the official route (same wing and floor). */
  walk: string[];
  /** Position on the schematic map, in the map's 0–100 × 0–64 viewBox. */
  at: [number, number];
}

export const PLAN_SOURCE = {
  label: 'Musée du Louvre visitor plan, May 2026 (English)',
  url: 'https://api-www.louvre.fr/sites/default/files/2026-05/2026-05_Plan_Louvre_EN.pdf',
};

export const WINGS: { id: Exclude<Wing, 'Pyramid'>; line: string; levels: Level[] }[] = [
  { id: 'Denon', line: 'Italian and French paintings, the Winged Victory, Room 711', levels: [-1, 0, 1] },
  { id: 'Sully', line: 'The Great Sphinx, the Venus de Milo, the medieval Louvre', levels: [-1, 0, 1, 2] },
  { id: 'Richelieu', line: 'French sculpture courtyards, Napoleon III Apartments', levels: [-1, 0, 1, 2] },
];

const REPRO = 'Reproduction: Wikimedia Commons, public domain.';
const RECON = 'Cinematic reconstruction, not a photograph.';

export const STOPS: MuseumStop[] = [
  {
    id: 'hall-napoleon', title: 'Hall Napoléon', wing: 'Pyramid', level: -2, kind: 'overview',
    line: 'The reception hall under the glass pyramid. All three wings start here.',
    notice: 'Signs to Denon, Sully and Richelieu: every visit begins with a choice.',
    image: { src: '/images/cinematic/06_hall_napoleon-960.webp', alt: 'The hall beneath the pyramid', credit: RECON, photo: false },
    source: { label: 'Louvre visitor plan (reception under the Pyramid, Level -2)', url: PLAN_SOURCE.url },
    walk: ['winged-victory'], at: [50, 32],
  },
  {
    id: 'winged-victory', title: 'The Winged Victory of Samothrace', wing: 'Denon', level: 1, room: '703', kind: 'overview',
    line: 'A Greek statue of Nike at the top of the Daru staircase.',
    notice: 'She was made to be seen from below and afar, as she is on the staircase.',
    source: { label: 'Louvre — An uplifting sight', url: 'https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/an-uplifting-sight' },
    walk: ['hall-napoleon', 'grande-galerie'], at: [63, 48],
  },
  {
    id: 'grande-galerie', title: 'The Grande Galerie', wing: 'Denon', level: 1, room: '710', kind: '3d',
    line: 'The long skylit gallery of Italian paintings beside the Seine. Walk three of its nine bays.',
    notice: 'La Belle Ferronnière, another portrait by Leonardo, hangs here.',
    image: { src: '/artwork/la-belle-ferronniere.jpg', alt: 'La Belle Ferronnière by Leonardo da Vinci', credit: REPRO, photo: true },
    source: { label: 'Louvre — Treasures of the Italian Renaissance (Room 710)', url: 'https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/treasures-of-the-italian-renaissance' },
    walk: ['winged-victory', 'room-711'], at: [22, 56.6],
  },
  {
    id: 'room-711', title: 'Salle des États', wing: 'Denon', level: 1, room: '711', kind: '3d',
    line: 'The Mona Lisa faces The Wedding Feast at Cana across one room.',
    notice: 'Turn away from the crowd at the Mona Lisa: the Cana covers the whole opposite wall.',
    image: { src: '/artwork/wedding-at-cana.jpg', alt: 'The Wedding Feast at Cana by Paolo Veronese', credit: REPRO, photo: true },
    source: { label: 'Louvre — itinerary of the masterpieces (Room 711)', url: 'https://www.louvre.fr/decouvrir/les-parcours-de-visite/chefs-d-oeuvre-du-louvre/itineraire-jusqu-a-la-sortie' },
    walk: ['grande-galerie', 'salle-mollien'], at: [47, 49.5],
  },
  {
    id: 'salle-mollien', title: 'Salle Mollien', wing: 'Denon', level: 1, room: '700', kind: 'overview',
    line: 'Large French paintings of the 19th century, next to Room 711.',
    notice: 'The Raft of the Medusa is life-size: about 5 by 7 metres.',
    image: { src: '/artwork/medusa.jpg', alt: 'The Raft of the Medusa by Théodore Géricault', credit: REPRO, photo: true },
    source: { label: 'Louvre — Romanticism, topicality, sensuality (Room 700)', url: 'https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality' },
    walk: ['room-711'], at: [35, 48.5],
  },
  {
    id: 'sphinx', title: 'The Crypt of the Sphinx', wing: 'Sully', level: -1, room: '338', kind: 'overview',
    line: 'The Great Sphinx of Tanis guards the way into Egyptian Antiquities.',
    notice: 'A lion’s body with a king’s face, carved in pink granite.',
    source: { label: 'Louvre — The Guardian of Egyptian Art', url: 'https://www.louvre.fr/en/explore/the-palace/the-guardian-of-egyptian-art' },
    walk: [], at: [84, 44],
  },
  {
    id: 'venus-de-milo', title: 'The Venus de Milo', wing: 'Sully', level: 0, room: '346', kind: 'overview',
    line: 'A Greek marble Aphrodite, found on the island of Milos in 1820.',
    notice: 'Nobody knows for certain what her missing arms once held.',
    source: { label: 'Louvre — A welcome newcomer to the Louvre', url: 'https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/a-welcome-newcomer-to-the-louvre' },
    walk: [], at: [80, 50],
  },
  {
    id: 'cour-marly', title: 'Cour Marly', wing: 'Richelieu', level: -1, room: '102', kind: 'overview',
    line: 'A glass-roofed courtyard of French sculpture.',
    notice: 'The Marly Horses rear at the top of the courtyard, in natural light.',
    source: { label: 'Louvre — Shining new light on sculpture', url: 'https://www.louvre.fr/en/explore/the-palace/shining-new-light-on-sculpture' },
    walk: [], at: [44, 13],
  },
  {
    id: 'napoleon-iii', title: 'Napoleon III Apartments', wing: 'Richelieu', level: 1, room: '544', kind: 'overview',
    line: 'Second Empire state rooms, kept with their furniture and chandeliers.',
    notice: 'These were reception rooms of a ministry before they were museum galleries.',
    source: { label: 'Louvre visitor plan (Napoleon III Apartments, 544)', url: 'https://api-www.louvre.fr/sites/default/files/2023-07/BAT-EN%20LOUVRE_PlanG%20-%20MAI%202023.pdf' },
    walk: [], at: [67, 9.5],
  },
];

export const stopById = (id: string) => STOPS.find(s => s.id === id);
export const levelLabel = (l: Level) => `Level ${l}`;
export const placeLine = (s: MuseumStop) => [s.wing === 'Pyramid' ? 'Under the Pyramid' : `${s.wing} wing`, levelLabel(s.level), s.room && `Room ${s.room}`].filter(Boolean).join(' · ');

/** Deep links: #louvre (the map), #louvre-denon (a wing), #louvre-room-711 (a stop). */
export type MapRoute = { wing?: Exclude<Wing, 'Pyramid'>; stop?: string } | null;
export function parseMapHash(hash: string): MapRoute {
  const h = hash.replace(/^#/, '');
  if (h === 'louvre') return {};
  if (!h.startsWith('louvre-')) return null;
  const rest = h.slice(7);
  const wing = WINGS.find(w => w.id.toLowerCase() === rest);
  if (wing) return { wing: wing.id };
  const stop = stopById(rest);
  return stop ? { stop: stop.id, wing: stop.wing === 'Pyramid' ? undefined : stop.wing } : {};
}
export const mapHash = (r: { wing?: string; stop?: string }) => `#louvre${r.stop ? `-${r.stop}` : r.wing ? `-${r.wing.toLowerCase()}` : ''}`;
