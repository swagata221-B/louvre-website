import { RECOVERY_OPTIONS } from './mystery';
import { CLIMATE_EVIDENCE, evidenceComplete } from './investigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../app/store';
import { COLLECTIONS, GUIDED_TOUR, HIGHLIGHTS, HIGHLIGHT_BY_ID, LEVELS, LEVEL_NAMES, type Level } from './data';
import { ROOMS, ROOM_BY_ID, STAIRS, describeRoom, findPath, roomsOnLevel, type LouvreRoom } from './layout';
import { LouvreEngine, type LightingMood } from './LouvreEngine';
import { RESPONSES, SHIFT_SECONDS, TYPE_BY_ID, type LiveIncident } from './securitySim';
import { FINALE, NIGHT_END_MIN, SEALS, clockLabel } from './story';
import { currentTourList, multiplier, securityRating, storyScore, useLouvre, pausesSimulation, type TourFilter } from './store';
import { effectsVolume, isMuted, setEffectsVolume, setMuted, sfx } from './sound';
import { COLLECTION, COLLECTION_BY_ROOM } from './textures';
import { TouchControls, useTouch } from './TouchControls';
import { DailyHud, DailyResultPanel, ForensicPanel } from './DailyUI';
import { useDaily } from './dailyStore';
import { score as musicScore, spaceFor, styleFor } from './music';
import { CinematicIntro } from '../cinematic/CinematicIntro';
import { ArtworkInspector, HeritagePanel } from '../heritage/HeritageUI';
import { Explore } from '../heritage/Explore';
import { useHeritage } from '../heritage/heritageStore';
import { MASTERPIECE_IDS, isMasterpiece } from '../heritage/masterpieces';

const WING_COLORS: Record<string, string> = { Richelieu: '#d4a24c', Sully: '#5fb3a1', Denon: '#d0675a', Napoléon: '#9aa7c7' };
const TIPS = [
  'Room numbers glow above every doorway: the first digit tells you the level.',
  'Press V to switch between third-person and first-person views.',
  'Hold Shift to sprint. Scroll to zoom the camera.',
  'The Mona Lisa is in Room 711, behind protective glass in the Salle des États.',
  'Golden floor rings mark staircases and escalators: stand on one and press E.',
  'The Grande Galerie is almost half a kilometre long in reality.',
];
const roomTitle = (id: string) => { const r = ROOM_BY_ID[id]; return r ? (r.number ? `${r.number} · ${r.name}` : r.name) : ''; };
const fmt = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export function LouvreScreen() {
  const briefing = useLouvre(s => s.briefing);
  const mountRef = useRef<HTMLDivElement>(null);
  const mode = useGameStore(s => s.louvreMode);
  const quality = useGameStore(s => s.quality);
  const exit = useGameStore(s => s.exitLouvre);
  const intro = useLouvre(s => s.intro);
  const loading = useLouvre(s => s.loading);
  const panel = useLouvre(s => s.panel);
  const feedRoom = useLouvre(s => s.feedRoom);
  const [failed, setFailed] = useState(false);
  const [tip, setTip] = useState(0);
  const touch = useTouch();

  useEffect(() => {
    const store = useLouvre.getState();
    store.start(mode, quality, useGameStore.getState().intro);
    if (!mountRef.current) return;
    let engine: LouvreEngine;
    try {
      engine = new LouvreEngine(mountRef.current, {
        onPlayer: s => useLouvre.getState().onPlayer(s),
        onGuards: g => useLouvre.getState().onGuards(g),
        onGuardArrived: (id, room) => useLouvre.getState().onGuardArrived(id, room),
        onAutoWalkDone: () => useLouvre.getState().onAutoWalkDone(),
        onLoading: (text, progress) => useLouvre.getState().setLoading(text, progress),
        onCaught: by => useLouvre.getState().onCaught(by),
        onPursuit: (event, id, distance) => useLouvre.getState().onPursuit(event, id, distance),
        onLevelChanged: () => sfx.step(),
      }, mode, quality);
    } catch {
      setFailed(true);
      return;
    }
    useLouvre.getState().attach(engine);
    const timer = window.setInterval(() => useLouvre.getState().tick(0.25), 250);
    return () => { window.clearInterval(timer); useLouvre.getState().detach(); engine.dispose(); };
  }, [mode, quality]);

  // Living Canvas: the masterpieces in the gallery show their simulated condition.
  useEffect(() => {
    if (loading) return;
    const apply = () => { const e = useLouvre.getState().engine; const a = useHeritage.getState().artworks; MASTERPIECE_IDS.forEach(id => e?.setArtworkCondition(id, a[id].condition)); };
    apply();
    return useHeritage.subscribe(apply);
  }, [loading]);

  useEffect(() => {
    const id = window.setInterval(() => setTip(t => (t + 1) % TIPS.length), 3200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const s = useLouvre.getState();
      if (s.loading || s.intro || s.panel === 'inspect' || s.panel === 'explore') return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { e.preventDefault(); s.setPanel(s.panel ? (s.panel === 'report' || s.panel === 'finale' ? s.panel : null) : 'pause'); return; }
      if (pausesSimulation(s.panel)) return;
      if (k === ' ' && s.dialogue.length) { e.preventDefault(); s.advanceDialogue(); return; }
      if (k === ' ' && !s.panel) { e.preventDefault(); s.engine?.jump(); }
      if (s.panel === 'finale') return;
      if (k === 'e') s.interact();
      if (k === 'm') s.setPanel(s.panel === 'map' ? null : 'map');
      if (k === 'tab') { e.preventDefault(); if (s.mode === 'security') s.setPanel(s.panel === 'console' ? null : 'console'); }
      if (k === 'n' && s.mode === 'tour') s.tourNext();
      if (k === 'h') s.setPanel(s.panel === 'help' ? null : 'help');
      if (k === 'u' && s.mode === 'story') s.toggleUV();
      if (k === 'f' && s.mode === 'story') { const on = !(document.body.dataset.torch === 'off'); document.body.dataset.torch = on ? 'off' : 'on'; s.engine?.setTorch(!on); }
      if (/^[1-3]$/.test(k) && s.player?.stairs[Number(k) - 1]) s.useStair(s.player.stairs[Number(k) - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Control tips show for the first moments of a mode, then fade; they stay in the pause menu (Controls).
  const [quiet, setQuiet] = useState(false);
  useEffect(() => { setQuiet(false); const t = setTimeout(() => setQuiet(true), 15000); return () => clearTimeout(t); }, [mode]);

  if (failed) return (
    <main className="lv-fail">
      <h1>This browser cannot open the 3D museum</h1>
      <p>Louvre Guardian needs WebGL 2. Turn on hardware acceleration in the browser settings, or open this page in Chrome, Edge, Firefox or Safari on another device.</p>
      <p>The exhibition and your shift results still work here.</p>
      <div className="lv-fail-actions">
        <a className="primary-button" href="../">Return to the exhibition</a>
        <a className="ghost-button" href="../more/#living-canvas">See your shift results</a>
        <button className="ghost-button" onClick={exit}>Back to menu</button>
      </div>
    </main>
  );

  return (
    <main aria-label="Louvre Guardian game" className={`lv-shell mode-${mode} ${feedRoom ? 'is-feed' : ''} ${touch ? 'touch' : 'desktop'} ${quiet ? 'quiet' : ''} ${briefing ? 'briefing' : ''}`}>
      <h1 className="lv-sr">Louvre Guardian</h1>
      <div className="lv-canvas" ref={mountRef} />
      {!loading && touch && !feedRoom && !panel && <TouchControls />}
      <MusicDirector />
      {mode === 'story' && <div className="lv-vignette" />}
      <CaughtFlash />
      {intro && !loading && <CinematicIntro />}
      {panel === 'explore' && <GameExplore />}
      {panel === 'inspect' && <GameInspector />}
      {loading && (
        <div className="lv-loading">
          <div className="lv-loading-inner">
            <p className="lv-kicker">{mode === 'story' ? 'Night Shift · A mystical thriller' : mode === 'security' ? 'Day Shift · Operation Chameleon' : 'Virtual Tour · Every floor, every room'}</p>
            <h1>LOUVRE <span>GUARDIAN</span></h1>
            <div className="lv-bar"><i style={{ width: `${Math.round(loading.progress * 100)}%` }} /></div>
            <p className="lv-loading-text">{loading.text}</p>
            <p className="lv-tip">{TIPS[tip]}</p>
          </div>
        </div>
      )}
      {!loading && !intro && (
        <>
          <TopBar />
          {mode === 'tour' && <TourHud />}
          {mode === 'security' && <SecurityHud />}
          {mode === 'story' && <StoryHud />}
          {mode === 'daily' && <DailyHud />}
          <Prompt />
          <GpsBanner />
          {!touch && mode !== 'security' && <LookHint />}
          {!touch && mode !== 'security' && <GaitChip />}
          <Minimap />
          {!panel && <Dialogue />}
          {!panel && <ControlsHint touch={touch} />}
          {!panel && <Pursuit />}
          {mode !== 'security' && <NowPlaying />}
          {!panel && <Toasts />}
          {feedRoom && <FeedOverlay />}
          {panel === 'map' && <MapPanel />}
          {panel === 'console' && <ConsolePanel />}
          {panel === 'card' && <CardPanel />}
          {panel === 'pause' && <PausePanel />}
          {panel === 'help' && <HelpPanel />}
          {panel === 'report' && <ReportPanel />}
          {panel === 'finale' && <FinalePanel />}
          {panel === 'forensic' && <ForensicPanel />}
          {panel === 'daily-result' && <DailyResultPanel />}
          {panel === 'credits' && <CreditsPanel />}
          {panel === 'heritage' && <HeritagePanel onClose={() => useLouvre.getState().setPanel(null)} onInspect={id => useLouvre.getState().inspect(id)} />}
        </>
      )}
    </main>
  );
}

/** Picks the score for the current wing and sizes the reverb to the room. */
function MusicDirector() {
  const mode = useLouvre(s => s.mode);
  const room = useLouvre(s => s.player?.room);
  const level = useLouvre(s => s.player?.level ?? 0);
  const loading = useLouvre(s => s.loading);
  const pressure = useLouvre(s => (s.mode === 'security' ? s.incidents.filter(i => i.stage !== 'resolved').length : s.story?.watchers ? 3 : 0));
  const intro = useLouvre(s => s.intro);
  const introScene = useLouvre(s => s.introScene);
  useEffect(() => {
    const r = room ? ROOM_BY_ID[room] : undefined;
    if (intro) {
      musicScore.play(introScene === 'arrival' || introScene === 'approach' ? 'title' : introScene === 'hall' ? 'hall' : introScene === 'breach' || introScene === 'control' ? 'heist' : 'renaissance');
      return;
    }
    if (loading) { musicScore.play('title'); return; }
    musicScore.play(styleFor(mode, r?.collection, level));
    if (r) {
      const [x0, x1, z0, z1] = r.rect;
      const [secs, wet] = spaceFor((x1 - x0) * (z1 - z0), r.height, r.collection === 'courtyard');
      musicScore.setSpace(secs, wet);
    }
  }, [mode, room, level, loading, intro, introScene]);
  useEffect(() => { musicScore.setIntensity(pressure / 4); }, [pressure]);
  return null;
}

function NowPlaying() {
  const room = useLouvre(s => s.player?.room);
  const [label, setLabel] = useState('');
  const [show, setShow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      if (musicScore.label && musicScore.label !== label && musicScore.on) { setLabel(musicScore.label); setShow(true); setTimeout(() => setShow(false), 3800); }
    }, 400);
    return () => clearTimeout(id);
  }, [room, label]);
  return <div className={`lv-nowplaying ${show ? 'on' : ''}`}>♪ {label}</div>;
}

function CaughtFlash() {
  const at = useLouvre(s => s.caughtFlash);
  const [show, setShow] = useState(false);
  useEffect(() => { if (!at) return; setShow(true); const id = setTimeout(() => setShow(false), 1400); return () => clearTimeout(id); }, [at]);
  return show ? <div className="lv-caught" /> : null;
}

function TopBar() {
  const mode = useLouvre(s => s.mode);
  const player = useLouvre(s => s.player);
  const time = useLouvre(s => s.time);
  const score = useLouvre(s => s.score);
  const streak = useLouvre(s => s.streak);
  const stamps = useLouvre(s => s.stamps.length);
  const visited = useLouvre(s => s.visited.length);
  const story = useLouvre(s => s.story);
  const room = player ? ROOM_BY_ID[player.room] : undefined;
  const info = room ? describeRoom(room) : null;
  // Like an open-world game: the room's name appears when you walk in, then gets out of the way.
  const [whereShown, setWhereShown] = useState(true);
  useEffect(() => { setWhereShown(true); const t = setTimeout(() => setWhereShown(false), 4500); return () => clearTimeout(t); }, [room?.id]);
  return (
    <header className="lv-top">
      <div className="lv-brand"><span className="lv-mark">◆</span><div><strong>LOUVRE GUARDIAN</strong><small>{mode === 'tour' ? 'VIRTUAL TOUR' : mode === 'security' ? 'DAY SHIFT · OPERATION CHAMELEON' : mode === 'daily' ? 'DAILY FORGERY HUNT' : 'NIGHT SHIFT · THE SEVEN SEALS'}</small></div></div>
      <div className={`lv-where ${whereShown ? 'show' : ''}`} aria-live="polite">
        {room && <><span style={{ color: WING_COLORS[room.wing] }}>{info!.wingLine.toUpperCase()}</span><strong>{info!.title}</strong><em>{info!.collection.label} · {info!.collection.period}</em></>}
      </div>
      <div className="lv-stats">
        {mode === 'tour' && <><Stat label="Stamps" icon="🏅" value={`${stamps}/${HIGHLIGHTS.length}`} /><Stat label="Rooms explored" icon="🚪" value={`${visited}/${ROOMS.length}`} /></>}
        {mode === 'security' && <><Stat label="Shift" icon="⏱" value={fmt(SHIFT_SECONDS - time)} warn={SHIFT_SECONDS - time < 60} /><Stat label="Score" icon="★" value={score.toLocaleString()} />{streak >= 2 && <Stat label="Streak" icon="🔥" value={streak >= 3 ? `×${multiplier(streak)}` : String(streak)} hot={streak >= 3} />}</>}
        {mode === 'daily' && <DailyStat />}
        {mode === 'story' && story && <><Stat label="Night" icon="🌙" value={clockLabel(story.minutes)} warn={NIGHT_END_MIN - story.minutes < 60} /><Stat label="Seals" icon="◆" value={`${Math.min(story.step, 7)}/7`} hot={story.step >= 6} /></>}
        <button className="lv-icon" aria-label="Pause" title="Pause, settings and sound" onClick={() => useLouvre.getState().setPanel('pause')}>❚❚</button>
      </div>
    </header>
  );
}

function DailyStat() {
  const history = useDaily(s => s.history);
  const verdicts = useDaily(s => s.verdicts);
  return <><Stat label="Checked" icon="✓" value={`${verdicts.filter(Boolean).length}/3`} />{history.streak >= 2 && <Stat label="Streak" icon="🔥" value={String(history.streak)} hot={history.streak >= 3} />}</>;
}

function Stat({ label, value, warn, hot, icon }: { label: string; value: string; warn?: boolean; hot?: boolean; icon?: string }) {
  return <div className={`lv-stat ${warn ? 'warn' : ''} ${hot ? 'hot' : ''}`} title={label}><span className="lv-sr">{label} </span>{icon && <i aria-hidden="true">{icon}</i>}<strong>{value}</strong></div>;
}

function GpsBanner() {
  const gps = useLouvre(s => s.gps);
  const waypoint = useLouvre(s => s.waypoint);
  const player = useLouvre(s => s.player);
  if (!waypoint || !gps || !player) return null;
  const nxt = gps.points[Math.min(1, gps.points.length - 1)];
  const bearing = Math.atan2(nxt[0] - player.x, nxt[1] - player.z);
  const rel = (bearing - player.camYaw) * 180 / Math.PI;
  return (
    <div className="lv-gps">
      <span className="lv-gps-arrow" style={{ transform: `rotate(${-rel}deg)` }}>➤</span>
      <div><strong>{gps.next}</strong><small>{waypoint.label} · {gps.distance} m{gps.rooms ? ` · ${gps.rooms} rooms` : ''}</small></div>
      <button className="lv-x" aria-label="Cancel GPS" onClick={() => useLouvre.getState().clearWaypoint()}>✕</button>
    </div>
  );
}

function GaitChip() {
  const gait = useLouvre(s => s.player?.gait ?? 'Jog');
  const panel = useLouvre(s => s.panel);
  if (panel) return null;
  const icon = gait === 'Sprint' ? '🏃‍♂️💨' : gait === 'Walk' ? '🚶' : '🏃';
  return <div className={`lv-gait gait-${gait.toLowerCase()}`}><b>{icon} {gait}</b><span className="lv-tip">Shift sprint · C walk · Space jump</span></div>;
}

function LookHint() {
  const [locked, setLocked] = useState(false);
  const panel = useLouvre(s => s.panel);
  useEffect(() => {
    const on = () => setLocked(!!document.pointerLockElement);
    document.addEventListener('pointerlockchange', on);
    return () => document.removeEventListener('pointerlockchange', on);
  }, []);
  if (panel) return null;
  return <div className={`lv-look lv-tip ${locked ? 'locked' : ''}`}>{locked ? 'Mouse: look around · Esc: free the cursor' : '🖱 Click the view to look around with the mouse'}</div>;
}

function Prompt() {
  const player = useLouvre(s => s.player);
  const mode = useLouvre(s => s.mode);
  const panel = useLouvre(s => s.panel);
  if (!player || panel) return null;
  const lines: string[] = [];
  if (mode === 'story' && player.nearSeal) lines.push('E · Take the seal');
  else if (player.anchor) lines.push(`E · ${mode === 'tour' ? 'Learn about' : 'Inspect'} ${player.anchor.item.title}`);
  if (player.stairs.length === 1 && !player.anchor && !player.nearSeal) lines.push(`E · ${player.stairs[0].name} to Level ${player.stairs[0].toLevel}`);
  if (player.stairs.length > 1) player.stairs.forEach((s, i) => lines.push(`${i + 1} · ${s.name} → Level ${s.toLevel}`));
  if (!lines.length) return null;
  const touch = document.querySelector('.lv-shell.touch') !== null;
  // On touch screens the big action button already says this; only stair choices need words.
  if (touch && lines.length === 1) return null;
  return <div className="lv-prompt" onClick={() => useLouvre.getState().interact()}>{lines.map(l => <span key={l}>{touch ? l.replace(/^E · /, '👆 ') : l}</span>)}</div>;
}

/** GTA-style chase line: one sentence and the gap, nothing else. */
function Pursuit() {
  const pursuit = useLouvre(s => s.pursuit);
  const ref = useStackHeight<HTMLDivElement>('--lv-pur-h', !!pursuit);
  if (!pursuit) return null;
  const d = Math.round(pursuit.distance);
  return <div ref={ref} className={`lv-pursuit ${d < 4 ? 'close' : d > 22 ? 'far' : ''}`} role="status"><span>Stop the man with the <b>tube</b> · {d} m</span><span className="lv-chase-track" aria-hidden="true"><i style={{width:Math.max(0,Math.min(100,(34-d)/34*100))+'%'}}/></span><small>{d<4?'Almost there':d>22?'He’s getting away':'Keep him in sight · sprint to close the gap'}</small></div>;
}

/** Publishes an element's height as a CSS variable on the HUD shell, so bottom-stacked text never overlaps. */
function useStackHeight<T extends HTMLElement>(name: string, active: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current; const shell = (el?.closest('.lv-shell') ?? document.querySelector('.lv-shell')) as HTMLElement | null;
    if (!shell) return;
    if (!el || !active || typeof ResizeObserver !== 'function') { shell.style.setProperty(name, '0px'); return; }
    const ro = new ResizeObserver(() => shell.style.setProperty(name, `${Math.round(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => { ro.disconnect(); shell.style.setProperty(name, '0px'); };
  }, [name, active]);
  return ref;
}

function Dialogue() {
  const dialogue = useLouvre(s => s.dialogue);
  const mode = useLouvre(s => s.mode);
  const decisionActive = useLouvre(s => s.incidents.some(i=>i.stage === 'verified'));
  const briefing = useLouvre(s => s.briefing);
  const line = dialogue[0];
  // The first alarm's briefing is read in full before its choices appear; later radio calls stay compact during a decision.
  const compact = mode === 'security' && decisionActive && !briefing;
  const ref = useStackHeight<HTMLButtonElement>('--lv-dlg-h', !!line);
  useEffect(() => { if (line) (line.who === 'Phantom' ? sfx.whisper : sfx.radio)(); }, [line]);
  if (!line) return null;
  if (compact) return <button ref={ref} className="lv-radio-compact" onClick={()=>useLouvre.getState().advanceDialogue()} title={line.text}>📻 Radio · {dialogue.length} · Next</button>;
  return (
    <button ref={ref} className={`lv-dialogue who-${line.who.replace('É', 'E').toLowerCase()}`} onClick={() => useLouvre.getState().advanceDialogue()}>
      <span className="lv-speaker">{line.who === 'Radio' ? '📻 RADIO' : line.who.toUpperCase()}</span>
      <p>{line.text}</p>
      <small>{dialogue.length > 1 ? `Tap or Space · continue (${dialogue.length - 1} more)` : briefing ? 'Tap or Space · see your options' : 'Tap or Space · close'}</small>
    </button>
  );
}

/** A short reminder of the controls once the player takes over, matched to keyboard or touch. */
// Engines whose controls hint has been dismissed, so it does not return after a panel closes.
const hintDone = new WeakSet<object>();
function ControlsHint({ touch }: { touch: boolean }) {
  const intro = useLouvre(s => s.intro);
  const ready = useLouvre(s => !s.loading);
  const engine = useLouvre(s => s.engine);
  const [show, setShow] = useState(false);
  // Stays until the guard has walked a few steps (keyboard or joystick) or the first alarm has been
  // answered. No clock: a slow device, or a visitor who reads the radio first, never misses it.
  useEffect(() => {
    if (intro || !ready || !engine || hintDone.has(engine)) return;
    setShow(true);
    const done = () => { hintDone.add(engine); setShow(false); };
    let origin: { x: number; z: number } | null = null;
    let last: { x: number; z: number } | null = null;
    const check = (s: ReturnType<typeof useLouvre.getState>) => {
      if (s.incidents.some(i => i.stage === 'dispatched' || i.stage === 'onScene' || i.stage === 'resolved')) return done();
      const p = s.player;
      if (!p) return;
      // A jump between two snapshots is the game placing the guard (the handover), not walking.
      if (!origin || !last || Math.hypot(p.x - last.x, p.z - last.z) > 2) origin = { x: p.x, z: p.z };
      last = { x: p.x, z: p.z };
      if (Math.hypot(p.x - origin.x, p.z - origin.z) > 1.2) done();
    };
    check(useLouvre.getState());
    return useLouvre.subscribe(check);
  }, [intro, ready, engine]);
  if (!show) return null;
  return <p className="lv-controls-hint" role="status">{touch ? 'Left thumb to move · tap Inspect beside a painting' : 'WASD to move · E to inspect'}</p>;
}

function Toasts() {
  const toasts = useLouvre(s => s.toasts);
  return <div className="lv-toasts">{toasts.map(t => <div key={t.id} className={`lv-toast ${t.tone}`}>{t.text}</div>)}</div>;
}

// ── Tour ────────────────────────────────────────────────────────────────────
function TourHud() {
  const index = useLouvre(s => s.tourIndex);
  const walking = useLouvre(s => s.tourWalking);
  const stamps = useLouvre(s => s.stamps);
  const auto = useLouvre(s => s.tourAuto);
  const voice = useLouvre(s => s.tourVoice);
  const filter = useLouvre(s => s.tourFilter);
  const waypoint = useLouvre(s => s.waypoint);
  const store = useLouvre.getState();
  const list = currentTourList();
  const item = HIGHLIGHT_BY_ID[GUIDED_TOUR[index]];
  const at = Math.max(0, list.indexOf(item.id));
  const done = stamps.includes(item.id);
  const filters: Array<[TourFilter, string]> = [['all', 'All'], ['paintings', 'Paintings'], ['antiquities', 'Sculpture & antiquities'], ['architecture', 'Architecture']];
  const [mini, setMini] = useState(() => typeof window !== 'undefined' && (window.innerWidth < 760 || window.innerHeight < 520));
  if (mini) return (
    <aside className="lv-side lv-tour mini">
      <button className="lv-collapse" onClick={() => setMini(false)} aria-label="Open the tour panel">
        <span className="lv-kicker">Stop {at + 1} of {list.length}</span><b>{item.title}</b><i>▾</i>
      </button>
      <button className="lv-primary" onClick={() => store.tourNext()}>{waypoint?.tourStop ? 'Follow the GPS ➤' : done ? 'Next stop ▶' : 'Show me the way ▶'}</button>
    </aside>
  );
  return (
    <aside className="lv-side lv-tour">
      {typeof window !== 'undefined' && (window.innerWidth < 760 || window.innerHeight < 520) && <button className="lv-x lv-mini-x" aria-label="Minimise" onClick={() => setMini(true)}>▴</button>}
      <div className="lv-chips">{filters.map(([f, l]) => <button key={f} className={f === filter ? 'on' : ''} onClick={() => store.setTourOption({ tourFilter: f })}>{l}</button>)}</div>
      <p className="lv-kicker">Guided route · Stop {at + 1} of {list.length}</p>
      <div className="lv-stop">
        {item.image ? <img src={item.image} alt="" /> : <div className="lv-stop-ph">{item.shape === 'space' ? '🏛' : '🗿'}</div>}
        <div><h2>{item.title}</h2><p className="lv-sub">{item.artist} · {item.date}</p>
          <p className="lv-room" style={{ color: WING_COLORS[ROOM_BY_ID[item.room].wing] }}>{roomTitle(item.room)} · Level {ROOM_BY_ID[item.room].level}</p></div>
      </div>
      <div className="lv-row">
        <button onClick={() => store.tourGo(at - 1)}>◀</button>
        <button className="lv-primary" onClick={() => store.tourNext()}>{waypoint?.tourStop ? (walking ? 'Walking…' : 'Follow the GPS ➤') : done ? 'Next stop ▶' : 'Show me the way ▶'}</button>
        <button onClick={() => store.tourGo(at + 1)}>▶</button>
      </div>
      <div className="lv-row lv-toggles">
        <label><input type="checkbox" checked={auto} onChange={e => store.setTourOption({ tourAuto: e.target.checked })} /> Auto-walk</label>
        <label><input type="checkbox" checked={voice} onChange={e => store.setTourOption({ tourVoice: e.target.checked })} /> 🎧 Audio guide</label>
      </div>
      <div className="lv-stamps">{list.map(id => <i key={id} title={HIGHLIGHT_BY_ID[id].title} className={`${stamps.includes(id) ? 'got' : ''} ${id === item.id ? 'now' : ''}`} />)}</div>
      <p className="lv-hint lv-tip">Purple arrows lead the way · N next stop · M map · E inspect any painting · V first person</p>
    </aside>
  );
}

// ── Security ────────────────────────────────────────────────────────────────
function SecurityHud() {
  const briefing = useLouvre(s => s.briefing);
  const incidents = useLouvre(s => s.incidents);
  const heist = useLouvre(s => s.heist);
  const time = useLouvre(s => s.time);
  const [caseOpen, setCaseOpen] = useState(false);
  const recovery=useLouvre(s=>s.recovery);
  const notes=useLouvre(s=>s.caseNotes);
  const playerRoom=useLouvre(s=>s.player?.room);
  const store=useLouvre.getState();
  const [notesOpen,setNotesOpen]=useState(false);
  useEffect(()=>{if(recovery==='investigating')setCaseOpen(true);},[recovery]);
  const [alarmsOpen, setAlarmsOpen] = useState(true);
  // Let radio subtitles sit just above the bottom alert card, whatever its height.
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = alertRef.current; const shell = el?.closest('.lv-shell') as HTMLElement | null;
    if (!el || !shell || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => shell.style.setProperty('--lv-alert-h', `${Math.round(el.getBoundingClientRect().height)}px`));
    ro.observe(el); return () => { ro.disconnect(); shell.style.setProperty('--lv-alert-h', '0px'); };
  }, []);
  const [expandedIncident, setExpandedIncident] = useState<string | null>(null);
  const first = incidents.find(i=>i.stage !== 'resolved');
  const focused = incidents.find(i=>i.id===expandedIncident && i.stage !== 'resolved') ?? first;
  return (
    <>
      <aside className={`lv-side lv-heist ${caseOpen ? 'case-open' : 'case-closed'}`}>
        <button className="lv-case-toggle" aria-expanded={caseOpen} aria-label={`Case file: ${heist?.caught ?? 0} of 3 accomplices caught${recovery==='investigating'?', recovery lead':recovery==='recovered'?', recovered':heist?.suspects.length ? ', new sighting' : ''}`} onClick={() => setCaseOpen(v => !v)}><span aria-hidden="true">🗂 {heist?.caught ?? 0}/3{(recovery==='investigating' || (!recovery && heist?.suspects.length)) ? <b className="lv-dot" /> : null}</span></button>
        {caseOpen && <div className="lv-case-body">
        <p className="lv-kicker">Le Caméléon</p>
        <div className="lv-heist-grid">
          <div><span>Accomplices</span><strong>{heist?.caught ?? 0}/3</strong></div>
          <div><span>Heist in</span><strong className={540 - time < 60 ? 'warn' : ''}>{heist?.outcome === 'pending' ? fmt(540 - time) : heist?.outcome === 'stopped' ? 'STOPPED' : 'STOLEN'}</strong></div>
        </div>
        <p className="lv-target">Target: {heist ? <TargetClue /> : '—'}</p>
        {heist && heist.suspects.length > 0 && (
          <div className="lv-sighting">
            <p>🟢 Sighting · {fmt(heist.sightingUntil - time)} left</p>
            {heist.suspects.map((s, i) => (
              <div key={s.id} className="lv-sight-row">
                <span>#{i + 1} {roomTitle(s.room)}</span>
                <button onClick={() => { useLouvre.getState().setPanel('console'); useLouvre.getState().viewFeed(s.room); }}>📹</button>
                <button onClick={() => useLouvre.getState().sendGuardTo(s.room)}>Send guard</button>
              </div>
            ))}
          </div>
        )}
        {heist?.suspects.length ? <div className="lv-case-witnesses"><small>Call gallery staff for a description before sending a guard.</small>{heist.suspects.map(s=><button key={s.id} disabled={notes.some(n=>n.id===s.id+'-witness')} onClick={()=>store.recordSuspectEvidence(s.id,'witness')}>Ask staff · {roomTitle(s.room)}</button>)}</div>:null}
        {heist && recovery==='investigating' && <div className="lv-recovery"><strong>Missing masterpiece</strong><p>Visit {roomTitle(heist.target)} and examine the recovery leads.</p>{playerRoom!==heist.target?<button onClick={()=>store.setWaypoint(heist.target)}>Guide me to the gallery</button>:<><button disabled={notes.some(n=>n.id==='recovery-label')} onClick={()=>store.collectRecoveryEvidence('label')}>Examine the display label</button><button disabled={notes.some(n=>n.id==='recovery-witness')} onClick={()=>store.collectRecoveryEvidence('witness')}>Question the attendant</button>{notes.filter(n=>n.kind==='recovery').map(n=><p key={n.id}>{n.text}</p>)}{notes.some(n=>n.id==='recovery-label')&&notes.some(n=>n.id==='recovery-witness')&&RECOVERY_OPTIONS.map(o=><button key={o.id} onClick={()=>store.chooseRecovery(o.id)}>{o.label}</button>)}</>}</div>}
        {recovery==='recovered'&&<p className="lv-good">Object recovered. Finish your shift.</p>}
        {!!notes.length&&<><button className="lv-case-notes-toggle" aria-expanded={notesOpen} onClick={()=>setNotesOpen(v=>!v)}>Evidence log · {notes.length} {notesOpen?'−':'+'}</button>{notesOpen&&<ol className="lv-case-notes">{notes.slice().reverse().map(n=><li key={n.id}>{n.text}</li>)}</ol>}</>}
        <p className="lv-hint lv-tip">Tab console · M map · walk into an alarm room to handle it yourself</p>
        </div>}
      </aside>
      <div ref={alertRef} className={`lv-incidents ${alarmsOpen ? 'alarms-open' : 'alarms-closed'} ${incidents.some(i => i.stage !== 'resolved') ? '' : 'quiet'} ${alarmsOpen && focused?.stage === 'verified' ? 'deciding' : ''}`}>
        <button className="lv-alarm-toggle" aria-expanded={alarmsOpen} onClick={() => setAlarmsOpen(v => !v)}>{(n => `${alarmsOpen && focused?.stage === 'verified' ? 'Later · ' : ''}${n} active alert${n === 1 ? '' : 's'}`)(incidents.filter(i=>i.stage!=='resolved').length)} {alarmsOpen ? '−' : '+'}</button>
        {alarmsOpen && focused && focused.id !== briefing && (focused.stage === 'verified' ? <DecisionBar key={focused.id} incident={focused} /> : <IncidentCard key={focused.id} incident={focused} />)}
        {alarmsOpen && incidents.filter(i=>i.stage!=='resolved' && i.id!==focused?.id).map(i=><button key={i.id} className="lv-queued-alert" onClick={()=>setExpandedIncident(i.id)}>{i.title} · {i.room}</button>)}
        {alarmsOpen && !focused && <div className="lv-calm">All quiet. Patrol the galleries…</div>}
      </div>
    </>
  );
}

function TargetClue() {
  const heist = useLouvre(s => s.heist)!;
  const room = ROOM_BY_ID[heist.target];
  if (heist.revealed === 0) return <em>unknown — catch an accomplice</em>;
  if (heist.revealed === 1) return <strong>{room.wing} wing · level ?</strong>;
  if (heist.revealed === 2) return <strong>{room.wing} wing · Level {room.level}</strong>;
  return <strong className="lv-gold">{roomTitle(room.id)} <button className="lv-mini" onClick={() => useLouvre.getState().sendGuardTo(room.id)}>Stake out</button></strong>;
}

/** Short words for each response, as in a game's choice wheel. The full wording stays in the tooltip. */
const SHORT: Partial<Record<string, [string, string]>> = {
  escort: ['🚧', 'Escort them back'], warn: ['🗣', 'Calm warning'], cordon: ['🚨', 'Cordon off, call bomb squad'], medic: ['⛑', 'Send first aid'],
  technician: ['🔧', 'Send a technician'], lockdown: ['🚪', 'Close the room'], crowd: ['↔', 'Open the overflow route'], reunite: ['🧒', 'Take child to the desk'],
  dismiss: ['✋', 'False alarm'], climate: ['🌬', 'Limit entry, ventilate slowly'], cover: ['🛡', 'Cover the canvas'],
};
const CLIMATE_LONG: Partial<Record<string, string>> = { climate: 'Limit entry and adjust ventilation gradually', lockdown: 'Close the room to visitors', cover: 'Cover the canvas with a moisture barrier', dismiss: 'Watch the sensor; keep the room open' };

/** One decision at a time: a title, a timer, a few short choices. Details only when asked for. */
function DecisionBar({ incident: i }: { incident: LiveIncident }) {
  const time = useLouvre(s => s.time);
  const evidence = useLouvre(s => s.climateEvidence);
  const studied = useHeritage(s => s.knowledge.includes('cana-canvas'));
  const store = useLouvre.getState();
  const [checks, setChecks] = useState(false);
  const left = i.deadlineAt - time;
  const total = Math.max(1, i.deadlineAt - i.createdAt);
  const climate = i.type === 'climate';
  return (
    <section className="lv-decide" role="group" aria-label={`Decide: ${i.title}`}>
      <div className="lv-decide-head">
        <b>{i.title}</b>
        {!i.escalated && <span className={left < 15 ? 'warn' : ''}>{fmt(left)}</span>}
        {i.escalated && <span className="warn">Escalated</span>}
        <i aria-hidden="true" style={{ transform: `scaleX(${Math.max(0, Math.min(1, left / total)).toFixed(3)})` }} />
      </div>
      {checks && climate && (
        <div className="lv-decide-checks">
          <p>{studied ? 'Your notes: canvas moves with humidity. Keep the air stable, never trap moisture on the paint.' : 'Tip: look closer at the Cana (E) for a conservation clue.'}</p>
          {CLIMATE_EVIDENCE.map(e => <div key={e.id}><button type="button" disabled={evidence.includes(e.id)} onClick={() => store.collectClimateEvidence(i.id, e.id)}>{evidence.includes(e.id) ? '✓ ' : ''}{e.label}</button>{evidence.includes(e.id) && <small>{e.finding}</small>}</div>)}
        </div>
      )}
      <div className="lv-decide-opts">
        {i.options.map(o => { const [icon, label] = climate && o === 'dismiss' ? ['👁', 'Just watch the sensor'] : SHORT[o] ?? ['•', RESPONSES[o]]; const long = climate ? CLIMATE_LONG[o] ?? RESPONSES[o] : RESPONSES[o];
          return <button key={o} type="button" title={long} onClick={() => store.classify(i.id, o)}><span aria-hidden="true">{icon}</span>{label}</button>; })}
      </div>
      {climate && <div className="lv-decide-foot">
        <button type="button" aria-expanded={checks} onClick={() => setChecks(v => !v)}>{checks ? 'Hide checks' : `Check first · ${evidence.length}/3`}</button>
      </div>}
    </section>
  );
}

function IncidentCard({ incident: i }: { incident: LiveIncident }) {
  const time = useLouvre(s => s.time);
  const store = useLouvre.getState();
  const left = i.deadlineAt - time;
  const type = TYPE_BY_ID[i.type];
  const studied = useHeritage(s => s.knowledge.includes('cana-canvas'));
  const evidence=useLouvre(s=>s.climateEvidence);
  const [evidenceOpen,setEvidenceOpen]=useState(false);
  const choices: Partial<Record<string,string>> = { climate: 'Limit entry and adjust ventilation gradually', lockdown: 'Close the room to visitors', cover: 'Cover the canvas with a moisture barrier', dismiss: 'Watch the sensor; keep the room open' };
  return (
    <article className={`lv-inc sev-${i.severity} ${i.stage}`}>
      <header>
        <b>{i.id}</b><span>{i.title}</span>
        {i.stage !== 'resolved' && i.stage !== 'onScene' && <em className={left < 15 ? 'warn' : ''}>{i.escalated ? 'ESCALATED' : fmt(left)}</em>}
      </header>
      <p className="lv-inc-room">{roomTitle(i.room)} · L{i.level}</p>
      {i.stage === 'alarm' && <>
        <p>{type.cameraFault ? 'Camera dead — send someone or go in person.' : 'Unconfirmed alarm. Check the camera or send a guard.'}</p>
        <div className="lv-row">
          {!type.cameraFault && <button onClick={() => { store.setPanel('console'); store.viewFeed(i.room); store.select(i.id); }}>📹 View camera</button>}
          <button disabled={!!i.guard} onClick={() => store.dispatch(i.id)}>{i.guard ? `${i.guard} en route` : 'Send nearest guard'}</button>
        </div>
      </>}
      {i.stage === 'verified' && <>
        <p className="lv-inc-detail">{i.type === 'climate' ? 'How will you handle it?' : i.log[i.log.length - 1]?.text}</p>
        {i.type === 'climate' && <aside className={`lv-conservator ${studied ? 'studied' : ''}`}><strong>{studied ? 'Your notes' : 'Tip'}</strong><p>{studied ? 'Canvas moves with humidity: keep the air stable and never trap moisture against the paint.' : 'Look closer at the Cana (E) for a conservation clue.'}</p></aside>}
        {i.type==='climate' && <div className="lv-investigation"><button type="button" className="lv-evidence-toggle" aria-expanded={evidenceOpen} onClick={()=>setEvidenceOpen(v=>!v)}>Investigate · {evidence.length}/3 checks {evidenceOpen?'−':'+'}</button>{evidenceOpen&&<div className="lv-evidence-list"><small>Optional checks · simulated readings</small>{CLIMATE_EVIDENCE.map(e=><div key={e.id}><button type="button" disabled={evidence.includes(e.id)} onClick={()=>store.collectClimateEvidence(i.id,e.id)}>{evidence.includes(e.id)?'✓ ':''}{e.label}</button>{evidence.includes(e.id)&&<p>{e.finding}</p>}</div>)}{evidenceComplete(evidence)&&<p className="lv-good">All checks recorded. Choose your response.</p>}</div>}</div>}
        <div className="lv-options">{i.options.map(o => <button key={o} onClick={() => store.classify(i.id, o)}>{i.type === 'climate' ? choices[o] ?? RESPONSES[o] : RESPONSES[o]}</button>)}</div>
      </>}
      {i.stage === 'classified' && <div className="lv-row"><button className="lv-primary" onClick={() => store.dispatch(i.id)}>Dispatch nearest guard</button><small>or walk there yourself</small></div>}
      {i.stage === 'dispatched' && <p>🛡 {i.guard} is on the way…</p>}
      {i.stage === 'onScene' && i.type==='climate' && <p className="lv-good">Facilities are adjusting the ventilation. Keep the area clear.</p>}
      {i.stage === 'onScene' && <div className="lv-progress"><i style={{ width: `${Math.round(i.progress * 100)}%` }} /><span>Handling on scene…</span></div>}
      {i.stage === 'resolved' && <p className="lv-good">Resolved · +{i.points}</p>}
    </article>
  );
}

function FeedOverlay() {
  const room = useLouvre(s => s.feedRoom)!;
  const incidents = useLouvre(s => s.incidents);
  const pending = incidents.find(i => i.room === room && i.stage === 'alarm');
  const suspects=useLouvre(s=>s.heist?.suspects);
  const notes=useLouvre(s=>s.caseNotes);
  const suspect=suspects?.find(s=>s.room===room);
  const time = useLouvre(s => s.time);
  const r = ROOM_BY_ID[room];
  return (
    <div className="lv-feed" aria-label="Live simulated camera feed">
      <div className="lv-feed-frame" />
      <div className="lv-feed-top"><span className="rec">● REC</span><span>CAM-{r.number ?? r.id.toUpperCase()} · {r.name}</span><span>{clockLabel(9 * 60 + 30 + time / 60 * 10)}</span></div>
      <div className="lv-feed-actions">
        {pending && <button className="lv-primary" onClick={() => useLouvre.getState().confirmOnFeed(pending.id)}>Confirm alarm on camera</button>}
        {suspect&&<button disabled={notes.some(n=>n.id===suspect.id+'-camera')} onClick={()=>useLouvre.getState().recordSuspectEvidence(suspect.id,'camera')}>{notes.some(n=>n.id===suspect.id+'-camera')?'Camera observation saved':'Record camera observation'}</button>}
        <button onClick={() => useLouvre.getState().sendGuardTo(room)}>Send nearest guard here</button>
        <button onClick={() => useLouvre.getState().viewFeed(null)}>Close feed</button>
      </div>
    </div>
  );
}

function ConsolePanel() {
  const guards = useLouvre(s => s.guards);
  const incidents = useLouvre(s => s.incidents);
  const offline = useLouvre(s => s.offline);
  const heist = useLouvre(s => s.heist);
  const feedRoom = useLouvre(s => s.feedRoom);
  const store = useLouvre.getState();
  if (feedRoom) return null;
  const quick = [...new Set([...incidents.filter(i => i.stage !== 'resolved').map(i => i.room), ...(heist?.suspects.map(s => s.room) ?? []), '711', '703', '346', '705', 'hall-napoleon'])].slice(0, 9);
  return (
    <section className="lv-panel lv-console">
      <header><h2>Security Control Room</h2><button className="lv-x" aria-label="Close panel" onClick={() => store.setPanel(null)}>✕</button></header>
      <div className="lv-console-grid">
        <div>
          <h3>Camera wall</h3>
          <div className="lv-camwall">
            {quick.map(room => (
              <button key={room} className={offline.includes(room) ? 'dead' : ''} onClick={() => store.viewFeed(room)}>
                <span>CAM {ROOM_BY_ID[room].number ?? 'HALL'}</span><small>{ROOM_BY_ID[room].name}</small>
              </button>
            ))}
          </div>
          <p className="lv-hint">{ROOMS.length - offline.length}/{ROOMS.length} cameras online · open any room’s camera from the map (M).</p>
        </div>
        <div>
          <h3>Guard roster</h3>
          <table className="lv-table"><tbody>
            {guards.map(g => (
              <tr key={g.id} className={heist?.traitorRevealed && heist.traitor === g.id ? 'traitor' : ''}>
                <td><b>{g.id}</b> {g.name}</td><td>{roomTitle(g.room)}</td><td className={`st-${g.status}`}>{heist?.traitorRevealed && heist.traitor === g.id ? 'ROGUE' : g.status}</td>
              </tr>
            ))}
          </tbody></table>
        </div>
      </div>
    </section>
  );
}

// ── Story ───────────────────────────────────────────────────────────────────
function StoryHud() {
  const story = useLouvre(s => s.story);
  const time = useLouvre(s => s.time);
  const [torch, setTorch] = useState(true);
  useEffect(() => { const id = setInterval(() => setTorch(document.body.dataset.torch !== 'off'), 300); return () => clearInterval(id); }, []);
  if (!story) return null;
  const seal = SEALS[story.step];
  const canHint = time - story.stepStartedAt > 60 && seal && story.step > 0;
  return (
    <aside className="lv-side lv-story">
      <p className="lv-kicker">{story.finaleDeadline !== null ? 'Final objective' : story.step === 0 ? 'Objective' : `Riddle · Seal ${story.step + 1} of 7`}</p>
      {story.finaleDeadline !== null
        ? <><h2>Stop the Phantom</h2><p className="lv-riddle">Reach the Galerie d’Apollon — Room 705, Denon wing, Level 1.</p><p className="lv-countdown">{fmt(story.finaleDeadline - time)}</p></>
        : seal && <><p className="lv-riddle">“{seal.riddle}”</p>
          {story.hintShown ? <p className="lv-hint-on">🕯 {seal.hint}</p> : canHint ? <button className="lv-mini" onClick={() => useLouvre.getState().showHint()}>Reveal a hint (−100)</button> : story.step > 0 && <p className="lv-hint">A hint unlocks in {Math.ceil(60 - (time - story.stepStartedAt))}s · search the map (M)</p>}</>}
      {story.step > 0 && <div className="lv-seals">{SEALS.map((s, i) => <i key={s.id} className={i < story.step ? 'got' : i === story.step ? 'now' : ''}>{i < story.step ? story.letters[i] : '✦'}</i>)}</div>}
      {story.uv && <p className="lv-uv on">U · Ultraviolet lamp ON — hidden marks revealed</p>}
      <p className="lv-hint lv-tip">F torch {torch ? 'on' : 'off'} · {story.watchers ? 'never look away from the marble' : 'E take seal · M map · V first person'}</p>
    </aside>
  );
}

function FinalePanel() {
  const story = useLouvre(s => s.story)!;
  const dialogue = useLouvre(s => s.dialogue);
  const store = useLouvre.getState();
  const [word, setWord] = useState<number[]>([]);
  const letters = story.letters;
  return (
    <section className="lv-panel lv-finale">
      <h2>Galerie d’Apollon</h2>
      {/* The finale pauses the game and hides the subtitle bar, so its lines are read here. */}
      {dialogue.length ? <div className="lv-finale-line" role="status"><p><b>{dialogue[0].who}</b> {dialogue[0].text}</p><button className="lv-primary" autoFocus onClick={() => store.advanceDialogue()}>{dialogue.length > 1 || !story.cryptexSolved || story.badChoice ? 'Continue' : 'Face the thief'}</button></div> : !story.cryptexSolved ? (
        <>
          <p>The shutter panel is locked by a brass cryptex. Arrange the seven letters from the seals.</p>
          <div className="lv-cryptex">{Array.from({ length: 7 }, (_, i) => <span key={i} className={word[i] !== undefined ? 'set' : ''}>{word[i] !== undefined ? letters[word[i]] : ''}</span>)}</div>
          <div className="lv-tiles">{letters.map((l, i) => <button key={i} disabled={word.includes(i)} onClick={() => setWord(w => w.length < 7 ? [...w, i] : w)}>{l}</button>)}</div>
          <div className="lv-row" style={{ justifyContent: 'center' }}>
            <button onClick={() => setWord(w => w.slice(0, -1))}>⌫ Undo</button>
            <button onClick={() => setWord([])}>Clear</button>
            <button className="lv-primary" disabled={word.length < 7} onClick={() => { if (!store.tryCryptex(word.map(i => letters[i]).join(''))) setWord([]); }}>Turn the cryptex</button>
          </div>
        </>
      ) : story.badChoice ? (
        <><p className="lv-bad">{FINALE.bad[story.badChoice]?.[0]?.text}</p><p>He slips through your fingers… but the shutters have not closed yet. You have one more chance.</p><button className="lv-primary" onClick={() => store.retryFinale()}>Try again (−20 minutes)</button></>
      ) : (
        <><p>The masked figure turns toward you, the crown in one gloved hand. What do you do?</p>
          <div className="lv-options">{FINALE.choices.map(c => <button key={c.id} onClick={() => store.finaleChoice(c.id)}>{c.label}</button>)}</div></>
      )}
    </section>
  );
}

// ── Map ─────────────────────────────────────────────────────────────────────
const WING_LABELS: Record<Level, Array<[string, number, number]>> = {
  [-2]: [['HALL NAPOLÉON', 0, -30], ['RICHELIEU', 0, -46], ['DENON', -40, 62], ['SULLY', 52, -12]],
  [-1]: [['RICHELIEU', -10, -60], ['SULLY', 83, -58], ['DENON', -70, 76]],
  0: [['RICHELIEU', -10, -115], ['SULLY', 130, -60], ['DENON', -70, 76], ['COUR NAPOLÉON', 8, 34]],
  1: [['RICHELIEU', -10, -115], ['SULLY', 130, -60], ['DENON', -70, 76]],
  2: [['RICHELIEU', -10, -115], ['SULLY', 130, -60]],
};

function MapPanel() {
  const player = useLouvre(s => s.player);
  const mode = useLouvre(s => s.mode);
  const incidents = useLouvre(s => s.incidents);
  const guardPos = useLouvre(s => s.guardPos);
  const visited = useLouvre(s => s.visited);
  const [level, setLevel] = useState<Level>(player?.level ?? -2);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<[number, number, number, number] | null>(null);
  const drag = useRef<{ x: number; y: number; v: [number, number, number, number] } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const store = useLouvre.getState();
  const rooms = roomsOnLevel(level);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const byArt = HIGHLIGHTS.filter(h => h.title.toLowerCase().includes(q) || h.artist.toLowerCase().includes(q)).map(h => ({ room: h.room, label: `★ ${h.title} — ${roomTitle(h.room)}` }));
    const byRoom = ROOMS.filter(r => String(r.number ?? '').startsWith(q) || r.name.toLowerCase().includes(q) || COLLECTIONS[r.collection].label.toLowerCase().includes(q)).map(r => ({ room: r.id, label: `${roomTitle(r.id)} · L${r.level}` }));
    const byCollection = COLLECTION.filter(w => w.title.toLowerCase().includes(q) || (w.artist ?? '').toLowerCase().includes(q)).map(w => ({ room: w.room, label: `🖼 ${w.title}${w.artist ? ` — ${w.artist}` : ''} · ${roomTitle(w.room)}` }));
    return [...byArt, ...byRoom, ...byCollection].slice(0, 14);
  }, [query]);
  const base = useMemo<[number, number, number, number]>(() => {
    const xs = rooms.flatMap(r => [r.rect[0], r.rect[1]]); const zs = rooms.flatMap(r => [r.rect[2], r.rect[3]]);
    const x0 = Math.min(...xs) - 10; const z0 = Math.min(...zs) - 14;
    return [x0, z0, Math.max(...xs) - x0 + 10, Math.max(...zs) - z0 + 24];
  }, [rooms]);
  useEffect(() => setView(null), [level]);
  const vb = view ?? base;
  const pick = picked ? ROOM_BY_ID[picked] : null;
  const choose = (room: string) => { setPicked(room); setLevel(ROOM_BY_ID[room].level); };
  const waypoint = useLouvre(s => s.waypoint);
  const routeTarget = picked ?? waypoint?.room ?? null;
  const route = useMemo(() => {
    if (!player || !routeTarget || !player.room) return [] as Array<[number, number]>;
    const path = findPath(player.room, routeTarget);
    if (!path) return [];
    const pts: Array<[number, number]> = [[player.x, player.z]];
    for (const step of path) if (step.kind === 'walk' && step.level === level) pts.push([step.x, step.z]);
    return player.level === level ? pts : pts.slice(1);
  }, [player?.room, routeTarget, level]);
  const toSvg = (e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const scale = Math.max(vb[2] / rect.width, vb[3] / rect.height);
    return { scale, x: vb[0] + (e.clientX - rect.left) * scale, y: vb[1] + (e.clientY - rect.top) * scale };
  };
  const onWheel = (e: React.WheelEvent) => {
    const { x, y } = toSvg(e);
    const f = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const w = Math.min(base[2] * 1.4, Math.max(30, vb[2] * f)); const h = w * vb[3] / vb[2];
    setView([x - (x - vb[0]) * w / vb[2], y - (y - vb[1]) * h / vb[3], w, h]);
  };
  const zoomed = vb[2] < base[2] * 0.55;
  return (
    <section className="lv-panel lv-map">
      <header><h2>Plan du musée</h2><input placeholder="Search a room number, artwork or artist…" value={query} onChange={e => setQuery(e.target.value)} /><button className="lv-x" aria-label="Close panel" onClick={() => store.setPanel(null)}>✕</button></header>
      {results.length > 0 && <div className="lv-results">{results.map(r => <button key={r.label} onClick={() => { choose(r.room); setQuery(''); }}>{r.label}</button>)}</div>}
      <nav className="lv-levels">{[...LEVELS].reverse().map(l => <button key={l} className={l === level ? 'on' : ''} onClick={() => setLevel(l)}>{LEVEL_NAMES[l]}</button>)}
        <span className="lv-zoom"><button onClick={() => setView([vb[0] + vb[2] * 0.15, vb[1] + vb[3] * 0.15, vb[2] * 0.7, vb[3] * 0.7])}>＋</button><button onClick={() => setView(null)}>⤢</button></span></nav>
      <div className="lv-map-body">
        <svg ref={svgRef} viewBox={vb.join(' ')} className="lv-map-svg" onWheel={onWheel}
          onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY, v: vb }; }}
          onPointerMove={e => { if (!drag.current) return; const { scale } = toSvg(e); const d = drag.current; setView([d.v[0] - (e.clientX - d.x) * scale, d.v[1] - (e.clientY - d.y) * scale, d.v[2], d.v[3]]); }}
          onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}>
          <defs>
            <pattern id="water" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3 Q1.5 1.5 3 3 T6 3" stroke="#5c8fb8" strokeWidth=".4" fill="none" opacity=".6" /></pattern>
          </defs>
          <rect x={-230} y={76} width={460} height={26} fill="url(#water)" className="lv-seine" />
          <text x={-120} y={92} className="lv-map-river">LA SEINE</text>
          {level !== -2 && <><rect x={90} y={-40} width={80} height={80} className="lv-map-court" /><text x={130} y={2} className="lv-map-courtlabel">COUR CARRÉE</text></>}
          {level !== 0 && level !== -2 && <><rect x={-60} y={-40} width={136} height={80} className="lv-map-court" /><text x={8} y={20} className="lv-map-courtlabel">COUR NAPOLÉON</text></>}
          {(level === 0 || level === -2) && <path d="M-17.7 17.7 L0 -17.7 L17.7 17.7 Z" className="lv-map-pyramid" transform={level === -2 ? '' : ''} />}
          {rooms.map(r => <MapRoom key={r.id} room={r} picked={picked === r.id} seen={visited.includes(r.id)} zoomed={zoomed} onPick={() => setPicked(r.id)} />)}
          {WING_LABELS[level].map(([t, x, y]) => <text key={t} x={x} y={y} className="lv-map-wing">{t}</text>)}
          {rooms.flatMap(r => r.highlights.map(h => ({ h, r }))).map(({ h, r }) => (
            <g key={h} className="lv-map-hl"><circle cx={(r.rect[0] + r.rect[1]) / 2} cy={(r.rect[2] + r.rect[3]) / 2 - 2.5} r={1.4} />
              {zoomed && <text x={(r.rect[0] + r.rect[1]) / 2} y={(r.rect[2] + r.rect[3]) / 2 - 4.6}>{HIGHLIGHT_BY_ID[h].title}</text>}</g>
          ))}
          {STAIRS.flatMap(st => [st.a, st.b]).filter(e => e.level === level).map((e, i) => <g key={i} transform={`translate(${e.x} ${e.z})`}><rect x={-1.6} y={-1.6} width={3.2} height={3.2} rx={0.6} className="lv-map-stair" /><path d="M-0.9 0.8 L0 -0.9 L0.9 0.8" className="lv-map-stair-icon" /></g>)}
          {route.length > 1 && <polyline points={route.map(p => p.join(',')).join(' ')} className="lv-map-route" />}
          {mode === 'security' && incidents.filter(i => i.level === level && i.stage !== 'resolved').map(i => { const r = ROOM_BY_ID[i.room]; return <circle key={i.id} cx={(r.rect[0] + r.rect[1]) / 2} cy={(r.rect[2] + r.rect[3]) / 2} r={4} className={`lv-map-alert sev-${i.severity}`} />; })}
          {mode === 'security' && Object.values(guardPos).filter(g => g.level === level).map(g => <circle key={g.id} cx={g.x} cy={g.z} r={1.8} className="lv-map-guard" />)}
          {player?.level === level && <g transform={`translate(${player.x} ${player.z}) rotate(${-player.yaw * 180 / Math.PI})`}><circle r={5} className="lv-map-me-halo" /><path d="M0 4 L-2.6 -2.6 L0 -1.2 L2.6 -2.6 Z" className="lv-map-me" /></g>}
          <g transform={`translate(${base[0] + base[2] - 12} ${base[1] + 12})`} className="lv-map-north"><circle r={6} /><path d="M0 -4.5 L2 2 L0 1 L-2 2 Z" /><text y={-7}>N</text></g>
        </svg>
        <aside className="lv-map-side">
          {pick ? <>
            <p className="lv-kicker" style={{ color: WING_COLORS[pick.wing] }}>{describeRoom(pick).wingLine}</p>
            <h3>{describeRoom(pick).title}</h3>
            <p className="lv-sub">{COLLECTIONS[pick.collection].label} · {COLLECTIONS[pick.collection].period}</p>
            <p>{COLLECTIONS[pick.collection].blurb}</p>
            {pick.highlights.map(h => <p key={h} className="lv-gold">★ {HIGHLIGHT_BY_ID[h].title} <small>· {HIGHLIGHT_BY_ID[h].artist}</small></p>)}
            {(COLLECTION_BY_ROOM[pick.id] ?? []).length > 0 && <details className="lv-room-works" open={(COLLECTION_BY_ROOM[pick.id] ?? []).length <= 4}>
              <summary>🖼 {(COLLECTION_BY_ROOM[pick.id] ?? []).length} painting{(COLLECTION_BY_ROOM[pick.id] ?? []).length > 1 ? 's' : ''} hung here</summary>
              {(COLLECTION_BY_ROOM[pick.id] ?? []).map(w => <p key={w.ark}>{w.title} <small>· {w.artist ?? 'Unknown artist'}{w.year ? `, ${w.year}` : ''}</small></p>)}
            </details>}
            {route.length > 1 && <p className="lv-hint">Gold dotted line: your route on this level.</p>}
            <div className="lv-col">
              <button className="lv-primary" onClick={() => { store.setWaypoint(pick.id); store.setPanel(null); }}>🧭 Set GPS waypoint</button>
              <button onClick={() => store.walkTo(pick.id)}>Auto-walk here</button>
              {mode === 'tour' && <button onClick={() => store.teleport(pick.id)}>Teleport</button>}
              {mode === 'security' && <><button onClick={() => { store.setPanel('console'); store.viewFeed(pick.id); }}>View camera</button><button onClick={() => store.sendGuardTo(pick.id)}>Send nearest guard</button></>}
            </div>
          </> : <>
            <h3>{LEVEL_NAMES[level]}</h3>
            <p>{rooms.length} rooms on this level. Scroll to zoom, drag to pan, click a room for details. Zoom in to read masterpiece names.</p>
            <ul className="lv-legend">{Object.entries(WING_COLORS).map(([w, c]) => <li key={w}><i style={{ background: c }} />{w === 'Napoléon' ? 'Hall & Cour Napoléon' : `${w} wing`}</li>)}
              <li><i className="lg-star" />Masterpiece</li><li><i className="lg-stair" />Stairs / escalator</li></ul>
          </>}
        </aside>
      </div>
    </section>
  );
}

function MapRoom({ room, picked, seen, zoomed, onPick }: { room: LouvreRoom; picked: boolean; seen: boolean; zoomed: boolean; onPick: () => void }) {
  const [x0, x1, z0, z1] = room.rect;
  const w = x1 - x0; const h = z1 - z0;
  const color = WING_COLORS[room.wing];
  const outdoor = room.collection === 'courtyard';
  return (
    <g onClick={onPick} className={`lv-map-room ${picked ? 'picked' : ''} ${seen ? 'seen' : ''} ${outdoor ? 'outdoor' : ''}`}>
      <rect x={x0 + 0.35} y={z0 + 0.35} width={w - 0.7} height={h - 0.7} rx={0.6} style={{ stroke: color, fill: outdoor ? undefined : `color-mix(in srgb, ${color} ${seen ? 34 : 20}%, #0d1520)` }} />
      {room.number !== undefined && Math.min(w, h) > 5.5 && <text x={x0 + w / 2} y={z0 + h / 2 + (zoomed ? 0.4 : 1.2)} className={zoomed ? 'small' : ''}>{room.number}</text>}
      {zoomed && Math.min(w, h) > 9 && <text x={x0 + w / 2} y={z0 + h / 2 + 3} className="lv-map-rname">{room.name.length > 24 ? `${room.name.slice(0, 22)}…` : room.name}</text>}
    </g>
  );
}

function Minimap() {
  const player = useLouvre(s => s.player);
  const mode = useLouvre(s => s.mode);
  const incidents = useLouvre(s => s.incidents);
  const guardPos = useLouvre(s => s.guardPos);
  const tourIndex = useLouvre(s => s.tourIndex);
  const story = useLouvre(s => s.story);
  const gps = useLouvre(s => s.gps);
  const waypoint = useLouvre(s => s.waypoint);
  const rooms = useMemo(() => player ? roomsOnLevel(player.level) : [], [player?.level]);
  if (!player) return null;
  const R = 46;
  const rot = player.camYaw * 180 / Math.PI - 180;
  const target = mode === 'tour' ? HIGHLIGHT_BY_ID[GUIDED_TOUR[tourIndex]]?.room : mode === 'story' && story?.finaleDeadline !== null ? FINALE.room : mode === 'story' && story?.hintShown ? SEALS[story.step]?.room : undefined;
  return (
    <div className="lv-minimap">
      <svg viewBox={`${player.x - R} ${player.z - R} ${R * 2} ${R * 2}`}>
        <g transform={`rotate(${rot} ${player.x} ${player.z})`}>
        {rooms.map(r => {
          const [x0, x1, z0, z1] = r.rect;
          if (x1 < player.x - R || x0 > player.x + R || z1 < player.z - R || z0 > player.z + R) return null;
          return <rect key={r.id} x={x0 + 0.25} y={z0 + 0.25} width={x1 - x0 - 0.5} height={z1 - z0 - 0.5} className={`mm-room ${r.id === player.room ? 'here' : ''} ${r.id === target ? 'target' : ''}`} style={{ stroke: WING_COLORS[r.wing] }} />;
        })}
        {rooms.filter(r => r.number && Math.abs((r.rect[0] + r.rect[1]) / 2 - player.x) < R && Math.abs((r.rect[2] + r.rect[3]) / 2 - player.z) < R).map(r => <text key={r.id} x={(r.rect[0] + r.rect[1]) / 2} y={(r.rect[2] + r.rect[3]) / 2 + 1} className="mm-num">{r.number}</text>)}
        {mode === 'security' && incidents.filter(i => i.level === player.level && i.stage !== 'resolved').map(i => { const r = ROOM_BY_ID[i.room]; return <circle key={i.id} cx={(r.rect[0] + r.rect[1]) / 2} cy={(r.rect[2] + r.rect[3]) / 2} r={3} className={`lv-map-alert sev-${i.severity}`} />; })}
        {mode === 'security' && Object.values(guardPos).filter(g => g.level === player.level).map(g => <circle key={g.id} cx={g.x} cy={g.z} r={1.4} className="lv-map-guard" />)}
        {gps && gps.level === player.level && gps.points.length > 1 && <polyline points={gps.points.map(p => p.join(',')).join(' ')} className="mm-route" />}
        {waypoint && ROOM_BY_ID[waypoint.room].level === player.level && <circle cx={waypoint.x ?? (ROOM_BY_ID[waypoint.room].rect[0] + ROOM_BY_ID[waypoint.room].rect[1]) / 2} cy={waypoint.z ?? (ROOM_BY_ID[waypoint.room].rect[2] + ROOM_BY_ID[waypoint.room].rect[3]) / 2} r={2.4} className="mm-waypoint" />}
        <g transform={`translate(${player.x} ${player.z}) rotate(${-player.yaw * 180 / Math.PI})`}><path d="M0 3.5 L-2.2 -2.2 L0 -1 L2.2 -2.2 Z" className="lv-map-me" /></g>
        </g>
      </svg>
      <span className="mm-north" style={{ transform: `rotate(${rot}deg) translateY(-96px) rotate(${-rot}deg)` }}>N</span>
      <span className="mm-level">L{player.level}</span>
    </div>
  );
}

// ── Living Masterpieces inside the game ─────────────────────────────────────
function GameInspector() {
  const id = useLouvre(s => s.inspectId);
  const intro = useLouvre(s => s.intro);
  const from = useLouvre(s => s.inspectFrom);
  return <ArtworkInspector id={id} onClose={() => useLouvre.getState().inspect(null)} closeLabel={from === 'explore' ? 'Back to the exhibition' : intro ? 'Back to the opening' : 'Back to the shift'} />;
}
function GameExplore() {
  return <Explore onClose={() => useLouvre.getState().setPanel(null)} onInspect={id => useLouvre.getState().inspect(id, 'explore')} closeLabel="Back to the shift" />;
}

// ── Panels ──────────────────────────────────────────────────────────────────
function CardPanel() {
  const card = useLouvre(s => s.card);
  const mode = useLouvre(s => s.mode);
  const stamps = useLouvre(s => s.stamps);
  const store = useLouvre.getState();
  if (!card) return null;
  const { item } = card;
  const room = ROOM_BY_ID[card.room];
  return (
    <section className="lv-panel lv-card">
      <button className="lv-x" aria-label="Close panel" onClick={() => store.setPanel(null)}>✕</button>
      <div className="lv-card-art" style={item.image ? { backgroundImage: `url(${item.image})` } : { background: `linear-gradient(135deg, ${(item.palette ?? ['#3a2c20', '#b8954c', '#1b2a3a']).slice(0, 3).join(', ')})` }}>
        {!item.image && <span>{item.shape === 'painting' ? '🖼' : item.shape === 'space' ? '🏛' : '🗿'}</span>}
      </div>
      <div className="lv-card-body">
        <p className="lv-kicker" style={{ color: WING_COLORS[room.wing] }}>{roomTitle(room.id)} · {room.wing} · Level {room.level}</p>
        <h2>{item.title}</h2>
        <p className="lv-sub">{item.artist} · {item.date}</p>
        <p>{item.detail}</p>
        {item.link && <p><a className="lv-link" href={item.link} target="_blank" rel="noreferrer">View the official Louvre collection record ↗</a></p>}
        {mode === 'tour' && <p className="lv-gold">{stamps.includes(item.id) ? '✓ Stamped in your passport' : ''}</p>}
        <div className="lv-row">
          {isMasterpiece(item.id) && <button className="lv-primary" onClick={() => store.inspect(item.id as 'mona-lisa' | 'cana')}>Look closer</button>}
          {mode === 'tour' && <button className="lv-primary" onClick={() => store.tourNext()}>Next stop ▶</button>}
          <button onClick={() => store.setPanel(null)}>Close</button>
        </div>
      </div>
    </section>
  );
}


/** Music, sound and full screen live in the pause menu, not on the game screen. */
function QuickToggles() {
  const [music, setMusic] = useState(musicScore.on);
  const [muted, setMutedState] = useState(isMuted());
  const canFull = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;
  return (
    <div className="lv-quick" role="group" aria-label="Sound and screen">
      <button type="button" aria-pressed={music} aria-label={music ? 'Music off' : 'Music on'} onClick={() => { musicScore.setEnabled(!music); setMusic(!music); }}>{music ? '🎵 Music on' : '🎵 Music off'}</button>
      <button type="button" aria-pressed={!muted} aria-label={muted ? 'Unmute' : 'Mute'} onClick={() => { setMuted(!muted); setMutedState(!muted); }}>{muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      {canFull && <button type="button" aria-label="Full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.('landscape').catch(() => {})).catch(() => {}); }}>⛶ Full screen</button>}
    </div>
  );
}

function PausePanel() {
  const exit = useGameStore(s => s.exitLouvre);
  const store = useLouvre.getState();
  return (
    <section className="lv-panel lv-pause">
      <h2>Paused</h2>
      <QuickToggles />
      <Controls />
      <LightingPicker />
      <AudioMixer />
      <div className="lv-col">
        <button className="lv-primary" onClick={() => store.setPanel(null)}>Resume</button>
        <button onClick={() => { store.setPanel(null); useGameStore.getState().restartLouvre(); }}>Restart</button>
        <button onClick={() => store.setPanel('explore')}>Explore the masterpieces</button>
        <button onClick={() => store.setPanel('heritage')}>Heritage report</button>
        <button onClick={() => store.setPanel('credits')}>Credits & about</button>
        <button onClick={exit}>Main menu</button>
        <button onClick={() => { window.location.href = `${import.meta.env.BASE_URL}#exhibition`; }}>Back to Louvre — Beyond the Frame</button>
      </div>
    </section>
  );
}

/** Separate music and sound-effect volumes; both are generated live with Web Audio. */
function AudioMixer() {
  const [musicLevel, setMusicLevel] = useState(() => Math.round(musicScore.level * 100));
  const [fxLevel, setFxLevel] = useState(() => Math.round(effectsVolume() * 100));
  return (
    <div className="lv-mixer">
      <label><span>Music</span><input type="range" min={0} max={100} step={5} value={musicLevel} aria-label="Music volume" onChange={e => { const v = Number(e.target.value); setMusicLevel(v); musicScore.setVolume(v / 100); }} /><output>{musicLevel}%</output></label>
      <label><span>Sound effects</span><input type="range" min={0} max={100} step={5} value={fxLevel} aria-label="Sound effects volume" onChange={e => { const v = Number(e.target.value); setFxLevel(v); setEffectsVolume(v / 100); sfx.footstep(0.6); }} /><output>{fxLevel}%</output></label>
    </div>
  );
}

const LIGHT_MOODS: Array<[LightingMood, string]> = [['day', 'Day'], ['evening', 'Evening'], ['night', 'Night'], ['alarm', 'Alarm drill']];

/** Time-of-day lighting for every mode except the Night Shift story, which keeps its own darkness. */
function LightingPicker() {
  const mode = useLouvre(s => s.mode);
  const engine = useLouvre(s => s.engine);
  const [mood, setMood] = useState<LightingMood>(() => engine?.getLighting() ?? 'day');
  if (mode === 'story' || !engine) return null;
  return (
    <div className="lv-lighting" role="group" aria-label="Museum lighting">
      <span>Lighting</span>
      <div>{LIGHT_MOODS.map(([id, label]) => <button key={id} type="button" aria-pressed={mood === id} onClick={() => { engine.setLighting(id); setMood(id); }}>{label}</button>)}</div>
    </div>
  );
}

function HelpPanel() {
  return <section className="lv-panel lv-pause"><h2>How to play</h2><Controls /><button className="lv-primary" onClick={() => useLouvre.getState().setPanel(null)}>Got it</button></section>;
}

function Controls() {
  const mode = useLouvre(s => s.mode);
  const touch = document.querySelector('.lv-shell.touch') !== null;
  if (touch) {
    const t: Array<[string, string]> = [['Left thumb', 'Drag anywhere on the left to move (push further to run)'], ['Right thumb', 'Swipe to look around'], ['🏃 Sprint', 'Toggle sprinting'], ['⤒ Jump', 'Jump'], ['Inspect', 'Appears next to paintings and stairs'], ['🗺 Map', 'Museum map, search and GPS'], ['👁 View', 'First / third person']];
    return <dl className="lv-controls">{t.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  }
  const rows: Array<[string, string]> = [
    ['WASD / Arrow keys', 'Move (camera-relative) · Shift sprint · C walk/jog'], ['Space', 'Jump'], ['Controller', 'Left stick move · right stick look · A jump · RT sprint'], ['Click + mouse', 'Free look like GTA · Esc frees the cursor'], ['J / L', 'Turn the camera · wheel to zoom'], ['V', 'First / third person'], ['E', 'Inspect · use stairs'], ['M', 'Museum map with search'],
    ...(mode === 'tour' ? [['N', 'Next stop on the guided route']] as Array<[string, string]> : []),
    ...(mode === 'security' ? [['Tab', 'Security control room'], ['Walk in', 'Enter an alarm room to verify it yourself']] as Array<[string, string]> : []),
    ...(mode === 'story' ? [['F', 'Torch on / off'], ['U', 'Ultraviolet lamp: reveals hidden seals and letters'], ['Space', 'Continue dialogue'], ['Watchers', 'They only move when you look away']] as Array<[string, string]> : []),
    ['Esc', 'Pause'],
  ];
  return <dl className="lv-controls">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

function CreditsPanel() {
  const [sources, setSources] = useState<Array<{ ark: string; title: string; commons: string }>>([]);
  useEffect(() => { fetch('/artwork/collection/sources.json').then(r => r.json()).then(setSources).catch(() => setSources([])); }, []);
  return (
    <section className="lv-panel lv-credits">
      <button className="lv-x" aria-label="Close" onClick={() => useLouvre.getState().setPanel('pause')}>✕</button>
      <p className="lv-kicker">Credits & about</p>
      <h2>Louvre Guardian</h2>
      <p>An independent student game by Swagata Mallick with teammate MD. Akhlak Ud Jaman, inspired by the Musée du Louvre. It is not affiliated with or endorsed by the Louvre. The floor plan is simplified; each painting hangs in the room recorded for it in public collection data (Wikidata, using the Louvre’s collection IDs).</p>
      <h3>Images</h3>
      <ul>
        <li>Louvre courtyard photograph: Benh LIEU SONG, <a href="https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>.</li>
        <li>Paintings: public-domain works, photographs from Wikimedia Commons. Each file is listed below with its source page and licence.</li>
        <li>Guard and visitor characters and their animations: Quaternius — Ultimate Modular Men, Ultimate Modular Women and Universal Animation Library 1 &amp; 2, <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0 1.0</a>. Retargeted, recoloured and given uniform details for this game.</li>
        <li>Built with React and Three.js. Sound is generated in the browser.</li>
      </ul>
      <h3>Paintings ({sources.length})</h3>
      <ol className="lv-credit-list">{sources.map(s => <li key={s.ark}><a href={s.commons} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ol>
      <div className="lv-row"><button className="lv-primary" onClick={() => useLouvre.getState().setPanel('pause')}>Back</button></div>
    </section>
  );
}

function ReportPanel() {
  const mode = useLouvre(s => s.mode);
  const score = useLouvre(s => s.score);
  const bestStreak = useLouvre(s => s.bestStreak);
  const heist = useLouvre(s => s.heist);
  const story = useLouvre(s => s.story);
  const time = useLouvre(s => s.time);
  const serial = useLouvre(s => s.serial);
  const exit = useGameStore(s => s.exitLouvre);
  const cana = useHeritage(s => s.artworks.cana.condition);
  const recovery=useLouvre(s=>s.recovery);
  const caseNotes=useLouvre(s=>s.caseNotes);
  if (mode === 'security') {
    const r = securityRating();
    return (
      <section className="lv-panel lv-report">
        <p className="lv-kicker">Shift report · Operation Chameleon</p>
        <div className="lv-case-finale" role="status"><span>{heist?.outcome==='stopped'?'Case closed':recovery==='recovered'?'Masterpiece recovered':'Case unresolved'}</span><h2>{r.title}</h2></div>
        <p className="lv-stars">{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</p>
        <div className="lv-report-grid">
          <div><span>Score</span><strong>{score.toLocaleString()}</strong></div>
          <div><span>Alarms raised</span><strong>{serial - 1}</strong></div>
          <div><span>Best streak</span><strong>{bestStreak}</strong></div>
          <div><span>Le Caméléon</span><strong className={heist?.outcome === 'stopped' ? 'lv-good' : 'lv-bad'}>{heist?.outcome === 'stopped' ? 'Arrested' : 'Escaped'}</strong></div>
          <div><span>The Cana (simulated)</span><strong>{cana}/100</strong></div>
          <div><span>Evidence recorded</span><strong>{caseNotes.length}</strong></div><div><span>Recovery</span><strong>{recovery==='recovered'?'Recovered':heist?.outcome==='stopped'?'Not needed':'Unresolved'}</strong></div>
        </div>
        <div className="lv-row"><button className="lv-primary" onClick={() => useGameStore.getState().restartLouvre()}>Play again</button><button onClick={() => useLouvre.getState().setPanel('heritage')}>Heritage report</button><button onClick={exit}>Main menu</button></div>
      </section>
    );
  }
  if (mode === 'story' && story) {
    const good = story.ending === 'good';
    return (
      <section className={`lv-panel lv-report ${good ? '' : 'bad'}`}>
        <p className="lv-kicker">The Night of the Seven Seals</p>
        <h2>{good ? 'Dawn over the pyramid' : story.ending === 'dawn' ? 'Dawn came too soon' : 'The Phantom escaped'}</h2>
        <p>{good ? 'Victor Lenoir is in custody, Élise Marchand is free, and the Crown Jewels are back in their vitrine.' : 'The legend lives on — and so does the thief. Try again before dawn.'}</p>
        <div className="lv-report-grid">
          <div><span>Score</span><strong>{storyScore(story, time).toLocaleString()}</strong></div>
          <div><span>Seals</span><strong>{Math.min(story.step, 7)}/7</strong></div>
          <div><span>Caught in the dark</span><strong>{story.hits}</strong></div>
          <div><span>Finished at</span><strong>{clockLabel(story.minutes)}</strong></div>
        </div>
        <div className="lv-row"><button className="lv-primary" onClick={() => useGameStore.getState().restartLouvre()}>Play again</button><button onClick={exit}>Main menu</button></div>
      </section>
    );
  }
  return null;
}
