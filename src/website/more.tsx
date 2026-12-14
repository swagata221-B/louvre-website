import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Guide, Timeline } from './Exhibition';
import { LivingCanvas } from './LivingCanvas';
import { Cursor } from './Cursor';
import { startSmoothScroll } from './smooth';
import '../heritage/heritage.css';
import './website.css';

// The second page: the parts of the exhibition you come back to, kept off the main journey.
const GAME_URL = '/play/';

function More() {
  useEffect(() => startSmoothScroll(), []);
  return (
    <div className="bf bf-more">
      <Cursor />
      <header className="bf-top">
        <a className="bf-brand" href="../">Louvre <span>Beyond the Frame</span></a>
        <nav className="bf-top-nav" aria-label="Site">
          <a href="../">The journey</a>
          <a href="#history">Timeline</a>
          <a href="#guide">Guide</a>
          <a href="#living-canvas">Living Canvas</a>
          <a className="bf-play-link" href={GAME_URL}>Play</a>
        </nav>
      </header>
      <main id="top">
        <section className="bf-more-head" aria-labelledby="bf-more-title">
          <p className="bf-room">Room 711 · Salle des États</p>
          <h1 id="bf-more-title" className="bf-h2">More from Room 711</h1>
          <p className="bf-lede">Five centuries of the room’s history, a guide to ask questions, and the Living Canvas that shows how your shifts changed the paintings.</p>
        </section>
        <div id="history" />
        <Timeline />
        <div id="guide" />
        <Guide />
        <LivingCanvas play={GAME_URL} />
        <footer className="bf-foot">
          <p><strong>Louvre — Beyond the Frame</strong> is a fan-made educational project by Swagata Mallick, not affiliated with or endorsed by the Musée du Louvre.</p>
          <p><a href="../">Back to the journey</a></p>
        </footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><More /></StrictMode>);
