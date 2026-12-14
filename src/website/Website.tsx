import { LearningStudy } from './LearningStudy';
import { LivingCanvas } from './LivingCanvas';
import { RoomView } from './RoomView';
import { useEffect, useState } from 'react';
import { ArtworkInspector } from '../heritage/HeritageUI';
import type { ArtworkId } from '../heritage/heritageStore';
import { setMuted, sound } from '../heritage/sound';
import { ArtworkStory, Conservation, Guide, Invitation, Layers, Quiz, Timeline } from './Exhibition';
import { Film } from './Film';
import { MonaGaze } from './MonaGaze';
import { Catalogue } from './Catalogue';
import { Loader } from './Loader';
import { startAmbience } from './ambience';
import { knowledgeFor, useHeritage } from '../heritage/heritageStore';

// Louvre — Beyond the Frame. A standalone cinematic museum website.
// It imports nothing from the Louvre Guardian game; the game lives at /play/
// and loads only when a visitor chooses to play.

export const GAME_URL = '/play/';

export function Website() {
  const [menu, setMenu] = useState(false);
  const knowledge = useHeritage(s => s.knowledge);
  const mona = knowledgeFor('mona-lisa', knowledge);
  const cana = knowledgeFor('cana', knowledge);
  const [stopAmbience, setStopAmbience] = useState<(() => void) | null>(null);
  const [audioError,setAudioError]=useState(false);
  useEffect(() => () => { stopAmbience?.(); }, [stopAmbience]);
  const [reading, setReading] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setReading(Math.min(1, Math.max(0, window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight))))); };
    window.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update); update();
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  const [inspect, setInspect] = useState<ArtworkId | null>(null);
  // Sound starts off: browsers allow audio only after a tap or click.
  const [muted, setMutedState] = useState(true);
  useEffect(() => { setMuted(true); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('bf-locked', !!inspect);
  }, [inspect]);
  const toggleSound = async () => { if(!muted){setStopAmbience(null);setMuted(true);setMutedState(true);return;}setAudioError(false);try {const stop=await startAmbience();setStopAmbience(()=>stop);setMuted(false);setMutedState(false);sound.prime();sound.chime();}catch{setAudioError(true);setMuted(true);setMutedState(true);} };

  return (
    <div className="bf">
      <header className="bf-top">
        <div className="bf-reading" aria-hidden="true" style={{ transform: `scaleX(${reading})` }} />
        <a className="bf-brand" href="#top">Louvre <span>Beyond the Frame</span></a>
        <nav className="bf-top-nav" aria-label="Site">
          <button className="bf-menu-toggle" type="button" aria-expanded={menu} aria-controls="bf-index" onClick={() => setMenu(v => !v)}>Chapters</button>
          <a href="#exhibition">Exhibition</a>
          <a href="#guide">Guide</a>
          <a href="#living-canvas">Living Canvas</a>
          <button type="button" onClick={toggleSound} aria-pressed={!muted}>{muted ? 'Enable sound' : 'Sound on'}</button>
          <a className="bf-play-link" href={GAME_URL}>Play</a>
        </nav>
      {menu && <nav id="bf-index" className="bf-index" aria-label="Journey chapters" onKeyDown={e => { if (e.key === 'Escape') setMenu(false); }}>{[["top","01","The arrival"],["exhibition","02","The masterpieces"],["cana","03","The Wedding Feast"],["conservation","04","The painting remembers"],["history","05","Five centuries"],["guide","06","Museum guide"],["quiz","07","Test your eye"],["living-canvas","08","Living Canvas"],["learning-study","09","Learning assessment"],["guardian","10","Become the Guardian"]].map(([id,n,label]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}><span>{n}</span>{label}</a>)}</nav>}
      </header>
      {audioError && <p className="bf-audio-error" role="alert">Audio could not start. Tap Enable sound again or check browser audio permissions.</p>}
      <main id="top">
        <Loader />
        <Film />
        <div className="bf-study-entry"><a className="bf-link" href="#living-canvas">Living Canvas — check your painting after a shift</a> <a className="bf-link" href="#learning-study">Participating in the optional learning study? Start the pre-test before exploring.</a></div>
        <div id="exhibition" />
        <section className="bf-collection" aria-labelledby="bf-collection-title"><RoomView />
          <div className="bf-collection-heading"><p className="bf-room">The collection · Room 711</p><h2 id="bf-collection-title" className="bf-h2">Inside Room 711</h2><p className="bf-lede">Explore the two paintings before your first shift. What you learn here may help you on duty.</p><p className="bf-count" aria-live="polite">Your discoveries: {mona.found + cana.found} / {mona.total + cana.total}</p></div>
          <div className="bf-collection-grid">
            <a className="bf-collection-card" href="#mona-story"><img src="/artwork/mona-lisa.jpg" alt="" loading="lazy" decoding="async" /><span>01 · Leonardo da Vinci</span><strong>Mona Lisa</strong><small>{mona.found} / {mona.total} discovered · Explore →</small></a>
            <a className="bf-collection-card" href="#cana"><img src="/artwork/wedding-at-cana.jpg" alt="" loading="lazy" decoding="async" /><span>02 · Paolo Veronese</span><strong>The Wedding Feast at Cana</strong><small>{cana.found} / {cana.total} discovered · Explore →</small></a>
          </div>
        </section>
        <div id="mona-story" />
        <Catalogue playHref={GAME_URL} />
        <ArtworkStory id="mona-lisa" onInspect={setInspect} intro="Lisa Gherardini, painted by Leonardo over many years. Behind glass in the middle of the room, she is the most visited painting in the world. Scroll to look closer." />
        <MonaGaze />
        <div id="cana" />
        <ArtworkStory id="cana" onInspect={setInspect} intro="Opposite the Mona Lisa hangs Veronese’s enormous banquet scene, with about 130 figures. Scroll to see the details." />
        <div id="conservation" />
        <Layers />
        <Conservation onPlay={GAME_URL} />
        <div id="history" />
        <Timeline />
        <div id="guide" />
        <Guide />
        <div id="quiz" />
        <Quiz />
        <LivingCanvas play={GAME_URL} />
        <LearningStudy play={GAME_URL} />
        <div id="guardian" />
        <Invitation href={GAME_URL} />
        <footer className="bf-foot">
          <p><strong>Louvre — Beyond the Frame</strong> is a fan-made educational project by Swagata Mallick, not affiliated with or endorsed by the Musée du Louvre.</p>
          <p>Louvre photograph: Benh LIEU SONG, <a href="https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>. The approach, the hall, the corridor, the doors and the galleries (including Salle des États) are cinematic reconstructions made with AI image generation, not photographs of the museum. Paintings: public-domain reproductions from Wikimedia Commons. The reconstructed room includes illustrative artwork placements, not an exact record of the Louvre’s display. Historical notes cite their sources.</p>
        </footer>
      </main>
      {inspect && <ArtworkInspector id={inspect} onClose={() => setInspect(null)} closeLabel="Back to the exhibition" />}
    </div>
  );
}
