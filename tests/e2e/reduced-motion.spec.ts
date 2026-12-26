import { expect, test } from '@playwright/test';

// With reduced motion: the same tasks, without the animated sequences.
test.describe('with reduced motion, WebGL on', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the restoration starts at once and After Closing goes dark without the sequence', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => { const el = document.querySelector('#restore')!; scrollTo(0, el.getBoundingClientRect().top + scrollY); });
    await expect.poll(() => page.evaluate(() => window.__restore?.phase()), { timeout: 10_000 }).toBe('dust');
    const close = page.getByRole('button', { name: 'Close the museum' });
    await close.scrollIntoViewIfNeeded(); await close.focus(); await page.keyboard.press('Enter');
    await expect(page.locator('.bf-invite')).toHaveAttribute('data-stage', 'night');
  });
});
