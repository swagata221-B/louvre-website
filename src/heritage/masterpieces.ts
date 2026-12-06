// Living Masterpieces: a small, verified artwork database.
//
// Every historical statement here is backed by a source listed in `sources`.
// Hotspot positions are percentages of the reproduction image (x from the left,
// y from the top). Conservation notes describe general museum practice; the
// interactive model in conservation.ts is an educational simplification.

export type HotspotKind = 'technique' | 'history' | 'composition' | 'conservation';

export interface Hotspot {
  id: string;
  x: number;
  y: number;
  kind: HotspotKind;
  title: string;
  text: string;
}

export interface Masterpiece {
  id: 'mona-lisa' | 'cana';
  title: string;
  artist: string;
  date: string;
  medium: string;
  size: string;
  room: string;
  image: string;
  /** Material that drives the educational conservation model. */
  support: 'panel' | 'canvas';
  summary: string;
  protection: string[];
  hotspots: Hotspot[];
  sources: Array<{ label: string; url: string }>;
  imageCredit: string;
}

const LOUVRE_ROOM_PAGE = { label: 'Louvre — From the Mona Lisa to the Wedding Feast at Cana', url: 'https://www.louvre.fr/en/explore/the-palace/from-the-mona-lisa-to-the-wedding-feast-at-cana' };

export const MASTERPIECES: Record<Masterpiece['id'], Masterpiece> = {
  'mona-lisa': {
    id: 'mona-lisa',
    title: 'Mona Lisa',
    artist: 'Leonardo da Vinci (1452–1519)',
    date: 'c. 1503–1519',
    medium: 'Oil on poplar wood panel',
    size: '77 × 53 cm',
    room: '711',
    image: '/artwork/mona-lisa.jpg',
    support: 'panel',
    summary: 'Portrait of Lisa Gherardini, wife of Francesco del Giocondo — La Gioconda in Italian, La Joconde in French. King François I bought it from Leonardo in 1518.',
    protection: [
      'Shown since 2005 in a protective glass case in the middle of the Salle des États.',
      'The case controls temperature and humidity to protect the wooden panel.',
      'A barrier keeps the crowd at a distance from the case.',
    ],
    hotspots: [
      { id: 'mona-sfumato', x: 47, y: 27, kind: 'technique', title: 'Sfumato', text: 'Leonardo built the face from thin glazes with no hard outlines. The “smoky” transitions around the eyes and mouth are called sfumato.' },
      { id: 'mona-landscape', x: 83, y: 33, kind: 'composition', title: 'A dreamlike landscape', text: 'Winding paths, water and rocks recede into a blue haze behind the sitter, giving the small portrait great depth.' },
      { id: 'mona-hands', x: 52, y: 79, kind: 'composition', title: 'Folded hands', text: 'The relaxed, crossed hands close the pyramid-shaped composition and add to the sitter’s calm presence.' },
      { id: 'mona-panel', x: 50, y: 5, kind: 'conservation', title: 'A panel, not a canvas', text: 'The picture is painted on poplar wood. Over five centuries the panel has warped and developed a crack. Wood swells and shrinks as humidity changes, so a stable climate matters more than anything else.' },
      { id: 'mona-theft', x: 18, y: 62, kind: 'history', title: 'Stolen in 1911', text: 'The painting vanished on 21 August 1911. More than two years later Vincenzo Peruggia, a former Louvre glazier, tried to sell it to a dealer in Italy, who alerted the authorities.' },
    ],
    sources: [
      LOUVRE_ROOM_PAGE,
      { label: 'Louvre — Mona Lisa (focus.louvre.fr)', url: 'https://focus.louvre.fr/en/node/53' },
      { label: 'Wikimedia Commons — reproduction', url: 'https://commons.wikimedia.org/wiki/File:Leonardo_da_Vinci_-_Mona_Lisa.jpg' },
    ],
    imageCredit: 'Public-domain reproduction, Wikimedia Commons.',
  },
  cana: {
    id: 'cana',
    title: 'The Wedding Feast at Cana',
    artist: 'Paolo Caliari, called Veronese (1528–1588)',
    date: '1562–1563',
    medium: 'Oil on canvas',
    size: '6.77 × 9.94 m',
    room: '711',
    image: '/artwork/wedding-at-cana.jpg',
    support: 'canvas',
    summary: 'The largest painting in the Louvre: a banquet of about 130 figures, painted for the refectory of the monastery of San Giorgio Maggiore in Venice. It faces the Mona Lisa across the Salle des États.',
    protection: [
      'Too large to evacuate quickly — it is protected where it hangs.',
      'In 1815 it stayed in Paris partly because a return journey was feared to damage it.',
      'It was moved for safety only twice more, in 1870 and 1939, when Paris was at war.',
    ],
    hotspots: [
      { id: 'cana-christ', x: 50, y: 43, kind: 'composition', title: 'Christ at the centre', text: 'Christ sits at the exact centre of the table, framed by the architecture. The miracle — water turned into wine — happens quietly amid the noise of the feast.' },
      { id: 'cana-musicians', x: 50, y: 74, kind: 'composition', title: 'Music in the foreground', text: 'A group of musicians plays in the open space in front of the table, directly below Christ.' },
      { id: 'cana-balustrade', x: 52, y: 17, kind: 'composition', title: 'A stage of columns', text: 'Onlookers lean over a balustrade beneath a classical colonnade. Veronese turns the biblical story into a Venetian celebration.' },
      { id: 'cana-napoleon', x: 12, y: 30, kind: 'history', title: 'Taken to Paris', text: 'Napoleon’s troops confiscated the painting in 1798 and shipped it to Paris. When most works went back to Italy in 1815, it was kept in exchange for Charles Le Brun’s The Feast in the House of Simon.' },
      { id: 'cana-canvas', x: 90, y: 88, kind: 'conservation', title: 'A huge canvas under tension', text: 'Canvas is woven fabric stretched on a frame. It slackens and tightens as the air gets damper or drier, which can stress the paint layers. On a painting this size, a fast swing in humidity matters. Trapping moisture against the painted surface is not a substitute for stabilising the surrounding climate.' },
    ],
    sources: [
      LOUVRE_ROOM_PAGE,
      { label: 'Wikimedia Commons — reproduction', url: 'https://commons.wikimedia.org/wiki/File:Paolo_Veronese_008.jpg' },
    ],
    imageCredit: 'Public-domain reproduction, Wikimedia Commons.',
  },
};

export const MASTERPIECE_IDS = Object.keys(MASTERPIECES) as Array<Masterpiece['id']>;
export const isMasterpiece = (id: string): id is Masterpiece['id'] => id in MASTERPIECES;
export const ALL_HOTSPOTS = MASTERPIECE_IDS.flatMap(id => MASTERPIECES[id].hotspots.map(h => ({ ...h, artwork: id })));
