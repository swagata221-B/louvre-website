import { expect, test, type Page } from '@playwright/test';

// On a phone: a swipe from the middle of the Grande Galerie moves the camera on; after a painting is opened
// and closed, swiping still works. Real touch events (CDP), not scripted scrolling.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const swipe = async (page: Page, px = 520) => {
  const cdp = await page.context().newCDPSession(page);
  const x = 195, y0 = 690;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let k = 1; k <= 14; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 - (px * k) / 14 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
};
const state = (page: Page) => page.evaluate(() => ({ y: scrollY, z: (window as unknown as { __galerie?: { camera: { position: { z: number } } } }).__galerie?.camera.position.z ?? null }));

test('swiping walks the gallery, before and after a painting is opened and closed', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('/');
  await page.evaluate(() => { const g = document.querySelector<HTMLElement>('.bf-gg')!; scrollTo(0, g.getBoundingClientRect().top + scrollY + g.offsetHeight * 0.12); });
  await expect.poll(async () => (await state(page)).z, { timeout: 60_000 }).not.toBeNull();
  await page.waitForTimeout(800);
  const a = await state(page);
  await swipe(page); await page.waitForTimeout(1200);
  const b = await state(page);
  expect(b.y).toBeGreaterThan(a.y + 200);
  expect(b.z!).toBeLessThan(a.z!);                       // the camera walks down the gallery (towards −z)

  const look = page.locator('.bf-gg-reveal[data-on] .bf-btn');  // the card that is showing (hidden ones are aria-hidden)
  // On to the next painting card: a swipe at a time, checking after each (slow machines draw late).
  await expect.poll(async () => { if (await look.first().isVisible()) return true; await swipe(page, 220); await page.waitForTimeout(1500); return look.first().isVisible(); }, { timeout: 150_000, intervals: [500] }).toBe(true);
  await look.first().tap();
  await expect(page.getByRole('button', { name: 'Back to the gallery' })).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.locator('.bf-gg-stage')).toHaveClass(/is-inspecting/);
  await page.getByRole('button', { name: 'Back to the gallery' }).tap();
  await expect(page.getByRole('button', { name: 'Back to the gallery' })).toBeHidden();
  await page.waitForTimeout(800);
  const c = await state(page);
  await swipe(page); await page.waitForTimeout(1200);
  const d = await state(page);
  expect(d.y).toBeGreaterThan(c.y + 200);
  expect(d.z!).toBeLessThan(c.z!);
});

test('after Enter the Louvre, the gallery answers the first swipe on a tall phone', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 412, height: 839 });
  await page.goto('/');
  await expect(page.locator('.bf-stage')).toHaveAttribute('data-reveal', 'done', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Enter the Louvre' }).tap();
  await expect(page.locator('.bf-door2')).toHaveCount(0, { timeout: 30_000 });
  await expect.poll(async () => (await state(page)).z, { timeout: 60_000 }).not.toBeNull();
  await page.waitForTimeout(1500);
  const a = await state(page);
  await swipe(page, 560); await page.waitForTimeout(1500);
  const b = await state(page);
  expect(b.y).toBeGreaterThan(a.y + 200);
  expect(b.z!).toBeLessThan(a.z! - 1);
});
