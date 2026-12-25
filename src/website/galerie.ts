// The Grande Galerie's paintings in this reconstruction: works the Louvre's collection records place in
// rooms 710, 712 and 716 (the Grande Galerie), checked on collections.louvre.fr in December 2026.
// Works lent to Louvre-Lens or not on display were left out. Sizes are each work's own, in metres.
// The order along the walls is this reconstruction's, not the museum's hang.
export interface GalleryWork { ark: string; title: string; artist: string; date: string; room: string; w: number; h: number }
export const GALERIE_WORKS: GalleryWork[] = [
  { ark: '010064514', title: "The Annunciation", artist: "Andrea Solario", date: '1506', room: '710', w: 0.79, h: 0.76 },
  { ark: '010065020', title: "The Virgin and Child between Saint Peter and Saint Sebastian", artist: "Giovanni Bellini", date: '1475–1500', room: '710', w: 0.587, h: 0.827 },
  { ark: '010065006', title: "Calvary", artist: "Giovanni Bellini", date: '1450–1475', room: '710', w: 0.63, h: 0.71 },
  { ark: '010059455', title: "The Virgin and Child with Saints and a Donor", artist: "Workshop of Giovanni Bellini", date: '1475–1500', room: '710', w: 1.24, h: 0.73 },
  { ark: '010067057', title: "Saint Augustine", artist: "Attributed to Giovanni Bellini", date: '1450–1475', room: '710', w: 0.4, h: 1.25 },
  { ark: '010064112', title: "Saint Anthony", artist: "Attributed to Giovanni Bellini", date: '1450–1475', room: '710', w: 0.4, h: 1.25 },
  { ark: '010064441', title: "The Carrying of the Cross", artist: "Biagio d’Antonio", date: '1475–1525', room: '710', w: 1.91, h: 1.905 },
  { ark: '010064433', title: "The Virgin and Child with Saint Benedict, Saint Quentin and Two Angels", artist: "Francesco Marmitta", date: '1500–1525', room: '710', w: 1.38, h: 2.2 },
  { ark: '010064437', title: "The Circumcision", artist: "Federico Barocci", date: '1590', room: '712', w: 2.51, h: 3.56 },
  { ark: '010063540', title: "Moses Saved from the Waters", artist: "Nicolò dell’Abate", date: '1550–1575', room: '712', w: 0.83, h: 0.825 },
  { ark: '010061283', title: "The Virgin and Child with Saints John the Baptist, Francis and Catherine", artist: "Pieter de Witte (Pietro Candido)", date: '1573–1576', room: '712', w: 1.08, h: 1.45 },
  { ark: '010064443', title: "The Virgin and Child Appearing to Saint Hyacinth", artist: "Ludovico Carracci", date: '1594', room: '712', w: 2.23, h: 3.75 },
  { ark: '010066832', title: "The Virgin Appearing to Saint Luke and Saint Catherine", artist: "Annibale Carracci", date: '1592', room: '712', w: 2.26, h: 4.01 },
  { ark: '010065021', title: "The Triumph of David", artist: "Bartolomeo Manfredi", date: 'c. 1615', room: '712', w: 0.97, h: 1.28 },
  { ark: '010061079', title: "Christ among the Doctors", artist: "Giovanni Serodine", date: '17th century', room: '712', w: 2.24, h: 1.45 },
  { ark: '010062295', title: "The Toilet of Venus", artist: "Francesco Albani", date: '1621–1633', room: '716', w: 2.52, h: 2.02 },
  { ark: '010062424', title: "Adonis Led to Venus by Cupids", artist: "Francesco Albani", date: '1621–1633', room: '716', w: 2.52, h: 2.03 },
  { ark: '010066326', title: "The Cupids Disarmed by Diana’s Nymphs", artist: "Francesco Albani", date: '1621–1633', room: '716', w: 2.51, h: 2.02 },
  { ark: '010062425', title: "The Rest of Venus and Vulcan", artist: "Francesco Albani", date: '1621–1633', room: '716', w: 2.52, h: 2.02 },
  { ark: '010064440', title: "Christ Adored by Angels, with Saint Sebastian and Saint Bernardino", artist: "Carlo Bononi", date: '1600–1625', room: '716', w: 1.78, h: 2.48 },
  { ark: '010062375', title: "The Virgin with Cherries", artist: "Annibale Carracci", date: '1575–1600', room: '716', w: 0.98, h: 1.2 },
  { ark: '010064435', title: "The Birth of the Virgin", artist: "Annibale Carracci", date: '1575–1600', room: '716', w: 1.55, h: 2.74 },
  { ark: '010062394', title: "The Flood", artist: "Antonio Carracci", date: '1600–1625', room: '716', w: 2.47, h: 1.66 },
];
export const recordUrl = (ark: string) => `https://collections.louvre.fr/en/ark:/53355/cl${ark}`;
