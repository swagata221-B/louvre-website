import { LearningStudy } from './LearningStudy';
import { useEffect, useState } from 'react';
import { ArtworkInspector } from '../heritage/HeritageUI';
import type { ArtworkId } from '../heritage/heritageStore';
import { setMuted, sound } from '../heritage/sound';
import { ArtworkStory, Invitation, Layers, Quiz } from './Exhibition';
import { Restore } from './Restore';
import { Film } from './Film';
import { MonaGaze } from './MonaGaze';
import { Catalogue } from './Catalogue';
import { Loader } from './Loader';
import { Room3D } from './Room3D';
import { GrandeGalerie } from './GrandeGalerie';
import { VisitorMap } from './VisitorMap';
import { MuseumMap, closeMap, openMapRoute } from './MuseumMap';
import { parseMapHash } from './museum';
import { toArrival, toGalerie, walkIntoRoom711 } from './journey';
import { Cursor } from './Cursor';
import { holdScroll, scrollToY, startSmoothScroll } from './smooth';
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
  // The museum map is part of the URL (#louvre, #louvre-denon, #louvre-room-711): refresh, deep links and Back work.
  const [mapRoute, setMapRoute] = useState(() => parseMapHash(location.hash));
  // Heading for Denon on the map starts loading the 3D Grande Galerie at once.
  useEffect(() => { if (mapRoute && (mapRoute.wing === 'Denon' || mapRoute.stop === 'grande-galerie' || mapRoute.stop === 'room-711')) dispatchEvent(new Event('bf:preload-galerie')); }, [mapRoute]);
  useEffect(() => {
    const on = () => setMapRoute(parseMapHash(location.hash));
    addEventListener('hashchange', on); addEventListener('popstate', on);
    return () => { removeEventListener('hashchange', on); removeEventListener('popstate', on); };
  }, []);
  /** Leaves the map for a place on the page; Back from there returns to the map's last stop. */
  const leaveMap = (hash: string, then: () => void) => {
    history.replaceState(null, '', hash || location.pathname + location.search);
    setMapRoute(null);
    requestAnimationFrame(() => requestAnimationFrame(then));
  };
  // Sound starts off: browsers allow audio only after a tap or click.
  const [muted, setMutedState] = useState(true);
  useEffect(() => { setMuted(true); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('bf-locked', !!inspect);
    holdScroll(!!inspect);
  }, [inspect]);
  useEffect(() => startSmoothScroll(), []);
  // Opening Chapters moves focus into it (the map's first stop); Escape returns to the toggle.
  useEffect(() => { if (menu) document.querySelector<HTMLElement>('#bf-index button, #bf-index a')?.focus(); }, [menu]);
  const toggleSound = async () => { if(!muted){setStopAmbience(null);setMuted(true);setMutedState(true);return;}setAudioError(false);try {const stop=await startAmbience();setStopAmbience(()=>stop);setMuted(false);setMutedState(false);sound.prime();sound.chime();}catch{setAudioError(true);setMuted(true);setMutedState(true);} };

  return (
    <div className="bf">
      <Cursor />
      <header className="bf-top">
        <div className="bf-reading" aria-hidden="true" style={{ transform: `scaleX(${reading})` }} />
        <a className="bf-brand" href="#top">Louvre <span>Beyond the Frame</span></a>
        <nav className="bf-top-nav" aria-label="Site">
          <button className="bf-menu-toggle" type="button" aria-expanded={menu} aria-controls="bf-index" onClick={() => setMenu(v => !v)}>Chapters</button>
          <button type="button" className="bf-nav-explore" onClick={() => openMapRoute({})}>Explore</button>
          <a href="#exhibition">Collections</a>
          <a className="bf-nav-wide" href="more/#architecture">History</a>
          <a href="#restore">Conservation</a>
          <a href="more/#living-canvas">Living Canvas</a>
          <a className="bf-nav-wide" href="more/#about">About</a>
          <button type="button" onClick={toggleSound} aria-pressed={!muted}>{muted ? <><span className="bf-nav-long">Enable sound</span><span className="bf-nav-short">Sound</span></> : <><span className="bf-nav-long">Sound on</span><span className="bf-nav-short">Sound ✓</span></>}</button>
          <a className="bf-play-link" href={GAME_URL}>Play<span className="bf-nav-long"> Guardian</span></a>
        </nav>
      {menu && <nav id="bf-index" className="bf-index" aria-label="Journey chapters" onKeyDown={e => { if (e.key === 'Escape') { setMenu(false); document.querySelector<HTMLElement>('.bf-menu-toggle')?.focus(); } }}><VisitorMap onPick={() => setMenu(false)} /><button type="button" className="bf-index-louvre" onClick={() => { setMenu(false); openMapRoute({}); }}><span>Map</span>Explore the whole Louvre: Denon, Sully, Richelieu</button>{[["#top","01","The arrival"],["#exhibition","02","The masterpieces"],["#cana","03","The Wedding Feast"],["#conservation","04","The painting remembers"],["#restore","05","Restore a masterpiece"],["#quiz","06","Test your eye"],["#learning-study","07","Learning assessment"],["#guardian","08","Become the Guardian"],["more/#palace","09","The palace and its wings"],["more/#history","10","Timeline, guide and Living Canvas"]].map(([href,n,label]) => <a key={href} href={href} onClick={() => setMenu(false)}><span>{n}</span>{label}</a>)}</nav>}
      </header>
      {audioError && <p className="bf-audio-error" role="alert">Audio could not start. Tap Enable sound again or check browser audio permissions.</p>}
      <main id="top">
        <Loader />
        <Film />
        <div className="bf-study-entry"><a className="bf-link" href="more/#living-canvas">Living Canvas — check your painting after a shift</a> <a className="bf-link" href="#learning-study">Participating in the optional learning study? Start the pre-test before exploring.</a></div>
        <GrandeGalerie onEnterRoom={() => { const r = document.querySelector<HTMLElement>('.bf-room3d'); if (r) { history.pushState(null, '', '#room711-entrance'); scrollToY(r.getBoundingClientRect().top + scrollY + 1, matchMedia('(prefers-reduced-motion: reduce)').matches, 2.2); } }} />
        <div id="exhibition" />
        <Room3D playUrl={GAME_URL}>
          <details className="bf-r3-details">
            <summary>Explore the paintings</summary>
            <p>Simplified 3D model. Scroll to walk, drag to look around, or tap a stop.</p>
            <p className="bf-count" aria-live="polite">Your discoveries: {mona.found + cana.found} / {mona.total + cana.total}</p>
            <div className="bf-collection-grid">
              <a className="bf-collection-card" href="#mona-story"><img src="/artwork/mona-lisa.jpg" alt="" loading="lazy" decoding="async" /><span>01 · Leonardo da Vinci</span><strong>Mona Lisa</strong><small>{mona.found} / {mona.total} discovered · Explore →</small></a>
              <a className="bf-collection-card" href="#cana"><img src="/artwork/wedding-at-cana.jpg" alt="" loading="lazy" decoding="async" /><span>02 · Paolo Veronese</span><strong>The Wedding Feast at Cana</strong><small>{cana.found} / {cana.total} discovered · Explore →</small></a>
            </div>
          </details>
        </Room3D>
        <div id="mona-story" />
        <Catalogue playHref={GAME_URL} />
        <ArtworkStory id="mona-lisa" onInspect={setInspect} intro="Lisa Gherardini, painted by Leonardo over many years. She hangs behind glass in the middle of the room. Scroll to look closer." />
        <MonaGaze />
        <div id="cana" />
        <ArtworkStory id="cana" onInspect={setInspect} intro="Opposite the Mona Lisa hangs Veronese’s enormous banquet scene, with about 130 figures. Scroll to see the details." />
        <div id="conservation" />
        <Layers onPlay={GAME_URL} livingCanvas="more/#living-canvas" />
        <Restore />
        <div id="quiz" />
        <Quiz />
        <LearningStudy play={GAME_URL} />
        <div id="guardian" />
        <Invitation href={GAME_URL} />
        <footer className="bf-foot">
          <p><strong>Louvre — Beyond the Frame</strong> is an independent student project by Swagata Mallick, not affiliated with or endorsed by the Musée du Louvre.</p>
          <p>Louvre photograph: Benh LIEU SONG, <a href="https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>. The approach, the hall, the corridor, the doors and the galleries (including Salle des États) are cinematic reconstructions, not photographs of the museum. Paintings: public-domain reproductions from Wikimedia Commons. The reconstructed room includes illustrative artwork placements, not an exact record of the Louvre’s display. Historical notes cite their sources.</p>
          <p><a href="more/#palace">The palace and its wings</a> · <a href="more/#architecture">From fortress to museum</a> · <a href="more/#about">About, credits and sources</a> · <a href={GAME_URL}>Play Louvre Guardian</a></p>
        </footer>
      </main>
      {mapRoute && <MuseumMap wing={mapRoute.wing} stop={mapRoute.stop} onClose={closeMap} onWalkInto={() => leaveMap('#room711-entrance', walkIntoRoom711)} onArrival={() => leaveMap('', toArrival)} onGalerie={() => leaveMap('', toGalerie)} />}
      {inspect && <ArtworkInspector id={inspect} onClose={() => setInspect(null)} closeLabel="Back to the exhibition" />}
    </div>
  );
}
