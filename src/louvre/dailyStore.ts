import { create } from 'zustand';
import { buildCase, dayKey, loadHistory, recordResult, starsFor, type DailyCase, type DailyHistory, type DailyRecord } from './daily';
import { roomCentre, ROOM_BY_ID, neighbours } from './layout';
import type { LouvreEngine } from './LouvreEngine';
import { sfx } from './sound';
import { modeHooks, useLouvre } from './store';
import { COLLECTION } from './textures';

export type Verdict = 'genuine' | 'forgery' | 'wrong' | null;

interface DailyState {
  kase: DailyCase | null;
  verdicts: Verdict[];
  mistakes: number;
  hints: number;
  startedAt: number;
  solvedAt: number | null;
  open: number | null;
  result: DailyRecord | null;
  history: DailyHistory;
  alreadySolved: boolean;
  begin(engine: LouvreEngine, practice: boolean): void;
  guideTo(index: number): void;
  openSuspect(index: number): void;
  close(): void;
  markGenuine(index: number): void;
  tap(index: number, hit: boolean): void;
  useHint(): void;
  practice(): void;
}

const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* optional */ } };
const PRACTICE_FLAG = 'lg-daily-practice';
export const requestPractice = (on: boolean) => { try { sessionStorage.setItem(PRACTICE_FLAG, on ? '1' : '0'); } catch { /* optional */ } };
const wantsPractice = () => { try { return sessionStorage.getItem(PRACTICE_FLAG) === '1'; } catch { return false; } };

export const useDaily = create<DailyState>((set, get) => ({
  kase: null, verdicts: [null, null, null], mistakes: 0, hints: 0, startedAt: 0, solvedAt: null, open: null, result: null,
  history: loadHistory(), alreadySolved: false,

  begin(engine, practice) {
    const today = dayKey();
    const history = loadHistory();
    const key = practice ? `${today}-${Math.floor(Math.random() * 1e6)}` : today;
    const kase = buildCase(COLLECTION, key, practice);
    const done = !practice ? history.results[today] ?? null : null;
    set({ kase, verdicts: [null, null, null], mistakes: 0, hints: 0, startedAt: useLouvre.getState().time, solvedAt: null, open: null, result: done, history, alreadySolved: !!done });
    // Start in a gallery next to the first suspect so the case takes minutes, not a marathon.
    const first = kase.suspects[0].room;
    const near = neighbours(first).map(e => e.to).find(id => ROOM_BY_ID[id]?.level === ROOM_BY_ID[first].level) ?? first;
    const [cx, cz] = roomCentre(ROOM_BY_ID[near]);
    engine.teleport(near, cx, cz, Math.PI);
    const louvre = useLouvre.getState();
    if (done) {
      louvre.setPanel('daily-result');
      return;
    }
    useLouvre.setState({ dialogue: [
      { who: 'Radio', text: practice ? 'Curator: practice case. Same rules, no streak on the line.' : `Curator: Case #${kase.number}. Overnight, a forger swapped one of three paintings for a copy.` },
      { who: 'Radio', text: 'The copy is perfect except for ONE mistake. Find each suspect painting, press Inspect, and compare it with the catalogue photo.' },
      { who: 'Radio', text: 'Tap the mistake on the fake — or mark a painting genuine. Wrong calls cost you stars. The clock is running.' },
    ] });
    sfx.radio();
    get().guideTo(0);
  },

  guideTo(index) {
    const { kase } = get();
    const louvre = useLouvre.getState();
    if (!kase || !louvre.engine) return;
    const s = kase.suspects[index];
    const a = louvre.engine.getAnchor(`c-${s.ark}`);
    if (a) louvre.setWaypoint(a.room, a.standX, a.standZ, `Suspect ${index + 1}: ${s.title}`);
    else louvre.setWaypoint(s.room);
  },

  openSuspect(index) { set({ open: index }); useLouvre.getState().setPanel('forensic'); sfx.chime(); },
  close() { set({ open: null }); useLouvre.getState().setPanel(null); },

  markGenuine(index) {
    const { kase, verdicts, mistakes } = get();
    if (!kase) return;
    const louvre = useLouvre.getState();
    if (index === kase.forged) {
      set({ mistakes: mistakes + 1, verdicts: verdicts.map((v, i) => (i === index ? 'wrong' : v)) });
      sfx.error(); buzz([30, 40, 30]);
      louvre.toast('The curator frowns: “Look again — something about this one is off.” (+1 mistake)', 'bad');
      return;
    }
    set({ verdicts: verdicts.map((v, i) => (i === index ? 'genuine' : v)), open: null });
    louvre.setPanel(null);
    sfx.stamp(); buzz(15);
    louvre.toast(`Suspect ${index + 1} is genuine. ✔`, 'good');
    const next = get().verdicts.findIndex((v, i) => v === null && i !== index);
    if (next >= 0) get().guideTo(next); else get().guideTo(kase.forged);
  },

  tap(index, hit) {
    const { kase, verdicts, mistakes, history } = get();
    if (!kase) return;
    const louvre = useLouvre.getState();
    if (hit && index === kase.forged) {
      const seconds = Math.round(louvre.time - get().startedAt);
      const rec: DailyRecord = { stars: starsFor(seconds, mistakes + get().hints), seconds, mistakes: mistakes + get().hints };
      const nextHistory = kase.practice ? history : recordResult(kase.key, rec);
      set({ verdicts: verdicts.map((v, i) => (i === index ? 'forgery' : v)), solvedAt: louvre.time, result: rec, history: nextHistory });
      louvre.clearWaypoint();
      sfx.success(); buzz([20, 60, 20, 60, 80]);
      setTimeout(() => { set({ open: null }); louvre.setPanel('daily-result'); }, 1600);
      return;
    }
    set({ mistakes: mistakes + 1 });
    sfx.error(); buzz([30, 40, 30]);
    louvre.toast('Nothing wrong there. (+1 mistake)', 'bad');
  },

  useHint() {
    set({ hints: get().hints + 1 });
    useLouvre.getState().toast('UV scan: the glowing area holds the answer if this is the fake. (+1 mistake)', 'info');
  },

  practice() {
    const engine = useLouvre.getState().engine;
    if (!engine) return;
    useLouvre.getState().setPanel(null);
    get().begin(engine, true);
  },
}));

modeHooks.dailyStart = (engine) => { useDaily.getState().begin(engine, wantsPractice()); requestPractice(false); };
modeHooks.dailyInteract = (anchorId) => {
  const { kase, solvedAt } = useDaily.getState();
  if (!kase || solvedAt !== null) return false;
  const index = kase.suspects.findIndex(s => `c-${s.ark}` === anchorId);
  if (index < 0) return false;
  useDaily.getState().openSuspect(index);
  return true;
};

// Test hook (mirrors window.__louvre).
if (typeof window !== 'undefined') (window as unknown as { __daily: typeof useDaily }).__daily = useDaily;
