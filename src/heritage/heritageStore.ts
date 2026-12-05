import { create } from 'zustand';
import { ALL_HOTSPOTS, MASTERPIECE_IDS, type Masterpiece } from './masterpieces';

// The Living Museum: persistent, simulated state for each masterpiece.
//
// Knowledge (hotspots discovered) shapes decisions, decisions change each
// artwork's simulated condition and public access, and that state carries over
// between sessions: the painting itself shows it (see conditionFilter) and the
// Heritage Legacy Report summarises it. All values are educational simulations.

export type ArtworkId = Masterpiece['id'];

export interface ArtworkState { condition: number; access: number; history: Array<{ at: string; text: string; condition: number; access: number }> }

export interface Decision { at: string; artwork: ArtworkId; incident: string; choice: string; informed: boolean; correct: boolean; text: string }

export interface HeritageState {
  artworks: Record<ArtworkId, ArtworkState>;
  knowledge: string[];
  decisions: Decision[];
  sessions: number;
  discover(hotspotId: string): boolean;
  knows(hotspotId: string): boolean;
  record(decision: Omit<Decision, 'at'>, effect: { condition: number; access: number }): void;
  newSession(): void;
  reset(): void;
}

const KEY = 'lg-heritage-v1';

const fresh = (): Pick<HeritageState, 'artworks' | 'knowledge' | 'decisions' | 'sessions'> => ({
  artworks: Object.fromEntries(MASTERPIECE_IDS.map(id => [id, { condition: 92, access: 100, history: [] }])) as unknown as Record<ArtworkId, ArtworkState>,
  knowledge: [],
  decisions: [],
  sessions: 0,
});

function load() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return fresh();
    const data = JSON.parse(raw);
    const base = fresh();
    return {
      artworks: { ...base.artworks, ...(data.artworks ?? {}) },
      knowledge: Array.isArray(data.knowledge) ? data.knowledge.filter((k: unknown) => typeof k === 'string') : [],
      decisions: Array.isArray(data.decisions) ? data.decisions.slice(-40) : [],
      sessions: Number(data.sessions) || 0,
    };
  } catch { return fresh(); }
}

function save(state: HeritageState) {
  try { localStorage.setItem(KEY, JSON.stringify({ artworks: state.artworks, knowledge: state.knowledge, decisions: state.decisions.slice(-40), sessions: state.sessions })); } catch { /* storage optional */ }
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

export const useHeritage = create<HeritageState>((set, get) => ({
  ...load(),
  discover(hotspotId) {
    if (get().knowledge.includes(hotspotId)) return false;
    set({ knowledge: [...get().knowledge, hotspotId] });
    save(get());
    return true;
  },
  knows(hotspotId) { return get().knowledge.includes(hotspotId); },
  record(decision, effect) {
    const at = new Date().toISOString();
    const current = get().artworks[decision.artwork];
    const next: ArtworkState = {
      condition: clamp(current.condition + effect.condition),
      access: clamp(current.access + effect.access),
      history: [...current.history, { at, text: decision.text, condition: clamp(current.condition + effect.condition), access: clamp(current.access + effect.access) }].slice(-20),
    };
    set({ artworks: { ...get().artworks, [decision.artwork]: next }, decisions: [...get().decisions, { ...decision, at }] });
    save(get());
  },
  newSession() {
    // Between visits, access recovers (rooms reopen) but condition only changes through decisions.
    const artworks = { ...get().artworks };
    for (const id of MASTERPIECE_IDS) artworks[id] = { ...artworks[id], access: clamp(artworks[id].access + 25) };
    set({ artworks, sessions: get().sessions + 1 });
    save(get());
  },
  reset() { set(fresh()); save(get()); },
}));

export const knowledgeFor = (artwork: ArtworkId, knowledge: string[]) => {
  const all = ALL_HOTSPOTS.filter(h => h.artwork === artwork);
  return { found: all.filter(h => knowledge.includes(h.id)).length, total: all.length };
};

// ── Decision rules for "The Fragile Masterpiece" ─────────────────────────────
// Each response to the humidity alarm beside the Cana has a consequence.
// Knowing the canvas hotspot ("A huge canvas under tension") makes the decision informed.

export const CLIMATE_EFFECTS: Record<string, { condition: number; access: number; text: string }> = {
  climate: { condition: 0, access: -5, text: 'Visitor entry was metered and the climate system rebalanced. Humidity settled back toward the target band; the canvas stayed stable.' },
  lockdown: { condition: 0, access: -35, text: 'The room was sealed. The canvas was safe, but everyone in the queue lost their visit to the Salle des États.' },
  dismiss: { condition: -6, access: 0, text: 'The alarm was dismissed as a fault. Humidity kept climbing beside the canvas for a while.' },
  cover: { condition: -10, access: -10, text: 'Plastic sheeting was hung over the painting. In damp air it trapped moisture against the paint — exactly what conservators avoid.' },
  escalated: { condition: -12, access: -15, text: 'Nobody answered the humidity alarm in time. The canvas went through a long, fast swing in humidity.' },
};

export const CANA_KNOWLEDGE = 'cana-canvas';
