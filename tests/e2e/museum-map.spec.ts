import { expect, test, type Page } from '@playwright/test';

// Explore the Louvre: the museum map, the arrival under the pyramid and the Denon journey into Room 711.
const roomAtTop = (page: Page) => page.locator('.bf-room3d').evaluate(el => Math.abs(el.getBoundingClientRect().top));
const map = (page: Page) => page.locator('.bf-lm');

test('Pyramid → map → Denon → Room 711: the visitor walks in and inspects the Cana', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Choose your journey' }).click();
  await expect(page.getByRole('dialog', { name: 'Explore the Louvre' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Explore the Louvre' })).toBeFocused();
  await map(page).getByRole('button', { name: /^Denon/ }).click();
  await expect(page).toHaveURL(/#louvre-denon$/);
  await expect(map(page).getByRole('button', { name: /^Denon/ })).toHaveAttribute('aria-pressed', 'true');
  await map(page).locator('.bf-lm-list button', { hasText: 'Salle des États' }).click();
  await expect(page).toHaveURL(/#louvre-room-711$/);
  await expect(page.getByRole('heading', { name: 'Salle des États' })).toBeFocused();
  await expect(map(page).getByText('Denon wing · Level 1 · Room 711')).toBeVisible();
  await map(page).getByRole('button', { name: 'Walk into Room 711' }).click();
  await expect(map(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#room711-entrance$/);
  await expect.poll(() => roomAtTop(page), { timeout: 20_000 }).toBeLessThan(4);
  const dock = page.locator('.bf-r3-dock');
  for (const step of ['Walk to the Mona Lisa', 'Look across the room', 'Walk to the Cana']) {
    await dock.getByRole('button', { name: step }).click();
    await page.waitForTimeout(1800);
  }
  await expect(page).toHaveURL(/#room711-cana$/);
  await dock.getByRole('button', { name: 'Inspect the Cana' }).click();
  await page.getByRole('tab', { name: /Canvas/ }).click({ timeout: 20_000 });
  await expect(page.getByText(/Woven linen/)).toBeVisible();
});

test('Enter the Louvre passes through a doorway into the Grande Galerie', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter the Louvre' }).click();
  await expect(page.locator('.bf-door2')).toBeAttached();
  await expect(page.locator('.bf-door2')).toHaveCount(0, { timeout: 25_000 });
  await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('.bf-gg')!.getBoundingClientRect().top))).toBeLessThan(4);
  await expect(page.getByRole('heading', { name: 'The Grande Galerie' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('scrolling on from the courtyard arrives under the pyramid with a choice of wing', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await page.evaluate(() => { const f = document.querySelector<HTMLElement>('.bf-film')!; scrollTo(0, f.offsetTop + 0.405 * (f.offsetHeight - innerHeight) + 2); });
  const choice = page.locator('.bf-hall-choice');
  await expect(choice).toHaveAttribute('data-on', '', { timeout: 20_000 });
  await expect(choice.getByText('Where to?')).toBeVisible();
  await choice.getByRole('button', { name: /^Sully/ }).click();
  await expect(page).toHaveURL(/#louvre-sully$/);
  await expect(map(page).getByRole('button', { name: /^Sully/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(map(page).locator('.bf-lm-list')).toContainText('The Crypt of the Sphinx');
  await expect(map(page).locator('.bf-lm-list')).not.toContainText('Salle des États');
});

test('Chapters → another wing\u2019s overview → close returns to the previous stop; Back walks the map', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/#room711-mona-lisa');
  await page.waitForTimeout(2500);
  const y = await page.evaluate(() => scrollY);
  await page.getByRole('button', { name: 'Chapters' }).click();
  await page.getByRole('button', { name: /Explore the whole Louvre/ }).click();
  await map(page).getByRole('button', { name: /^Sully/ }).click();
  await map(page).locator('.bf-lm-list button', { hasText: 'The Venus de Milo' }).click();
  await expect(map(page).getByText('Sully wing · Level 0 · Room 346')).toBeVisible();
  await expect(map(page).getByRole('link', { name: /A welcome newcomer/ })).toHaveAttribute('href', /^https:\/\/www\.louvre\.fr\//);
  // Back steps out of the stop to the wing, as a visitor would expect.
  await page.goBack();
  await expect(page).toHaveURL(/#louvre-sully$/);
  await expect(map(page).locator('.bf-lm-list')).toBeVisible();
  await map(page).getByRole('button', { name: 'Close map' }).click();
  await expect(map(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#room711-mona-lisa$/);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(40);
});

test('a map deep link survives a refresh, and Escape closes the map', async ({ page }) => {
  await page.goto('/#louvre-sphinx');
  await expect(page.getByRole('heading', { name: 'The Crypt of the Sphinx' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'The Crypt of the Sphinx' })).toBeVisible();
  await expect(map(page).getByText('Sully wing · Level -1 · Room 338')).toBeVisible();
  await expect(map(page).getByText(/No photograph in this overview/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(map(page)).toHaveCount(0);
  expect(await page.evaluate(() => location.hash)).toBe('');
});

test('the palace rises in 3D over the plan; choosing a wing lights it and the flat plan stays underneath', async ({ page }) => {
  await page.goto('/#louvre');
  await expect(map(page).locator('.bf-lm-plan.is-3d canvas.bf-lm-3d')).toBeVisible({ timeout: 30_000 });
  await expect(map(page).locator('.bf-lm-plan > svg')).toBeAttached();
  const sleep = map(page).getByRole('button', { name: 'When the museum sleeps' });
  await sleep.click();
  await expect(map(page).getByRole('button', { name: 'Back to daylight' })).toHaveAttribute('aria-pressed', 'true');
  await map(page).getByRole('button', { name: /^Sully/ }).click();
  await expect(page).toHaveURL(/#louvre-sully$/);
  await expect(map(page).locator('.bf-lm-3dlabel.on')).toHaveText('Sully');
  await map(page).locator('.bf-lm-list button', { hasText: 'Venus de Milo' }).click();
  await expect(map(page).getByText('Sully wing · Level 0 · Room 346')).toBeVisible();
});

test.describe('on a 360px touch screen', () => {
  test.use({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true });
  test('the map is a readable list with large targets and no sideways scrolling', async ({ page }) => {
    await page.goto('/#louvre');
    await map(page).getByRole('button', { name: /^Richelieu/ }).tap();
    const items = map(page).locator('.bf-lm-list button');
    await expect(items.first()).toBeVisible();
    for (const box of await items.evaluateAll(els => els.map(e => e.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(40);
    const widths = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, map: document.querySelector('.bf-lm')!.scrollWidth }));
    expect(widths.map).toBeLessThanOrEqual(360);
    await items.filter({ hasText: 'Cour Marly' }).tap();
    await expect(map(page).getByText('Richelieu wing · Level -1 · Room 102')).toBeVisible();
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('Walk into Room 711 goes straight to the room', async ({ page }) => {
    await page.goto('/#louvre-room-711');
    // Every scroll position the page passes through: with reduced motion there is a jump, not a glide.
    await page.evaluate(() => { const w = window as unknown as { seen: number[] }; w.seen = []; addEventListener('scroll', () => w.seen.push(Math.round(scrollY)), { passive: true }); });
    await map(page).getByRole('button', { name: 'Walk into Room 711' }).click();
    // The end of the move is checked, not the wall clock: a busy CI runner can take a few seconds to draw the page.
    await expect.poll(() => roomAtTop(page), { timeout: 15_000 }).toBeLessThan(4);
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => [...new Set((window as unknown as { seen: number[] }).seen)]);
    expect(seen.length, `scroll positions passed through: ${seen.join(', ')}`).toBeLessThanOrEqual(2);
  });
});
