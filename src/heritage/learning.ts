import { MASTERPIECES } from './masterpieces';

// Beyond the Frame — verified learning content: artist notes, a timeline, a quiz
// and a museum guide that answers only from these notes.

export interface Source { label: string; url: string }
const LOUVRE_ROOM: Source = { label: 'Louvre — From the Mona Lisa to the Wedding Feast at Cana', url: 'https://www.louvre.fr/en/explore/the-palace/from-the-mona-lisa-to-the-wedding-feast-at-cana' };
const LOUVRE_FOCUS: Source = { label: 'Louvre — Mona Lisa (focus.louvre.fr)', url: 'https://focus.louvre.fr/en/node/53' };
const BRITANNICA_VERONESE: Source = { label: 'Britannica — Paolo Veronese', url: 'https://www.britannica.com/biography/Paolo-Veronese' };
const MET_VERONESE: Source = { label: 'The Met — Paolo Veronese (1528–1588)', url: 'https://www.metmuseum.org/toah/hd/vero/hd_vero.htm' };
const SMITHSONIAN_THEFT: Source = { label: 'Smithsonian — The theft that made the Mona Lisa a masterpiece', url: 'https://www.smithsonianmag.com/history/the-theft-that-made-the-mona-lisa-a-masterpiece-16406234/' };

export const ARTISTS = [
  { id: 'leonardo', name: 'Leonardo da Vinci', life: 'Vinci, 1452 – Amboise, 1519', text: 'Painter, engineer and draughtsman of the Florentine Renaissance. King François I invited him to France, where he spent his last years and where the king bought the Mona Lisa from him in 1518.', sources: [LOUVRE_FOCUS, LOUVRE_ROOM] },
  { id: 'veronese', name: 'Paolo Veronese (Paolo Caliari)', life: 'Verona, 1528 – Venice, 1588', text: 'The son of a stonecutter in Verona, he took his name from his home town and moved to Venice in the early 1550s, where he painted vast, colourful feasts and ceilings full of classical architecture.', sources: [MET_VERONESE, BRITANNICA_VERONESE] },
];

export interface TimelineEvent { year: string; text: string; artwork?: 'mona-lisa' | 'cana'; sources: Source[] }

export const TIMELINE: TimelineEvent[] = [
  { year: 'c. 1503', text: 'Leonardo begins the portrait of Lisa Gherardini in Florence. He keeps working on it for years.', artwork: 'mona-lisa', sources: [LOUVRE_FOCUS] },
  { year: '1518', text: 'King François I buys the portrait from Leonardo.', artwork: 'mona-lisa', sources: [LOUVRE_ROOM] },
  { year: '1562–1563', text: 'Veronese paints The Wedding Feast at Cana for the refectory of San Giorgio Maggiore in Venice.', artwork: 'cana', sources: [LOUVRE_ROOM] },
  { year: '1798', text: 'Napoleon’s troops confiscate the Cana and ship it to Paris.', artwork: 'cana', sources: [LOUVRE_ROOM] },
  { year: '1815', text: 'Most confiscated works return to Italy. The Cana stays, exchanged for Le Brun’s Feast in the House of Simon — partly because a return journey was feared to damage it.', artwork: 'cana', sources: [LOUVRE_ROOM] },
  { year: '1855–1857', text: 'Hector Lefuel builds the Salle des États, later the Louvre’s largest room.', sources: [LOUVRE_ROOM] },
  { year: '1870', text: 'Paris is at war; the Cana is moved for safety. It will be moved again in 1939.', artwork: 'cana', sources: [LOUVRE_ROOM] },
  { year: '1911', text: '21 August: the Mona Lisa disappears from the Louvre.', artwork: 'mona-lisa', sources: [LOUVRE_ROOM] },
  { year: '1913–1914', text: 'Vincenzo Peruggia, a former Louvre glazier, tries to sell it in Florence and is caught. The painting is back in the Louvre in January 1914.', artwork: 'mona-lisa', sources: [LOUVRE_ROOM, SMITHSONIAN_THEFT] },
  { year: '1966', text: 'The Mona Lisa moves to the Salle des États.', artwork: 'mona-lisa', sources: [LOUVRE_ROOM] },
  { year: '2005', text: 'It is placed in a protective glass case in the middle of the room, with temperature and humidity control.', artwork: 'mona-lisa', sources: [LOUVRE_ROOM] },
  { year: '2019', text: 'The room’s walls are repainted a deep midnight blue to set off the Venetian paintings.', sources: [LOUVRE_ROOM] },
];

export interface QuizQuestion { id: string; prompt: string; options: string[]; answer: number; explain: string; source: Source }

export const QUIZ: QuizQuestion[] = [
  { id: 'q-support', prompt: 'What is the Mona Lisa painted on?', options: ['Canvas', 'A poplar wood panel', 'Copper', 'Plaster'], answer: 1, explain: 'It is painted on poplar wood, which is why humidity control matters so much: the panel has warped and cracked.', source: LOUVRE_ROOM },
  { id: 'q-largest', prompt: 'Which is the largest painting in the Louvre?', options: ['The Coronation of Napoleon', 'Liberty Leading the People', 'The Wedding Feast at Cana', 'The Raft of the Medusa'], answer: 2, explain: 'Veronese’s Cana is over 6 metres high and almost 10 metres wide.', source: LOUVRE_ROOM },
  { id: 'q-case', prompt: 'Since when has the Mona Lisa been shown in its protective glass case in the middle of the Salle des États?', options: ['1911', '1966', '2005', '2019'], answer: 2, explain: 'It moved to the room in 1966 and into the central glass case in 2005.', source: LOUVRE_ROOM },
  { id: 'q-1815', prompt: 'Why did the Cana stay in Paris in 1815, when most confiscated works went back to Italy?', options: ['It was too fragile to travel and was exchanged for another painting', 'Venice refused it', 'It had been sold', 'It was lost'], answer: 0, explain: 'A return journey was feared to damage it, so it was exchanged for Le Brun’s The Feast in the House of Simon.', source: LOUVRE_ROOM },
  { id: 'q-sfumato', prompt: 'What is sfumato?', options: ['A varnish recipe', 'Soft, smoky transitions without hard outlines', 'A type of frame', 'Gold leaf'], answer: 1, explain: 'Leonardo layered thin glazes so that contours melt softly, especially around the eyes and mouth.', source: LOUVRE_ROOM },
  { id: 'q-humidity', prompt: 'A humidity alarm sounds beside a huge canvas in a crowded room. What is the most proportionate first response?', options: ['Wrap the painting in plastic', 'Close the museum', 'Meter visitor entry and rebalance the climate control', 'Ignore it'], answer: 2, explain: 'Canvas reacts to fast humidity swings. Reducing crowd load and stabilising the climate protects it without shutting visitors out. (A game scenario, not a real museum procedure.)', source: { label: 'Louvre Guardian — educational scenario', url: '#/learn' } },
];

// ── Museum guide ─────────────────────────────────────────────────────────────
// Answers are retrieved from the verified notes above. An optional remote model
// can be connected through VITE_GUIDE_ENDPOINT (a server you control that holds
// any API key); it receives only the retrieved passages and must answer from them.

export interface Passage { id: string; title: string; text: string; source: Source }

export function corpus(): Passage[] {
  const list: Passage[] = [];
  for (const m of Object.values(MASTERPIECES)) {
    const src = m.sources[0];
    list.push({ id: `${m.id}-summary`, title: m.title, text: `${m.title} by ${m.artist}, ${m.date}. ${m.medium}, ${m.size}. ${m.summary}`, source: src });
    list.push({ id: `${m.id}-size`, title: `${m.title}: size`, text: m.id === 'cana' ? `The Wedding Feast at Cana is ${m.size} — over 6 metres high and almost 10 metres wide, the largest painting in the Louvre.` : `The Mona Lisa is ${m.size}, painted on a single poplar panel.`, source: src });
    m.protection.forEach((p, i) => list.push({ id: `${m.id}-protect-${i}`, title: `${m.title}: protection`, text: p, source: src }));
    m.hotspots.forEach(h => list.push({ id: h.id, title: `${m.title}: ${h.title}`, text: h.text, source: src }));
  }
  ARTISTS.forEach(a => list.push({ id: a.id, title: a.name, text: `${a.name} (${a.life}). ${a.text}`, source: a.sources[0] }));
  TIMELINE.forEach((t, i) => list.push({ id: `t-${i}`, title: t.year, text: `${t.year}: ${t.text}`, source: t.sources[0] }));
  return list;
}

const STOP = new Set('a an the of and or to in on at is it was were be by for with what who when where why how which did does do this that from as are its his her their about tell me please painting'.split(' '));
const ALIASES: Record<string, string[]> = { mona: ['mona', 'lisa', 'gioconda', 'joconde'], cana: ['cana', 'wedding', 'feast', 'veronese'], stolen: ['stolen', 'theft', 'stole', 'peruggia', 'disappeared'], humidity: ['humidity', 'damp', 'moisture', 'climate'], size: ['big', 'size', 'large', 'largest', 'dimensions', 'tall', 'wide', 'metres', 'huge'] };

export const tokens = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 1 && !STOP.has(w));

function expand(words: string[]) {
  const out = new Set(words);
  for (const w of words) for (const group of Object.values(ALIASES)) if (group.includes(w)) group.forEach(g => out.add(g));
  return [...out];
}

export function retrieve(question: string, k = 3): Passage[] {
  const raw = tokens(question);
  // Visitor logistics are outside the curated artwork corpus. A museum-name match is not evidence.
  if (/\b(ticket|tickets|admission|price|cost|opening hours|closing time|restaurant|parking|booking|reservation|weather)\b/i.test(question)) return [];
  const subjects = new Set(['louvre','museum','room','painting','paintings','art','mona','lisa','cana','wedding','feast']);
  // Generic commerce verbs alone are not evidence of the requested item.
  const generic = new Set(['sell', 'sells', 'buy', 'buys', 'purchase', 'offer', 'offers', 'provide', 'provides', 'painted', 'paint', 'painter', 'artist', 'created', 'create', 'made']);
  const meaningful = raw.filter(w => !subjects.has(w) && !generic.has(w));
  if (raw.some(w => generic.has(w)) && !meaningful.length) return [];
  // Named works outside the small exhibition must not be answered with a known painting.
  if (/\b(night watch|starry night|guernica|the scream|girl with a pearl earring)\b/i.test(question)) return [];
  const q = expand(raw);
  if (!q.length) return [];
  return corpus()
    .map(p => { const words = tokens(`${p.title} ${p.text}`); const hits = q.filter(w => words.some(x => x === w || (w.length > 4 && x.startsWith(w.slice(0, 5))))).length; return { p, score: hits / Math.sqrt(words.length + 4) }; })
    .filter(r => r.score > 0 && (meaningful.length === 0 || expand(meaningful).some(w => tokens(`${r.p.title} ${r.p.text}`).some(x => x === w || (w.length > 4 && x.startsWith(w.slice(0, 5)))))))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(r => r.p);
}

export interface GuideAnswer { text: string; passages: Passage[]; mode: 'notes' | 'model' | 'none' }

export async function askGuide(question: string): Promise<GuideAnswer> {
  const passages = retrieve(question);
  if (!passages.length) return { text: 'I can only answer from this exhibition’s verified notes, and they don’t cover that. Try asking about the Mona Lisa, the Cana, the artists, the 1911 theft or how the paintings are protected.', passages: [], mode: 'none' };
  const endpoint = import.meta.env.VITE_GUIDE_ENDPOINT as string | undefined;
  if (endpoint) {
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal, body: JSON.stringify({ question: question.slice(0, 400), passages: passages.map(p => ({ title: p.title, text: p.text })) }) });
      clearTimeout(timer);
      if (res.ok) { const data = await res.json(); if (typeof data.answer === 'string' && data.answer.trim()) return { text: data.answer.trim().slice(0, 1200), passages, mode: 'model' }; }
    } catch { /* fall back to the verified notes */ }
  }
  return { text: passages[0].text, passages, mode: 'notes' };
}

export const SUGGESTED = ['Why is the Mona Lisa behind glass?', 'How big is the Wedding Feast at Cana?', 'Who stole the Mona Lisa?', 'Why does humidity matter for canvas?', 'Who was Veronese?'];
