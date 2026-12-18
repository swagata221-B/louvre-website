import { appendNote, suspectStatement, cameraStatement, canRecover, sightingLooks, ACCOMPLICE_DESCRIPTION, type CaseNote, type RecoveryState } from './mystery';
import { CLIMATE_EVIDENCE, addEvidence, evidenceComplete, type EvidenceId } from './investigation';
import { create } from 'zustand';
import { GUIDED_TOUR, HIGHLIGHT_BY_ID, HIGHLIGHTS, type Highlight, type Level } from './data';
import { ROOM_BY_ID, ROOMS, STAIRS, findPath, roomCentre } from './layout';
import type { EngineMode, GuardSnapshot, LouvreEngine, PlayerSnapshot, Quality } from './LouvreEngine';
import {
  SHIFT_SECONDS, classify as classifyIncident, createGuards, dispatch as dispatchIncident, nextSpawnDelay, rating,
  responderArrived, scriptedIncident, spawnIncident, tick as tickIncident, verify, type GuardState, type LiveIncident, type Response,
} from './securitySim';
import { CANA_KNOWLEDGE, CLIMATE_EFFECTS, useHeritage } from '../heritage/heritageStore';
import type { ArtworkId } from '../heritage/heritageStore';
import { CRYPTEX_WORD, FINALE, MINUTES_PER_SECOND, NIGHT_END_MIN, NIGHT_START_MIN, PROLOGUE, SEALS, type StoryLine } from './story';
import { rng } from './textures';
import { setHeartbeat, sfx, startDrone, stopDrone } from './sound';

export interface Waypoint { room: string; x?: number; z?: number; label: string; tourStop?: string }
export interface Gps { level: Level; points: Array<[number, number]>; next: string; distance: number; rooms: number }
export type TourFilter = 'all' | 'paintings' | 'antiquities' | 'architecture';

export const pausesSimulation = (panel: LouvrePanel) => panel !== null && ['pause', 'help', 'report', 'credits', 'daily-result', 'inspect', 'heritage', 'explore', 'finale'].includes(panel);

export type LouvrePanel = 'map' | 'console' | 'card' | 'pause' | 'report' | 'help' | 'finale' | 'forensic' | 'daily-result' | 'credits' | 'inspect' | 'heritage' | 'explore' | null;

/** Extension points for the Daily Forgery Hunt (set by dailyStore to avoid an import cycle). */
export const modeHooks = {
  dailyStart: (_engine: LouvreEngine) => {},
  dailyInteract: (_anchorId: string) => false,
};
export interface Toast { id: number; text: string; tone: 'info' | 'good' | 'bad' | 'mystic' }

interface Heist {
  target: string;
  revealed: 0 | 1 | 2 | 3;
  suspects: Array<{ id: string; room: string; real: boolean }>;
  sightingUntil: number;
  nextSighting: number;
  caught: number;
  outcome: 'pending' | 'stopped' | 'stolen';
  traitor: string | null;
  traitorRevealed: boolean;
}

interface Story {
  step: number;
  stepStartedAt: number;
  minutes: number;
  hits: number;
  hints: number;
  hintShown: boolean;
  watchers: boolean;
  camerasDead: boolean;
  finaleDeadline: number | null;
  ending: 'good' | 'bad' | 'dawn' | null;
  badChoice: string | null;
  letters: string[];
  cryptexSolved: boolean;
  uv: boolean;
}

interface LouvreState {
  mode: EngineMode;
  quality: Quality;
  engine: LouvreEngine | null;
  loading: { text: string; progress: number } | null;
  player: PlayerSnapshot | null;
  panel: LouvrePanel;
  card: { item: Highlight; room: string } | null;
  feedRoom: string | null;
  toasts: Toast[];
  dialogue: StoryLine[];
  time: number;
  visited: string[];
  stamps: string[];
  tourIndex: number;
  tourWalking: boolean;
  // security
  score: number;
  streak: number;
  bestStreak: number;
  incidents: LiveIncident[];
  guards: GuardState[];
  guardPos: Record<string, GuardSnapshot>;
  selected: string | null;
  offline: string[];
  nextSpawn: number;
  serial: number;
  heist: Heist | null;
  powerCutUntil: number;
  shiftOver: boolean;
  waypoint: Waypoint | null;
  gps: Gps | null;
  tourAuto: boolean;
  tourVoice: boolean;
  tourFilter: TourFilter;
  // story
  story: Story | null;
  caughtFlash: number;
  /** Day Shift chase in progress: which accomplice and how far ahead. */
  pursuit: { id: string; distance: number } | null;
  // cinematic opening + Living Masterpieces
  intro: boolean;
  introScene: string;
  inspectId: ArtworkId | null;
  inspectFrom: LouvrePanel;
  guardianChosen: boolean;
  firstIncident: string | null;
  /** The first alarm's radio briefing is still being read: its choices wait until it is closed. */
  briefing: string | null;
  climateEvidence: EvidenceId[];
  caseNotes: CaseNote[];
  recovery: RecoveryState;
  recoveryWrong: number;
  /** Title of the work taken in the theft, while it is missing. */
  missingTitle: string | null;
  recordSuspectEvidence(id:string,kind:'witness'|'camera'):void;
  collectRecoveryEvidence(kind:'label'|'witness'):void;
  chooseRecovery(choice:string):void;
  collectClimateEvidence(id: string, evidence: EvidenceId): void;

  start(mode: EngineMode, quality: Quality, intro?: boolean): void;
  endIntro(): void;
  inspect(id: ArtworkId | null, from?: LouvrePanel): void;
  chooseGuardian(): void;
  attach(engine: LouvreEngine): void;
  detach(): void;
  setLoading(text: string | null, progress: number): void;
  onPlayer(snapshot: PlayerSnapshot): void;
  onGuards(list: GuardSnapshot[]): void;
  onGuardArrived(id: string, room: string): void;
  onAutoWalkDone(): void;
  onCaught(by: 'watcher' | 'phantom'): void;
  onPursuit(event: 'start' | 'distance' | 'caught' | 'escaped', id: string, distance: number): void;
  tick(dt: number): void;
  toast(text: string, tone?: Toast['tone']): void;
  setPanel(panel: LouvrePanel): void;
  interact(): void;
  useStair(id: string): void;
  teleport(room: string): void;
  walkTo(room: string): void;
  viewFeed(room: string | null): void;
  confirmOnFeed(id: string): void;
  classify(id: string, response: Response): void;
  dispatch(id: string, guard?: string): void;
  sendGuardTo(room: string): void;
  select(id: string | null): void;
  tourGo(index: number): void;
  tourNext(): void;
  advanceDialogue(): void;
  showHint(): void;
  finaleChoice(id: string): void;
  tryCryptex(word: string): boolean;
  toggleUV(): void;
  retryFinale(): void;
  setWaypoint(room: string, x?: number, z?: number, label?: string, tourStop?: string): void;
  clearWaypoint(): void;
  setTourOption(option: Partial<Pick<LouvreState, 'tourAuto' | 'tourVoice' | 'tourFilter'>>): void;
}

let toastId = 0;
const random = rng(Date.now() % 100000);
const now = () => useLouvre.getState().time;

function nearestGuard(state: LouvreState, room: string): string | undefined {
  const target = ROOM_BY_ID[room];
  const [tx, tz] = roomCentre(target);
  return state.guards
    .filter(g => g.status === 'patrol' || g.status === 'returning')
    .filter(g => g.id !== state.heist?.traitor || !state.heist?.traitorRevealed)
    .map(g => {
      const p = state.guardPos[g.id];
      const level = p?.level ?? g.level;
      const [gx, gz] = p ? [p.x, p.z] : roomCentre(ROOM_BY_ID[g.room]);
      return { g, d: Math.hypot(gx - tx, gz - tz) + Math.abs(level - target.level) * 60 };
    })
    .sort((a, b) => a.d - b.d)[0]?.g.id;
}

const roomLabel = (id: string) => {
  const r = ROOM_BY_ID[id];
  return r.number ? `Room ${r.number} · ${r.name}` : r.name;
};

export const useLouvre = create<LouvreState>((set, get) => ({
  mode: 'tour', quality: 'medium', engine: null, loading: { text: 'Opening the museum…', progress: 0 }, player: null,
  panel: null, card: null, feedRoom: null, toasts: [], dialogue: [], time: 0, visited: [], stamps: [], tourIndex: 0, tourWalking: false,
  score: 0, streak: 0, bestStreak: 0, incidents: [], guards: [], guardPos: {}, selected: null, offline: [], nextSpawn: 8, serial: 1,
  heist: null, powerCutUntil: 0, shiftOver: false, story: null, caughtFlash: 0, pursuit: null, waypoint: null, gps: null, tourAuto: false, tourVoice: false, tourFilter: 'all',
  intro: false, introScene: 'arrival', inspectId: null, inspectFrom: null, guardianChosen: false, firstIncident: null, briefing: null, climateEvidence: [], caseNotes: [], recovery:'inactive', recoveryWrong:0, missingTitle: null,

  start(mode, quality, intro = false) {
    const target = ['345', '703', '635', '705', '403', '338', '227', '801', '700'][Math.floor(random() * 9)];
    set({
      mode, quality, engine: null, loading: { text: 'Opening the museum…', progress: 0 }, player: null, panel: null, card: null,
      feedRoom: null, toasts: [], dialogue: mode === 'story' ? [...PROLOGUE] : [], time: 0, visited: [], stamps: [], tourIndex: 0,
      tourWalking: false, score: 0, streak: 0, bestStreak: 0, incidents: [], guards: mode === 'security' ? createGuards() : [], guardPos: {},
      selected: null, offline: [], nextSpawn: 10, serial: 1, powerCutUntil: 0, shiftOver: false, caughtFlash: 0, pursuit: null, waypoint: null, gps: null,
      intro: intro && mode === 'security', introScene: 'arrival', inspectId: null, inspectFrom: null, guardianChosen: false, firstIncident: null, briefing: null, climateEvidence: [], caseNotes: [], recovery:'inactive', recoveryWrong:0, missingTitle: null,
      heist: mode === 'security' ? { target, revealed: 0, suspects: [], sightingUntil: 0, nextSighting: 55, caught: 0, outcome: 'pending', traitor: null, traitorRevealed: false } : null,
      story: mode === 'story' ? { step: 0, stepStartedAt: 0, minutes: NIGHT_START_MIN, hits: 0, hints: 0, hintShown: false, watchers: false, camerasDead: false, finaleDeadline: null, ending: null, badChoice: null, letters: [], cryptexSolved: false, uv: false } : null,
    });
  },

  attach(engine) { set({ engine }); },
  detach() { stopDrone(); set({ engine: null }); },
  setLoading(text, progress) {
    set({ loading: text ? { text, progress } : null });
    if (!text) {
      const { engine, mode } = get();
      if (!engine) return;
      if (mode === 'tour') engine.teleport('cour-napoleon', 0, 33, Math.PI);
      else if (mode === 'daily') modeHooks.dailyStart(engine);
      else engine.teleport('hall-napoleon', 0, 9, Math.PI);
      if (mode === 'security') {
        get().guards.forEach(g => engine.spawnGuard(g.id, g.home));
        if (get().intro) return; // The opening sequence hands over in endIntro().
        get().toast('Day shift started. 14 guards on duty across the museum.', 'info');
        setTimeout(() => {
          set({ dialogue: [
            { who: 'Radio', text: 'Chief, someone found a note taped inside the pyramid.' },
            { who: 'Radio', text: '“Before the doors close, I will take a masterpiece from under your nose. — Le Caméléon”' },
            { who: 'Radio', text: 'His accomplices wear a yellow hat and carry a drawing tube. Find them before he makes his move.' },
          ] });
          radioCall();
        }, 2500);
      }
      if (mode === 'story') {
        startDrone();
        const seal = SEALS[0];
        const anchor = engine.getAnchor(seal.anchor);
        if (anchor) engine.setSeals([{ id: seal.id, room: seal.room, letter: seal.letter, x: anchor.standX + (anchor.x - anchor.standX) * 0.45, z: anchor.standZ + (anchor.z - anchor.standZ) * 0.45 }]);
      }
      if (mode === 'tour') {
        set({ card: { item: HIGHLIGHT_BY_ID.pyramid, room: 'cour-napoleon' }, panel: 'card' });
        get().toast('Welcome to the Louvre. Press N for the next stop on the guided route, or explore freely.', 'info');
      }
    }
  },

  onPlayer(snapshot) {
    const state = get();
    const roomChanged = snapshot.room !== state.player?.room;
    const visited = roomChanged && snapshot.room && !state.visited.includes(snapshot.room) ? [...state.visited, snapshot.room] : state.visited;
    set({ player: snapshot, visited });
    if (state.waypoint && snapshot.room) updateGps(snapshot);
    if (state.mode === 'story') {
      const near = Math.max(0, Math.min(1, (9 - snapshot.watcherNear) / 8));
      setHeartbeat(state.story?.watchers ? near : 0);
      const story = state.story!;
      if (story.finaleDeadline !== null && snapshot.room === FINALE.room && state.panel !== 'finale' && !story.ending) {
        set({ panel: 'finale', dialogue: [...FINALE.intro] });
        state.engine?.setPaused(true);
      }
    }
    if (state.mode === 'security' && roomChanged) {
      const t = now();
      set({ incidents: get().incidents.map(i => i.room === snapshot.room && i.stage !== 'resolved' ? responderArrived(i, 'chief', t) : i) });
      // Catch a suspect in person.
      const heist = get().heist;
      const hit = heist?.suspects.find(s => s.room === snapshot.room);
      // Look-alikes are questioned on the spot; the real accomplice runs when you get close (see onPursuit).
      if (heist && hit && !hit.real) resolveSuspect(false, 'chief');
    }
  },

  onGuards(list) {
    const guardPos: Record<string, GuardSnapshot> = {};
    for (const g of list) guardPos[g.id] = g;
    set({ guardPos, guards: get().guards.map(g => guardPos[g.id] ? { ...g, level: guardPos[g.id].level, room: guardPos[g.id].room } : g) });
  },

  onGuardArrived(id, room) {
    const state = get();
    const t = now();
    const guard = state.guards.find(g => g.id === id);
    if (!guard) return;
    const heist = state.heist;
    if (heist?.traitor === id && !heist.traitorRevealed && guard.incident) {
      // Twist: the traitor "arrives" but quietly lets the incident escalate.
      set({ heist: { ...heist, traitorRevealed: true }, guards: state.guards.map(g => g.id === id ? { ...g, status: 'patrol', incident: undefined } : g),
        incidents: state.incidents.map(i => i.id === guard.incident ? { ...i, guard: undefined, stage: i.stage === 'dispatched' ? 'classified' : i.stage, log: [...i.log, { t, text: `Guard ${id} reported on scene… but the cameras show the room empty.` }] } : i),
        dialogue: [{ who: 'Radio', text: `Control room: Guard ${id} (${guard.name}) never reached the scene. Their radio is off.` }, { who: 'Radio', text: `${id} is working for Le Caméléon. They have been removed from the roster.` }] });
      state.engine?.recallGuard(id);
      sfx.sting();
      return;
    }
    const incidents = state.incidents.map(i => i.id === guard.incident ? responderArrived(i, id, t) : i);
    const suspect = heist?.suspects.find(s => s.room === room);
    set({ incidents, guards: state.guards.map(g => g.id === id ? { ...g, status: guard.incident ? 'onScene' : 'patrol' } : g) });
    if (heist && suspect) resolveSuspect(suspect.real, id);
  },

  onAutoWalkDone() {
    set({ tourWalking: false });
    if (get().waypoint) arrive();
  },

  onPursuit(event, id, distance) {
    const state = get();
    if (state.mode !== 'security' || state.heist?.outcome!=='pending' || !state.heist.suspects.some(s=>s.id===id&&s.real)) return;
    if(event!=='start'&&state.pursuit?.id!==id)return;
    if (event === 'start') {
      set({ pursuit: { id, distance } });
      sfx.alarm();
    } else if (event === 'distance') {
      if (state.pursuit?.id === id) set({ pursuit: { id, distance } });
    } else if (event === 'caught') {
      set({ pursuit: null, score: state.score + 200 });
      state.toast('Stopped after a chase. +200 pursuit bonus.', 'good');
      resolveSuspect(true, 'chief');
    } else {
      const h = state.heist;
      set({ pursuit: null });
      if (h) { state.engine?.setSuspects([]); set({ heist: { ...h, suspects: [], sightingUntil: 0, nextSighting: now() + 30 } }); }
      state.toast('He got away. Watch the cameras for the next sighting.', 'bad');
      sfx.error();
    }
  },

  onCaught(by) {
    const state = get();
    if (!state.story) return;
    sfx.sting();
    state.engine?.triggerFlicker(1.5);
    set({ caughtFlash: Date.now(), story: { ...state.story, hits: state.story.hits + 1, minutes: state.story.minutes + 30 } });
    get().toast(by === 'watcher' ? 'A marble hand grips your shoulder… you black out. −30 minutes.' : 'The Phantom’s laughter fills the hall. −30 minutes.', 'bad');
  },

  endIntro() {
    const state = get();
    if (!state.intro) return;
    useHeritage.getState().newSession();
    // Mission 1 — The Fragile Masterpiece: a humidity alarm beside the Cana.
    const incident = scriptedIncident('climate', '711', state.time, state.serial, ['lockdown', 'climate', 'cover', 'dismiss']);
    set({ intro: false, incidents: [...state.incidents, incident], serial: state.serial + 1, firstIncident: incident.id, briefing: incident.id, nextSpawn: state.time + 75 });
    sfx.alarm();
    const informed = useHeritage.getState().knows(CANA_KNOWLEDGE);
    set({ dialogue: [
      { who: 'Radio', text: 'Chief, we have a humidity alarm in Room 711. It’s the Veronese. Can you check it?' },
      { who: 'Radio', text: informed
        ? 'Check your conservation notes before you decide what to do.'
        : 'Take a look at the painting first if you need to. Let us know how you want to handle the alarm.' },
    ] });
    radioCall();
  },

  inspect(id, from = null) {
    if (id) get().engine?.playerGesture?.('interact', 1.6);
    if (id) { set({ inspectId: id, inspectFrom: from }); get().setPanel('inspect'); return; }
    const back = get().inspectFrom;
    set({ inspectId: null, inspectFrom: null });
    get().setPanel(back);
  },

  chooseGuardian() {
    set({ guardianChosen: true });
    get().setPanel(null);
  },

  tick(dt) {
    const state = get();
    if (!state.engine || state.loading || state.intro || pausesSimulation(state.panel)) return;
    const t = state.time + dt;
    set({ time: t });
    if (state.mode === 'security') tickSecurity(dt, t);
    if (state.mode === 'story') tickStory(dt, t);
  },

  toast(text, tone = 'info') {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-3), { id, text, tone }] });
    setTimeout(() => set({ toasts: get().toasts.filter(item => item.id !== id) }), 5200);
  },

  setPanel(panel) {
    const { engine } = get();
    engine?.setPaused(pausesSimulation(panel));
    if (panel) engine?.releaseMouse();
    if (panel !== 'console' && get().feedRoom) get().viewFeed(null);
    set({ panel });
  },

  interact() {
    const { player, engine, mode, story } = get();
    if (!player || !engine) return;
    if (mode === 'story' && player.nearSeal && story) { collectSeal(); return; }
    if (player.anchor) {
      const a = player.anchor;
      if (mode === 'daily' && modeHooks.dailyInteract(a.id)) return;
      if (mode === 'tour') { if (a.item.id in HIGHLIGHT_BY_ID) stamp(a.id); speak(a.item); }
      set({ card: { item: a.item, room: a.room }, panel: 'card' });
      sfx.chime();
      return;
    }
    if (player.stairs.length === 1) get().useStair(player.stairs[0].id);
  },

  useStair(id) {
    const { engine } = get();
    engine?.useStair(id);
    sfx.step();
  },

  teleport(room) {
    get().engine?.teleport(room);
    set({ panel: null, tourWalking: false });
  },

  walkTo(room) {
    get().setWaypoint(room);
    const ok = get().engine?.autoWalkTo(room);
    if (ok) { set({ panel: null }); get().toast(`Walking to ${roomLabel(room)}…`, 'info'); }
  },

  viewFeed(room) {
    const { engine, offline, story, powerCutUntil, time } = get();
    if (room && (offline.includes(room) || story?.camerasDead || time < powerCutUntil && hashRoom(room) % 3 === 0)) {
      get().toast('No signal from this camera.', 'bad');
      sfx.static();
      return;
    }
    engine?.setFeed(room);
    set({ feedRoom: room });
  },

  confirmOnFeed(id) {
    const t = now();
    const before = get().incidents.find(i => i.id === id);
    set({ incidents: get().incidents.map(i => i.id === id ? verify(i, 'camera', t) : i) });
    const after = get().incidents.find(i => i.id === id);
    if (before?.stage === 'alarm' && after?.stage === 'verified') { sfx.chime(); get().toast(after.decoy ? 'Nothing on camera… suspicious.' : 'Alarm confirmed on CCTV.', after.decoy ? 'mystic' : 'good'); }
  },

  recordSuspectEvidence(id,kind) {
    const state=get();const suspect=state.heist?.suspects.find(s=>s.id===id);
    if(state.mode!=='security'||state.heist?.outcome!=='pending'||!suspect)return;
    if(kind==='camera'&&state.feedRoom!==suspect.room)return;
    const key=id+'-'+kind;if(state.caseNotes.some(n=>n.id===key))return;
    set({caseNotes:appendNote(state.caseNotes,{id:key,kind,text:roomLabel(suspect.room)+': '+(kind==='witness'?suspectStatement(suspect):cameraStatement(suspect))})});sfx.chime();
  },
  collectRecoveryEvidence(kind) {
    const state=get();const h=state.heist;if(state.mode!=='security'||state.recovery!=='investigating'||!h||state.player?.room!==h.target)return;
    const id='recovery-'+kind;if(state.caseNotes.some(n=>n.id===id))return;
    const title=state.missingTitle??'the work';const text=kind==='label'?`The label for ${title} is still on the wall. Tucked behind it: a movement slip sending the work to the temporary holding area.`:`The attendant saw two people in restorer’s coats wheel a wrapped crate toward the staff holding area, not the public exit.`;
    set({caseNotes:appendNote(state.caseNotes,{id,kind:'recovery',text})});sfx.chime();
  },
  chooseRecovery(choice) {
    const state=get();const h=state.heist;if(state.mode!=='security'||state.recovery!=='investigating'||!h||state.player?.room!==h.target||!state.caseNotes.some(n=>n.id==='recovery-label')||!state.caseNotes.some(n=>n.id==='recovery-witness'))return;
    if(!canRecover(h.target,state.player?.room,state.caseNotes,choice)){set({recoveryWrong:state.recoveryWrong+1});state.toast('That lead does not match the evidence. Read the notes again.','bad');return;}
    const title=state.missingTitle??'The missing work';state.engine?.setMissing(null);set({recovery:'recovered',missingTitle:null,score:state.score+500,caseNotes:appendNote(state.caseNotes,{id:'recovery-result',kind:'recovery',text:`${title} was found crated in the holding area and is back on display.`}),dialogue:[{who:'Radio',text:`Holding area here. We have the crate. ${title} is undamaged.`},{who:'Radio',text:'It is back in its place. Good work, Chief.'}]});state.toast(`${title} recovered · +500 points`,'good');sfx.success();state.clearWaypoint();
  },
  collectClimateEvidence(id, evidence) {
    const state=get(); const incident=state.incidents.find(i=>i.id===id);
    if(state.mode!=='security'||id!==state.firstIncident||incident?.type!=='climate'||incident.stage!=='verified'||!CLIMATE_EVIDENCE.some(e=>e.id===evidence)||state.climateEvidence.includes(evidence))return;
    const climateEvidence=addEvidence(state.climateEvidence,evidence);
    const finding=CLIMATE_EVIDENCE.find(e=>e.id===evidence)!.finding;
    set({climateEvidence,incidents:state.incidents.map(i=>i.id===id?{...i,log:[...i.log,{t:state.time,text:finding}]}:i)});
    sfx.chime();
  },
  classify(id, response) {
    const t = now();
    const incident = get().incidents.find(i => i.id === id);
    if (!incident || incident.stage!=='verified' || !incident.options.includes(response)) return;
    const { incident: next, correct } = classifyIncident(incident, response, t);
    if (incident.type === 'climate' && incident.stage === 'verified') heritageDecision(incident, response, correct);
    if (!correct) {
      sfx.error();
      set({ streak: 0, incidents: get().incidents.map(i => i.id === id ? next : i) });
      get().toast('Wrong call — the control room rejects it. Streak lost.', 'bad');
      return;
    }
    if(incident.type==='climate' && id===get().firstIncident && evidenceComplete(get().climateEvidence)){set({score:get().score+75});get().toast('Investigation complete · +75 points','good');}
    const streak = get().streak + 1;
    set({ streak, bestStreak: Math.max(get().bestStreak, streak), incidents: get().incidents.map(i => i.id === id ? next : i) });
    sfx.success();
    if (next.stage === 'resolved') finishIncident(next);
    else get().toast(streak >= 3 ? `Correct call! Streak ×${multiplier(streak)}` : 'Correct call.', 'good');
  },

  dispatch(id, guardId) {
    const state = get();
    const incident = state.incidents.find(i => i.id === id);
    if (!incident || incident.guard) return;
    const gid = guardId ?? nearestGuard(state, incident.room);
    if (!gid) { get().toast('No guard available. Wait for a responder to return.', 'bad'); return; }
    state.engine?.dispatchGuard(gid, incident.room);
    set({
      incidents: state.incidents.map(i => i.id === id ? dispatchIncident(i, gid, now()) : i),
      guards: state.guards.map(g => g.id === gid ? { ...g, status: 'responding', incident: id } : g),
    });
    radioCall();
    get().toast(`${gid} is on the way to ${roomLabel(incident.room)}.`, 'info');
  },

  sendGuardTo(room) {
    const state = get();
    const gid = nearestGuard(state, room);
    if (!gid) { get().toast('No guard available.', 'bad'); return; }
    state.engine?.dispatchGuard(gid, room);
    set({ guards: state.guards.map(g => g.id === gid ? { ...g, status: 'responding', incident: undefined } : g), panel: null });
    radioCall();
    get().toast(`${gid} heading to ${roomLabel(room)}.`, 'info');
  },

  select(id) { set({ selected: id }); },

  tourGo(index) {
    const { engine, tourAuto } = get();
    const list = tourList();
    const id = list[(index + list.length) % list.length];
    const anchor = engine?.getAnchor(id);
    if (!engine || !anchor) return;
    set({ tourIndex: GUIDED_TOUR.indexOf(id), panel: null, tourWalking: tourAuto });
    get().setWaypoint(anchor.room, anchor.standX, anchor.standZ, anchor.item.title, id);
    if (tourAuto && !engine.autoWalkTo(anchor.room, anchor.standX, anchor.standZ)) engine.teleport(anchor.room, anchor.standX, anchor.standZ, anchor.facing);
    get().toast(tourAuto ? `Walking to ${anchor.item.title}…` : `GPS set: ${anchor.item.title} — follow the purple arrows`, 'info');
  },
  tourNext() {
    const list = tourList();
    const current = GUIDED_TOUR[get().tourIndex];
    const at = Math.max(0, list.indexOf(current));
    get().tourGo(at + (get().stamps.includes(current) || !list.includes(current) ? 1 : 0));
  },

  setWaypoint(room, x, z, label, tourStop) {
    const r = ROOM_BY_ID[room];
    set({ waypoint: { room, x, z, label: label ?? (r.number ? `Room ${r.number} · ${r.name}` : r.name), tourStop } });
    gpsStamp = 0;
    const p = get().player;
    if (p) updateGps(p);
    sfx.chime();
  },
  clearWaypoint() {
    set({ waypoint: null, gps: null });
    get().engine?.setRoute(null, [], null);
  },
  setTourOption(option) {
    set(option);
    if (option.tourVoice === false && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  },

  advanceDialogue() { const rest = get().dialogue.slice(1); set({ dialogue: rest, ...(rest.length ? {} : { briefing: null }) }); },

  showHint() {
    const story = get().story;
    if (!story || story.hintShown) return;
    set({ story: { ...story, hintShown: true, hints: story.hints + 1 } });
  },

  finaleChoice(id) {
    const { story, engine } = get();
    if (!story) return;
    const choice = FINALE.choices.find(c => c.id === id)!;
    if (choice.correct) {
      sfx.success(); stopDrone();
      set({ story: { ...story, ending: 'good' }, dialogue: [...FINALE.good], panel: 'report' });
    } else {
      sfx.sting();
      set({ story: { ...story, badChoice: id }, dialogue: [...(FINALE.bad[id] ?? [])] });
    }
    engine?.setPaused(choice.correct);
  },

  tryCryptex(word) {
    const story = get().story;
    if (!story) return false;
    if (word.toUpperCase() === CRYPTEX_WORD) {
      sfx.seal();
      set({ story: { ...story, cryptexSolved: true }, dialogue: [{ who: 'You', text: 'The cryptex clicks open: P-Y-R-A-M-I-D. The shutter controls light up.' }] });
      return true;
    }
    sfx.error();
    set({ story: { ...story, minutes: story.minutes + 10 } });
    get().toast('The cryptex jams. −10 minutes. Rearrange the seven letters.', 'bad');
    return false;
  },

  toggleUV() {
    const story = get().story;
    if (!story) return;
    const uv = !story.uv;
    set({ story: { ...story, uv } });
    get().engine?.setUV(uv);
    if (uv) sfx.whisper();
  },

  retryFinale() {
    const story = get().story;
    if (!story) return;
    set({ story: { ...story, badChoice: null, minutes: story.minutes + 20 }, dialogue: [...FINALE.intro] });
  },
}));

function tourList() {
  const filter = useLouvre.getState().tourFilter;
  return GUIDED_TOUR.filter(id => {
    const h = HIGHLIGHT_BY_ID[id];
    if (filter === 'paintings') return h.shape === 'painting' || h.shape === 'panel';
    if (filter === 'architecture') return h.shape === 'space';
    if (filter === 'antiquities') return h.shape !== 'painting' && h.shape !== 'panel' && h.shape !== 'space';
    return true;
  });
}
export const currentTourList = tourList;

let gpsStamp = 0;
function updateGps(p: PlayerSnapshot) {
  const state = useLouvre.getState();
  const wp = state.waypoint;
  if (!wp || !state.engine) return;
  const now = performance.now();
  if (now - gpsStamp < 250) return;
  gpsStamp = now;
  const target = ROOM_BY_ID[wp.room];
  const [cx, cz] = roomCentre(target);
  const tx = wp.x ?? cx; const tz = wp.z ?? cz;
  if (p.room === wp.room && Math.hypot(tx - p.x, tz - p.z) < (wp.tourStop ? 3.2 : 5)) { arrive(); return; }
  const path = findPath(p.room, wp.room, tx, tz);
  if (!path) return;
  const points: Array<[number, number]> = [[p.x, p.z]];
  let next = '';
  let distance = 0;
  let last: [number, number] = [p.x, p.z];
  let onLevel = true;
  let rooms = 0;
  let prevRoom = p.room;
  for (const step of path) {
    if (step.kind === 'walk') {
      if (onLevel) points.push([step.x, step.z]);
      distance += Math.hypot(step.x - last[0], step.z - last[1]);
      last = [step.x, step.z];
      if (step.room !== prevRoom) { rooms += 1; prevRoom = step.room; }
    } else {
      if (onLevel) {
        const stair = STAIRS.find(st => st.id === step.stair)!;
        next = `Take the ${stair.name} ${step.to.level > step.from.level ? 'up' : 'down'} to Level ${step.to.level}`;
      }
      onLevel = false;
      distance += 12;
      last = [step.to.x, step.to.z];
    }
  }
  if (!next) next = p.room === wp.room ? `${wp.label} is right here` : `Head to ${target.number ? `Room ${target.number}` : target.name}`;
  useLouvre.setState({ gps: { level: p.level, points, next, distance: Math.round(distance), rooms } });
  state.engine.setRoute(p.level, points, target.level === p.level ? [tx, tz] : null);
}

function arrive() {
  const state = useLouvre.getState();
  const wp = state.waypoint;
  if (!wp) return;
  useLouvre.setState({ waypoint: null, gps: null, tourWalking: false });
  state.engine?.setRoute(null, [], null);
  sfx.success();
  if (wp.tourStop) {
    const item = HIGHLIGHT_BY_ID[wp.tourStop];
    stamp(item.id);
    useLouvre.setState({ card: { item, room: item.room }, panel: 'card' });
    speak(item);
  } else state.toast(`You have arrived: ${wp.label}`, 'good');
}

export function speak(item: Highlight) {
  if (!useLouvre.getState().tourVoice || typeof speechSynthesis === 'undefined') return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(`${item.title}. ${item.artist}, ${item.date}. ${item.detail}`);
  u.rate = 0.98; u.lang = 'en-GB';
  speechSynthesis.speak(u);
}

function hashRoom(id: string) { return [...id].reduce((a, c) => a + c.charCodeAt(0), 0); }
export const multiplier = (streak: number) => streak >= 6 ? 2 : streak >= 3 ? 1.5 : 1;

function stamp(id: string) {
  const state = useLouvre.getState();
  if (state.stamps.includes(id)) return;
  useLouvre.setState({ stamps: [...state.stamps, id] });
  sfx.stamp();
  state.toast(`Passport stamp: ${HIGHLIGHT_BY_ID[id].title} (${state.stamps.length + 1}/${HIGHLIGHTS.length})`, 'good');
}

/** Living Museum: a decision on the humidity alarm changes the Cana's persistent simulated state. */
function heritageDecision(incident: LiveIncident, response: Response, correct: boolean) {
  const effect = CLIMATE_EFFECTS[response] ?? CLIMATE_EFFECTS.dismiss;
  const heritage = useHeritage.getState();
  const informed = heritage.knows(CANA_KNOWLEDGE);
  heritage.record({ artwork: 'cana', incident: incident.id, choice: response, informed, correct, text: effect.text }, effect);
  const state = useLouvre.getState();
  if (correct && informed) {
    useLouvre.setState({ score: state.score + 100 });
    state.toast('Informed decision · +100 — you knew canvas reacts to humidity.', 'good');
  } else if (!correct && effect.condition < 0) {
    state.toast(`The Cana’s simulated condition fell ${-effect.condition} points.`, 'bad');
  } else if (!correct && effect.access < 0) {
    state.toast('The painting is safe — but visitors were turned away.', 'info');
  }
}

function startChameleonStory() {
  const state = useLouvre.getState();
  if (state.mode !== 'security') return;
  useLouvre.setState({ dialogue: [
    { who: 'Radio', text: 'Control room: a calling card was found taped inside the pyramid.' },
    { who: 'Radio', text: '“Before the doors close, I will take a masterpiece from under your nose. — Le Caméléon”' },
    { who: 'Radio', text: 'Catch his accomplices to work out the target. Look for a yellow hat and a drawing tube.' },
  ] });
  radioCall();
}

function finishIncident(incident: LiveIncident) {
  const state = useLouvre.getState();
  if (incident.id === state.firstIncident) {
    // Witness the consequences, then the shift's main story begins.
    const engine = state.engine;
    setTimeout(() => { const current=useLouvre.getState(); if(current.engine===engine && current.firstIncident===incident.id && current.panel===null) current.setPanel('heritage'); }, 1600);
    setTimeout(() => { if(useLouvre.getState().engine===engine && useLouvre.getState().firstIncident===incident.id) startChameleonStory(); }, 1700);
  }
  const points = Math.round((incident.points ?? 0) * multiplier(state.streak));
  if (incident.guard) state.engine?.recallGuard(incident.guard);
  const camera = incident.type === 'camera';
  useLouvre.setState({
    score: state.score + points,
    guards: state.guards.map(g => g.incident === incident.id ? { ...g, status: 'returning', incident: undefined } : g),
    offline: camera ? state.offline.filter(r => r !== incident.room) : state.offline,
  });
  if (camera) state.engine?.setCameraStatus(incident.room, true);
  sfx.success();
  state.toast(`${incident.id} resolved · +${points} points`, 'good');
}

function resolveSuspect(real: boolean, by: string) {
  const state = useLouvre.getState();
  const heist = state.heist;
  if (!heist || heist.outcome !== 'pending' || !heist.suspects.some(s=>s.real)) return;
  if (!real) {
    useLouvre.setState({ heist: { ...heist, suspects: heist.suspects.filter(s => s.real) } });
    state.engine?.setSuspects(heist.suspects.filter(s => s.real));
    state.toast(`${by === 'chief' ? 'You' : by} questioned a look-alike. Wrong person — the real one is still out there.`, 'bad');
    sfx.error();
    return;
  }
  const caught = heist.caught + 1;
  const revealed = Math.min(3, caught) as Heist['revealed'];
  const detained=heist.suspects.find(s=>s.real)!;
  const corroborated=state.caseNotes.some(n=>n.id===detained.id+'-witness')&&state.caseNotes.some(n=>n.id===detained.id+'-camera');
  useLouvre.setState({ pursuit:null, heist: { ...heist, caught, revealed, suspects: [], sightingUntil: 0, nextSighting:state.time+25 }, score: state.score + 300 + (corroborated?100:0),caseNotes:appendNote(state.caseNotes,{id:detained.id+'-interview',kind:'interview',text:'Accomplice '+caught+' detained. '+(corroborated?'Witness and camera evidence matched.':'No corroborated evidence recorded.')}) });
  if(corroborated)state.toast('Evidence corroborated · +100 points','good');
  state.engine?.setSuspects([]);
  const target = ROOM_BY_ID[heist.target];
  const clue = revealed === 1 ? `the ${target.wing} wing` : revealed === 2 ? `the ${target.wing} wing, Level ${target.level}` : `${roomLabel(heist.target)}`;
  useLouvre.setState({ dialogue: [
    { who: 'Radio', text: `Accomplice detained by ${by === 'chief' ? 'the duty chief' : by}! +300 points.` },
    { who: 'Radio', text: `Under questioning they reveal the target: ${clue}.` },
    ...(revealed === 3 ? [{ who: 'Radio' as const, text: 'Station guards in that room before the heist (shift time 9:00). Use the map → “Send nearest guard”.' }] : []),
  ] });
  sfx.success();
}

function tickSecurity(dt: number, t: number) {
  const state = useLouvre.getState();
  if (state.shiftOver) return;
  let incidents = state.incidents.map(i => tickIncident(i, dt, t));
  const newlyResolved = incidents.filter(i => i.stage === 'resolved' && state.incidents.find(o => o.id === i.id)?.stage !== 'resolved');
  const escalated = incidents.filter(i => i.escalated && !state.incidents.find(o => o.id === i.id)?.escalated);
  let { nextSpawn, serial, offline } = state;
  const active = incidents.filter(i => i.stage !== 'resolved');
  if (t >= nextSpawn && active.length < 4 && t < SHIFT_SECONDS - 40) {
    const incident = spawnIncident(t, serial, random, new Set(active.map(i => i.room)));
    incidents = [...incidents, incident];
    serial += 1;
    nextSpawn = t + nextSpawnDelay(t, random);
    if (incident.type === 'camera') { offline = [...offline, incident.room]; state.engine?.setCameraStatus(incident.room, false); }
    sfx.alarm();
    state.toast(`${incident.id} · ${incident.title} — ${roomLabel(incident.room)}`, incident.severity === 'high' ? 'bad' : 'info');
  }
  // Keep only recent resolved incidents in the list.
  incidents = incidents.filter(i => i.stage !== 'resolved' || t - (i.resolvedAt ?? t) < 6);
  useLouvre.setState({ incidents, nextSpawn, serial, offline });
  newlyResolved.forEach(finishIncident);
  escalated.forEach(i => {
    sfx.error(); state.toast(`${i.id} escalated — no response in time!`, 'bad'); useLouvre.setState({ streak: 0 });
    if (i.type === 'climate') useHeritage.getState().record({ artwork: 'cana', incident: i.id, choice: 'none', informed: useHeritage.getState().knows(CANA_KNOWLEDGE), correct: false, text: CLIMATE_EFFECTS.escalated.text }, CLIMATE_EFFECTS.escalated);
  });

  // Twist: storm power dip.
  if (state.powerCutUntil === 0 && t > 300) {
    useLouvre.setState({ powerCutUntil: t + 70, dialogue: [{ who: 'Radio', text: 'Storm over Paris — a power dip has knocked out a third of the cameras for about a minute.' }] });
    state.engine?.triggerFlicker(3);
    sfx.static();
  }
  // Twist: a traitor among the guards.
  const heist = useLouvre.getState().heist;
  if (heist && !heist.traitor && t > 200) {
    const candidates = state.guards.filter(g => g.status === 'patrol');
    const traitor = candidates[Math.floor(random() * candidates.length)]?.id ?? null;
    useLouvre.setState({ heist: { ...heist, traitor } });
  }
  // Suspect sightings.
  const h = useLouvre.getState().heist;
  if (h && h.outcome === 'pending') {
    if (h.suspects.length && t > h.sightingUntil && !useLouvre.getState().pursuit) {
      state.engine?.setSuspects([]);
      useLouvre.setState({ heist: { ...h, suspects: [], nextSighting: t + 40 } });
      state.toast('The suspect slipped away. Watch for the next sighting.', 'bad');
    } else if (!h.suspects.length && t > h.nextSighting && h.caught < 3 && t < 520) {
      const pool = ROOMS.filter(r => r.number !== undefined && r.level >= 0);
      const available=[...pool];const rooms=[0,1,2].map(()=>available.splice(Math.floor(random()*available.length),1)[0].id);
      const realIndex = Math.floor(random() * 3);
      const looks = sightingLooks(realIndex);
      const suspects = rooms.map((room, i) => ({ id: `S${t.toFixed(0)}-${i}`, room, real: i === realIndex, look: looks[i] }));
      state.engine?.setSuspects(suspects);
      useLouvre.setState({ heist: { ...h, suspects, sightingUntil: t + 75 } });
      sfx.alarm();
      useLouvre.setState({ dialogue: [{ who: 'Radio', text: `Three people in green coats on camera: ${rooms.map(roomLabel).join(', ')}. The accomplice wears ${ACCOMPLICE_DESCRIPTION}. Ask staff, check the feeds, then send a guard.` }] });
    }
    // The heist itself.
    if (t >= 540) {
      const target = h.target;
      const posted = Object.values(useLouvre.getState().guardPos).some(g => g.room === target && g.id !== (h.traitorRevealed ? h.traitor : ''));
      const playerThere = useLouvre.getState().player?.room === target;
      const stopped = posted || playerThere;
      // A theft is visible in the gallery: the work leaves its frame or plinth and a notice takes its place.
      const missingTitle = stopped ? null : state.engine?.setMissing(target) ?? null;
      useLouvre.setState({ pursuit:null, recovery:stopped?'inactive':'investigating', missingTitle, heist: { ...h, outcome: stopped ? 'stopped' : 'stolen', suspects: [] }, score: useLouvre.getState().score + (stopped ? 1500 : -800),
        dialogue: stopped
          ? [{ who: 'Radio', text: `Le Caméléon walked into ${roomLabel(target)} disguised as a restorer, straight into your guards. Arrest made. +1500` }]
          : [{ who: 'Radio', text: `Alarm in ${roomLabel(target)}. ${missingTitle ? `${missingTitle} is gone.` : 'The display is empty.'} Check the case file for a recovery lead. −800` }] });
      state.engine?.setSuspects([]);
      if (stopped) sfx.success(); else sfx.sting();
    }
  }
  if (t >= SHIFT_SECONDS + (useLouvre.getState().recovery==='investigating'?120:0)) {
    useLouvre.setState({ shiftOver: true, panel: 'report' });
    state.engine?.setPaused(true);
  }
}

function collectSeal() {
  const state = useLouvre.getState();
  const story = state.story!;
  const seal = SEALS[story.step];
  if (!seal || state.player?.nearSeal !== seal.id) return;
  sfx.seal();
  const engine = state.engine!;
  const step = story.step + 1;
  let next: Story = { ...story, step, stepStartedAt: state.time, hintShown: false, letters: [...story.letters, seal.letter] };
  for (const event of seal.events) {
    if (event === 'flicker') engine.triggerFlicker(2.5);
    if (event === 'watchers') { next = { ...next, watchers: true }; engine.setWatchers(true); }
    if (event === 'radio-static') sfx.static();
    if (event === 'cameras-dead') next = { ...next, camerasDead: true };
    if (event === 'phantom-cctv') phantomGlimpse();
    if (event === 'reveal') sfx.sting();
  }
  const nextSeal = SEALS[step];
  // Last seal: the Galerie d’Apollon alarm starts pulsing red, so the finale room is lit and easy to find.
  if (!nextSeal) engine.setRoomAlarm(FINALE.room);
  if (nextSeal) {
    const anchor = engine.getAnchor(nextSeal.anchor);
    if (anchor) engine.setSeals([{ id: nextSeal.id, room: nextSeal.room, letter: nextSeal.letter, x: anchor.standX + (anchor.x - anchor.standX) * 0.45, z: anchor.standZ + (anchor.z - anchor.standZ) * 0.45 }]);
  } else {
    engine.setSeals([]);
    next = { ...next, finaleDeadline: state.time + FINALE.seconds };
  }
  useLouvre.setState({ story: next, dialogue: [...seal.found, { who: 'Radio', text: `Hidden letter revealed under UV: “${seal.letter}”. Letters so far: ${next.letters.join(' ')}` }] });
}

function phantomGlimpse() {
  const state = useLouvre.getState();
  const player = state.player;
  if (!player || !state.engine) return;
  const here = ROOM_BY_ID[player.room];
  if (!here) return;
  const [px, pz] = roomCentre(here);
  const nearby = ROOMS.filter(r => r.level === here.level && r.id !== here.id)
    .map(r => ({ r, d: Math.hypot(roomCentre(r)[0] - px, roomCentre(r)[1] - pz) }))
    .filter(e => e.d > 12 && e.d < 40).sort(() => random() - 0.5)[0];
  if (!nearby) return;
  state.engine.showPhantom(nearby.r.id, 7);
  sfx.whisper();
  state.toast(`Something moves in ${roomLabel(nearby.r.id)}…`, 'mystic');
}

function tickStory(dt: number, t: number) {
  const state = useLouvre.getState();
  const story = state.story;
  if (!story || story.ending) return;
  const minutes = story.minutes + dt * MINUTES_PER_SECOND;
  let next: Story = { ...story, minutes };
  if (story.step >= 3 && random() < dt / 45) phantomGlimpse();
  if (minutes >= NIGHT_END_MIN) {
    next = { ...next, ending: 'dawn' };
    useLouvre.setState({ panel: 'report', dialogue: [{ who: 'Radio', text: '06:00 · Dawn. The Phantom has vanished — and so have the Crown Jewels.' }] });
    state.engine?.setPaused(true);
    stopDrone();
  } else if (story.finaleDeadline !== null && t > story.finaleDeadline && state.panel !== 'finale') {
    next = { ...next, ending: 'bad' };
    useLouvre.setState({ panel: 'report', dialogue: [{ who: 'Phantom', text: 'Too late, Chief. Look for me in the legends.' }] });
    state.engine?.setPaused(true);
    stopDrone();
  }
  useLouvre.setState({ story: next });
}

export function storyScore(story: Story, time: number) {
  const remaining = Math.max(0, NIGHT_END_MIN - story.minutes);
  const base = story.ending === 'good' ? 3000 : 0;
  return Math.max(0, Math.round(base + remaining * 4 - story.hits * 150 - story.hints * 100 + story.step * 200 - time * 0.2));
}

export function securityRating() {
  const s = useLouvre.getState();
  const resolved = s.serial - 1 - s.incidents.filter(i => i.stage !== 'resolved').length;
  return rating(s.score, resolved, s.incidents.filter(i => i.escalated).length);
}

export type { Level };

if (typeof window !== 'undefined') (window as unknown as { __louvre: typeof useLouvre }).__louvre = useLouvre;

/** Radio chatter: the crackle, and the guard lifts the handset to answer. */
function radioCall() {
  sfx.radio();
  useLouvre.getState().engine?.playerGesture?.('idle_radio', 3.2);
}
