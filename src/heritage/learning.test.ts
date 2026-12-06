import { describe, expect, it } from 'vitest';
import { QUIZ, SUGGESTED, TIMELINE, askGuide, retrieve } from './learning';

describe('Beyond the Frame learning content', () => {
  it('cites a source for every timeline event and quiz question', () => {
    for (const t of TIMELINE) expect(t.sources.length).toBeGreaterThan(0);
    for (const q of QUIZ) { expect(q.source.url).toBeTruthy(); expect(q.answer).toBeLessThan(q.options.length); }
  });

  it('retrieves relevant verified passages for the suggested questions', () => {
    expect(retrieve('Who stole the Mona Lisa?')[0].text).toMatch(/Peruggia/);
    expect(retrieve('How big is the Wedding Feast at Cana?')[0].text).toMatch(/9\.94|almost 10|largest/);
    expect(retrieve('Why does humidity matter for canvas?')[0].text).toMatch(/humid/i);
    for (const q of SUGGESTED) expect(retrieve(q).length).toBeGreaterThan(0);
  });

  it('declines questions the notes do not cover instead of inventing an answer', async () => {
    const a = await askGuide('What is the price of a ticket in 2030?');
    expect(a.mode).toBe('none');
    expect(a.passages).toHaveLength(0);
  });

  it('answers from the notes without any AI service configured', async () => {
    const a = await askGuide('Why is the Mona Lisa behind glass?');
    expect(a.mode).toBe('notes');
    expect(a.passages[0].source.url).toMatch(/^https?:/);
  });
});

 it('declines ticket costs even if the Louvre is mentioned', async () => { expect((await askGuide('What does a ticket to the Louvre cost?')).mode).toBe('none'); });
 it('does not substitute a Louvre note for an unrelated subject', async () => { expect((await askGuide('Does the Louvre sell umbrellas?')).mode).toBe('none'); });

it('declines an unrelated named masterpiece', async () => { expect((await askGuide('Who painted The Night Watch?')).mode).toBe('none'); });
