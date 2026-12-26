import { FormEvent, useEffect, useState, useRef } from 'react';
import { useGameStore } from '../app/store';
import { primeAudio } from '../engine/audio';
import { caseNumber, dayKey, msToNextCase } from '../louvre/daily';
import { score } from '../louvre/music';
import { sfx } from '../louvre/sound';
import { useHeritage } from '../heritage/heritageStore';
import './title.css';

const TEASERS = [
  '445 rooms on five floors, and 231 real paintings hanging where they really hang.',
  'Every night a forger slips one fake onto the walls. Can you spot the mistake?',
  'After closing time, the marble statues only move when you look away.',
  'Le Caméléon has promised to steal a masterpiece before the doors close.',
  'Walk it like an open-world game, on your phone, tablet or laptop.',
];

// The gallery wall. One of these is today's "forgery": watch it closely.
const WALL = [
  { src: '/artwork/la-belle-ferronniere.jpg', title: 'La Belle Ferronnière', room: '710' },
  { src: '/artwork/mona-lisa.jpg', title: 'Mona Lisa', room: '711' },
  { src: '/artwork/lacemaker.jpg', title: 'The Lacemaker', room: '837' },
  { src: '/artwork/liberty.jpg', title: 'Liberty Leading the People', room: '700' },
  { src: '/artwork/money-changer.jpg', title: 'The Moneylender and His Wife', room: '814' },
];

function guardName() {
  try {
    const saved = localStorage.getItem('lg-guard-name');
    if (saved) return saved;
    const name = `Guard ${1000 + Math.floor(Math.random() * 9000)}`;
    localStorage.setItem('lg-guard-name', name);
    return name;
  } catch { return 'Guard 7741'; }
}

export function LoginScreen() {
  const signIn = useGameStore((state) => state.signIn);
  const loading = useGameStore((state) => state.loading);
  const error = useGameStore((state) => state.error);
  const cloudStatus = useGameStore((state) => state.cloudStatus);
  const [name, setName] = useState(guardName);
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [teaser, setTeaser] = useState(0);
  const [left, setLeft] = useState(msToNextCase());
  const connected = cloudStatus === 'connected';

  useEffect(() => {
    const id = setInterval(() => setTeaser(t => (t + 1) % TEASERS.length), 4200);
    const clock = setInterval(() => setLeft(msToNextCase()), 30000);
    // Browsers only allow sound after a tap or key press: start the theme on the first one.
    const wake = () => { primeAudio(); sfx.prime(); score.play('title'); };
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    return () => { clearInterval(id); clearInterval(clock); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  }, []);

  // The website's Room 711 'Begin the night shift' opens /play/?mode=night: the title screen goes
  // straight into Night Shift (story mode). A guest starts at once; a cloud sign-in still asks first.
  const wantsNight = typeof location !== 'undefined' && new URLSearchParams(location.search).get('mode') === 'night';
  const autoStarted = useRef(false);
  // A newcomer is told what the button does: the first shift, not a menu of modes.
  const firstTime = useHeritage(st => st.decisions.length === 0);
  useEffect(() => {
    if (!wantsNight || connected || autoStarted.current) return;
    autoStarted.current = true;
    void submit(null, 'night');
  }, [wantsNight, connected]);

  async function submit(event: FormEvent | null, next: 'intro' | 'menu' | 'night' = wantsNight ? 'night' : 'intro') {
    event?.preventDefault();
    primeAudio(); sfx.prime(); score.play('title');
    const clean = name.trim() || 'Guard';
    try { localStorage.setItem('lg-guard-name', clean); } catch { /* optional */ }
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'guard';
    await signIn(connected ? email : `${slug}@louvre-guardian.local`, password);
    // The cinematic opening leads straight into the first shift; the menu holds every other mode.
    const after = useGameStore.getState();
    if (!after.error && after.screen === 'menu' && next === 'intro') after.startIntro();
    if (!after.error && after.screen === 'menu' && next === 'night') after.startLouvre('story');
  }

  const n = caseNumber(dayKey());
  const h = Math.floor(left / 3600000); const m = Math.floor((left % 3600000) / 60000);
  return (
    <main className="title-screen">
      <div className="title-photo" aria-hidden="true" />
      <div className="title-shade" aria-hidden="true" />

      <section className="title-copy" aria-labelledby="title-name">
        <p className="title-kicker">After hours at the world’s most visited museum</p>
        <h1 id="title-name" className="title-name"><span>Louvre</span><span>Guardian</span></h1>
        <p className="title-teaser" key={teaser}>{TEASERS[teaser]}</p>

        <form onSubmit={submit} className="title-form">
          {connected && (
            <div className="title-fields">
              <label>Email<input value={email} onChange={e => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
              <label>Password<input value={password} onChange={e => setPassword(e.target.value)} type="password" autoComplete="current-password" required /></label>
            </div>
          )}
          <button className="title-play" disabled={loading} type="submit">
            <span className="title-play-icon" aria-hidden="true">▶</span>
            {loading ? 'Opening the doors…' : wantsNight ? (connected ? 'Sign in and begin the night shift' : 'Begin the night shift') : connected ? 'Sign in and play' : firstTime ? 'Start your first shift' : 'Start your shift'}
          </button>
          {!connected && (
            <p className="title-guard">
              Playing as{' '}
              {editing
                ? <input className="title-guard-input" value={name} maxLength={24} autoFocus onChange={e => setName(e.target.value)} onBlur={() => setEditing(false)} aria-label="Guard name" />
                : <button type="button" className="title-guard-name" onClick={() => setEditing(true)}>{name} <span aria-hidden="true">✎</span></button>}
            </p>
          )}
          <button type="button" className="title-modes" disabled={loading} onClick={e => void submit(e as unknown as FormEvent, 'menu')}>Choose another game mode</button>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>

        <p className="title-live"><i aria-hidden="true" /> Forgery Hunt #{n} is open. The next case arrives in {h}h {m}m.</p>
      </section>

      <div className="title-wall" aria-label="Paintings on the gallery wall">
        {WALL.map((w, i) => (
          <figure key={w.src} className={`title-frame ${i === 2 ? 'suspect' : ''}`} style={{ ['--i' as string]: i }}>
            <div className="title-canvas" style={{ backgroundImage: `url(${w.src})` }} />
            <figcaption>{w.title}<small>Room {w.room}</small></figcaption>
          </figure>
        ))}
      </div>

      <footer className="title-foot">
        <span>Plays on phone, tablet and laptop. Add it to your home screen to play like an app.</span>
        <span>An independent student game, not affiliated with the Musée du Louvre. Photo: Benh LIEU SONG, CC BY-SA 3.0.</span>
      </footer>
    </main>
  );
}
