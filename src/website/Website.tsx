import { useEffect, useState } from 'react';
import { ArtworkInspector } from '../heritage/HeritageUI';
import type { ArtworkId } from '../heritage/heritageStore';
import { setMuted, sound } from '../heritage/sound';
import { ArtworkStory, Conservation, Guide, Invitation, Quiz, Timeline } from './Exhibition';
import { Film } from './Film';

// Louvre — Beyond the Frame. A standalone cinematic museum website.
// It imports nothing from the Louvre Guardian game; the game lives at /play/
// and loads only when a visitor chooses to play.

export const GAME_URL = '/play/';

export function Website() {
  const [inspect, setInspect] = useState<ArtworkId | null>(null);
  // Sound starts off: browsers allow audio only after a tap or click.
  const [muted, setMutedState] = useState(true);
  useEffect(() => { setMuted(true); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('bf-locked', !!inspect);
  }, [inspect]);
  const toggleSound = () => { const m = !muted; if (!m) sound.prime(); setMuted(m); setMutedState(m); };

  return (
    <div className="bf">
      <header className="bf-top">
        <a className="bf-brand" href="#top">Louvre <span>Beyond the Frame</span></a>
        <nav className="bf-top-nav" aria-label="Site">
          <a href="#exhibition">Exhibition</a>
          <a href="#guide">Guide</a>
          <button type="button" onClick={toggleSound} aria-pressed={!muted}>{muted ? 'Sound off' : 'Sound on'}</button>
          <a className="bf-play-link" href={GAME_URL}>Play</a>
        </nav>
      </header>
      <main id="top">
        <Film />
        <div id="exhibition" />
        <ArtworkStory id="mona-lisa" onInspect={setInspect} intro="Lisa Gherardini, painted by Leonardo over many years. Behind glass in the middle of the room, she is the most visited painting in the world. Scroll to look closer." />
        <ArtworkStory id="cana" onInspect={setInspect} intro="Across the room hangs a feast of about 130 figures, almost ten metres wide. Scroll to walk along the table." />
        <Conservation onPlay={GAME_URL} />
        <Timeline />
        <div id="guide" />
        <Guide />
        <Quiz />
        <Invitation href={GAME_URL} />
        <footer className="bf-foot">
          <p><strong>Louvre — Beyond the Frame</strong> is a fan-made educational project by Swagata Mallick, not affiliated with or endorsed by the Musée du Louvre.</p>
          <p>Louvre photograph: Benh LIEU SONG, <a href="https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>. The approach, the hall, the doors and the galleries are cinematic reconstructions made with AI image generation, not photographs of the museum. Paintings: public-domain reproductions from Wikimedia Commons. Historical notes cite their sources.</p>
        </footer>
      </main>
      {inspect && <ArtworkInspector id={inspect} onClose={() => setInspect(null)} closeLabel="Back to the exhibition" />}
    </div>
  );
}
