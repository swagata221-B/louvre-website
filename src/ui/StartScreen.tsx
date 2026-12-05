import { useGameStore } from '../app/store';
import { primeAudio } from '../engine/audio';
import { sfx } from '../louvre/sound';
import type { EngineMode, Quality } from '../louvre/LouvreEngine';
import { caseNumber, dayKey, loadHistory, msToNextCase } from '../louvre/daily';
import { score } from '../louvre/music';
import { useEffect, useState } from 'react';

type InstallPrompt = Event & { prompt(): Promise<void> };
let deferredInstall: InstallPrompt | null = null;
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e as InstallPrompt; });

function DailyCard({ onPlay }: { onPlay: (practice: boolean) => void }) {
  const today = dayKey();
  const history = loadHistory();
  const done = history.results[today];
  const [left, setLeft] = useState(msToNextCase());
  useEffect(() => { const id = setInterval(() => setLeft(msToNextCase()), 30000); return () => clearInterval(id); }, []);
  return (
    <article className="lg-mode lg-daily">
      <span className="lg-badge">New case every day · 3 min</span>
      <p className="lg-kicker">Daily puzzle · Forgery Hunt #{caseNumber(today)}</p>
      <h2>Spot the Forgery</h2>
      <p>A forger swapped one of three real paintings for a copy with a single mistake. Track down the suspects, compare them with the catalogue and expose the fake. Same case for everyone today.</p>
      {done
        ? <p className="lg-done">Solved {'★'.repeat(done.stars)}{'☆'.repeat(3 - done.stars)} · 🔥 {history.streak}-day streak · next case in {Math.floor(left / 3600000)}h {Math.floor((left % 3600000) / 60000)}m</p>
        : history.streak > 0 && <p className="lg-done">🔥 {history.streak}-day streak — keep it going</p>}
      <div className="lg-row">
        <button className="primary-button" onClick={() => onPlay(false)}>{done ? 'See today’s result' : 'Solve today’s case'}</button>
        <button className="secondary-button" onClick={() => onPlay(true)}>Practice</button>
      </div>
    </article>
  );
}

const MODES: Array<{ id: EngineMode; kicker: string; title: string; text: string; cta: string; badge: string }> = [
  { id: 'story', kicker: 'Story · Mystical thriller', title: 'Night Shift: The Seven Seals', text: 'Riddles in real masterpieces, a UV lamp, and marble that moves when you look away. Unmask the Phantom before dawn.', cta: 'Begin the night', badge: '20 min · Horror' },
  { id: 'security', kicker: 'Strategy · Security command', title: 'Day Shift: Operation Chameleon', text: 'Command 14 guards across 445 rooms, read the CCTV, catch the accomplices and stop Le Caméléon’s heist.', cta: 'Start the shift', badge: '10 min · Tactics' },
  { id: 'tour', kicker: 'Explore · Virtual visit', title: 'Virtual Tour of the Louvre', text: 'Walk every floor from the medieval moat to the Mona Lisa, or follow the guided route to 40 masterpieces.', cta: 'Enter the museum', badge: 'Free roam' },
];

export function StartScreen() {
  const startGame = useGameStore((state) => state.startGame);
  const startLouvre = useGameStore((state) => state.startLouvre);
  const quality = useGameStore((state) => state.quality);
  const setQuality = useGameStore((state) => state.setQuality);
  const email = useGameStore((state) => state.email);
  const cloudStatus = useGameStore((state) => state.cloudStatus);
  const [canInstall, setCanInstall] = useState(!!deferredInstall);
  useEffect(() => { score.play('title'); }, []);
  useEffect(() => {
    const on = () => setCanInstall(true);
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  const playDaily = (practice: boolean) => {
    try { sessionStorage.setItem('lg-daily-practice', practice ? '1' : '0'); } catch { /* optional */ }
    primeAudio(); sfx.prime(); startLouvre('daily');
  };
  return (
    <main className="start-screen lg-menu">
      <div className="lg-hero">
        <p className="eyebrow">Musée du Louvre · Paris · 5 levels · 3 wings · 445 rooms</p>
        <h1>Louvre Guardian</h1>
        <p className="lead">Protect the world’s most visited museum by day — and survive it by night.</p>
      </div>
      <div className="lg-stage" aria-hidden="true"><span>Cour Napoléon · Musée du Louvre</span></div>
      <div className="lg-modes">
        <DailyCard onPlay={playDaily} />
        {MODES.map(mode => (
          <article key={mode.id} className={`lg-mode lg-${mode.id}`}>
            <span className="lg-badge">{mode.badge}</span>
            <p className="lg-kicker">{mode.kicker}</p>
            <h2>{mode.title}</h2>
            <p>{mode.text}</p>
            <button className="primary-button" onClick={() => { primeAudio(); sfx.prime(); startLouvre(mode.id); }}>{mode.cta}</button>
          </article>
        ))}
      </div>
      <div className="lg-bottom">
        <div className="lg-quality">
          <span>Graphics</span>
          {(['low', 'medium', 'high'] as Quality[]).map(q => <button key={q} className={q === quality ? 'on' : ''} onClick={() => setQuality(q)}>{q === 'high' ? 'High (HD + glow)' : q === 'medium' ? 'Medium' : 'Low'}</button>)}
        </div>
        <details className="lg-classic">
          <summary>Classic mission · Operation Quiet Gallery (Room 711)</summary>
          <div className="briefing-grid">
            <div><span>Assignment</span><strong>Operation Quiet Gallery</strong></div>
            <div><span>Location</span><strong>Room 711</strong></div>
            <div><span>Operator</span><strong>{email}</strong></div>
            <div><span>Persistence</span><strong>{cloudStatus === 'demo' ? 'Demo memory' : 'Supabase cloud'}</strong></div>
          </div>
          <button className="primary-button" onClick={() => { primeAudio(); startGame(); }}>Begin patrol</button>
          <button className="secondary-button" onClick={() => { primeAudio(); startGame(true); }}>Start priority shift</button>
          <p className="controls-line">WASD move · Shift sprint · drag to look · E interact · M map · Tab dashboard · Esc pause</p>
        </details>
      </div>
      {canInstall && <button className="lg-install" onClick={async () => { await deferredInstall?.prompt(); deferredInstall = null; setCanInstall(false); }}>📲 Install the game on this device</button>}
      <p className="lg-credit">Fan-made educational game, not affiliated with the Musée du Louvre · Photo: Benh LIEU SONG, <a href="https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg" target="_blank" rel="noreferrer">CC BY-SA 3.0</a> · Paintings: public domain via Wikimedia Commons</p>
    </main>
  );
}
