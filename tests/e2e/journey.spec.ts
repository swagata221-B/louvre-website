import { expect, test } from '@playwright/test';

// The whole visitor journey in one browser, with nothing mocked: the website's After Closing hands over to the
// real game, the first shift's humidity alarm is answered, and the result is waiting on the Living Canvas,
// still there after a reload.
test('website → first shift → decision → Living Canvas, in a fresh profile', async ({ page }) => {
  test.setTimeout(480_000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  const invite = page.locator('.bf-invite');
  const close = page.getByRole('button', { name: 'Close the museum' });
  await close.scrollIntoViewIfNeeded(); await close.focus(); await page.keyboard.press('Enter');
  await expect(invite).toHaveAttribute('data-stage', 'night', { timeout: 10_000 });
  await invite.getByRole('link', { name: 'Start your shift' }).click();
  await page.waitForURL(/\/play\/$/, { timeout: 15_000 });

  await expect(page.getByRole('heading', { name: 'Louvre Guardian' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Start your first shift' }).click();
  await page.getByRole('button', { name: 'Skip intro' }).click({ timeout: 200_000 });
  await expect(page.locator('.lv-minimap')).toBeVisible({ timeout: 120_000 });
  const radio = page.locator('.lv-dialogue');
  await expect(radio).toContainText('humidity alarm in Room 711', { timeout: 60_000 });
  await radio.click(); await expect(radio).toContainText('see your options'); await radio.click();
  const decide = page.locator('.lv-decide');
  await expect(decide).toBeVisible();
  await decide.getByRole('button', { name: /Limit entry, ventilate slowly/ }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('lg-heritage-v1') ?? '{"decisions":[]}').decisions.map((d: { choice: string }) => d.choice)), { timeout: 90_000 }).toContain('climate');

  await page.goto('/more/#living-canvas');
  const canvas = page.locator('#living-canvas');
  await expect(canvas.getByText('Latest decision')).toBeVisible({ timeout: 20_000 });
  await expect(canvas).toContainText('Appropriate response');
  await page.reload();
  await expect(page.locator('#living-canvas').getByText('Latest decision')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#living-canvas')).toContainText('Appropriate response');
  expect(errors).toEqual([]);
});
