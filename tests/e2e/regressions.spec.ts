import { expect, test, type Page } from '@playwright/test';

// Browser regressions for bugs found in the December 2026 competition QA pass.

type Win = { __louvre: { getState(): any; setState(s: any): void }; __daily: { getState(): any } };
const startMode = async (page: Page, button: string | RegExp) => {
  await page.goto('/play/');
  await page.getByRole('button', { name: 'Choose another game mode' }).click();
  await page.getByRole('button', { name: button }).first().click();
  await expect(page.locator('.lv-loading')).toBeHidden({ timeout: 200_000 });
  await page.evaluate(() => { const S = (window as unknown as Win).__louvre; S.getState().setPanel(null); S.setState({ dialogue: [] }); });
};

test('Night Shift finale shows its lines in the panel and reaches the cryptex', async ({ page }) => {
  // Bug: the finale paused the game and hid the subtitle bar, but waited for its lines to be read: a soft-lock.
  test.setTimeout(240_000);
  await startMode(page, 'Begin the night');
  await page.evaluate(() => {
    const S = (window as unknown as Win).__louvre; const s = S.getState();
    S.setState({ story: { ...s.story, step: 7, letters: ['D', 'Y', 'M', 'P', 'A', 'R', 'I'], finaleDeadline: s.time + 240 } });
    s.engine.teleport('705');
  });
  const next = page.getByRole('button', { name: /Continue|Face the thief/ });
  await expect(next).toBeVisible({ timeout: 30_000 });
  for (let i = 0; i < 6 && await next.count(); i++) await next.first().click();
  await expect(page.getByRole('button', { name: 'Turn the cryptex' })).toBeVisible();
});

test('a theft empties the display and recovery puts the work back', async ({ page }) => {
  test.setTimeout(240_000);
  await startMode(page, 'Start the shift');
  // Guards patrol between posts, so pick a sculpture gallery nobody is standing in right now.
  const pick = await page.evaluate(() => {
    const s = (window as unknown as Win).__louvre.getState();
    const busy = new Set(Object.values(s.guardPos).map((g: any) => g.room).concat(s.player?.room));
    const options: Array<[string, string]> = [['227', 'hammurabi'], ['345', 'venus'], ['635', 'scribe'], ['338', 'sphinx'], ['403', 'dying-slave'], ['703', 'victory']];
    return options.find(([room]) => !busy.has(room)) ?? null;
  });
  expect(pick).not.toBeNull();
  const [room, anchor] = pick!;
  const visible = () => page.evaluate(id => (window as unknown as Win).__louvre.getState().engine.getAnchor(id).object.visible, anchor);
  expect(await visible()).toBe(true);
  await page.evaluate(r => { const S = (window as unknown as Win).__louvre; const s = S.getState(); S.setState({ heist: { ...s.heist, target: r }, time: 539.5 }); }, room);
  await expect.poll(() => page.evaluate(() => (window as unknown as Win).__louvre.getState().heist.outcome), { timeout: 60_000 }).not.toBe('pending');
  const outcome = await page.evaluate(() => (window as unknown as Win).__louvre.getState().heist.outcome);
  test.skip(outcome === 'stopped', 'a patrolling guard walked into the gallery just before the heist');
  expect(await visible()).toBe(false);
  await page.evaluate(r => (window as unknown as Win).__louvre.getState().teleport(r), room);
  await expect.poll(() => page.evaluate(() => (window as unknown as Win).__louvre.getState().player?.room), { timeout: 30_000 }).toBe(room);
  await page.evaluate(() => { const s = (window as unknown as Win).__louvre.getState(); s.collectRecoveryEvidence('label'); s.collectRecoveryEvidence('witness'); s.chooseRecovery('storage'); });
  expect(await page.evaluate(() => (window as unknown as Win).__louvre.getState().recovery)).toBe('recovered');
  expect(await visible()).toBe(true);
});

test('calling the same fake genuine twice costs one mistake', async ({ page }) => {
  test.setTimeout(240_000);
  await startMode(page, /today/i);
  const m = await page.evaluate(() => {
    const d = (window as unknown as Win).__daily.getState(); const f = d.kase.forged;
    d.openSuspect(f); d.markGenuine(f); d.markGenuine(f); d.markGenuine(f);
    return (window as unknown as Win).__daily.getState().mistakes;
  });
  expect(m).toBe(1);
});

test('Living Canvas is one click away in the site header', async ({ page }) => {
  await page.goto('/');
  const link = page.locator('.bf-top-nav').getByRole('link', { name: 'Living Canvas' });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/#living-canvas$/);
  await expect(page.getByRole('heading', { name: /What happened to the painting/ })).toBeVisible();
});

test('the post-test stays locked after a wrong call that did not finish the mission', async ({ page }) => {
  await page.goto('/#learning-study');
  await page.evaluate(() => {
    localStorage.clear();
    const q = ['q-support', 'q-largest', 'q-case', 'q-1815', 'q-sfumato', 'q-humidity'];
    const answers = Object.fromEntries(q.map(id => [id, 0]));
    const pre = new Date(Date.now() - 60_000).toISOString();
    localStorage.setItem('lg-learning-study-v1', JSON.stringify({ id: 'test', started: pre, pre: answers, post: null, completed: null, baselineSessions: 0, baselineDecisions: 0, missionObserved: false, preCompletedAt: pre }));
    localStorage.setItem('lg-heritage-v1', JSON.stringify({ artworks: {}, knowledge: [], sessions: 1, decisions: [{ at: new Date().toISOString(), artwork: 'cana', incident: 'INC-001', choice: 'cover', informed: false, correct: false, text: 'x' }] }));
  });
  await page.reload();
  await expect(page.getByText('Explore and apply your knowledge')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit post-test' })).toHaveCount(0);
});
