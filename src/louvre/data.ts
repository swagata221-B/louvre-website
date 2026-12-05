// Whole-museum data for the Grand Louvre mode.
// Room number ranges per wing and level follow the Louvre's public visitor plan
// (Richelieu 100–106 / 200–236 / 500–564 / 800–864, Sully 130–137 / 300–348 /
// 600–663 / 900–952, Denon 160–187 / 400–433 / 700–734). The geometry is a
// schematic reconstruction: wings, enfilades and courts are recognisable, exact
// wall positions are not surveyed.

export type Wing = 'Richelieu' | 'Sully' | 'Denon' | 'Napoléon';
export type Level = -2 | -1 | 0 | 1 | 2;
export const LEVELS: readonly Level[] = [-2, -1, 0, 1, 2];

export const LEVEL_NAMES: Record<Level, string> = {
  [-2]: 'Level -2 · Hall Napoléon',
  [-1]: 'Level -1 · Lower ground',
  0: 'Level 0 · Ground floor',
  1: 'Level 1 · First floor',
  2: 'Level 2 · Second floor',
};

export type ThemeKey =
  | 'hall' | 'passage' | 'auditorium' | 'temporary' | 'courtyard'
  | 'frenchSculpture' | 'court' | 'medieval' | 'europeSculpture' | 'greekArchaic' | 'islamic'
  | 'mesopotamia' | 'khorsabad' | 'iran' | 'egyptian' | 'sphinxCrypt' | 'greekClassical' | 'caryatids'
  | 'roman' | 'africaOceania' | 'italianSculpture'
  | 'paintingsGrand' | 'grandeGalerie' | 'statesRoom' | 'apollo' | 'salonCarre' | 'victoryStair'
  | 'spanish' | 'british' | 'italianPaintings'
  | 'medievalTreasury' | 'renaissanceArts' | 'napoleonIII' | 'decorative1800'
  | 'royalFurniture' | 'egyptianChrono' | 'greekVases'
  | 'northernPaintings' | 'medici' | 'frenchEarly' | 'frenchPaintings';

export interface Collection {
  label: string;
  department: string;
  period: string;
  theme: ThemeKey;
  blurb: string;
}

export const COLLECTIONS = {
  courtyard: { label: 'Cour Napoléon', department: 'Palace grounds', period: 'Palace 16th–19th c. · Pyramid 1989', theme: 'courtyard', blurb: 'The great courtyard of the palace. I. M. Pei’s glass pyramid rises from the paving, framed by the Richelieu, Sully and Denon wings.' },
  hall: { label: 'Hall Napoléon', department: 'Reception', period: 'I. M. Pei, 1989', theme: 'hall', blurb: 'The reception hall beneath the glass pyramid. Escalators lead up to the Richelieu, Sully and Denon wings.' },
  passage: { label: 'Wing passage', department: 'Reception', period: '1989–1993', theme: 'passage', blurb: 'A stone passage that links the Hall Napoléon to one of the three wings.' },
  auditorium: { label: 'Michel Laclotte Auditorium', department: 'Reception', period: 'Contemporary', theme: 'auditorium', blurb: 'Lectures, concerts and film screenings beneath the Napoléon courtyard.' },
  temporary: { label: 'Temporary exhibitions', department: 'Exhibitions', period: 'Changing', theme: 'temporary', blurb: 'Halls used for the museum’s changing exhibitions.' },
  frenchSculpture: { label: 'Sculptures · France', department: 'Sculptures', period: '500–1850', theme: 'frenchSculpture', blurb: 'French sculpture from medieval tomb figures to the Romantic era.' },
  frenchSculptureCourt: { label: 'Sculptures · France (covered court)', department: 'Sculptures', period: '1650–1850', theme: 'court', blurb: 'A glass-roofed courtyard filled with monumental garden sculpture made for royal parks.' },
  medieval: { label: 'Medieval Louvre', department: 'History of the Louvre', period: 'c. 1190–1380', theme: 'medieval', blurb: 'The foundations of Philip Augustus’s fortress: the moat, the curtain wall and the base of the great keep.' },
  europeSculpture: { label: 'Sculptures · Europe', department: 'Sculptures', period: '1200–1600', theme: 'europeSculpture', blurb: 'Italian, German and Netherlandish sculpture of the Middle Ages and Renaissance.' },
  greekArchaic: { label: 'Greek Antiquities', department: 'Greek, Etruscan and Roman Antiquities', period: '6500–500 BC', theme: 'greekArchaic', blurb: 'Cycladic, Minoan and Archaic Greek art, from marble idols to early kouroi.' },
  islamic: { label: 'Islamic Art', department: 'Islamic Art', period: '700–1800', theme: 'islamic', blurb: 'Art from Spain to India beneath the undulating golden canopy of the Cour Visconti.' },
  mesopotamia: { label: 'Near Eastern Antiquities · Mesopotamia', department: 'Near Eastern Antiquities', period: '5000 BC–AD 700', theme: 'mesopotamia', blurb: 'Sumerian, Akkadian and Babylonian art, including law codes and votive statues.' },
  khorsabad: { label: 'Near Eastern Antiquities · Assyria', department: 'Near Eastern Antiquities', period: '8th century BC', theme: 'khorsabad', blurb: 'Reliefs and guardian figures from the palace of Sargon II at Khorsabad.' },
  iran: { label: 'Near Eastern Antiquities · Iran, Levant, Arabia', department: 'Near Eastern Antiquities', period: '7500 BC–AD 700', theme: 'iran', blurb: 'From Susa to Petra: glazed brick friezes, seals and royal sculpture.' },
  egyptian: { label: 'Egyptian Antiquities · Themed display', department: 'Egyptian Antiquities', period: '4000–30 BC', theme: 'egyptian', blurb: 'Daily life, writing, temples and funerary beliefs along the Nile.' },
  sphinxCrypt: { label: 'Crypt of the Sphinx', department: 'Egyptian Antiquities', period: 'Old Kingdom onwards', theme: 'sphinxCrypt', blurb: 'A vaulted crypt guarded by the colossal granite sphinx of Tanis.' },
  greekClassical: { label: 'Greek Antiquities', department: 'Greek, Etruscan and Roman Antiquities', period: '500–30 BC', theme: 'greekClassical', blurb: 'Classical and Hellenistic Greek marble sculpture.' },
  caryatids: { label: 'Salle des Caryatides', department: 'Greek, Etruscan and Roman Antiquities', period: 'Room 1550 · statues Roman copies', theme: 'caryatids', blurb: 'The oldest room in the palace, with the musicians’ gallery carried by Jean Goujon’s four caryatids.' },
  roman: { label: 'Roman Antiquities', department: 'Greek, Etruscan and Roman Antiquities', period: '100 BC–AD 500', theme: 'roman', blurb: 'Imperial portraits, sarcophagi and floor mosaics from the Roman world.' },
  africaOceania: { label: 'Arts of Africa, Asia, Oceania and the Americas', department: 'Pavillon des Sessions', period: '700 BC–AD 1900', theme: 'africaOceania', blurb: 'A selection from the Musée du quai Branly shown in the Pavillon des Sessions.' },
  italianSculpture: { label: 'Sculptures · Europe', department: 'Sculptures', period: '1500–1850', theme: 'italianSculpture', blurb: 'Italian and Northern European sculpture from Michelangelo to Canova.' },
  paintingsGrand: { label: 'Paintings · France (large-scale)', department: 'Paintings', period: '1780–1850', theme: 'paintingsGrand', blurb: 'Red-walled galleries for the huge canvases of Neoclassicism and Romanticism.' },
  grandeGalerie: { label: 'Paintings · Italy', department: 'Paintings', period: '1250–1800', theme: 'grandeGalerie', blurb: 'The Grande Galerie, a skylit gallery almost half a kilometre long beside the Seine.' },
  statesRoom: { label: 'Paintings · Italy (Venice)', department: 'Paintings', period: '1500–1600', theme: 'statesRoom', blurb: 'Venetian painting around the most famous portrait in the world.' },
  apollo: { label: 'Decorative Arts · The Galerie d’Apollon', department: 'Decorative Arts', period: '1661 onward', theme: 'apollo', blurb: 'A gilded gallery for the Sun King, completed by Delacroix, holding the French Crown Jewels.' },
  salonCarre: { label: 'Paintings · Italy', department: 'Paintings', period: '1250–1500', theme: 'salonCarre', blurb: 'The Salon Carré, home of the first Salon exhibitions, now hung with early Italian gold-ground panels.' },
  victoryStair: { label: 'Greek Antiquities · Daru Staircase', department: 'Greek, Etruscan and Roman Antiquities', period: 'c. 190 BC', theme: 'victoryStair', blurb: 'The monumental staircase crowned by the Winged Victory of Samothrace.' },
  spanish: { label: 'Paintings · Spain', department: 'Paintings', period: '1400–1850', theme: 'spanish', blurb: 'Spanish painting from El Greco and Zurbarán to Goya.' },
  british: { label: 'Paintings · Great Britain and the United States', department: 'Paintings', period: '1550–1850', theme: 'british', blurb: 'Portraits and landscapes by Gainsborough, Reynolds, Lawrence and Constable.' },
  italianPaintings: { label: 'Paintings · Italy', department: 'Paintings', period: '1600–1800', theme: 'italianPaintings', blurb: 'Baroque and eighteenth-century Italian painting.' },
  medievalTreasury: { label: 'Decorative Arts · Medieval treasuries', department: 'Decorative Arts', period: '500–1500', theme: 'medievalTreasury', blurb: 'Ivories, enamels and goldsmiths’ work from royal and abbey treasuries.' },
  renaissanceArts: { label: 'Decorative Arts · Europe', department: 'Decorative Arts', period: '1500–1650', theme: 'renaissanceArts', blurb: 'Tapestries, maiolica, bronzes and enamel from Renaissance courts.' },
  napoleonIII: { label: 'Napoléon III Apartments', department: 'Decorative Arts', period: '1856–1861', theme: 'napoleonIII', blurb: 'The state apartments of the Second Empire: crimson, gilding and crystal chandeliers.' },
  decorative1800: { label: 'Decorative Arts · Europe', department: 'Decorative Arts', period: '1800–1850', theme: 'decorative1800', blurb: 'Furniture, porcelain and silver from the Empire to the July Monarchy.' },
  royalFurniture: { label: 'Decorative Arts · Europe', department: 'Decorative Arts', period: '1650–1800', theme: 'royalFurniture', blurb: 'Royal furniture, tapestries and porcelain from Louis XIV to Louis XVI.' },
  egyptianChrono: { label: 'Egyptian Antiquities · Chronological display', department: 'Egyptian Antiquities', period: '4000–30 BC', theme: 'egyptianChrono', blurb: 'Egyptian art period by period, from the Predynastic era to the Ptolemies.' },
  greekVases: { label: 'Greek, Etruscan and Italic Antiquities', department: 'Greek, Etruscan and Roman Antiquities', period: '1000 BC–AD 500', theme: 'greekVases', blurb: 'Painted vases, bronzes and terracottas, including the Galerie Campana.' },
  northernEarly: { label: 'Paintings · Northern Europe', department: 'Paintings', period: '1350–1650', theme: 'northernPaintings', blurb: 'Flemish, Dutch and German painting from van Eyck to Rubens.' },
  medici: { label: 'Paintings · The Galerie Médicis', department: 'Paintings', period: '1622–1625', theme: 'medici', blurb: 'Rubens’s cycle of twenty-four canvases on the life of Marie de’ Medici.' },
  frenchEarly: { label: 'Paintings · France', department: 'Paintings', period: '1350–1650', theme: 'frenchEarly', blurb: 'French painting from the Middle Ages to the School of Fontainebleau.' },
  northernLate: { label: 'Paintings · Northern Europe', department: 'Paintings', period: '1600–1850', theme: 'northernPaintings', blurb: 'Dutch Golden Age painting: Rembrandt, Vermeer and their contemporaries.' },
  frenchPaintings: { label: 'Paintings · France', department: 'Paintings', period: '1650–1850', theme: 'frenchPaintings', blurb: 'French painting from Poussin and Watteau to Ingres and Corot.' },
} satisfies Record<string, Collection>;
export type CollectionKey = keyof typeof COLLECTIONS;

export type ExhibitShape =
  | 'painting' | 'victory' | 'venus' | 'slave' | 'psyche' | 'statue' | 'horse' | 'sphinx' | 'lamassu'
  | 'seated' | 'scribe' | 'stele' | 'frieze' | 'coffin' | 'vase' | 'spouses' | 'jewels' | 'reliquary'
  | 'idol' | 'totem' | 'panel' | 'space' | 'christ';

export interface Highlight {
  id: string;
  title: string;
  artist: string;
  date: string;
  room: string;
  shape: ExhibitShape;
  image?: string;
  /** Painting size in metres (width, height) or sculpture scale. */
  size?: [number, number];
  /** Colours used for the procedural canvas when no photograph is bundled. */
  palette?: string[];
  style?: PaintingStyle;
  detail: string;
  /** Official collection record. */
  link?: string;
}

export type PaintingStyle = 'portrait' | 'landscape' | 'history' | 'gold' | 'interior' | 'stilllife' | 'seascape' | 'pastoral' | 'nude';

export const HIGHLIGHTS: Highlight[] = [
  { id: 'mona-lisa', title: 'Mona Lisa', artist: 'Leonardo da Vinci', date: 'c. 1503–1519', room: '711', shape: 'painting', image: '/artwork/mona-lisa.jpg', size: [0.77, 1.03], detail: 'Lisa Gherardini’s portrait, painted on a poplar panel. It hangs alone behind protective glass and draws the largest crowds in the museum.' },
  { id: 'cana', title: 'The Wedding Feast at Cana', artist: 'Paolo Veronese', date: '1562–1563', room: '711', shape: 'painting', image: '/artwork/wedding-at-cana.jpg', size: [9.9, 6.77], detail: 'The largest painting in the Louvre, made for the refectory of San Giorgio Maggiore in Venice. It faces the Mona Lisa across the room.' },
  { id: 'ferronniere', title: 'La Belle Ferronnière', artist: 'Leonardo da Vinci', date: 'c. 1490–1497', room: '710', shape: 'painting', image: '/artwork/la-belle-ferronniere.jpg', size: [0.54, 0.63], detail: 'A portrait from Leonardo’s years at the Milanese court. The sitter turns from a stone parapet toward the viewer.' },
  { id: 'saint-john', title: 'Saint John the Baptist', artist: 'Leonardo da Vinci', date: 'c. 1513–1516', room: '712', shape: 'painting', image: '/artwork/saint-john.jpg', size: [0.57, 0.69], detail: 'One of Leonardo’s last paintings: the saint emerges from darkness and points upward.' },
  { id: 'maesta', title: 'Virgin and Child Enthroned with Six Angels', artist: 'Cimabue', date: 'c. 1280', room: '708', shape: 'painting', image: '/artwork/cimabue-maesta.jpg', size: [2.8, 4.27], detail: 'A monumental gold-ground altarpiece displayed with its original painted frame.' },
  { id: 'stigmata', title: 'Saint Francis Receiving the Stigmata', artist: 'Giotto di Bondone', date: 'c. 1295–1300', room: '708', shape: 'painting', image: '/artwork/giotto-stigmata.jpg', size: [1.62, 3.13], detail: 'A gold-ground panel with three smaller scenes from the life of Saint Francis below.' },
  { id: 'victory', title: 'Winged Victory of Samothrace', artist: 'Unknown Hellenistic sculptor', date: 'c. 190 BC', room: '703', shape: 'victory', size: [1.6, 1.6], detail: 'Nike, goddess of victory, alights on the prow of a ship. Found on Samothrace in 1863, she crowns the Daru staircase.' },
  { id: 'jewels', title: 'The French Crown Jewels', artist: 'French royal collection', date: '17th–19th century', room: '705', shape: 'jewels', detail: 'Crowns and jewels of the French monarchy displayed in the Galerie d’Apollon, among them the Regent diamond.' },
  { id: 'liberty', title: 'Liberty Leading the People', artist: 'Eugène Delacroix', date: '1830', room: '700', shape: 'painting', image: '/artwork/liberty.jpg', size: [3.25, 2.6], style: 'history', palette: ['#3d3428', '#7c6a4b', '#c9b48a', '#1e3a6e', '#b21f1f', '#f0ead6'], detail: 'Painted after the July Revolution of 1830: Liberty raises the tricolour over the barricades of Paris.' },
  { id: 'medusa', title: 'The Raft of the Medusa', artist: 'Théodore Géricault', date: '1818–1819', room: '700', shape: 'painting', image: '/artwork/medusa.jpg', size: [7.16, 4.91], style: 'seascape', palette: ['#1f1a14', '#4b3b28', '#8d7148', '#c9a865', '#2c3a3a', '#e6d3a1'], detail: 'Survivors of a shipwreck signal a distant ship. Géricault interviewed survivors and studied the scene for months.' },
  { id: 'coronation', title: 'The Coronation of Napoleon', artist: 'Jacques-Louis David', date: '1805–1807', room: '702', shape: 'painting', image: '/artwork/coronation.jpg', size: [9.79, 6.21], style: 'history', palette: ['#2b1d16', '#6e2a20', '#c9a14a', '#e8dcc2', '#3a2f55', '#8a1d22'], detail: 'Napoleon crowns Joséphine in Notre-Dame on 2 December 1804, before the pope and the imperial court.' },
  { id: 'clubfoot', title: 'The Clubfoot', artist: 'Jusepe de Ribera', date: '1642', room: '718', shape: 'painting', image: '/artwork/clubfoot.jpg', size: [0.92, 1.64], style: 'portrait', palette: ['#5d7fa6', '#a6b9c9', '#4a3a2a', '#b98d63', '#2e2a24', '#e3d8c4'], detail: 'A young beggar from Naples smiles at the viewer, holding his crutch like a musket.' },
  { id: 'conversation', title: 'Conversation in a Park', artist: 'Thomas Gainsborough', date: 'c. 1746–1747', room: '713', shape: 'painting', image: '/artwork/conversation.jpg', size: [0.69, 0.73], style: 'pastoral', palette: ['#2f3b22', '#6b7a45', '#b5b88a', '#8fa6b8', '#d9c9a7', '#5a3f2b'], detail: 'An early work by Gainsborough, probably showing the artist and his wife in a park.' },
  { id: 'dying-slave', title: 'Dying Slave', artist: 'Michelangelo', date: '1513–1515', room: '403', shape: 'slave', size: [1, 1], detail: 'Carved for the tomb of Pope Julius II, the figure seems to sink into sleep. The block at its back was left rough.' },
  { id: 'psyche', title: 'Psyche Revived by Cupid’s Kiss', artist: 'Antonio Canova', date: '1787–1793', room: '403', shape: 'psyche', size: [1, 1], detail: 'Cupid revives Psyche from a deathlike sleep. Their arms frame an open circle at the centre of the group.' },
  { id: 'marcellus', title: 'Statue of Marcellus', artist: 'Cleomenes', date: '20 BC', room: '410', shape: 'statue', size: [1.05, 1.05], detail: 'A Roman funerary portrait in the pose of the god Hermes, signed by the Athenian sculptor Cleomenes.' },
  { id: 'malo', title: 'Sculpture from Malo Island', artist: 'Vanuatu', date: 'Before 1900', room: '427', shape: 'totem', size: [1.2, 1.2], detail: 'A large carved figure from Malo Island in Vanuatu, shown among the masterpieces of the Pavillon des Sessions.' },
  { id: 'cycladic', title: 'Head of a Cycladic figure', artist: 'Keros, Cyclades', date: 'c. 2700–2300 BC', room: '170', shape: 'idol', size: [1, 1], detail: 'A marble head with only a long nose carved in relief. Traces show that features were once painted.' },
  { id: 'magdalene', title: 'Saint Mary Magdalene', artist: 'Gregor Erhart', date: 'c. 1515–1520', room: '169', shape: 'statue', size: [0.95, 0.95], detail: 'A limewood figure from Augsburg, shown clothed only in her long hair. Originally it was painted.' },
  { id: 'poetry', title: 'Panel depicting a poetry contest', artist: 'Safavid Iran', date: '17th century', room: '186', shape: 'panel', palette: ['#1c4d6b', '#e3d6a8', '#2f7a5c', '#c4573a', '#f2eee0', '#7a5a2a'], detail: 'A tile panel showing figures gathered in a garden for a poetry contest.' },
  { id: 'marly', title: 'The Marly Horses', artist: 'Guillaume Coustou', date: '1739–1745', room: '102', shape: 'horse', size: [1.6, 1.6], detail: 'Two rearing horses held by grooms, carved for the royal park at Marly and later placed at the Place de la Concorde.' },
  { id: 'christ', title: 'Christ Detached from the Cross', artist: 'Burgundy', date: 'Second quarter of the 12th century', room: '201', shape: 'christ', size: [1, 1], detail: 'Known as the Courajod Christ, this carved and painted wooden figure came from a Romanesque Descent from the Cross.' },
  { id: 'hammurabi', title: 'Law Code of Hammurabi', artist: 'Babylon', date: 'c. 1792–1750 BC', room: '227', shape: 'stele', size: [1, 1], detail: 'A basalt stele carved with nearly 300 laws. At the top, the king stands before the sun god Shamash.' },
  { id: 'lamassu', title: 'Winged human-headed bulls', artist: 'Palace of Sargon II, Khorsabad', date: 'c. 713–706 BC', room: '229', shape: 'lamassu', size: [1.4, 1.4], detail: 'Guardian figures that flanked the gates of the Assyrian royal palace. Seen from the side they have five legs.' },
  { id: 'ebih-il', title: 'Statue of Ebih-Il', artist: 'Mari', date: 'c. 2400 BC', room: '234', shape: 'seated', size: [0.6, 0.6], detail: 'An alabaster statue of a superintendent, with eyes of shell and lapis lazuli.' },
  { id: 'archers', title: 'Frieze of Archers', artist: 'Palace of Darius I, Susa', date: 'c. 510 BC', room: '308', shape: 'frieze', size: [8, 2], detail: 'Glazed brick panels of the royal guard in procession, from the palace of Darius the Great.' },
  { id: 'tamutnefret', title: 'Coffin of Tamutnefret', artist: 'Thebes', date: 'c. 1295–1186 BC', room: '321', shape: 'coffin', size: [1, 1], detail: 'A gilded anthropoid coffin made for a lady named Tamutnefret.' },
  { id: 'sphinx', title: 'Great Sphinx of Tanis', artist: 'Ancient Egypt', date: 'Old Kingdom (inscribed later)', room: '338', shape: 'sphinx', size: [1.6, 1.6], detail: 'A colossal granite sphinx, re-inscribed by several pharaohs, guarding the crypt at the entrance to the Egyptian galleries.' },
  { id: 'venus', title: 'Venus de Milo', artist: 'Unknown Hellenistic sculptor', date: 'c. 150–125 BC', room: '345', shape: 'venus', size: [1.15, 1.15], detail: 'Found on Melos in 1820, the armless marble figure is usually identified as Aphrodite.' },
  { id: 'caryatids', title: 'The Caryatids', artist: 'Jean Goujon', date: '1550', room: '348', shape: 'space', detail: 'Four colossal women support the musicians’ tribune in the oldest room of the palace.' },
  { id: 'scribe', title: 'The Seated Scribe', artist: 'Saqqara', date: 'c. 2600–2350 BC', room: '635', shape: 'scribe', size: [0.55, 0.55], detail: 'A painted limestone scribe with inlaid eyes of rock crystal, unrolling papyrus across his lap.' },
  { id: 'euphronios', title: 'The Euphronios Krater', artist: 'Euphronios', date: 'c. 515–510 BC', room: '652', shape: 'vase', size: [0.7, 0.7], detail: 'A red-figure mixing bowl showing Herakles wrestling the giant Antaios.' },
  { id: 'spouses', title: 'Sarcophagus of the Spouses', artist: 'Cerveteri', date: 'c. 520–510 BC', room: '663', shape: 'spouses', size: [1, 1], detail: 'An Etruscan couple reclines together at a banquet on this painted terracotta sarcophagus.' },
  { id: 'jeanne', title: 'Virgin and Child of Jeanne d’Évreux', artist: 'Paris goldsmiths', date: '1324–1339', room: '503', shape: 'reliquary', size: [0.6, 0.6], detail: 'A silver-gilt statuette given by Queen Jeanne d’Évreux to the abbey of Saint-Denis.' },
  { id: 'napoleon3', title: 'Napoléon III Apartments', artist: 'Hector Lefuel', date: '1856–1861', room: '544', shape: 'space', detail: 'Reception rooms of the Second Empire, with their original crimson silk, gilding and chandeliers.' },
  { id: 'medici-cycle', title: 'The Marie de’ Medici Cycle', artist: 'Peter Paul Rubens', date: '1622–1625', room: '801', shape: 'painting', image: '/artwork/medici-cycle.jpg', size: [7, 3.9], style: 'history', palette: ['#2a1e17', '#7b3b2a', '#cf9f5b', '#4b6a8e', '#e7d2ac', '#a5372e'], detail: 'Twenty-four canvases celebrating the life of Marie de’ Medici, queen of France, painted for the Luxembourg Palace.' },
  { id: 'money-changer', title: 'The Money Changer and His Wife', artist: 'Quentin Metsys', date: '1514', room: '814', shape: 'painting', image: '/artwork/money-changer.jpg', size: [0.68, 0.71], style: 'interior', palette: ['#2b241c', '#6a2a24', '#3c5d41', '#c9a764', '#e7d9b8', '#1f2a3d'], detail: 'A banker weighs coins while his wife turns the pages of a book of hours. A convex mirror reflects the street outside.' },
  { id: 'francois', title: 'Portrait of François I', artist: 'Jean Clouet', date: 'c. 1530', room: '822', shape: 'painting', image: '/artwork/francois.jpg', size: [0.74, 0.96], style: 'portrait', palette: ['#1f3b22', '#3a5c33', '#c9a65a', '#efe2c3', '#2a1d18', '#8f2b23'], detail: 'The king poses before red damask in a doublet of white and gold.' },
  { id: 'lacemaker', title: 'The Lacemaker', artist: 'Johannes Vermeer', date: 'c. 1669–1670', room: '837', shape: 'painting', image: '/artwork/lacemaker.jpg', size: [0.24, 0.21], style: 'interior', palette: ['#3a3a2a', '#c9a640', '#4a5f8a', '#d9cfa8', '#b54a35', '#f1e6c9'], detail: 'One of Vermeer’s smallest paintings: a young woman bends over her lace pillow.' },
  { id: 'bather', title: 'The Valpinçon Bather', artist: 'Jean-Auguste-Dominique Ingres', date: '1808', room: '940', shape: 'painting', image: '/artwork/bather.jpg', size: [0.97, 1.46], style: 'nude', palette: ['#3d4a3a', '#8d8a72', '#e6d7bd', '#c9b48e', '#5b4b3b', '#f3ece0'], detail: 'A bather seen from behind, painted in Rome when Ingres was a young prize-winner.' },
  { id: 'moat', title: 'Moat of the medieval Louvre', artist: 'Philip Augustus', date: 'c. 1190–1202', room: '133', shape: 'space', detail: 'Walk the dry moat at the foot of the fortress walls, rediscovered during the Grand Louvre works in the 1980s.' },
  { id: 'grande-galerie', title: 'The Grande Galerie', artist: 'Palace architecture', date: '1595–1610', room: '710', shape: 'space', detail: 'Built to link the Louvre to the Tuileries Palace, the gallery now holds Italian painting under its long skylight.' },
  { id: 'pyramid', title: 'The Louvre Pyramid', artist: 'I. M. Pei', date: '1989', room: 'cour-napoleon', shape: 'space', image: '/images/louvre-hero.jpg', detail: 'The glass and steel pyramid lights the reception hall and has become the museum’s emblem.' },
];

export const HIGHLIGHT_BY_ID = Object.fromEntries(HIGHLIGHTS.map(item => [item.id, item])) as Record<string, Highlight>;

export const SPECIAL_ROOM_NAMES: Record<string, string> = {
  '102': 'Cour Marly', '105': 'Cour Puget', '133': 'The Medieval Moat', '137': 'Salle Saint-Louis',
  '186': 'Cour Visconti', '201': 'Romanesque Sculpture', '227': 'Babylon', '229': 'Cour Khorsabad', '308': 'Palace of Darius, Susa',
  '338': 'Crypt of the Sphinx', '345': 'Salle de la Vénus de Milo', '348': 'Salle des Caryatides',
  '403': 'Galerie Michel-Ange', '410': 'Roman Portraits', '427': 'Pavillon des Sessions', '503': 'Treasury of Saint-Denis',
  '544': 'Grand Salon, Napoléon III Apartments', '635': 'Old Kingdom', '652': 'Galerie Campana',
  '663': 'Etruscan Art', '700': 'Salle Mollien', '701': 'Salle Denon', '702': 'Salle Daru', '703': 'Daru Staircase',
  '704': 'Rotonde d’Apollon', '705': 'Galerie d’Apollon', '708': 'Salon Carré', '709': 'Salle des Sept-Mètres',
  '710': 'Grande Galerie', '711': 'Salle des États', '712': 'Grande Galerie', '713': 'British Portraits',
  '716': 'Grande Galerie', '718': 'Spanish Golden Age', '801': 'Galerie Médicis', '814': 'Antwerp Masters',
  '822': 'Court of François I', '837': 'Vermeer and Delft', '940': 'Ingres',
};

/** Per-room size weights along a wing (1 = ordinary room). */
export const ROOM_WEIGHTS: Record<string, number> = {
  '102': 1, '105': 1, '133': 2, '186': 2.4, '345': 1.6, '348': 2.6, '403': 2.6, '427': 1.8,
  '544': 2.6, '652': 2.4, '700': 2.5, '702': 2.5, '703': 1.5, '705': 2.5, '708': 1.5, '709': 1.5,
  '710': 5, '711': 3, '712': 5, '716': 5, '801': 3.2, '338': 1.4,
};

export const ROOM_HEIGHTS: Record<string, number> = {
  '102': 15, '105': 15, '229': 12, '700': 11, '702': 11, '703': 13, '705': 11, '710': 11, '711': 10,
  '712': 11, '716': 11, '708': 11, '348': 10, '403': 9, '801': 9, '544': 8.5, '186': 9,
};

export interface CollectionSegment { from: number; to: number; collection: CollectionKey }

/** Which collection each numbered room belongs to, by wing and level. */
export const COLLECTION_SEGMENTS: Array<{ wing: Wing; level: Level; segments: CollectionSegment[] }> = [
  { wing: 'Richelieu', level: -1, segments: [{ from: 100, to: 106, collection: 'frenchSculpture' }] },
  { wing: 'Sully', level: -1, segments: [{ from: 130, to: 137, collection: 'medieval' }] },
  { wing: 'Denon', level: -1, segments: [
    { from: 160, to: 169, collection: 'europeSculpture' },
    { from: 170, to: 182, collection: 'greekArchaic' },
    { from: 183, to: 187, collection: 'islamic' },
  ] },
  { wing: 'Richelieu', level: 0, segments: [
    { from: 200, to: 226, collection: 'frenchSculpture' },
    { from: 227, to: 228, collection: 'mesopotamia' },
    { from: 229, to: 229, collection: 'khorsabad' },
    { from: 230, to: 236, collection: 'mesopotamia' },
  ] },
  { wing: 'Sully', level: 0, segments: [
    { from: 300, to: 315, collection: 'iran' },
    { from: 316, to: 337, collection: 'egyptian' },
    { from: 338, to: 338, collection: 'sphinxCrypt' },
    { from: 339, to: 347, collection: 'greekClassical' },
    { from: 348, to: 348, collection: 'caryatids' },
  ] },
  { wing: 'Denon', level: 0, segments: [
    { from: 400, to: 406, collection: 'italianSculpture' },
    { from: 407, to: 420, collection: 'roman' },
    { from: 421, to: 426, collection: 'greekClassical' },
    { from: 427, to: 433, collection: 'africaOceania' },
  ] },
  { wing: 'Richelieu', level: 1, segments: [
    { from: 500, to: 508, collection: 'medievalTreasury' },
    { from: 509, to: 539, collection: 'renaissanceArts' },
    { from: 540, to: 550, collection: 'napoleonIII' },
    { from: 551, to: 564, collection: 'decorative1800' },
  ] },
  { wing: 'Sully', level: 1, segments: [
    { from: 600, to: 620, collection: 'royalFurniture' },
    { from: 621, to: 639, collection: 'egyptianChrono' },
    { from: 640, to: 663, collection: 'greekVases' },
  ] },
  { wing: 'Denon', level: 1, segments: [
    { from: 700, to: 702, collection: 'paintingsGrand' },
    { from: 703, to: 703, collection: 'victoryStair' },
    { from: 704, to: 705, collection: 'apollo' },
    { from: 706, to: 707, collection: 'italianPaintings' },
    { from: 708, to: 708, collection: 'salonCarre' },
    { from: 709, to: 710, collection: 'grandeGalerie' },
    { from: 711, to: 711, collection: 'statesRoom' },
    { from: 712, to: 712, collection: 'grandeGalerie' },
    { from: 713, to: 715, collection: 'british' },
    { from: 716, to: 716, collection: 'grandeGalerie' },
    { from: 717, to: 727, collection: 'spanish' },
    { from: 728, to: 734, collection: 'italianPaintings' },
  ] },
  { wing: 'Richelieu', level: 2, segments: [
    { from: 800, to: 800, collection: 'northernEarly' },
    { from: 801, to: 801, collection: 'medici' },
    { from: 802, to: 819, collection: 'northernEarly' },
    { from: 820, to: 835, collection: 'frenchEarly' },
    { from: 836, to: 864, collection: 'northernLate' },
  ] },
  { wing: 'Sully', level: 2, segments: [{ from: 900, to: 952, collection: 'frenchPaintings' }] },
];

export const GUIDED_TOUR: string[] = [
  'pyramid', 'moat', 'sphinx', 'venus', 'caryatids', 'victory', 'jewels', 'maesta', 'grande-galerie',
  'mona-lisa', 'cana', 'liberty', 'medusa', 'coronation', 'clubfoot', 'dying-slave', 'psyche', 'marcellus',
  'malo', 'cycladic', 'magdalene', 'poetry', 'marly', 'christ', 'hammurabi', 'lamassu', 'ebih-il', 'jeanne',
  'napoleon3', 'medici-cycle', 'money-changer', 'francois', 'lacemaker', 'bather', 'scribe', 'euphronios',
  'spouses', 'archers', 'tamutnefret',
];
