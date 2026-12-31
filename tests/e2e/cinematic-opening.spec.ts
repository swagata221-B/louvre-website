import { expect, test, type Page } from '@playwright/test';

// The game's own opening (inside /play/): corridor → doors → Room 711 → breach → gameplay.
// After the opening, the first alarm's radio briefing is read before its choices appear.
const readBriefing = async (page: Page) => {
  const radio = page.locator('.lv-dialogue');
  await expect(radio).toContainText('humidity alarm in Room 711', { timeout: 60_000 });
  await expect(page.locator('.lv-decide')).toHaveCount(0);
  await radio.click();
  await expect(radio).toContainText('see your options');
  await radio.click();
  await expect(page.locator('.lv-decide')).toBeVisible();
};
const scrollTo = (page: Page, p: number) => page.evaluate(v => { const el = document.querySelector('.ci-scroll')!; el.scrollTop = v * (el.scrollHeight - el.clientHeight); }, p);

test('the game opening plays forward and back, opens a masterpiece and hands over to gameplay', async ({ page }) => {
  // The step timeouts below add up to about 9 minutes: GitHub's software-rendered
  // runner can spend over 3 minutes loading the game and several seconds per frame in
  // the opening. The test budget has to cover the steps it allows, or a slow runner
  // fails the test while every step is still within its own limit.
  test.setTimeout(720_000);   // walking the guard until the hint goes can take up to 160 s more there
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto('/play/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: 'Start your first shift' }).click();
  await expect(page.getByRole('heading', { name: 'Your First Security Shift' })).toBeVisible({ timeout: 200_000 });
  await expect(page.getByRole('button', { name: 'Skip intro' })).toBeVisible();
  await scrollTo(page, 0.34);
  await expect(page.locator('.ci-c-mona .ci-look')).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(3000);
  await page.locator('.ci-c-mona .ci-look').click();
  await expect(page.getByRole('dialog', { name: 'Mona Lisa' })).toBeVisible();
  await page.getByRole('button', { name: /Conservation: A panel, not a canvas/ }).click();
  await expect(page.getByRole('tab', { name: /Details 1\/5/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the opening' }).click();
  await scrollTo(page, 0);
  await expect.poll(async () => Number(await page.locator('.ci').evaluate(el => getComputedStyle(el).getPropertyValue('--title-o'))), { timeout: 30_000 }).toBeGreaterThan(0.95);
  await scrollTo(page, 1);
  await page.getByRole('button', { name: 'Take control', exact: true }).click({ timeout: 60_000 });
  await expect(page.locator('.lv-minimap')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.lv-controls-hint')).toHaveText('WASD to move · E to inspect');
  await readBriefing(page);
  // The hint waits for the player, not a clock: it is still there after the briefing and goes once they walk.
  await expect(page.locator('.lv-controls-hint')).toHaveText('WASD to move · E to inspect');
  // Walk until the guard has moved: backwards first; if a wall or a visitor is in the way, another direction.
  await page.locator('canvas').first().focus().catch(() => {});
  const hint = page.locator('.lv-controls-hint');
  // A guard walks slowly where frames are scarce (a software renderer), so each direction gets time.
  for (const key of ['s', 'w', 'a', 'd']) {
    await page.keyboard.down(key);
    const gone = await hint.waitFor({ state: 'detached', timeout: 40_000 }).then(() => true, () => false);
    await page.keyboard.up(key);
    if (gone) break;
  }
  await expect(hint).toHaveCount(0);
  await expect(page.getByText('Humidity swing near a canvas').first()).toBeVisible();
  await expect(page.getByText('Room 711 · Salle des États').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('skip intro goes straight to the first shift', async ({ page }) => {
  test.setTimeout(360_000); // covers the 200 s wait for Skip intro plus the 120 s wait for the HUD
  await page.goto('/play/');
  await page.getByRole('button', { name: 'Start your first shift' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 200_000 });
  await expect(page.locator('.lv-minimap')).toBeVisible({ timeout: 120_000 });
  await readBriefing(page);
  await expect(page.getByText('Humidity swing near a canvas').first()).toBeVisible();
  const alerts=page.getByRole('button',{name:/active alert/});await alerts.click();await expect(page.getByText('Humidity swing near a canvas').first()).toBeHidden();await alerts.click();await expect(page.getByText('Humidity swing near a canvas').first()).toBeVisible();
});
