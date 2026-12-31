import { expect, test } from '@playwright/test';

// The opening: LOUVRE cut out of a dark field over the photograph, the letters open, and the title arrives.
test('the letters open onto the courtyard, then the title and Enter the Louvre appear', async ({ page }) => {
  await page.goto('/');
  const stage = page.locator('.bf-stage');
  await expect(stage).toHaveAttribute('data-reveal', 'on');
  await expect(page.locator('.bf-reveal')).toBeAttached();
  await expect(stage).toHaveAttribute('data-reveal', 'done', { timeout: 15_000 });
  await expect(page.locator('.bf-reveal')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByRole('button', { name: 'Enter the Louvre' })).toBeVisible();
});

test('a key press finishes the opening at once', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.bf-stage')).toHaveAttribute('data-reveal', 'on');
  await page.keyboard.press('Tab');
  await expect(page.locator('.bf-stage')).toHaveAttribute('data-reveal', 'done', { timeout: 3_000 });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('there is no opening sequence and Enter goes straight to the gallery', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.bf-stage')).toHaveAttribute('data-reveal', 'done');
    await page.evaluate(() => { const w = window as unknown as { seen: number[] }; w.seen = []; addEventListener('scroll', () => w.seen.push(Math.round(scrollY)), { passive: true }); });
    await page.getByRole('button', { name: 'Enter the Louvre' }).click();
    await expect(page.locator('.bf-door2')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => Math.abs(document.querySelector('.bf-gg')!.getBoundingClientRect().top)), { timeout: 15_000 }).toBeLessThan(4);
    // A jump, not a glide through the page.
    const seen = await page.evaluate(() => [...new Set((window as unknown as { seen: number[] }).seen)]);
    expect(seen.length, `scroll positions passed through: ${seen.join(', ')}`).toBeLessThanOrEqual(2);
  });
});
