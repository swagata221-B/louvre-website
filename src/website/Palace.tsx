import { useState } from 'react';
import { PALACE_SOURCES, PALACE_TIMELINE, PLAN, REACH_LABEL, WINGS, type WingId } from './palace';

// The palace around Room 711: a schematic plan of the three wings, the building's history,
// and the credits for the whole project. Plain HTML and one inline SVG: no WebGL needed.

const SHAPES: Record<WingId, { d: string; label: [number, number] }> = {
  richelieu: { d: 'M60 78 H560 V142 H60 Z', label: [300, 116] },
  sully: { d: 'M560 78 H748 V342 H560 Z M606 126 V294 H702 V126 Z', label: [654, 362] },
  denon: { d: 'M60 278 H560 V342 H60 Z', label: [190, 318] },
};

export function WingMap({ playHref }: { playHref: string }) {
  const [pick, setPick] = useState<WingId>('denon');
  const [hover, setHover] = useState<WingId | null>(null);
  const wing = WINGS.find(w => w.id === pick)!;
  return (
    <section id="palace" className="bf-palace" aria-labelledby="bf-palace-title">
      <div className="bf-palace-head">
        <p className="bf-room">The palace</p>
        <h2 id="bf-palace-title" className="bf-h2">One room in a palace of three wings</h2>
        <p className="bf-lede">Room 711 sits in the Denon wing. The museum fills three wings named after three figures from French history, on five levels. Choose a wing to see what it holds.</p>
      </div>
      <div className="bf-palace-body">
        <figure className="bf-plan">
          <svg viewBox="0 0 800 420" role="img" aria-labelledby="bf-plan-desc">
            <desc id="bf-plan-desc">Schematic plan of the Louvre, not to scale. The Richelieu wing runs along the north side, the Denon wing along the Seine to the south, and the Sully wing surrounds the Cour Carrée to the east. The glass pyramid stands in the Cour Napoléon between them.</desc>
            <text x="300" y="52" className="bf-plan-street">Rue de Rivoli</text>
            <text x="300" y="398" className="bf-plan-street">The Seine</text>
            {WINGS.map(w => (
              <g key={w.id} className={`bf-plan-wing${pick === w.id ? ' is-on' : ''}${hover === w.id ? ' is-hover' : ''}`}
                onClick={() => setPick(w.id)} onPointerEnter={() => setHover(w.id)} onPointerLeave={() => setHover(null)} aria-hidden="true">
                <path d={SHAPES[w.id].d} fillRule="evenodd" />
                <text x={SHAPES[w.id].label[0]} y={SHAPES[w.id].label[1]}>{w.name}</text>
              </g>
            ))}
            <text x="654" y="216" className="bf-plan-court">Cour Carrée</text>
            <text x="300" y="250" className="bf-plan-court">Cour Napoléon</text>
            <path d="M380 222 L420 222 L400 186 Z" className="bf-plan-pyramid" />
            <g className="bf-plan-711" aria-hidden="true"><circle cx="372" cy="310" r="7" /><text x="388" y="318">Room 711</text></g>
          </svg>
          <figcaption>Schematic plan, not to scale. Wing contents from the <a href={PLAN.url} target="_blank" rel="noreferrer">{PLAN.label}</a>.</figcaption>
        </figure>
        <div className="bf-wing">
          <div className="bf-wing-pick" role="group" aria-label="Choose a wing">
            {WINGS.map(w => <button key={w.id} type="button" aria-pressed={pick === w.id} onClick={() => setPick(w.id)} onFocus={() => setHover(w.id)} onBlur={() => setHover(null)}>{w.name}</button>)}
          </div>
          <div className="bf-wing-panel" aria-live="polite">
            <h3>The {wing.name} wing</h3>
            <p className="bf-wing-named">Named after {wing.namedFor} {wing.note}</p>
            <dl className="bf-wing-levels">
              {wing.levels.map(l => <div key={l.level}><dt>{l.level}</dt><dd>{l.collections}</dd></div>)}
            </dl>
            <h4>Highlights</h4>
            <ul className="bf-wing-highlights">
              {wing.highlights.map(h => (
                <li key={h.title}><span>{h.title}</span> <small>{h.room}</small> <em className={`bf-reach bf-reach-${h.reach}`}>{REACH_LABEL[h.reach]}</em></li>
              ))}
            </ul>
            <p className="bf-wing-cta">
              {wing.id === 'denon' && <a className="bf-btn" href="../#exhibition">Enter Room 711</a>}
              <a className={wing.id === 'denon' ? 'bf-link' : 'bf-btn'} href={playHref}>Walk the {wing.name} wing in the Virtual Tour</a>
            </p>
          </div>
        </div>
      </div>
      <p className="bf-palace-key"><b>How far you can go:</b> Room 711 is a detailed 3D room on this site. The game’s Virtual Tour lets you walk every floor of a simplified model of the museum, with the works named above in their rooms. Everything else here is a preview of the collections, with links to the Louvre.</p>
    </section>
  );
}

export function PalaceTimeline() {
  return (
    <section id="architecture" className="bf-arch" aria-labelledby="bf-arch-title">
      <p className="bf-room">Architecture and history</p>
      <h2 id="bf-arch-title" className="bf-h2">From fortress to museum</h2>
      <p className="bf-lede">Eight centuries of building, from a fortress on the edge of Paris to a glass pyramid in its centre.</p>
      <ol className="bf-arch-list">
        {PALACE_TIMELINE.map(e => (
          <li key={e.year}>
            <p className="bf-arch-year">{e.year}</p>
            <div>
              <h3>{e.title}</h3>
              <p>{e.text}</p>
              <a href={e.source.url} target="_blank" rel="noreferrer">{e.source.label}</a>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function About() {
  return (
    <section id="about" className="bf-about" aria-labelledby="bf-about-title">
      <p className="bf-room">About the project</p>
      <h2 id="bf-about-title" className="bf-h2">Learn a painting, then protect it</h2>
      <div className="bf-about-grid">
        <div>
          <p className="bf-lede">Louvre — Beyond the Frame is a student project made for InnovArt 2027. The website teaches two paintings in Room 711. The game, Louvre Guardian, puts you on a security shift in the same room. Living Canvas shows what your decisions did.</p>
          <p>Made by Swagata Mallick, Computer Science and Engineering, Military Institute of Science and Technology, Bangladesh. It is a fan-made educational project and is not affiliated with or endorsed by the Musée du Louvre.</p>
        </div>
        <div>
          <h3>Credits</h3>
          <ul className="bf-about-list">
            <li>Paintings: public-domain reproductions from <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia Commons</a>.</li>
            <li>Photograph of the Louvre at dusk: Benh LIEU SONG, <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a>.</li>
            <li>The approach, the hall, the corridor, the doors and the galleries are AI-generated cinematic reconstructions, labelled on screen. They are not photographs of the museum.</li>
            <li>Game characters and animation: Quaternius, CC0.</li>
            <li>Typefaces: Cinzel and Cormorant Garamond, SIL Open Font License.</li>
            <li>Music and sound are generated in the browser.</li>
          </ul>
        </div>
        <div>
          <h3>Sources</h3>
          <ul className="bf-about-list">
            {PALACE_SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.label}</a></li>)}
            <li><a href="https://www.louvre.fr/en/explore/the-palace/from-the-mona-lisa-to-the-wedding-feast-at-cana" target="_blank" rel="noreferrer">Louvre — From the Mona Lisa to the Wedding Feast at Cana</a></li>
          </ul>
        </div>
      </div>
    </section>
  );
}
