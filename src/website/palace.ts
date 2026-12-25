// The palace beyond Room 711: its three wings and eight centuries of building.
// Every fact here comes from a Louvre source linked beside it. Room numbers and the
// collections on each level are taken from the museum's own visitor plan (May 2026).

export type Source = { label: string; url: string };

export const PLAN: Source = { label: 'Louvre visitor plan, May 2026', url: 'https://api-www.louvre.fr/sites/default/files/2026-05/2026-05_Plan_Louvre_EN.pdf' };
const RENAISSANCE: Source = { label: 'Louvre — At the heart of the Renaissance palace', url: 'https://www.louvre.fr/en/explore/the-palace/at-the-heart-of-the-renaissance-palace' };
const GALLERY: Source = { label: 'Louvre — Italian painting in perspective', url: 'https://www.louvre.fr/en/explore/the-palace/italian-painting-in-perspective' };
const PYRAMID: Source = { label: 'Louvre — A pyramid for a symbol', url: 'https://www.louvre.fr/en/explore/the-palace/a-pyramid-for-a-symbol' };
const PRESS: Source = { label: 'Louvre press — The Musée du Louvre', url: 'https://presse.louvre.fr/le-musee-du-louvre/' };
const BRIEF: Source = { label: 'Louvre press — The Louvre in brief', url: 'https://presse.louvre.fr/le-musee-du-louvre-en-bref-1063000220316' };

/** How much of a place this project lets you walk through. */
export type Reach = 'explore' | 'tour' | 'preview';
export const REACH_LABEL: Record<Reach, string> = {
  explore: 'Explorable in 3D on this site',
  tour: 'Walkable in the game’s Virtual Tour',
  preview: 'Collection preview',
};

export type WingId = 'richelieu' | 'sully' | 'denon';
export type Wing = {
  id: WingId;
  name: string;
  namedFor: string;
  levels: Array<{ level: string; collections: string }>;
  highlights: Array<{ title: string; room: string; reach: Reach }>;
  note: string;
};

export const WINGS: Wing[] = [
  {
    id: 'richelieu',
    name: 'Richelieu',
    namedFor: 'Cardinal Richelieu (1585–1642), chief minister of King Louis XIII.',
    levels: [
      { level: 'Levels −1 and 0', collections: 'French sculpture, 500–1850' },
      { level: 'Level 1', collections: 'European decorative arts, 500–1850' },
      { level: 'Level 2', collections: 'Northern European painting, 1350–1850; French painting, 1350–1650' },
    ],
    highlights: [
      { title: 'The Marly Horses', room: 'Room 102', reach: 'tour' },
      { title: 'Napoleon III Apartments', room: 'Room 544', reach: 'tour' },
    ],
    note: 'The north wing, along the rue de Rivoli.',
  },
  {
    id: 'sully',
    name: 'Sully',
    namedFor: 'Maximilien de Béthune, Duke of Sully (1559–1641), chief minister of King Henri IV.',
    levels: [
      { level: 'Level −1', collections: 'History of the Louvre and the medieval Louvre' },
      { level: 'Levels 0 and 1', collections: 'Egyptian antiquities, 4000–30 BC' },
      { level: 'Level 0', collections: 'Near Eastern antiquities; Greek antiquities' },
      { level: 'Level 1', collections: 'Greek and Italic antiquities; European decorative arts, 1650–1800' },
      { level: 'Level 2', collections: 'French painting, 1650–1850' },
    ],
    highlights: [
      { title: 'Venus de Milo', room: 'Room 345', reach: 'tour' },
      { title: 'The medieval Louvre: the fortress foundations', room: 'Level −1', reach: 'tour' },
    ],
    note: 'The east wing, built around the Cour Carrée, where the palace began.',
  },
  {
    id: 'denon',
    name: 'Denon',
    namedFor: 'Dominique-Vivant Denon (1747–1825), first director of the Musée du Louvre.',
    levels: [
      { level: 'Level −1', collections: 'Islamic art (closed for renovation); early Greek antiquities' },
      { level: 'Level 0', collections: 'European sculpture, 500–1850; Roman antiquities (closed for renovation)' },
      { level: 'Level 1', collections: 'Italian, Spanish, British and American painting; French painting, 1780–1850; the Galerie d’Apollon' },
    ],
    highlights: [
      { title: 'Mona Lisa and The Wedding Feast at Cana', room: 'Room 711, Salle des États', reach: 'explore' },
      { title: 'Winged Victory of Samothrace', room: 'Room 703', reach: 'tour' },
      { title: 'Galerie d’Apollon', room: 'Room 705', reach: 'tour' },
      { title: 'Liberty Leading the People', room: 'Room 700', reach: 'tour' },
      { title: 'The Dying Slave', room: 'Room 403', reach: 'tour' },
    ],
    note: 'The south wing, along the Seine. Room 711 is here, on level 1.',
  },
];

export type PalaceEvent = { year: string; title: string; text: string; source: Source };

export const PALACE_TIMELINE: PalaceEvent[] = [
  { year: '1190', title: 'A fortress', text: 'Under King Philippe Auguste, the Louvre is built as a fortress with thick defensive walls on the edge of Paris.', source: PRESS },
  { year: '1364', title: 'A royal residence', text: 'The fortress becomes a royal residence.', source: PRESS },
  { year: '1528–1546', title: 'A Renaissance palace', text: 'François I has the medieval keep demolished, then appoints the architect Pierre Lescot to build a new palace. Henri II sees the work through.', source: RENAISSANCE },
  { year: 'From 1595', title: 'The Grande Galerie', text: 'Henri IV’s “Grand Design” links the Louvre to the Tuileries with a 460-metre gallery along the Seine.', source: GALLERY },
  { year: '1793', title: 'A museum for everyone', text: 'On 10 August the Muséum central des arts opens to the public in the Grande Galerie.', source: GALLERY },
  { year: 'Second Empire', title: 'Light from above', text: 'Under Napoleon III, Hector Lefuel opens the Grande Galerie’s ceiling to skylights, so daylight falls on the paintings.', source: GALLERY },
  { year: '1981–1989', title: 'The Grand Louvre', text: 'President Mitterrand commissions the Grand Louvre in 1981 and I. M. Pei is appointed in 1983. His glass pyramid, 21 metres high, opens in 1989 above a hall that links the three wings.', source: PYRAMID },
  { year: '2012', title: 'Islamic art', text: 'New galleries for the Department of Islamic Art open.', source: BRIEF },
];

export const PALACE_SOURCES: Source[] = [PLAN, PRESS, BRIEF, RENAISSANCE, GALLERY, PYRAMID];
