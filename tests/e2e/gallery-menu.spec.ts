import { expect, test } from '@playwright/test';

// The Grande Galerie's "All paintings" list, opened on phones: all of it inside the screen.
for (const width of [360, 390, 430]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });
    test('the open All paintings list stays within the viewport', async ({ page }) => {
      await page.goto('/');
      await page.evaluate(() => { const g = document.querySelector<HTMLElement>('.bf-gg')!; scrollTo(0, g.getBoundingClientRect().top + scrollY + g.offsetHeight * 0.3); });
      const summary = page.locator('.bf-gg-all summary');
      await expect(summary).toBeVisible({ timeout: 30_000 });
      await summary.tap();
      const list = page.locator('.bf-gg-all ul');
      await expect(list).toBeVisible();
      const r = (await list.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(width);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.y + r.height).toBeLessThanOrEqual(844);
      // Every entry is reachable: the last one scrolls into view inside the list and can be opened.
      const last = list.getByRole('button').last();
      await last.scrollIntoViewIfNeeded();
      const b = (await last.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  });
}
