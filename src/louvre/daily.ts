import { ROOM_BY_ID, neighbours } from './layout';

/**
 * Daily Forgery Hunt — everyone gets the same case each (UTC) day.
 * A forger has swapped one of three real paintings, in three neighbouring galleries,
 * for a copy with one tiny mistake. Find the suspects, compare each against its
 * catalogue photograph, and tap the mistake on the fake.
 */

export interface DailyWork { ark: string; title: string; artist?: string; year?: string; room: string; w?: number; h?: number; ceiling?: boolean }
export type FlawKind = 'mirror' | 'hue' | 'blur' | 'clone' | 'shade';
export interface Flaw { kind: FlawKind; x: number; y: number; r: number; sx: number; sy: number }
export interface Suspect { ark: string; title: string; artist: string; year: string; room: string; clue: string }
export interface DailyCase { key: string; number: number; seed: string; practice: boolean; suspects: Suspect[]; forged: number; flaw: Flaw }

export const DAILY_EPOCH = Date.UTC(2026, 11, 1); // Case #1: 1 December 2026

export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export const caseNumber = (key: string) => Math.floor((Date.parse(`${key}T00:00:00Z`) - DAILY_EPOCH) / 86400000) + 1;
export function msToNextCase(now = new Date()) {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}

function rng(seed: string) {
  let h = [...seed].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261);
  return () => {
    h |= 0; h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


function clueFor(w: DailyWork, r: () => number) {
  const size = w.h && w.w ? (w.h * w.w > 4 ? 'a huge canvas' : w.h * w.w > 1 ? 'a large painting' : w.h * w.w > 0.25 ? 'a medium-sized painting' : 'a small panel') : 'a painting';
  const shape = w.h && w.w ? (w.h > w.w * 1.15 ? 'taller than it is wide' : w.w > w.h * 1.15 ? 'wider than it is tall' : 'almost square') : '';
  const who = w.artist ? `by ${w.artist}` : 'by an unknown hand';
  const when = w.year ? ` (${w.year})` : '';
  const lines = [
    `${size[0].toUpperCase()}${size.slice(1)} ${who}${when}${shape ? `, ${shape}` : ''}.`,
    `Look for “${w.title}” ${who}${when}.`,
  ];
  return lines[Math.floor(r() * lines.length)];
}

/** Build the case for a date key (or any seed for practice cases). */
export function buildCase(works: DailyWork[], key: string, practice = false): DailyCase {
  const seed = practice ? `practice-${key}` : `daily-${key}`;
  const r = rng(seed);
  const wall = works.filter(w => !w.ceiling);
  const byRoom = new Map<string, DailyWork[]>();
  for (const w of wall) { const list = byRoom.get(w.room) ?? []; list.push(w); byRoom.set(w.room, list); }
  const rooms = [...byRoom.keys()].filter(id => ROOM_BY_ID[id] && ROOM_BY_ID[id].level >= 0).sort();
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const start = rooms[Math.floor(r() * rooms.length)];
    // Grow a cluster of nearby galleries (breadth-first through doors, same level).
    const level = ROOM_BY_ID[start].level;
    const seen = new Set([start]); const queue = [start]; const picked: string[] = [start];
    while (queue.length && picked.length < 3) {
      const at = queue.shift()!;
      const next = neighbours(at).map(e => e.to).filter(id => !seen.has(id) && ROOM_BY_ID[id]?.level === level);
      for (const id of next.sort(() => r() - 0.5)) {
        seen.add(id); queue.push(id);
        if (byRoom.has(id) && picked.length < 3) picked.push(id);
      }
      if (seen.size > 40) break;
    }
    if (picked.length < 3) continue;
    const suspects = picked.map(id => {
      const list = byRoom.get(id)!;
      const w = list[Math.floor(r() * list.length)];
      return { ark: w.ark, title: w.title, artist: w.artist ?? 'Unknown artist', year: w.year ?? 'date unknown', room: id, clue: clueFor(w, r) };
    });
    const kinds: FlawKind[] = ['mirror', 'hue', 'blur', 'clone', 'shade'];
    const flaw: Flaw = {
      kind: kinds[Math.floor(r() * kinds.length)],
      x: 0.22 + r() * 0.56, y: 0.22 + r() * 0.56, r: 0.085 + r() * 0.03,
      sx: 0.15 + r() * 0.7, sy: 0.15 + r() * 0.7,
    };
    return { key, number: practice ? 0 : caseNumber(key), seed, practice, suspects, forged: Math.floor(r() * 3), flaw };
  }
  throw new Error('No gallery cluster with three recorded paintings');
}

/** Is a tap (normalised 0…1 image coordinates, image W×H px) on the forger's mistake? */
export const hitsFlaw = (flaw: Flaw, x: number, y: number, W: number, H: number) =>
  Math.hypot((x - flaw.x) * W, (y - flaw.y) * H) <= flaw.r * Math.min(W, H) * 1.4;

export function starsFor(seconds: number, mistakes: number) {
  if (mistakes === 0 && seconds <= 240) return 3;
  if (mistakes <= 1 && seconds <= 480) return 2;
  return 1;
}

export type SavedVerdict='genuine'|'forgery'|'wrong'|null;
export interface DailyRecord { stars: number; seconds: number; mistakes: number; verdicts?:SavedVerdict[] }
export function savedVerdicts(rec:DailyRecord,forged:number):SavedVerdict[]{return rec.verdicts?.length===3?rec.verdicts:Array.from({length:3},(_,i)=>i===forged?'forgery':null);}
export interface DailyHistory { results: Record<string, DailyRecord>; streak: number; best: number; last: string | null }

const STORE = 'lg-daily-v1';
export function loadHistory(): DailyHistory {
  try { const raw = localStorage.getItem(STORE); if (raw) return JSON.parse(raw) as DailyHistory; } catch { /* storage optional */ }
  return { results: {}, streak: 0, best: 0, last: null };
}
export function recordResult(key: string, rec: DailyRecord): DailyHistory {
  const h = loadHistory();
  if (h.results[key]) return h;
  const yesterday = dayKey(new Date(Date.parse(`${key}T00:00:00Z`) - 86400000));
  const streak = h.last === yesterday ? h.streak + 1 : 1;
  const next: DailyHistory = { results: { ...h.results, [key]: rec }, streak, best: Math.max(h.best, streak), last: key };
  try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* storage optional */ }
  return next;
}

/** Spoiler-free share text, Wordle style. */
export function shareText(c: DailyCase, rec: DailyRecord, verdicts: Array<'genuine' | 'forgery' | 'wrong' | null>, streak: number) {
  const mm = Math.floor(rec.seconds / 60); const ss = String(rec.seconds % 60).padStart(2, '0');
  const row = verdicts.map(v => (v === 'forgery' ? '🟨' : v === 'wrong' ? '🟥' : v === 'genuine' ? '🟩' : '⬜')).join('');
  return `Louvre Guardian · Forgery Hunt #${c.number}\n${row}  ${'⭐'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}\n⏱ ${mm}:${ss} · ${rec.mistakes} mistake${rec.mistakes === 1 ? '' : 's'} · 🔥${streak}`;
}

/** What real conservators do about each kind of mistake (shown after a case). */
export const DETECTIVE_NOTES: Record<FlawKind, { title: string; text: string }> = {
  mirror: { title: 'Flipped details', text: 'Copyists often worked from prints or tracings, which can reverse a detail. Experts compare a suspect against archival photographs and the composition recorded in the catalogue.' },
  hue: { title: 'The wrong pigment', text: 'Pigments date a painting: Prussian blue only exists from about 1704, synthetic ultramarine from the late 1820s. Labs read the chemistry with X-ray fluorescence without touching the paint.' },
  blur: { title: 'Painted-out details', text: 'Under ultraviolet light, old varnish glows while later retouching shows up as dark patches, so overpaint that hides or removes a detail is easy to spot.' },
  clone: { title: 'Borrowed details', text: 'A pastiche stitches together motifs from several genuine works. Comparing with catalogue photographs exposes details that appear twice or come from another painting.' },
  shade: { title: 'Retouched patches', text: 'Infrared reflectography looks beneath the paint to the underdrawing. An original usually shows the artist changing their mind; a copy rarely does.' },
};
