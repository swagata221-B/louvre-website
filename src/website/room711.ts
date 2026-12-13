// Room 711 works recorded in Wikidata with Louvre ARK IDs (same records the game uses, copied here so the website stays independent of the game code).
export interface Room711Work { ark: string; title: string; artist: string; year: string; w: number; h: number }
export const ROOM_711_WORKS: Room711Work[] = [
  {ark: "010065927", title: "Portrait of a Venetian Woman, called La Belle Nani", artist: "Paolo Veronese", year: "1560", w: 1.03, h: 1.19},
  {ark: "010062253", title: "Self-Portrait", artist: "Jacopo Tintoretto", year: "1587", w: 0.52, h: 0.625},
  {ark: "010064392", title: "The Coronation of the Virgin", artist: "Jacopo Tintoretto", year: "1579", w: 3.62, h: 1.43},
  {ark: "010062254", title: "Susannah Bathing", artist: "Jacopo Tintoretto", year: "1550", w: 2.38, h: 1.67},
  {ark: "010062252", title: "Portrait of Old Man Holding a Handkerchief", artist: "Jacopo Tintoretto", year: "1550", w: 0.89, h: 1.14},
  {ark: "010066365", title: "The Holy Family with Sts. Francis, Anthony, Magdalene, John the Baptist and Elizabeth", artist: "Bonifazio Veronese", year: "1533", w: 2.02, h: 1.55},
];
