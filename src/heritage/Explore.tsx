import { useEffect, useRef, useState } from 'react';
import { sound as sfx } from './sound';
import type { ArtworkId } from './heritageStore';
import { conditionFilter } from './conservation';
import { knowledgeFor, useHeritage } from './heritageStore';
import { ARTISTS, QUIZ, SUGGESTED, TIMELINE, askGuide, type GuideAnswer } from './learning';
import { MASTERPIECES, MASTERPIECE_IDS } from './masterpieces';

// Beyond the Frame: the cultural path. Visitors can explore the masterpieces,
// their history and conservation without ever playing the security game.

type Tab = 'works' | 'timeline' | 'quiz' | 'guide';

export interface ExploreProps { onClose: () => void; onInspect: (id: ArtworkId) => void; closeLabel?: string; guardian?: { label: string; onClick: () => void } }

/** Compact exhibition overlay used inside the game (the website has its own full exhibition). */
export function Explore({ onClose, onInspect, closeLabel = 'Back', guardian }: ExploreProps) {
  const knowledge = useHeritage(s => s.knowledge);
  const artworks = useHeritage(s => s.artworks);
  const [tab, setTab] = useState<Tab>('works');
  const close = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [close]);

  return (
    <section className="bx" role="dialog" aria-modal="true" aria-labelledby="bx-title">
      <header className="bx-head">
        <div>
          <h2 id="bx-title" className="bx-title">Beyond the Frame</h2>
          <p className="bx-tag">Experience the art. Discover its history. Become its protector.</p>
        </div>
        <div className="bx-actions">
          <button type="button" className="bx-quiet" onClick={close}>{closeLabel}</button>
          {guardian && <button type="button" className="bx-guardian" onClick={guardian.onClick}>{guardian.label}</button>}
        </div>
      </header>
      <p className="bx-credit">Backdrop: cinematic reconstruction, AI-generated image</p>
      <nav className="bx-tabs" role="tablist" aria-label="Explore">
        {([['works', 'The masterpieces'], ['timeline', 'Timeline'], ['quiz', 'Quiz'], ['guide', 'Ask the guide']] as Array<[Tab, string]>).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <div className="bx-body">
        {tab === 'works' && (
          <div className="bx-works">
            {MASTERPIECE_IDS.map(id => {
              const m = MASTERPIECES[id]; const k = knowledgeFor(id, knowledge);
              const artist = ARTISTS[id === 'mona-lisa' ? 0 : 1];
              return (
                <article key={id} className={`bx-work bx-${id}`}>
                  <button type="button" className="bx-frame" onClick={() => onInspect(id)} aria-label={`Look closer at ${m.title}`}>
                    <img src={m.image} alt="" style={{ filter: conditionFilter(artworks[id].condition) }} />
                  </button>
                  <div className="bx-text">
                    <p className="bx-artist">{artist.name}<span>{artist.life}</span></p>
                    <h3>{m.title}</h3>
                    <p className="bx-meta">{m.date}. {m.medium}, {m.size}</p>
                    <p>{m.summary}</p>
                    <p className="bx-bio">{artist.text}</p>
                    <div className="bx-row">
                      <button type="button" className="bx-primary" onClick={() => onInspect(id)}>Look closer</button>
                      <span className="bx-progress">{k.found} of {k.total} details discovered</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {tab === 'timeline' && (
          <ol className="bx-timeline">
            {TIMELINE.map(t => (
              <li key={t.year + t.text} className={t.artwork ? `on-${t.artwork}` : ''}>
                <time>{t.year}</time>
                <p>{t.text}</p>
                <a href={t.sources[0].url} target="_blank" rel="noreferrer">{t.sources[0].label}</a>
              </li>
            ))}
          </ol>
        )}
        {tab === 'quiz' && <Quiz />}
        {tab === 'guide' && <Guide />}
      </div>
    </section>
  );
}

function Quiz() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const done = i >= QUIZ.length;
  if (done) {
    return (
      <div className="bx-quiz">
        <h3>{score} of {QUIZ.length}</h3>
        <p>{score === QUIZ.length ? 'Every answer right. You are ready for the night shift.' : 'Look closer at the paintings and the timeline, then try again.'}</p>
        <button type="button" className="bx-primary" onClick={() => { setI(0); setPicked(null); setScore(0); }}>Try again</button>
      </div>
    );
  }
  const q = QUIZ[i];
  return (
    <div className="bx-quiz">
      <p className="bx-count">Question {i + 1} of {QUIZ.length}</p>
      <h3>{q.prompt}</h3>
      <div className="bx-options">
        {q.options.map((o, n) => (
          <button key={o} type="button" disabled={picked !== null}
            className={picked === null ? '' : n === q.answer ? 'right' : n === picked ? 'wrong' : ''}
            onClick={() => { setPicked(n); if (n === q.answer) { setScore(s => s + 1); sfx.chime(); } else sfx.error(); }}>{o}</button>
        ))}
      </div>
      {picked !== null && (
        <div className="bx-explain" role="status">
          <p><strong>{picked === q.answer ? 'Right.' : 'Not quite.'}</strong> {q.explain}</p>
          <p className="bx-src">Source: {q.source.url.startsWith('http') ? <a href={q.source.url} target="_blank" rel="noreferrer">{q.source.label}</a> : q.source.label}</p>
          <button type="button" className="bx-primary" onClick={() => { setI(i + 1); setPicked(null); }}>{i + 1 < QUIZ.length ? 'Next question' : 'See your score'}</button>
        </div>
      )}
    </div>
  );
}

function Guide() {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Array<{ q: string; a: GuideAnswer }>>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true); setQ('');
    const a = await askGuide(question);
    setLog(l => [...l, { q: question, a }]);
    setBusy(false);
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 30);
  };
  return (
    <div className="bx-guide">
      <p className="bx-model">The guide answers only from this exhibition’s verified notes and shows its source. If the notes don’t cover a question, it says so.</p>
      <div className="bx-chips">{SUGGESTED.map(s => <button key={s} type="button" onClick={() => void ask(s)}>{s}</button>)}</div>
      <div className="bx-log" aria-live="polite">
        {log.map((e, n) => (
          <div key={n} className="bx-turn">
            <p className="bx-q">{e.q}</p>
            <p className="bx-a">{e.a.text}</p>
            {e.a.passages[0] && <p className="bx-src">From: {e.a.passages[0].title} · <a href={e.a.passages[0].source.url} target="_blank" rel="noreferrer">{e.a.passages[0].source.label}</a></p>}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form className="bx-ask" onSubmit={e => { e.preventDefault(); void ask(q); }}>
        <label htmlFor="bx-q" className="bx-sr">Ask the museum guide</label>
        <input id="bx-q" value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about the paintings, the artists or their protection" maxLength={300} />
        <button type="submit" className="bx-primary" disabled={busy || !q.trim()}>{busy ? 'Looking…' : 'Ask'}</button>
      </form>
    </div>
  );
}
