import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Guide, Timeline } from './Exhibition';
import { LivingCanvas } from './LivingCanvas';
import { About, PalaceTimeline, WingMap } from './Palace';
import { Cursor } from './Cursor';
import { startSmoothScroll } from './smooth';
import '../heritage/heritage.css';
import './website.css';

// The second page: the parts of the exhibition you come back to, kept off the main journey.
const GAME_URL = '/play/';

const SECTIONS: Array<[string, string]> = [['../', 'The journey'], ['#palace', 'The palace'], ['#architecture', 'From fortress to museum'], ['#history', 'Timeline'], ['#guide', 'Guide'], ['#living-canvas', 'Living Canvas'], ['#about', 'About and credits']];

function More() {
  useEffect(() => startSmoothScroll(), []);
  const [menu, setMenu] = useState(false);
  return (
    <div className="bf bf-more">
      <Cursor />
      <header className="bf-top">
        <a className="bf-brand" href="../">Louvre <span>Beyond the Frame</span></a>
        <nav className="bf-top-nav" aria-label="Site">
          <button className="bf-sections-toggle" type="button" aria-expanded={menu} aria-controls="bf-sections" onClick={() => setMenu(v => !v)}>Sections</button>
          <a href="../">The journey</a>
          <a href="#palace">The palace</a>
          <a href="#history">Timeline</a>
          <a href="#guide">Guide</a>
          <a href="#living-canvas">Living Canvas</a>
          <a className="bf-play-link" href={GAME_URL}>Play</a>
        </nav>
        {menu && (
          <nav id="bf-sections" className="bf-sections" aria-label="Sections on this page" onKeyDown={e => { if (e.key === 'Escape') { setMenu(false); document.querySelector<HTMLElement>('.bf-sections-toggle')?.focus(); } }}>
            {SECTIONS.map(([href, label]) => <a key={href} href={href} onClick={() => setMenu(false)}>{label}</a>)}
          </nav>
        )}
      </header>
      <main id="top">
        <section className="bf-more-head" aria-labelledby="bf-more-title">
          <p className="bf-room">Room 711 · Salle des États</p>
          <h1 id="bf-more-title" className="bf-h2">Beyond Room 711</h1>
          <p className="bf-lede">The palace around the room, five centuries of its history, a guide to ask questions, and the Living Canvas that shows how your shifts changed the paintings.</p>
        </section>
        <WingMap playHref={GAME_URL} />
        <PalaceTimeline />
        <div id="history" />
        <Timeline />
        <div id="guide" />
        <Guide />
        <LivingCanvas play={GAME_URL} />
        <About />
        <footer className="bf-foot">
          <p><strong>Louvre — Beyond the Frame</strong> is an independent student project by Swagata Mallick with teammate MD. Akhlak Ud Jaman, not affiliated with or endorsed by the Musée du Louvre.</p>
          <p><a href="../">Back to the journey</a> · <a href="#about">Credits and sources</a></p>
        </footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><More /></StrictMode>);
